"""Stage 8: A3/A3m oneshot generation + controller-driven feedback repair."""

import json
from pathlib import Path

from daedalus_agent import arms as arms_mod
from daedalus_agent import checks as checks_mod
from daedalus_agent import config as cfg
from daedalus_agent import stages as stages_mod
from tests.test_integration_fake import PLAN_JSON, run_dir_of, events_of

FENCED_GEN = (
    "```jsx\n// filepath: src/data.js\nexport const products = [{ id: 1, name: 'A', price: 9.5 }]\n"
    "```\n\n"
    "```jsx\n// filepath: src/App.jsx\nexport default function App(){ return null }\n```")

FENCED_FIX = (
    "```jsx\n// filepath: src/App.jsx\nexport default function App(){ return 1 }\n```")

FENCED_PROTECTED = (
    "```jsx\n// filepath: src/main.jsx\nimport App from './App.jsx'\n```")

ECOM = ["S1", "S2", "S3", "S4", "S5", "E-a", "E-b", "E-c"]


def smoke(fails=(), site_type="ecommerce", details=None):
    checks = {c: ("FAIL" if c in fails else "PASS") for c in ECOM}
    ids = list(checks)
    return {"site_type": site_type, "checks": checks, "applicable": len(ids),
            "score": len(ids) - len(fails), "not_found": 0, "details": details or {}}


def _requests(opts):
    return [json.loads(p.read_text())
            for p in sorted((run_dir_of(opts) / "calls").glob("*-request.json"))]


def _by_label(opts, label):
    for r in _requests(opts):
        if r["label"] == label:
            return r
    raise AssertionError(f"no request labelled {label}")


# --------------------------------------------------------------------------- #
# config + plan path normalisation (section 6)
# --------------------------------------------------------------------------- #
def test_generation_mode_default_is_oneshot():
    assert cfg.load_config()["generation_mode"] == "oneshot"


def test_normalise_plan_path_cases():
    f = stages_mod.normalise_plan_path
    assert f("// filepath: src/App.jsx") == "src/App.jsx"
    assert f("filepath: src/App.jsx") == "src/App.jsx"
    assert f("File: src/App.jsx") == "src/App.jsx"
    assert f("`src/App.jsx`") == "src/App.jsx"
    assert f('"src/App.jsx"') == "src/App.jsx"
    assert f("./src/App.jsx") == "src/App.jsx"
    assert f("src/App.jsx") == "src/App.jsx"


def test_plan_paths_normalised_before_validation(fake_env, run_opts):
    bad = json.loads(PLAN_JSON)
    bad["files"] = [{"path": "// filepath: src/App.jsx", "purpose": "app"},
                    {"path": "`src/data.js`", "purpose": "data"}]
    opts, model = run_opts(arm="A2", responses=[json.dumps(bad), FENCED_GEN],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    evs = events_of(opts)
    pv = [e for e in evs if e["type"] == "plan_validation"][0]
    assert pv["schema_ok"], pv.get("errors")
    norm = [e for e in evs if e["type"] == "plan_path_normalised"]
    assert len(norm) == 2
    assert norm[0]["before"] == "// filepath: src/App.jsx" and norm[0]["after"] == "src/App.jsx"


# --------------------------------------------------------------------------- #
# smoke problem templates (section 4) -- deterministic, code-written
# --------------------------------------------------------------------------- #
def test_smoke_problem_report_templates():
    s = smoke(fails=["S1", "S2", "S3", "S4", "S5", "E-a", "E-b", "E-c"], details={
        "S1": {"console": ["boom one", "boom two"], "page": [], "failed": []},
        "S2": {"count": 2, "target": 6, "kind": "repeated_items"},
        "S3": {},
        "S4": {"clicked": 3, "page_errors": [], "err": "TypeError: x is not a function"},
        "S5": ["NaN", "undefined"],
        "E-a": {}, "E-b": {}, "E-c": {},
    })
    rep = checks_mod.smoke_problem_report(s)
    assert "the page logged a console error when it loaded" in rep and "boom one" in rep
    assert "shows only 2 repeated item(s); at least 6" in rep
    assert "At 375 px wide the page scrolls sideways: make wide elements use max-width:100%" in rep
    assert "TypeError: x is not a function" in rep
    assert "NaN, undefined" in rep
    assert "cart count must increase by exactly 1" in rep
    assert "removing an item must decrease the count" in rep
    assert "money must be" in rep


def test_smoke_problem_report_ignores_not_found_and_pass():
    s = {"checks": {"S1": "PASS", "S2": "NOT_FOUND", "S3": "NOT_FOUND", "E-a": "NOT_FOUND"},
         "applicable": 4, "score": 1, "not_found": 3, "details": {}}
    rep = checks_mod.smoke_problem_report(s)
    assert rep == "The smoke test reported no problems."


def test_check_problem_report_uses_check_errors():
    oc = checks_mod.CheckOutcome(ok=False, stage="build", build_ok=False,
                                 errors=["src/App.jsx:7:3: Could not resolve './ProductGrid'"])
    rep = checks_mod.check_problem_report(oc)
    assert "does not build" in rep and "Could not resolve" in rep


# --------------------------------------------------------------------------- #
# oneshot happy path: controller runs check + smoke, no model tool calls
# --------------------------------------------------------------------------- #
def test_a3_oneshot_pass(fake_env, run_opts):
    opts, model = run_opts(arm="A3", responses=[PLAN_JSON, FENCED_GEN],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS" and rec["passed"] is True
    assert rec["generation_mode"] == "oneshot" and rec["repair_rounds"] == 0
    evs = events_of(opts)
    assert not any(e["type"] == "tool_call" for e in evs)          # no model tools
    assert any(e["type"] == "smoke_result" for e in evs)           # controller smoke
    assert any(e["type"] == "snapshot" for e in evs)
    applied = [e for e in evs if e["type"] == "apply_result"]
    assert applied and all(e["accepted"] for e in applied)
    assert {e["path"] for e in applied} == {"src/App.jsx", "src/data.js"}


# --------------------------------------------------------------------------- #
# one repair round fixes a smoke failure
# --------------------------------------------------------------------------- #
def test_a3_oneshot_one_repair_round(fake_env, run_opts):
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3", responses=[PLAN_JSON, FENCED_GEN, FENCED_FIX],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS" and rec["repair_rounds"] == 1
    evs = events_of(opts)
    starts = [e for e in evs if e["type"] == "repair_round_start"]
    assert starts and starts[0]["round"] == 1 and starts[0]["problems"]
    assert any(e["type"] == "problem_report" and "375 px wide" in e["text"] for e in evs)
    assert any(e["type"] == "repair_round_end" and e["accepted"] == 1 for e in evs)
    # the repair message carried the current contents of the involved files
    req = _by_label(opts, "repair-round-1")
    blob = json.dumps(req["messages"])
    assert "CURRENT FILE src/App.jsx" in blob and "CURRENT FILE src/index.css" in blob


def test_a3_oneshot_repair_context_reserves_less_output(fake_env, run_opts):
    # A large generation must still leave room for a repair message in the shared context.
    big = ("```jsx\n// filepath: src/App.jsx\n"
           + "export const x = 1 // padding line to make the generation large\n" * 150
           + "```")
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3", responses=[PLAN_JSON, big, FENCED_FIX],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS" and rec["repair_rounds"] == 1
    evs = events_of(opts)
    assert not any(e["type"] == "note" and e.get("message") == "context_overflow" for e in evs)
    rep_calls = [e for e in evs if e["type"] == "model_call_start" and e["stage"] == "repair"]
    assert rep_calls and rep_calls[0]["num_predict"] == int(cfg.load_config().num_predict.repair)


# --------------------------------------------------------------------------- #
# smoke gates PASS: check ok but smoke never clean -> FAIL / smoke
# --------------------------------------------------------------------------- #
def test_a3_oneshot_smoke_gates_pass(fake_env, run_opts):
    fake_env["state"]["smoke"] = smoke(fails=["S3"])
    opts, model = run_opts(arm="A3",
                           responses=[PLAN_JSON, FENCED_GEN, FENCED_FIX, FENCED_FIX, FENCED_FIX],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "FAIL" and rec["failure_stage"] == "smoke"
    assert rec["repair_rounds"] == 3                       # max_repair_rounds
    assert rec["gate"]["stage"] == "ok"                    # the final check itself passed


# --------------------------------------------------------------------------- #
# guarded application + rollback
# --------------------------------------------------------------------------- #
def test_a3_oneshot_repair_guard_refusal(fake_env, run_opts):
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3", responses=[PLAN_JSON, FENCED_GEN, FENCED_PROTECTED],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    evs = events_of(opts)
    refused = [e for e in evs if e["type"] == "apply_result" and not e["accepted"]]
    assert refused and refused[0]["reason_code"] == "protected_file"
    assert any(e["type"] == "guard_refusal" and e["reason_code"] == "protected_file" for e in evs)
    assert rec["status"] == "PASS"  # the run continues; the refused file is simply skipped


def test_a3_oneshot_rollback_when_worse(fake_env, run_opts):
    # round 0: check ok, smoke F4 fail -> repair; round 1: build breaks -> rollback
    fake_env["state"]["results"] = [True, False]
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"])]
    opts, model = run_opts(arm="A3",
                           responses=[PLAN_JSON, FENCED_GEN, FENCED_FIX, FENCED_FIX],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    evs = events_of(opts)
    rb = [e for e in evs if e["type"] == "rollback"]
    assert rb and rb[0]["to_snapshot"]
    # the next repair message explained the rollback
    req = _by_label(opts, "repair-round-2")
    assert "rolled back to the last good state" in json.dumps(req["messages"])


# --------------------------------------------------------------------------- #
# A3m: the repair runs in a FRESH context; nothing is shared with generation
# --------------------------------------------------------------------------- #
def test_a3m_repair_uses_fresh_context(fake_env, run_opts):
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3m", responses=[PLAN_JSON, FENCED_GEN, FENCED_FIX],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS" and rec["repair_rounds"] == 1
    evs = events_of(opts)
    contexts = {e["context_id"] for e in evs}
    assert {"ctx-plan", "ctx-code", "ctx-debug"} <= contexts
    assert any(e["type"] == "handoff" and e["to_context"] == "ctx-debug"
               and e.get("files_sha256") for e in evs)

    gen = _by_label(opts, "code-generation")
    rep = _by_label(opts, "repair-round-1")
    gen_msgs = {m["content"] for m in gen["messages"]}
    rep_msgs = {m["content"] for m in rep["messages"]}
    assert not (gen_msgs & rep_msgs), "generation and repair contexts must not share messages"
    # the repair context is the debugger prompt + plan + problem report + files
    assert "debugger" in rep["messages"][0]["content"]
    assert "CURRENT FILE src/App.jsx" in json.dumps(rep["messages"])
