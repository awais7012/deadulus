"""Stage 9c: line-level patching (repair_mode='line_patch')."""

import json

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import repair as repair_mod
from daedalus_agent.trace import read_events, validate_event
from tests.test_integration_fake import PLAN_JSON, run_dir_of, events_of

ECOM = ["S1", "S2", "S3", "S4", "S5", "E-a", "E-b", "E-c"]

GEN = (
    "```jsx\n// filepath: src/CartPanel.jsx\n"
    "export default function CartPanel({ items }) {\n"
    "  return <div className=\"cart-drawer\">\n"
    "    {items.map(i => <span key={i.id}>{i.price.toFixed(2)}</span>)}\n"
    "  </div>\n"
    "}\n```\n\n"
    "```jsx\n// filepath: src/App.jsx\n"
    "import CartPanel from './CartPanel'\n"
    "export default function App(){ return <main><CartPanel items={[]}/></main> }\n```")

PATCH_OK = "```jsx\n    {items.map(i => <span key={i.id}>{(i.price || 0).toFixed(2)}</span>)}\n```"
PATCH_NOOP = "```jsx\n    {items.map(i => <span key={i.id}>{i.price.toFixed(2)}</span>)}\n```"


def smoke(fails=(), details=None):
    checks = {c: ("FAIL" if c in fails else "PASS") for c in ECOM}
    return {"site_type": "ecommerce", "checks": checks, "applicable": len(checks),
            "score": len(checks) - len(fails), "not_found": 0, "details": details or {}}


def crash_smoke():
    return smoke(fails=["S4"], details={"S4": {
        "clicked": 4, "page_errors": [],
        "err": "TypeError: Cannot read properties of undefined (reading 'toFixed')"}})


# --------------------------------------------------------------------------- #
# localization (code) + replacement (model) + guards
# --------------------------------------------------------------------------- #
def test_plan_patches_localizes_the_tofixed_line(tmp_path):
    from tests.test_stage9b import make_project
    project = make_project(tmp_path / "p")
    specs = repair_mod.plan_patches(None, crash_smoke(), project)
    assert len(specs) == 1
    s = specs[0]
    assert s["file"] == "src/CartPanel.jsx" and s["start"] == s["end"] == 3
    assert "toFixed" in s["original"] and "toFixed" in s["problem"]
    assert ">   3: " in s["context"]              # the span is marked in the context


def test_plan_patches_localizes_the_css_rule(tmp_path):
    from tests.test_stage9b import make_project
    project = make_project(tmp_path / "p")
    s = smoke(fails=["S3"], details={"S3": {
        "viewports": {375: {"sw": 900, "iw": 375}},
        "offenders": [{"tag": "section", "id": "", "cls": "hero", "right": 900, "width": 900,
                       "viewport": 375}]}})
    specs = repair_mod.plan_patches(None, s, project)
    assert specs and specs[0]["file"] == "src/index.css"
    assert ".hero" in specs[0]["original"] and "900px" in specs[0]["original"]


def test_plan_patches_localizes_a_price_line(tmp_path):
    from tests.test_stage9b import make_project
    project = make_project(tmp_path / "p")
    specs = repair_mod.plan_patches(None, smoke(fails=["S5"]), project)
    assert specs and specs[0]["file"] in ("src/CartPanel.jsx", "src/ProductCard.jsx")


def test_plan_patches_caps_at_three(tmp_path):
    from tests.test_stage9b import make_project
    project = make_project(tmp_path / "p")
    s = smoke(fails=["S3", "S4", "S5", "E-c"], details={"S3": {
        "offenders": [{"tag": "div", "id": "", "cls": "hero", "right": 900, "width": 900,
                       "viewport": 375}]},
        "S4": {"err": "reading 'toFixed'", "page_errors": []}})
    assert len(repair_mod.plan_patches(None, s, project)) <= 3


def test_apply_patch_accepts_and_writes(tb):
    box, sb, _ = tb
    box.apply_file("src/CartPanel.jsx", "a\nconst x = p.price.toFixed(2)\nc\n")
    out = box.apply_patch("src/CartPanel.jsx", 2, 2, "const x = p.price.toFixed(2)",
                          "const x = (p.price || 0).toFixed(2)")
    assert out.ok
    assert "(p.price || 0).toFixed(2)" in (sb.project_dir / "src" / "CartPanel.jsx").read_text()


def test_apply_patch_refuses_no_op(tb):
    box, sb, _ = tb
    box.apply_file("src/a.js", "const a = 1;\nconst b = 2;\n")
    out = box.apply_patch("src/a.js", 2, 2, "const b = 2;", "const b = 2;")
    assert not out.ok and out.reason_code == "identical_replacement"


def test_apply_patch_refuses_syntax_error(tb):
    box, sb, _ = tb
    box.apply_file("src/data.json", "{\n  \"a\": 1\n}\n")
    out = box.apply_patch("src/data.json", 2, 2, '  "a": 1', '  "a": }')
    assert not out.ok and out.reason_code == "syntax_error"


def test_apply_patch_refuses_out_of_bounds_and_protected(tb):
    box, sb, _ = tb
    box.apply_file("src/a.js", "const a = 1;\n")
    assert box.apply_patch("src/a.js", 9, 9, "x", "y").reason_code == "bad_args"
    assert box.apply_patch("src/main.jsx", 1, 1, "x", "y").reason_code == "protected_file"


def test_apply_patch_refuses_stale_original(tb):
    box, sb, _ = tb
    box.apply_file("src/a.js", "const a = 1;\nconst b = 2;\n")
    out = box.apply_patch("src/a.js", 1, 1, "const WRONG = 1;", "const a = 2;")
    assert not out.ok and out.reason_code == "no_exact_match"


def test_extract_replacement():
    assert repair_mod.extract_replacement("```jsx\nconst a = 2\n```") == "const a = 2"
    assert repair_mod.extract_replacement("```\nlet b = 3;\n```\n") == "let b = 3;"
    assert repair_mod.extract_replacement("no fence here") == "no fence here"


# --------------------------------------------------------------------------- #
# end-to-end: one patch call per problem, distinct seed, guarded substitution
# --------------------------------------------------------------------------- #
def test_line_patch_round_end_to_end(fake_env, run_opts):
    fake_env["state"]["smoke_results"] = [crash_smoke(), smoke()]
    opts, model = run_opts(arm="A3", trial=1, responses=[PLAN_JSON, GEN, PATCH_OK],
                           generation_mode="oneshot",
                           config_overrides={"repair_mode": "line_patch"})
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS" and rec["repair_mode"] == "line_patch"
    assert rec["repair_rounds"] == 1
    evs = events_of(opts)
    req = [e for e in evs if e["type"] == "patch_request"]
    res = [e for e in evs if e["type"] == "patch_result"]
    assert len(req) == 1 and len(res) == 1 and res[0]["accepted"] is True
    assert req[0]["file"] == "src/CartPanel.jsx" and req[0]["start"] == 3
    assert "(p.price" not in req[0]["original"] and "(i.price || 0)" in res[0]["replacement"]
    # one patch = one small model call with its own seed
    patch_calls = [e for e in evs if e["type"] == "model_call_start" and e["stage"] == "repair"]
    assert patch_calls and patch_calls[0]["seed"] == 1 + 1000 * 1 + 1
    # no whole-file repair happened during the repair phase
    assert not any(e["type"] == "apply_result" and e.get("stage") == "repair" for e in evs)


def test_line_patch_no_op_is_refused_and_flagged(fake_env, run_opts):
    fake_env["state"]["smoke_results"] = [crash_smoke(), crash_smoke()]
    opts, model = run_opts(arm="A3", trial=1, responses=[PLAN_JSON, GEN, PATCH_NOOP, PATCH_OK],
                           generation_mode="oneshot",
                           config_overrides={"repair_mode": "line_patch"})
    arms_mod.run_arm(opts)
    evs = events_of(opts)
    res = [e for e in evs if e["type"] == "patch_result"]
    assert res[0]["accepted"] is False and res[0]["reason_code"] == "identical_replacement"
    assert any(e["type"] == "guard_refusal" and e["reason_code"] == "identical_replacement"
               for e in evs)
    assert any(e["type"] == "repair_no_change" and e["round"] == 1 for e in evs)


def test_line_patch_trace_completeness(fake_env, run_opts):
    from daedalus_agent import config as cfg
    fake_env["state"]["smoke_results"] = [crash_smoke(), smoke()]
    opts, model = run_opts(arm="A3m", trial=1, responses=[PLAN_JSON, GEN, PATCH_OK],
                           generation_mode="oneshot",
                           config_overrides={"repair_mode": "line_patch"})
    arms_mod.run_arm(opts)
    events = read_events(run_dir_of(opts) / "trace.jsonl")
    schema = json.loads((cfg.SCHEMAS_DIR / "trace_event.schema.json").read_text())
    for e in events:
        validate_event(e, schema)
    assert {"patch_request", "patch_result"} <= {e["type"] for e in events}
    assert [e["seq"] for e in events] == list(range(1, len(events) + 1))
    # patch_result carries the before/after text
    pr = [e for e in events if e["type"] == "patch_result"][0]
    assert pr["original"] and pr["replacement"]


def test_line_patch_is_off_by_default(fake_env, run_opts):
    from daedalus_agent import config as cfg
    assert cfg.load_config()["repair_mode"] == "file_rewrite"
    fake_env["state"]["smoke_results"] = [crash_smoke(), smoke()]
    opts, model = run_opts(arm="A3", trial=1, responses=[PLAN_JSON, GEN, PATCH_OK],
                           generation_mode="oneshot")   # no override -> file_rewrite
    rec = arms_mod.run_arm(opts)
    assert rec["repair_mode"] == "file_rewrite"
    assert not any(e["type"] == "patch_request" for e in events_of(opts))
