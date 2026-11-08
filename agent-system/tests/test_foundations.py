import json
from pathlib import Path

import pytest

from daedalus_agent import config as cfg
from daedalus_agent import sandbox as sandbox_mod
from daedalus_agent.ollama_client import OllamaClient, VersionDriftError
from daedalus_agent import trace as trace_mod
from daedalus_agent.trace import Tracer, read_events
from daedalus_agent import results as results_mod
from daedalus_agent.results import WriteOnceError, write_text_once
from daedalus_agent import router as router_mod


# --------------------------------------------------------------------------- #
# tracer
# --------------------------------------------------------------------------- #
def test_tracer_monotonic_seq_flush_and_schema(tmp_path):
    schema = json.loads((cfg.SCHEMAS_DIR / "trace_event.schema.json").read_text())
    t = Tracer(tmp_path, "run-1", "A3", "dev-ecom-V1", 1, echo=False)
    t.event("run_start", model="qwen2.5-coder:7b", mechanics_only=False)
    t.event("stage_start", agent="coder", context_id="ctx-code", stage="code")
    t.event("model_call_start", agent="coder", context_id="ctx-code", stage="code", call_id="0001")
    t.event("run_end", status="PASS")
    t.close()

    events = read_events(tmp_path / "trace.jsonl")
    seqs = [e["seq"] for e in events]
    assert seqs == sorted(seqs) and seqs == list(range(1, len(seqs) + 1))
    for e in events:
        trace_mod.validate_event(e, schema)
    # run.log mirrored one line per event
    log_lines = (tmp_path / "run.log").read_text().strip().splitlines()
    assert len(log_lines) == len(events)


def test_tracer_flushes_after_every_event(tmp_path):
    t = Tracer(tmp_path, "r", "A1", "t", 1, echo=False)
    t.event("run_start", model="m")
    # no close() yet -- the line must already be on disk
    assert len((tmp_path / "trace.jsonl").read_text().strip().splitlines()) == 1
    t.close()


def test_tracer_rejects_unknown_type_and_agent(tmp_path):
    t = Tracer(tmp_path, "r", "A1", "t", 1, echo=False)
    with pytest.raises(ValueError):
        t.event("not_a_type")
    with pytest.raises(ValueError):
        t.event("note", agent="not_an_agent")
    t.close()


# --------------------------------------------------------------------------- #
# write-once
# --------------------------------------------------------------------------- #
def test_write_once_guard(tmp_path):
    p = tmp_path / "trial.json"
    write_text_once(p, "one")
    with pytest.raises(WriteOnceError):
        write_text_once(p, "two")
    assert p.read_text() == "one"


def test_results_trial_dir(tmp_path):
    d = results_mod.trial_dir(tmp_path, "A3", "dev-ecom-V1", 2)
    assert d == tmp_path / "A3" / "dev-ecom-V1" / "trial-2"


# --------------------------------------------------------------------------- #
# version guard
# --------------------------------------------------------------------------- #
class _FakeResp:
    def __init__(self, version):
        self._v = version
    def raise_for_status(self):
        pass
    def json(self):
        return {"version": self._v}


def test_version_guard_ok_and_drift(monkeypatch):
    from daedalus_agent import ollama_client
    monkeypatch.setattr(ollama_client.requests, "get",
                        lambda url, timeout=10: _FakeResp("0.40.15"))
    client = OllamaClient("http://localhost:11434")
    assert client.check_version("0.40.15") == "0.40.15"

    monkeypatch.setattr(ollama_client.requests, "get",
                        lambda url, timeout=10: _FakeResp("0.40.16"))
    with pytest.raises(VersionDriftError):
        client.check_version("0.40.15")


# --------------------------------------------------------------------------- #
# sandbox
# --------------------------------------------------------------------------- #
def test_sandbox_create_snapshot_rollback(tmp_path, fake_env):
    project = tmp_path / "proj"
    sb = sandbox_mod.Sandbox(project, fake_env["template"], run_install=False)
    sb.create()
    names = {f["path"] for f in sb.list_src()}
    assert "src/App.jsx" in names

    rec = sb.snapshot()
    assert rec["tree_hash"] == sb.src_tree_hash()

    (project / "src" / "App.jsx").write_text("export default () => 42\n")
    (project / "src" / "New.jsx").write_text("export default null\n")
    assert sb.src_tree_hash() != rec["tree_hash"]

    sb.rollback()
    assert (project / "src" / "App.jsx").read_text().startswith("export default function App")
    assert not (project / "src" / "New.jsx").exists()


def test_sandbox_rollback_without_snapshot_returns_none(tmp_path, fake_env):
    sb = sandbox_mod.Sandbox(tmp_path / "p", fake_env["template"], run_install=False)
    sb.create()
    assert sb.rollback() is None


# --------------------------------------------------------------------------- #
# palette parser
# --------------------------------------------------------------------------- #
def test_palette_parser():
    palettes = cfg.load_palettes()
    assert set(palettes) == set(cfg.PALETTE_NAMES)
    for name, decls in palettes.items():
        assert "--primary" in decls
        assert decls["--primary"].startswith("#")


def test_palette_parser_rejects_unknown_name():
    text = "```palette\nnot-a-real-palette: --accent: #fff;\n```"
    with pytest.raises(ValueError):
        cfg.parse_palettes(text)


def test_palette_parser_rejects_missing_block():
    with pytest.raises(ValueError):
        cfg.parse_palettes("no palette block here")


def test_palette_css_roundtrip():
    css = cfg.palette_css("calm-indigo")
    assert "--primary:" in css and css.rstrip().endswith(";")


# --------------------------------------------------------------------------- #
# router
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("text,expected", [
    ("Make an e-commerce storefront with a cart", "site-ecommerce"),
    ("Make a personal portfolio with projects", "site-portfolio"),
    ("A landing page for a SaaS launch", "site-landing"),
    ("An admin dashboard with analytics", "site-dashboard"),
    ("Write a blog with articles", "site-generic"),
    ("Please build something nice", "site-generic"),
])
def test_router_site_playbook(text, expected):
    assert router_mod.route(text)["site_playbook"] == expected


def test_router_always_adds_design_and_behaviour():
    r = router_mod.route("Make an e-commerce storefront with a cart")
    for d in cfg.load_site_types()["design_playbooks"]:
        assert d in r["playbooks"]
    assert "behaviour-state" in r["playbooks"]
    # first in the list is the site playbook
    assert r["playbooks"][0] == "site-ecommerce"


# --------------------------------------------------------------------------- #
# plan schema
# --------------------------------------------------------------------------- #
def _valid_plan():
    return {
        "site_type": "ecommerce", "title": "Coffee Shop",
        "must_have": ["8 products", "add to cart", "cart panel"],
        "sections": [{"id": "hero", "purpose": "headline"}],
        "components": [{"name": "Card", "file": "src/Card.jsx", "purpose": "product"}],
        "data": [{"name": "products", "fields": ["name", "price"], "example_count": 8}],
        "interactions": ["add to cart"], "state": ["cart"],
        "playbooks": ["site-ecommerce", "design-layout"],
        "palette": "warm-coffee",
        "files": [{"path": "src/data.js", "purpose": "data"},
                  {"path": "src/App.jsx", "purpose": "app"}],
    }


def test_plan_schema_valid():
    import jsonschema
    schema = json.loads((cfg.SCHEMAS_DIR / "plan.schema.json").read_text())
    jsonschema.validate(_valid_plan(), schema)


def test_plan_schema_missing_app_jsx_fails():
    import jsonschema
    schema = json.loads((cfg.SCHEMAS_DIR / "plan.schema.json").read_text())
    plan = _valid_plan()
    plan["files"] = [{"path": "src/data.js", "purpose": "data"}]
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(plan, schema)


def test_plan_schema_requires_must_have():
    import jsonschema
    schema = json.loads((cfg.SCHEMAS_DIR / "plan.schema.json").read_text())
    plan = _valid_plan()
    del plan["must_have"]
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(plan, schema)


def test_plan_schema_extra_property_fails():
    import jsonschema
    schema = json.loads((cfg.SCHEMAS_DIR / "plan.schema.json").read_text())
    plan = _valid_plan()
    plan["surprise"] = 1
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(plan, schema)


def test_tasks_hashes_match_prompts():
    # V1-V3 must reuse the exact stored prompt text (hash check in load_task)
    for tid in ("dev-ecom-V1", "dev-ecom-V2", "dev-ecom-V3",
                "test-ecom-V4", "test-ecom-V5"):
        cfg.load_task(tid)


def test_require_final_blocks_test_tasks():
    with pytest.raises(ValueError):
        cfg.require_final_for([cfg.load_task("test-ecom-V4")], final=False)
    cfg.require_final_for([cfg.load_task("test-ecom-V4")], final=True)
