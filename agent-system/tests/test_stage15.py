"""Stage 15: the K2 pack, the two new dev tasks, and the smoke_crud checker.

The browser fixture test is the only slow one here (it is the checker's own validation, which must
pass before any model run).
"""

import json
import sys

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import config as cfg
from daedalus_agent import router as router_mod
from daedalus_agent.trace import read_events
from tests.test_integration_fake import FENCED

sys.path.insert(0, str(cfg.EVALUATION_AGENT_DIR))

K2_EXPECTED = ["R-assets.md", "R-imports.md", "R-state.md", "R-safety.md", "R-layout-format.md"]
NEW_TASKS = ["dev-tasks-1", "dev-lms-1"]


# --------------------------------------------------------------------------- #
# the K2 pack
# --------------------------------------------------------------------------- #
def test_the_five_k2_rule_files_exist_and_have_no_placeholder():
    assert list(cfg.K2_RULE_FILES) == K2_EXPECTED
    for name in K2_EXPECTED:
        p = cfg.PLAYBOOKS_K2_DIR / name
        assert p.is_file(), f"missing {p}"
        text = p.read_text()
        assert text.strip()
        assert "[[" not in text and "]]" not in text, f"{name} still has a placeholder"


def test_the_two_placeholders_were_filled_from_the_right_sources():
    imports = (cfg.PLAYBOOKS_K2_DIR / "R-imports.md").read_text()
    assert "react, react-dom" in imports
    assert "// filepath: src/App.jsx" in (cfg.PLAYBOOKS_K2_DIR / "R-layout-format.md").read_text()


def test_k2_is_shorter_than_k1_and_both_are_composed_the_same_way():
    k1, k2 = arms_mod.k1_rulebook_block(), arms_mod.k2_rulebook_block()
    assert len(k2) < len(k1)
    assert k1.startswith("KNOWLEDGE PACK") and k2.startswith("KNOWLEDGE PACK")
    assert len([l for l in k2.splitlines() if l.startswith("### ")]) == 5
    # the K1 pack must be unchanged by the Stage 15 refactor
    assert len(k1) == 7563


def test_k2_is_registered_on_the_baseline_path():
    assert "K2" in arms_mod.ARMS and "K2" in arms_mod.BASELINE_ARMS
    assert "K2" not in arms_mod.ECOMMERCE_ONLY_ARMS


def test_k2_prompt_is_a1_plus_exactly_the_pack(fake_env, run_opts):
    a1, _ = run_opts(arm="A1", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(a1)
    k2, _m = run_opts(arm="K2", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(k2)

    def system_of(root, arm):
        dumps = sorted((root / arm / "dev-ecom-V1" / "trial-1" / "calls").glob("*.json"))
        msgs = json.loads(dumps[0].read_text())["messages"]
        assert msgs[0]["role"] == "system"
        return msgs[0]["content"]

    assert system_of(k2.runs_root, "K2") == (system_of(a1.runs_root, "A1")
                                             + "\n\n" + arms_mod.k2_rulebook_block())


@pytest.mark.parametrize("arm", ["A1", "B", "D", "A2", "K1"])
def test_the_k2_pack_is_never_injected_for_other_arms(fake_env, run_opts, arm):
    opts, model = run_opts(arm=arm, task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(opts)
    for call in model.sent:
        text = "\n".join(m["content"] for m in call)
        assert "### R-layout-format" not in text, f"{arm} received the K2 pack"
        assert "KNOWLEDGE PACK — follow every rule below" not in text or arm == "K1"


def test_k2_records_the_pack_hashes_and_the_injection(fake_env, run_opts):
    opts, _ = run_opts(arm="K2", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(opts)
    events = read_events(opts.runs_root / "K2" / "dev-ecom-V1" / "trial-1" / "trace.jsonl")
    start = [e for e in events if e["type"] == "run_start"][0]
    assert sorted(start["config_hashes"]["playbooks_k2"]) == sorted(K2_EXPECTED)
    inject = [e for e in events if e["type"] == "playbook_inject"]
    assert inject and sorted(inject[-1]["names"]) == sorted(f"K2:{n[:-3]}" for n in K2_EXPECTED)


# --------------------------------------------------------------------------- #
# the two new dev tasks
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("task_id", NEW_TASKS)
def test_the_new_tasks_exist_and_are_not_final(task_id):
    t = cfg.load_task(task_id)
    assert t["set"] == "dev"
    assert t.get("status") in (None, ""), "a new dev task must not be marked FINAL"
    assert cfg.sha256_text(t["prompt"]) == t["prompt_sha256"]
    assert {"S1", "S2", "S3", "S4", "S5", "C1", "C2", "C3", "C4", "C5"} <= set(t["checks"])


@pytest.mark.parametrize("task_id,site_type", [("dev-tasks-1", "tasks"), ("dev-lms-1", "lms")])
def test_the_new_tasks_fall_back_to_site_generic(task_id, site_type):
    t = cfg.load_task(task_id)
    assert t["site_type"] == site_type            # only metadata; the router decides
    r = router_mod.route(t["prompt"])
    assert r["site_type"] == "other" and r["site_playbook"] == "site-generic"
    assert r["matched_keywords"] == [], "these tasks must not match any keyword"
    assert r["playbooks"] == ["site-generic", "design-layout", "design-typography",
                              "design-responsive", "design-colour", "behaviour-state"]
    assert router_mod.selected_has_placeholder(r["playbooks"]) == (False, [])


def test_the_router_config_was_not_changed_for_the_new_tasks():
    """The fallback is exercised as-is: no keyword was added for 'task' or 'course'."""
    st = cfg.load_site_types()
    for name, spec in st["types"].items():
        for kw in spec["keywords"]:
            assert kw not in ("task", "tasks", "course", "courses", "lms", "portal")


# --------------------------------------------------------------------------- #
# the smoke_crud checker
# --------------------------------------------------------------------------- #
def test_kind_for_picks_the_flavour_from_the_task_id():
    import smoke_crud
    assert smoke_crud.kind_for("dev-tasks-1") == "tasks"
    assert smoke_crud.kind_for("dev-lms-1") == "lms"
    assert smoke_crud.kind_for("dev-ecom-V1") is None
    assert smoke_crud.kind_for(None, "other") is None
    assert smoke_crud.CHECKS == ["C1", "C2", "C3", "C4", "C5"]


@pytest.mark.parametrize("site_type,task_id,broken", [
    ("tasks", "dev-tasks-1", "bad-remove"),
    ("lms", "dev-lms-1", "bad-remove"),
])
def test_fixtures_good_passes_and_broken_fails_the_matching_check(site_type, task_id, broken):
    """The checker's own validation: this must hold before any model run."""
    smoke_v2 = pytest.importorskip("smoke_v2")
    import smoke_crud
    fixtures = cfg.EVALUATION_AGENT_DIR / "smoke_fixtures"
    ids = list(smoke_crud.CHECKS)

    good = smoke_v2.run_smoke(fixtures / site_type / "good", site_type=site_type,
                              check_ids=ids, timeout_ms=5000, task_id=task_id)
    assert good["checks"] == {c: "PASS" for c in ids}, good["checks"]
    assert good["score"] == good["applicable"] == len(ids)

    bad = smoke_v2.run_smoke(fixtures / site_type / broken, site_type=site_type,
                             check_ids=ids, timeout_ms=5000, task_id=task_id)
    assert bad["checks"].get("C2") == "FAIL", bad["checks"]
    assert [c for c, v in bad["checks"].items() if v != "PASS"] == ["C2"], bad["checks"]


def test_crud_not_found_is_excluded_from_the_applicable_count():
    """A CRUD check that cannot find its element is neither a pass nor part of the denominator.

    Stage 16 threaded a version through this rule; the rule itself is unchanged, and it now uses
    whichever checker (v1 or v2) the run selected.
    """
    src = (cfg.EVALUATION_AGENT_DIR / "smoke_v2.py").read_text()
    assert "crud_checks = crud_module(crud_version).CHECKS" in src
    assert "not (c in crud_checks and results.get(c) == NF)" in src


def test_smoke_v2_imports_the_crud_template_on_the_harness_path():
    """Regression: the harness imports `evaluation_agent.smoke_v2`, where a bare `import
    smoke_crud` fails. That silently disabled the measurement smoke for every K2 run."""
    import importlib
    import evaluation_agent  # noqa: F401  (the package the harness uses)
    mod = importlib.import_module("evaluation_agent.smoke_v2")
    assert hasattr(mod, "smoke_crud"), "smoke_v2 lost its CRUD template on the package import path"
    assert mod.smoke_crud.CHECKS == ["C1", "C2", "C3", "C4", "C5"]
