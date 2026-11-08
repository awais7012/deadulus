"""Full-loop integration tests with a scripted FakeModel (no Ollama, no npm).

Stage 7: the Brief stage is OFF by default, so the first model call is the PLANNER.
edit_file is OFF by default, so the loop rewrites files with write_file.
"""

import json
from pathlib import Path

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import config as cfg
from daedalus_agent import results as results_mod
from daedalus_agent.trace import read_events

BRIEF = ("SITE_TYPE: ecommerce\nGOAL: coffee shop storefront\n"
         "MUST_HAVE:\n- 8 products\n- add to cart\nSTYLE: none stated\nBRIEF_MARKER_XYZ")

PLAN = {
    "site_type": "ecommerce",
    "title": "Coffee Shop",
    "must_have": ["8 products", "add to cart", "cart panel"],
    "sections": [{"id": "products", "purpose": "product grid"},
                 {"id": "cart", "purpose": "cart panel"}],
    "components": [{"name": "Card", "file": "src/Card.jsx", "purpose": "product card"}],
    "data": [{"name": "products", "fields": ["name", "price"], "example_count": 8}],
    "interactions": ["add to cart a product", "remove item from cart"],
    "state": ["cart items"],
    "playbooks": ["site-ecommerce", "design-layout"],
    "palette": "warm-coffee",
    "files": [{"path": "src/data.js", "purpose": "product data"},
              {"path": "src/App.jsx", "purpose": "app"}],
}
PLAN_JSON = json.dumps(PLAN)

WRITE_AND_CHECK = (
    "ACTION: write_file\nPATH: src/data.js\n<<<BODY\n"
    "export const products = [{ id: 1, name: 'A', price: 9.5 }]\nBODY>>>\n\n"
    "ACTION: write_file\nPATH: src/App.jsx\n<<<BODY\n"
    "export default function App(){ return null }\nBODY>>>\n\n"
    "ACTION: check")

FINISH = "ACTION: finish\nSUMMARY: done"


def run_dir_of(opts):
    return results_mod.trial_dir(opts.runs_root, opts.arm, opts.task["id"], opts.trial)


def events_of(opts):
    return read_events(run_dir_of(opts) / "trace.jsonl")


# --------------------------------------------------------------------------- #
# A3 happy path
# --------------------------------------------------------------------------- #
def test_a3_happy_path(fake_env, run_opts):
    opts, model = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, FINISH])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS" and rec["passed"] is True
    assert rec["arm"] == "A3"
    rd = run_dir_of(opts)
    assert (rd / "trial.json").exists() and (rd / "summary.json").exists()
    assert (rd / "final" / "src" / "App.jsx").exists()
    # no brief stage: call 1 is the planner, call 2 is the code turn
    assert (rd / "calls" / "0001-plan-request.json").exists()
    assert (rd / "calls" / "0002-code-request.json").exists()
    evs = events_of(opts)
    assert any(e["type"] == "snapshot" for e in evs)
    assert any(e["type"] == "check_result" and e.get("build_ok") for e in evs)
    assert not any(e["stage"] == "brief" for e in evs)


def test_plan_uses_format_and_has_must_have(fake_env, run_opts):
    opts, model = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, FINISH])
    rec = arms_mod.run_arm(opts)
    evs = events_of(opts)
    pv = [e for e in evs if e["type"] == "plan_validation"][0]
    assert pv["schema_ok"] and pv["via"] == "format"
    assert rec["status"] == "PASS"


# --------------------------------------------------------------------------- #
# A3 repair path
# --------------------------------------------------------------------------- #
def test_a3_repair_path(fake_env, run_opts):
    fake_env["state"]["results"] = [False, True, True]  # fail, then pass, then final
    fix = ("ACTION: write_file\nPATH: src/App.jsx\n<<<BODY\n"
           "export default function App(){ return 1 }\nBODY>>>\n\nACTION: check")
    opts, model = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, fix, FINISH])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    evs = events_of(opts)
    assert sum(1 for e in evs if e["type"] == "check_result") >= 2


# --------------------------------------------------------------------------- #
# same-error rollback
# --------------------------------------------------------------------------- #
def test_a3_same_error_triggers_rollback(fake_env, run_opts):
    fake_env["state"]["results"] = [True, False, False]
    opts, model = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, WRITE_AND_CHECK, WRITE_AND_CHECK])
    arms_mod.run_arm(opts)
    evs = events_of(opts)
    rollbacks = [e for e in evs if e["type"] == "rollback"]
    assert rollbacks, "expected a rollback event after two identical failures"
    assert rollbacks[0]["to_snapshot"]


# --------------------------------------------------------------------------- #
# budget exhaustion
# --------------------------------------------------------------------------- #
def test_a3_budget_exhaustion(fake_env, run_opts):
    fake_env["state"]["check_ok"] = False
    opts, model = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, FINISH])
    opts.config.budgets["max_model_calls"] = 1
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "BUDGET_EXHAUSTED"
    assert rec["passed"] is False


# --------------------------------------------------------------------------- #
# format failure x3
# --------------------------------------------------------------------------- #
def test_a3_format_failure_after_three_invalid_turns(fake_env, run_opts):
    fake_env["state"]["check_ok"] = False
    opts, model = run_opts(responses=[PLAN_JSON, "garbage one", "garbage two", "garbage three"])
    rec = arms_mod.run_arm(opts)
    assert rec["failure_stage"] == "format"
    evs = events_of(opts)
    assert sum(1 for e in evs if e["type"] == "format_retry") >= 3


# --------------------------------------------------------------------------- #
# truncated turn
# --------------------------------------------------------------------------- #
def test_a3_truncated_turn_not_executed(fake_env, run_opts):
    truncated = {"content": "ACTION: write_file\nPATH: src/App.jsx\n<<<BODY\nexport default func",
                 "done_reason": "length"}
    opts, model = run_opts(responses=[PLAN_JSON, truncated, WRITE_AND_CHECK, FINISH])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    evs = events_of(opts)
    assert any(e["type"] == "truncated_turn" for e in evs)


# --------------------------------------------------------------------------- #
# A4 selector stub
# --------------------------------------------------------------------------- #
def test_selector_ranks_valid_then_smoke_then_errors():
    from daedalus_agent.selector import select_best
    cands = [
        {"index": 0, "valid": False, "smoke_score": 8, "check_errors": 0},
        {"index": 1, "valid": True, "smoke_score": 3, "check_errors": 2},
        {"index": 2, "valid": True, "smoke_score": 5, "check_errors": 2},
    ]
    assert select_best(cands)["index"] == 2
    assert select_best([]) is None


# --------------------------------------------------------------------------- #
# A3m -- separate contexts per role
# --------------------------------------------------------------------------- #
def _requests(opts):
    calls = sorted((run_dir_of(opts) / "calls").glob("*-request.json"))
    return [json.loads(p.read_text()) for p in calls]


def test_a3m_handoffs_and_context_separation(fake_env, run_opts):
    opts, model = run_opts(arm="A3m", responses=[PLAN_JSON, WRITE_AND_CHECK, FINISH])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    evs = events_of(opts)
    contexts = {e["context_id"] for e in evs}
    assert {"ctx-plan", "ctx-code"} <= contexts
    handoffs = [e for e in evs if e["type"] == "handoff"]
    assert any(h["from_context"] == "ctx-plan" and h["to_context"] == "ctx-code"
               for h in handoffs)
    # the code context receives the structured plan handoff, not the plan context's messages
    code_req = next(r for r in _requests(opts) if "code" in r["label"])
    code_blob = json.dumps(code_req["messages"])
    assert "Coffee Shop" in code_blob
    # separate system prompt for the planner
    plan_req = next(r for r in _requests(opts) if r["label"].startswith("plan"))
    assert "software architect" in plan_req["messages"][0]["content"]


# --------------------------------------------------------------------------- #
# A1 / A2 -- baseline harness path
# --------------------------------------------------------------------------- #
FENCED = ("```jsx\n// filepath: src/App.jsx\nexport default function App(){ return null }\n```\n\n"
          "```jsx\n// filepath: src/data.js\nexport const products = []\n```")


def test_a1_single_shot_baseline_path(fake_env, run_opts):
    opts, model = run_opts(arm="A1", responses=[FENCED])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    rd = run_dir_of(opts)
    assert (rd / "final" / "src" / "App.jsx").exists()
    evs = events_of(opts)
    assert any(e["type"] == "router_decision" for e in evs)


def test_a2_single_shot_with_plan(fake_env, run_opts):
    opts, model = run_opts(arm="A2", responses=[PLAN_JSON, FENCED])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    evs = events_of(opts)
    assert any(e["type"] == "playbook_inject" for e in evs)
    assert any(e["type"] == "plan_validation" and e["schema_ok"] for e in evs)
