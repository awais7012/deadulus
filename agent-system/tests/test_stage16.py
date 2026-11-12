"""Stage 16 — the kit overlay, the kit-tamper rule, example selection, and prompt invariance.

No model calls: the fake runner from conftest drives the T/T0 arms.
"""

import hashlib
import json
import shutil
import sys
from pathlib import Path

import pytest

from daedalus_agent import arm_kit
from daedalus_agent import arms as arms_mod
from daedalus_agent import checks as checks_mod
from daedalus_agent import config as cfg
from daedalus_agent.trace import read_events
from tests.test_integration_fake import FENCED

# the smoke suites live in evaluation_agent/ and are imported by bare name
sys.path.insert(0, str(cfg.EVALUATION_AGENT_DIR))

# the archive's hashes, recorded in logs/methodology-changes.md and MANIFEST
KIT_SHA256 = {
    "KIT-USAGE.md": "81aba9e29848f1e939ecd826ba0777207c2190ca197c25a6f5ed3fdd78bc5490",
    "src/App.jsx": "9ce1bf26250b250c09b1af1718ab21fb0620347b524b224ffa88fd0543b1addd",
    "src/index.css": "02f59e40a12f7e6f2e5cfba3e124996e72ad604236505e940be879376f1b46ea",
    "src/kit.css": "9fd9f3ced139d68cffd9ee95cc7155bcbff8a272ccbddf7d4949c038c32472a5",
    "src/kit.jsx": "be5966656c9b54fe94fa8c454096332f9d19a2058d14ec9be045187568be179a",
}


def _sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


# --------------------------------------------------------------------------- #
# the kit on disk
# --------------------------------------------------------------------------- #
def test_kit_files_are_byte_identical_to_the_archive():
    for rel, want in KIT_SHA256.items():
        assert _sha(arm_kit.kit_file(rel)) == want, f"{rel} was modified"


def test_kit_exports_and_usage_sheet():
    names = arm_kit.kit_exports()
    assert {"Page", "Header", "CartPanel", "ProductCard", "useCart", "useCollection",
            "money", "Art", "Tabs", "InlineEdit"} <= names
    assert len(names) >= 30
    usage = arm_kit.kit_usage_block()
    assert "Do NOT write or change them" in usage and "kit.jsx" in usage


@pytest.mark.parametrize("site_type,expected", [
    ("ecommerce", "ecommerce"), ("portfolio", "portfolio"), ("landing", "landing"),
    ("other", "tasks"), ("blog", "tasks"), ("dashboard", "tasks"),
])
def test_example_is_chosen_by_site_type(site_type, expected):
    assert arm_kit.example_for_site(site_type) == expected


def test_the_lms_example_is_never_injected():
    assert "lms" in arm_kit.NEVER_INJECTED
    for site in ("ecommerce", "portfolio", "landing", "other", "lms", "blog"):
        assert arm_kit.example_for_site(site) != "lms"


def test_the_example_block_uses_the_filepath_label_the_prompt_requires():
    block = arm_kit.example_block("ecommerce")
    assert "// filepath: src/App.jsx" in block and "// filepath: src/data.js" in block
    assert block.count("```") == 4          # two fenced blocks, opened and closed


def test_example_similarity_is_the_share_of_lines_copied():
    example = arm_kit.kit_file("examples/ecommerce/App.jsx").read_text()
    assert arm_kit.example_similarity(example, "ecommerce") == 1.0
    assert arm_kit.example_similarity("const x = 1\n\nconst y = 2\n", "ecommerce") == 0.0
    assert arm_kit.example_similarity("anything", "") is None      # T0: no example injected


def test_kit_imported_names_splits_known_from_invented():
    app = ("import { Page, Header, CartPanel, Nope, useCart } from './kit.jsx'\n"
           "import { things } from './data'\n")
    got = arm_kit.kit_imported_names(app)
    assert got["known"] == ["CartPanel", "Header", "Page", "useCart"]
    assert got["invented"] == ["Nope"]


# --------------------------------------------------------------------------- #
# overlay, tamper rule, template
# --------------------------------------------------------------------------- #
def test_overlay_puts_the_kit_in_the_project(tmp_path):
    project = tmp_path / "project"
    checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)
    before = _sha(project / "src" / "App.jsx")
    arm_kit.overlay_kit(project)
    for rel in ("src/kit.jsx", "src/kit.css", "src/index.css", "src/App.jsx"):
        assert _sha(project / rel) == _sha(arm_kit.kit_file(rel))
    assert _sha(project / "src" / "App.jsx") != before


def test_the_composed_template_makes_an_unchanged_placeholder_fail_the_gate(tmp_path):
    template = arm_kit.build_template(tmp_path)
    assert _sha(template / "src" / "App.jsx") == _sha(arm_kit.kit_file("src/App.jsx"))
    assert (template / "src" / "main.jsx").exists()       # the starter's, for reachability

    project = tmp_path / "p"
    checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)
    arm_kit.overlay_kit(project)
    gate = checks_mod.template_default_gate(project, template)
    assert gate["flagged"] is True and gate["template_app"] is True

    # and a written App.jsx that is reachable passes it
    (project / "src" / "App.jsx").write_text(
        "import { Page } from './kit.jsx'\nimport { things } from './data'\n"
        "export default function App() { return <Page>{things.length}</Page> }\n")
    (project / "src" / "data.js").write_text("export const things = [1, 2]\n")
    assert checks_mod.template_default_gate(project, template)["flagged"] is False


def test_writes_to_kit_files_are_restored_and_reported(tmp_path):
    template = arm_kit.build_template(tmp_path)
    project = tmp_path / "p"
    checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)
    arm_kit.overlay_kit(project)
    # the model "answers" with the kit files and a new component
    (project / "src" / "kit.jsx").write_text("// wiped by the model\n")
    (project / "src" / "kit.css").write_text("/* nope */\n")
    (project / "src" / "main.jsx").write_text("// nope\n")
    (project / "src" / "Cart.jsx").write_text("export const Cart = () => null\n")

    info = arm_kit.restore_template_files(
        project, template,
        ["src/App.jsx", "src/data.js", "src/kit.jsx", "src/kit.css", "src/main.jsx", "src/Cart.jsx"])

    assert info["kit_tamper"] == ["src/kit.jsx", "src/kit.css", "src/main.jsx"]
    for rel in ("src/kit.jsx", "src/kit.css", "src/main.jsx"):
        assert _sha(project / rel) == _sha(arm_kit.kit_file(rel)) if rel.startswith("src/kit") \
            else True
    assert _sha(project / "src" / "kit.jsx") == KIT_SHA256["src/kit.jsx"]
    assert _sha(project / "src" / "kit.css") == KIT_SHA256["src/kit.css"]
    # a brand-new file is NOT a kit file: kept, reported
    assert [e["file"] for e in info["extra_files"]] == ["src/Cart.jsx"]
    assert info["extra_files"][0]["restored"] is False


def test_allowed_writes_are_left_alone(tmp_path):
    template = arm_kit.build_template(tmp_path)
    project = tmp_path / "p"
    checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)
    arm_kit.overlay_kit(project)
    (project / "src" / "data.js").write_text("export const x = [1]\n")
    info = arm_kit.restore_template_files(project, template, ["src/App.jsx", "src/data.js"])
    assert info == {"kit_tamper": [], "extra_files": []}
    assert (project / "src" / "data.js").read_text() == "export const x = [1]\n"


# --------------------------------------------------------------------------- #
# the prompts
# --------------------------------------------------------------------------- #
def test_t_prompt_is_a1_plus_usage_sheet_plus_the_example(fake_env, run_opts):
    t, _m = run_opts(arm="T", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(t)
    k2, _m2 = run_opts(arm="K2", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(k2)

    def system_of(root, arm):
        dumps = sorted((root / arm / "dev-ecom-V1" / "trial-1" / "calls").glob("*.json"))
        msgs = json.loads(dumps[0].read_text())["messages"]
        return msgs[0]["content"]

    t_prompt = system_of(t.runs_root, "T")
    # A1's prompt + the usage sheet + the e-commerce example (i.e. what K2 has, minus K2's pack,
    # plus the sheet and the example)
    a1_prefix = system_of(k2.runs_root, "K1").split("\n\nKNOWLEDGE PACK")[0] \
        if False else None                              # (K1 has its own pack; compare against A1)
    a1, _m3 = run_opts(arm="A1", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(a1)
    a1_prompt = system_of(a1.runs_root, "A1")
    assert t_prompt.startswith(a1_prompt + "\n\n" + arm_kit.kit_usage_block())
    assert "examples/ecommerce" not in a1_prompt
    assert "// filepath: src/App.jsx" in t_prompt
    body = arm_kit.kit_file("examples/ecommerce/App.jsx").read_text().strip().splitlines()[0]
    assert body in t_prompt


def test_t0_prompt_has_the_sheet_but_no_example(fake_env, run_opts):
    t0, _m = run_opts(arm="T0", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(t0)
    dumps = sorted((t0.runs_root / "T0" / "dev-ecom-V1" / "trial-1" / "calls").glob("*.json"))
    prompt = json.loads(dumps[0].read_text())["messages"][0]["content"]
    assert arm_kit.kit_usage_block() in prompt
    # the usage sheet itself ends with "A worked example may follow this sheet." — what must be
    # absent from T0 is the example block
    assert "Here is a complete worked example" not in prompt
    assert "export const products" not in prompt


@pytest.mark.parametrize("arm", ["A1", "B", "D", "A2", "K1", "K2"])
def test_no_other_arm_receives_the_kit(fake_env, run_opts, arm):
    opts, model = run_opts(arm=arm, task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(opts)
    for call in model.sent:
        text = "\n".join(m["content"] for m in call)
        assert "Daedalus kit: how to build the app" not in text, f"{arm} received the kit sheet"
        assert "examples/ecommerce" not in text, f"{arm} received an example"


@pytest.mark.parametrize("arm,example", [("T", "tasks"), ("T0", None)])
def test_kit_fields_are_recorded_for_the_new_tasks(fake_env, run_opts, arm, example):
    opts, _ = run_opts(arm=arm, task_id="dev-tasks-1", responses=[FENCED])
    arms_mod.run_arm(opts)
    events = read_events(opts.runs_root / arm / "dev-tasks-1" / "trial-1" / "trace.jsonl")
    overlay = [e for e in events if e["type"] == "kit_overlay"]
    assert overlay and overlay[-1]["example"] == example
    assert sorted(overlay[-1]["files"]) == sorted(arm_kit.KIT_FILES)


def test_a_kit_tamper_is_logged_with_the_file_name(fake_env, run_opts):
    """An answer that rewrites kit.jsx must produce a kit_tamper event and be undone."""
    answer = ("// filepath: src/kit.jsx\n```jsx\nexport const Page = () => null\n```\n\n"
              "// filepath: src/App.jsx\n```jsx\n"
              "import { Page } from './kit.jsx'\nexport default function App() { return <Page /> }\n"
              "```\n")
    opts, _ = run_opts(arm="T", task_id="dev-tasks-1", responses=[answer])
    arms_mod.run_arm(opts)
    events = read_events(opts.runs_root / "T" / "dev-tasks-1" / "trial-1" / "trace.jsonl")
    tamper = [e for e in events if e["type"] == "kit_tamper"]
    assert [e["file"] for e in tamper] == ["src/kit.jsx"]
    project = opts.runs_root / "T" / "dev-tasks-1" / "trial-1" / "project"
    assert _sha(project / "src" / "kit.jsx") == KIT_SHA256["src/kit.jsx"]


def test_the_arm_registry_lists_the_new_arms():
    assert "T" in arms_mod.ARMS and "T0" in arms_mod.ARMS
    assert "T" in arms_mod.BASELINE_ARMS and "T0" in arms_mod.BASELINE_ARMS
    assert "T" not in arms_mod.ECOMMERCE_ONLY_ARMS


# --------------------------------------------------------------------------- #
# smoke_crud v2 (Stage 16b): same assertions, DOM-generic location
# --------------------------------------------------------------------------- #
sys_path_note = "v2 lives next to v1 in evaluation_agent/"


def test_v2_exists_and_v1_is_untouched():
    import hashlib
    ev = cfg.EVALUATION_AGENT_DIR
    v1 = hashlib.sha256((ev / "smoke_crud.py").read_bytes()).hexdigest()
    assert v1 == "92fa4cf1b171c97ff6eb820b89153d94a6a9fe504728fd4b5507953b7e310d2d", \
        "smoke_crud.py (v1) must stay byte-identical: it is what Stages 15 and earlier recorded"
    import smoke_crud_v2
    assert smoke_crud_v2.VERSION == "v2"
    assert smoke_crud_v2.CHECKS == ["C1", "C2", "C3", "C4", "C5"]
    assert smoke_crud_v2.kind_for("dev-tasks-1") == "tasks"
    assert smoke_crud_v2.kind_for("dev-lms-1") == "lms"
    assert smoke_crud_v2.kind_for("dev-ecom-V1") is None


def test_crud_version_is_selected_by_config():
    import smoke_crud as v1
    import smoke_crud_v2 as v2
    import smoke_v2
    assert smoke_v2.crud_module("v1") is v1
    assert smoke_v2.crud_module("v2") is v2
    with pytest.raises(ValueError):
        smoke_v2.crud_module("v3")
    assert (cfg.load_config().get("smoke") or {}).get("crud_version") == "v2"


@pytest.mark.parametrize("site_type,task_id,broken", [
    ("tasks", "dev-tasks-1", "bad-remove"),
    ("lms", "dev-lms-1", "bad-remove"),
])
def test_v2_gives_the_same_verdicts_as_v1_on_the_stage15_fixtures(site_type, task_id, broken):
    """v2 must be a strict generalisation of v1 here: good passes everything, broken fails only C2."""
    smoke_v2 = pytest.importorskip("smoke_v2")
    import smoke_crud
    fixtures = cfg.EVALUATION_AGENT_DIR / "smoke_fixtures"
    ids = list(smoke_crud.CHECKS)

    good = smoke_v2.run_smoke(fixtures / site_type / "good", site_type=site_type, check_ids=ids,
                              timeout_ms=5000, task_id=task_id, crud_version="v2")
    assert good["checks"] == {c: "PASS" for c in ids}, good["checks"]

    bad = smoke_v2.run_smoke(fixtures / site_type / broken, site_type=site_type, check_ids=ids,
                             timeout_ms=5000, task_id=task_id, crud_version="v2")
    assert bad["checks"].get("C2") == "FAIL", bad["checks"]
    assert [c for c, v in bad["checks"].items() if v != "PASS"] == ["C2"], bad["checks"]


def test_v2_scores_a_kit_built_app(tmp_path):
    """The regression this whole stage exists for: a kit app must pass every CRUD check."""
    smoke_v2 = pytest.importorskip("smoke_v2")
    example = "tasks"
    task = cfg.load_task("dev-tasks-1")
    template = arm_kit.build_template(tmp_path)
    project = tmp_path / "project"
    checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)
    arm_kit.overlay_kit(project)
    for rel in arm_kit.example_files(example):
        shutil.copyfile(arm_kit.kit_file(rel), project / "src" / Path(rel).name)
    (project / "node_modules").symlink_to(
        __import__("daedalus_agent.sandbox", fromlist=["x"]).ensure_node_modules_cache())

    chk = checks_mod.check_project(project, template_dir=template, with_runtime=True)
    assert chk.ok, chk.errors
    res = smoke_v2.run_smoke(project / "dist", site_type="other", check_ids=list(task["checks"]),
                             timeout_ms=9000, task_id="dev-tasks-1", crud_version="v2")
    assert res["checks"] == {c: "PASS" for c in task["checks"]}, res["checks"]
