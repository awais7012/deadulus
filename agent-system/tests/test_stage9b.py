"""Stage 9b: evidence-based repair file selection, specific reports, seed per round,
no-repeated-answer handling."""

import json
from pathlib import Path

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import checks as checks_mod
from daedalus_agent import repair as repair_mod
from daedalus_agent.trace import read_events, validate_event
from tests.test_integration_fake import PLAN_JSON, run_dir_of, events_of

ECOM = ["S1", "S2", "S3", "S4", "S5", "E-a", "E-b", "E-c"]


def smoke(fails=(), details=None):
    checks = {c: ("FAIL" if c in fails else "PASS") for c in ECOM}
    return {"site_type": "ecommerce", "checks": checks, "applicable": len(checks),
            "score": len(checks) - len(fails), "not_found": 0, "details": details or {}}


# --------------------------------------------------------------------------- #
# a fixture project where the defect is in CartPanel.jsx / ProductCard.jsx
# --------------------------------------------------------------------------- #
def make_project(root: Path) -> Path:
    src = root / "src"
    src.mkdir(parents=True, exist_ok=True)
    (src / "App.jsx").write_text(
        "import CartPanel from './CartPanel'\n"
        "import ProductCard from './ProductCard'\n"
        "import { products } from './data'\n"
        "export default function App(){ return <main><CartPanel/><ProductCard/></main> }\n")
    (src / "CartPanel.jsx").write_text(
        "export default function CartPanel({ items }) {\n"
        "  return <div className=\"cart-drawer\">\n"
        "    {items.map(i => <span key={i.id}>{i.price.toFixed(2)}</span>)}\n"
        "  </div>\n"
        "}\n")
    (src / "ProductCard.jsx").write_text(
        "export default function ProductCard({ product }) {\n"
        "  return <div className=\"product-card\">${product.price.toFixed(2)}</div>\n"
        "}\n")
    (src / "data.js").write_text(
        "export const products = [{ id: 1, name: 'A', price: 9.5 }]\n")
    (src / "index.css").write_text(
        ".cart-drawer { width: 420px; }\n.hero { width: 900px; }\n")
    return root


# --------------------------------------------------------------------------- #
# 1a. runtime identifiers -> the files that throw
# --------------------------------------------------------------------------- #
def test_s4_reading_toFixed_selects_the_throwing_files(tmp_path):
    project = make_project(tmp_path / "p")
    s = smoke(fails=["S4"], details={
        "S4": {"clicked": 3, "page_errors": [],
               "err": "TypeError: Cannot read properties of undefined (reading 'toFixed')"}})
    files = repair_mod.select_repair_files(None, s, project)
    paths = [f["path"] for f in files]
    assert "src/CartPanel.jsx" in paths and "src/ProductCard.jsx" in paths
    assert "src/App.jsx" not in paths            # App.jsx has no toFixed
    assert all("toFixed" in f["reason"] for f in files)


def test_s1_not_defined_selects_the_file_that_uses_it(tmp_path):
    project = make_project(tmp_path / "p")
    (project / "src" / "Nav.jsx").write_text(
        "export default function Nav(){ return <nav>{missingHelper()}</nav> }\n")
    s = smoke(fails=["S1"], details={
        "S1": {"console": ["ReferenceError: missingHelper is not defined"],
               "page": [], "failed": []}})
    paths = [f["path"] for f in repair_mod.select_repair_files(None, s, project)]
    assert paths[0] == "src/Nav.jsx"


# --------------------------------------------------------------------------- #
# 1b. S3 offending elements -> their classes' files + index.css
# --------------------------------------------------------------------------- #
def test_s3_offenders_select_files_with_that_class_plus_index_css(tmp_path):
    project = make_project(tmp_path / "p")
    (project / "src" / "Hero.jsx").write_text(
        "export default function Hero(){ return <section className=\"hero\">hi</section> }\n")
    s = smoke(fails=["S3"], details={"S3": {"viewports": {375: {"sw": 900, "iw": 375}},
                                            "offenders": [
                                                {"tag": "section", "id": "", "cls": "hero",
                                                 "right": 900, "width": 900, "viewport": 375}]}})
    files = repair_mod.select_repair_files(None, s, project)
    paths = [f["path"] for f in files]
    assert "src/Hero.jsx" in paths
    assert "src/index.css" in paths
    assert any("S3 overflow element uses 'hero'" in f["reason"] for f in files)


# --------------------------------------------------------------------------- #
# 1c. price formatting -> S5 / E-c
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("cid", ["S5", "E-c"])
def test_price_checks_select_price_formatting_files(tmp_path, cid):
    project = make_project(tmp_path / "p")
    details = {"S5": {"snippets": [{"word": "NaN", "text": "$NaN"}], "words": ["NaN"]},
               "E-c": {"currency": False, "two_decimals": False, "sample": ["9.5"]}}
    paths = [f["path"] for f in repair_mod.select_repair_files(
        None, smoke(fails=[cid], details=details), project)]
    # the files that actually format money rank first (they contain toFixed)
    assert paths[0] == "src/CartPanel.jsx" and "src/ProductCard.jsx" in paths


# --------------------------------------------------------------------------- #
# 1d. fallback: App.jsx imports, largest first; and the cap
# --------------------------------------------------------------------------- #
def test_fallback_selects_app_imports_largest_first(tmp_path):
    project = make_project(tmp_path / "p")
    oc = checks_mod.CheckOutcome(ok=False, stage="build", build_ok=False,
                                 errors=["boom with no file name"])
    files = repair_mod.select_repair_files(oc, None, project)
    paths = [f["path"] for f in files]
    # CartPanel (larger) before ProductCard; App.jsx import order is not required
    assert paths[:2] == ["src/CartPanel.jsx", "src/ProductCard.jsx"]
    assert all("imported by App.jsx" in f["reason"] for f in files[:2])
    assert len(files) <= 3


def test_cap_limits_files_and_lines(tmp_path):
    project = make_project(tmp_path / "p")
    # three large files all containing toFixed (500 lines each)
    big = "".join(f"const v{i} = x.toFixed(2)\n" for i in range(500))
    for name in ("A.jsx", "B.jsx", "C.jsx"):
        (project / "src" / name).write_text(big)
    s = smoke(fails=["S4"], details={"S4": {"err": "reading 'toFixed'", "page_errors": []}})
    files = repair_mod.select_repair_files(None, s, project)
    assert len(files) <= 3
    total = sum(len(f["text"].splitlines()) for f in files)
    assert total <= 405                       # 400 + the truncation marker line
    assert any(f["truncated"] for f in files)
    assert any("truncated" in f["reason"] for f in files)


# --------------------------------------------------------------------------- #
# 2. specific reports
# --------------------------------------------------------------------------- #
def test_s3_report_names_the_element_and_widths():
    s = smoke(fails=["S3"], details={"S3": {
        "viewports": {375: {"sw": 900, "iw": 375}},
        "offenders": [{"tag": "section", "id": "", "cls": "hero", "right": 900,
                       "width": 900, "viewport": 375}]}})
    rep = checks_mod.smoke_problem_report(s)
    assert "At 375 px wide the page scrolls sideways:" in rep
    assert "section.hero is 900 px wide (right edge 900 px) at a 375 px viewport" in rep
    assert "max-width:100%" in rep


def test_s5_report_quotes_the_offending_text():
    s = smoke(fails=["S5"], details={"S5": {
        "snippets": [{"word": "NaN", "text": "Total: $NaN"}], "words": ["NaN"]}})
    rep = checks_mod.smoke_problem_report(s)
    assert 'the visible text shows NaN in: "Total: $NaN"' in rep


def test_e_c_report_includes_the_numbers_seen():
    s = smoke(fails=["E-c"], details={"E-c": {"currency": False, "two_decimals": False,
                                              "sample": ["9.5", "12"]}})
    rep = checks_mod.smoke_problem_report(s)
    assert "numbers on the page: 9.5, 12" in rep


def test_s1_report_quotes_the_full_message():
    s = smoke(fails=["S1"], details={"S1": {"console": [
        "TypeError: Cannot read properties of undefined (reading 'toFixed')"],
        "page": [], "failed": []}})
    rep = checks_mod.smoke_problem_report(s)
    assert "reading 'toFixed'" in rep


def test_build_error_excerpt_picks_the_real_error():
    out = ("\n> vite build\n\nvite v8.3.5 building client environment for production...\n"
           "transforming...\n\u2713 16 modules transformed.\n"
           "error during build:\nCould not resolve './ProductGrid' from src/App.jsx\n")
    text = checks_mod.build_error_excerpt(out)
    assert "Could not resolve './ProductGrid'" in text
    assert "vite v8.3.5" not in text


# --------------------------------------------------------------------------- #
# 3. seed per repair round + no-change handling
# --------------------------------------------------------------------------- #
GEN = ("```jsx\n// filepath: src/App.jsx\n"
       "export default function App(){ return <main/> }\n```")
SAME = ("```jsx\n// filepath: src/App.jsx\n"
        "export default function App(){ return <main/> }\n```")
FIX = ("```jsx\n// filepath: src/App.jsx\n"
       "export default function App(){ return <main><b>fixed</b></main> }\n```")


def test_repair_round_uses_a_distinct_seed(fake_env, run_opts):
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3", trial=1, responses=[PLAN_JSON, GEN, FIX],
                           generation_mode="oneshot")
    arms_mod.run_arm(opts)
    evs = events_of(opts)
    gen = [e for e in evs if e["type"] == "model_call_start" and e["stage"] == "code"]
    rep = [e for e in evs if e["type"] == "model_call_start" and e["stage"] == "repair"]
    assert gen[0]["seed"] == 1                 # generation keeps the trial seed
    assert rep and rep[0]["seed"] == 1 + 1000 * 1
    # the request artifact records the same seed
    req = json.loads(sorted((run_dir_of(opts) / "calls").glob("*repair-round-1-request.json"))[0]
                     .read_text())
    assert req["options"]["seed"] == 1001


def test_no_change_answer_is_flagged_and_prefixed_next_round(fake_env, run_opts):
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3", trial=1, responses=[PLAN_JSON, GEN, SAME, FIX],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    assert rec["repair_rounds"] == 2
    evs = events_of(opts)
    nc = [e for e in evs if e["type"] == "repair_no_change"]
    assert nc and nc[0]["round"] == 1
    ends = [e for e in evs if e["type"] == "repair_round_end"]
    assert ends[0]["changed"] is False and ends[1]["changed"] is True
    req = json.loads(sorted((run_dir_of(opts) / "calls").glob("*repair-round-2-request.json"))[0]
                     .read_text())
    user_msgs = [m["content"] for m in req["messages"] if m["role"] == "user"]
    assert user_msgs[-1].startswith(repair_mod.NO_CHANGE_NOTE)


def test_repair_files_selected_event_logs_reasons(fake_env, run_opts):
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3", trial=1, responses=[PLAN_JSON, GEN, FIX],
                           generation_mode="oneshot")
    arms_mod.run_arm(opts)
    evs = events_of(opts)
    sel = [e for e in evs if e["type"] == "repair_files_selected"]
    assert sel and sel[0]["files"]
    assert all(f.get("reason") for f in sel[0]["files"])


# --------------------------------------------------------------------------- #
# trace completeness for the new events
# --------------------------------------------------------------------------- #
def test_stage9b_trace_completeness(fake_env, run_opts):
    from daedalus_agent import config as cfg
    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3m", trial=1, responses=[PLAN_JSON, GEN, SAME, FIX],
                           generation_mode="oneshot")
    arms_mod.run_arm(opts)
    events = read_events(run_dir_of(opts) / "trace.jsonl")
    schema = json.loads((cfg.SCHEMAS_DIR / "trace_event.schema.json").read_text())
    for e in events:
        validate_event(e, schema)
    types = {e["type"] for e in events}
    assert {"repair_files_selected", "repair_no_change"} <= types
    assert [e["seq"] for e in events] == list(range(1, len(events) + 1))
