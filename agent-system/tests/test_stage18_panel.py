"""Stage 18 — the panel arms: wiring, measurement parity, and exploratory isolation.

The freeze requires (freeze task §4, amendment 14 §3):
  1. the four primary arms select through the primary path and nothing else;
  2. `D2_KB_WEB` cannot enter the primary comparison, and when it runs it writes to a separate runs
     root with an explicit label;
  3. the D2 arms are A1 plus an injected prompt — same path, same measurement, no extra call, no fixer.

These tests never call a model: `_single_shot` is monkeypatched where a run would otherwise start.
"""

from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

REPO = Path(__file__).resolve().parents[2]
for _p in (REPO / "agent-system", REPO / "daedalus-knowledge"):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from daedalus_agent import arms as arms_mod      # noqa: E402
from daedalus_agent import config as cfg         # noqa: E402
from daedalus_agent import cli as cli_mod        # noqa: E402


# ---------------------------------------------------------------- registry and selector
def test_panel_registries():
    assert arms_mod.PANEL_PRIMARY_ARMS == ["A1", "D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE"]
    assert arms_mod.D2_EXPLORATORY_ARMS == ["D2_KB_WEB"]
    assert set(arms_mod.D2_ALL_ARMS) == {"D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE",
                                        "D2_KB_WEB"}
    for arm in arms_mod.D2_ALL_ARMS:
        assert arm in arms_mod.ARMS, f"{arm} must be selectable"
        assert arm in arms_mod.BASELINE_ARMS, f"{arm} must get the same smoke measurement as A1"


def test_primary_selector_accepts_the_four_primary_arms():
    assert arms_mod.primary_arms_only(arms_mod.PANEL_PRIMARY_ARMS) == arms_mod.PANEL_PRIMARY_ARMS


def test_primary_selector_rejects_the_exploratory_arm():
    with pytest.raises(arms_mod.RefuseToRun):
        arms_mod.primary_arms_only(["A1", "D2_KB_WEB"])
    with pytest.raises(arms_mod.RefuseToRun):
        arms_mod.primary_arms_only(["D2_KB_WEB"])


def test_is_exploratory():
    assert arms_mod.is_exploratory("D2_KB_WEB") is True
    for arm in arms_mod.PANEL_PRIMARY_ARMS:
        assert arms_mod.is_exploratory(arm) is False


def test_run_arm_refuses_an_exploratory_arm_without_the_flag(tmp_path):
    """The cell-level guard: no run directory may be created for an exploratory arm."""
    task = cfg.load_task("dev-booking-1")
    opts = SimpleNamespace(arm="D2_KB_WEB", task=task, trial=1, runs_root=tmp_path,
                          exploratory=False, echo=False, config=cfg.load_config(),
                          client=object(), allow_placeholders=False, nm_cache=None,
                          run_set=None, backend="ollama", condition=None, repo_root=REPO,
                          npm="npm")
    with pytest.raises(arms_mod.RefuseToRun):
        arms_mod.run_arm(opts)
    assert not (tmp_path / "D2_KB_WEB").exists(), "the refused run must not create a directory"


# ---------------------------------------------------------------- CLI isolation
def test_batch_refuses_the_exploratory_arm_on_the_primary_path(tmp_path, capsys):
    args = SimpleNamespace(arms="A1,D2_KB_WEB", tasks="dev-booking-1", trials="1", final=False,
                           allow_placeholders=False, resume=False, cooldown=None, max_minutes=None,
                           exploratory=False, set="dev", runs_root=str(tmp_path), backend="ollama",
                           model=None, max_usd=None, condition=None, repair_mode=None,
                           unload=True, echo=False)
    rc = cli_mod.cmd_batch(args)
    assert rc == 2, "the primary path must refuse an exploratory arm"
    assert "exploratory" in capsys.readouterr().out.lower()
    assert list(tmp_path.iterdir()) == [], "nothing may be written when the plan is refused"


def test_batch_refuses_a_primary_arm_on_the_exploratory_path(tmp_path, capsys):
    args = SimpleNamespace(arms="D2_KB", tasks="dev-booking-1", trials="1", final=False,
                           allow_placeholders=False, resume=False, cooldown=None, max_minutes=None,
                           exploratory=True, set="dev", runs_root=str(tmp_path), backend="ollama",
                           model=None, max_usd=None, condition=None, repair_mode=None,
                           unload=True, echo=False)
    rc = cli_mod.cmd_batch(args)
    assert rc == 2
    assert "exploratory" in capsys.readouterr().out.lower()
    assert list(tmp_path.iterdir()) == []


def test_exploratory_path_uses_a_separate_runs_root():
    config = cfg.load_config()
    primary = cli_mod._resolve_runs_root(SimpleNamespace(runs_root=None, backend="ollama"), config,
                                         exploratory=False)
    exploratory = cli_mod._resolve_runs_root(SimpleNamespace(runs_root=None, backend="ollama"),
                                             config, exploratory=True)
    assert primary == cfg.RUNS_DIR
    assert exploratory == cfg.RUNS_DIR / "EXPLORATORY"
    assert exploratory != primary, "exploratory runs must not pool with the panel's runs"


def test_an_explicit_runs_root_still_wins_and_keeps_the_exploratory_isolated():
    config = cfg.load_config()
    primary = cli_mod._resolve_runs_root(SimpleNamespace(runs_root="/tmp/panel-v2", backend="ollama"),
                                         config, exploratory=False)
    explo = cli_mod._resolve_runs_root(SimpleNamespace(runs_root="/tmp/panel-v2", backend="ollama"),
                                       config, exploratory=True)
    assert primary == Path("/tmp/panel-v2").resolve()
    assert explo == (Path("/tmp/panel-v2").resolve() / "EXPLORATORY")


# ---------------------------------------------------------------- the arm's prompt
class _FakeTracer:
    def __init__(self):
        self.events = []

    def event(self, name, **kw):
        self.events.append((name, kw))


def _fake_state(arm, task_id):
    task = cfg.load_task(task_id)
    return SimpleNamespace(arm=arm, opts=SimpleNamespace(arm=arm, task=task),
                           route={"site_type": task["site_type"], "playbooks": []},
                           tracer=_FakeTracer())


@pytest.mark.parametrize("arm", ["D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE", "D2_KB_WEB"])
def test_d2_arm_is_a1_plus_its_intervention(arm, monkeypatch):
    """Captured through a patched `_single_shot`: no model call is made."""
    state = _fake_state(arm, "dev-booking-1")
    captured = {}

    def fake_single_shot(state_, *, system_prompt, fixers=None):
        captured["prompt"] = system_prompt
        captured["fixers"] = fixers
        return SimpleNamespace()

    monkeypatch.setattr(arms_mod, "_single_shot", fake_single_shot)
    arms_mod._run_d2(state)

    a1 = arms_mod.generic_system_prompt() + "\n\n" + arms_mod.playbooks_block(
        state.route["playbooks"])
    prompt = captured["prompt"]
    assert prompt.startswith(a1 + "\n\n"), "the arm must start from A1's prompt unchanged"
    assert captured["fixers"] is None, "no D2 arm may run a fixer"

    from daedalus_agent import d2_prompt
    if d2_prompt.uses_knowledge(arm):
        assert d2_prompt.KNOWLEDGE_HEADING in prompt
    else:
        assert d2_prompt.KNOWLEDGE_HEADING not in prompt
    if d2_prompt.uses_library(arm):
        assert "COMPONENT LIBRARY" in prompt
    else:
        assert "COMPONENT LIBRARY" not in prompt


def test_d2_exposure_is_recorded_on_the_trace(monkeypatch):
    state = _fake_state("D2_KB_TEMPLATE_LITE", "dev-quiz-1")
    monkeypatch.setattr(arms_mod, "_single_shot",
                        lambda state_, *, system_prompt, fixers=None: SimpleNamespace())
    arms_mod._run_d2(state)
    name, kw = next(e for e in state.tracer.events
                    if e[0] == "note" and e[1].get("message") == "d2_exposure")
    assert kw["kb_ids"] and kw["components_shown"] > 0
    assert kw["exploratory"] is False
    assert kw["dev_tuned_allowed"] is False
    assert kw["knowledge_policy"] == {"exclude_categories": ["component_usage"],
                                      "allow_dev_tuned": False}


def test_exploratory_arm_records_its_status(monkeypatch):
    state = _fake_state("D2_KB_WEB", "dev-booking-1")
    monkeypatch.setattr(arms_mod, "_single_shot",
                        lambda state_, *, system_prompt, fixers=None: SimpleNamespace())
    arms_mod._run_d2(state)
    _name, kw = next(e for e in state.tracer.events
                     if e[0] == "note" and e[1].get("message") == "d2_exposure")
    assert kw["exploratory"] is True and kw["dev_tuned_allowed"] is True


def test_a1_source_block_is_still_the_frozen_composition(monkeypatch):
    """A1's prompt composition must remain byte-identical in source (Stage 17's guard).

    The D2 arms repeat the composition instead of extracting it, precisely so this literal survives.
    """
    src = Path(arms_mod.__file__).read_text()
    assert ('def _run_a1(state: RunState) -> stages_mod.LoopResult:\n'
            '    system = generic_system_prompt() + "\\n\\n" + '
            'playbooks_block(state.route["playbooks"])') in src
    state = _fake_state("A1", "dev-booking-1")
    captured = {}
    monkeypatch.setattr(arms_mod, "_single_shot",
                        lambda state_, *, system_prompt, fixers=None: captured.update(
                            prompt=system_prompt))
    arms_mod._run_a1(state)
    assert captured["prompt"] == (arms_mod.generic_system_prompt() + "\n\n"
                                  + arms_mod.playbooks_block(state.route["playbooks"]))


def test_d2_base_prompt_equals_a1_composition(monkeypatch):
    """The D2 arms start from the same composition A1 uses, for the same task."""
    state = _fake_state("D2_KB", "dev-booking-1")
    captured = {}
    monkeypatch.setattr(arms_mod, "_single_shot",
                        lambda state_, *, system_prompt, fixers=None: captured.update(
                            prompt=system_prompt))
    arms_mod._run_d2(state)
    a1 = arms_mod.generic_system_prompt() + "\n\n" + arms_mod.playbooks_block(
        state.route["playbooks"])
    assert captured["prompt"].startswith(a1 + "\n\n")


# ---------------------------------------------------------------- the template-arm environment
def test_plain_arms_never_receive_the_library(tmp_path):
    """A1, D2_KB and D2_KB_WEB must prepare exactly as before: no library, no alias."""
    from daedalus_agent import d2_template_env as env
    for arm in ("A1", "D2_KB", "D2_KB_WEB"):
        assert env.is_template_arm(arm) is False
    # the plain preparation is a straight copy of the pristine template, byte for byte
    import shutil
    from daedalus_agent import checks
    plain = tmp_path / "plain"
    checks.prepare_react_project(plain, checks.DEFAULT_TEMPLATE)
    assert env.file_manifest(plain) == env.template_manifest()
    assert not (plain / "src" / "components").exists()
    # the plain template configures no alias at all (it does import '@vitejs/plugin-react')
    assert "alias" not in (plain / "vite.config.js").read_text()


def test_both_template_arms_get_the_identical_overlay(tmp_path):
    from daedalus_agent import d2_template_env as env
    digests, manifests = {}, {}
    for arm in env.TEMPLATE_ARMS:
        project = tmp_path / arm
        env.prepare(project, arm=arm)
        digests[arm] = env.overlay_digest()
        manifests[arm] = env.file_manifest(project)
    assert digests["D2_TEMPLATE_LITE"] == digests["D2_KB_TEMPLATE_LITE"]
    assert manifests["D2_TEMPLATE_LITE"] == manifests["D2_KB_TEMPLATE_LITE"]


def test_repeated_preparation_is_identical(tmp_path):
    from daedalus_agent import d2_template_env as env
    a, b = tmp_path / "a", tmp_path / "b"
    env.prepare(a, arm="D2_TEMPLATE_LITE")
    env.prepare(b, arm="D2_TEMPLATE_LITE")
    assert env.file_manifest(a) == env.file_manifest(b)


def test_stale_files_cannot_appear_in_a_plain_preparation(tmp_path):
    """A plain arm's project must be exactly the template, even if a template project exists nearby."""
    from daedalus_agent import checks, d2_template_env as env
    tpl_proj = tmp_path / "template-arm"
    env.prepare(tpl_proj, arm="D2_TEMPLATE_LITE")
    assert (tpl_proj / "src" / "components" / "ui").exists()
    plain = tmp_path / "plain-arm"
    checks.prepare_react_project(plain, checks.DEFAULT_TEMPLATE)
    assert not (plain / "src" / "components").exists()
    assert env.file_manifest(plain) == env.template_manifest()


def test_every_import_path_in_the_template_prompt_resolves(tmp_path):
    """The sheet's imports must exist in the prepared project (the defect that blocked panel v1)."""
    from daedalus_agent import d2_template_env as env, d2_prompt
    project = tmp_path / "tpl"
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    sheet = d2_prompt.d2_components.select("other").sheet
    paths = env.prompt_import_paths(sheet)
    assert paths, "the sheet must reference at least one import path"
    for spec in paths:
        assert env.resolves_in_project(spec, project), f"{spec} does not resolve in the prepared project"


def test_protected_write_is_restored_and_counted(tmp_path):
    from daedalus_agent import d2_template_env as env
    project = tmp_path / "tpl"
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    target = project / "src" / "components" / "ui" / "layout.jsx"
    original = target.read_bytes()
    target.write_text("// tampered\nexport const Container = () => null\n")
    out = env.restore(project, ["src/components/ui/layout.jsx"])
    assert out["tamper"] == ["src/components/ui/layout.jsx"] and out["tamper_count"] == 1
    assert target.read_bytes() == original, "the library file must be restored byte-for-byte"


def test_the_tamper_rule_makes_a_run_invalid_and_scores_it_zero():
    """Addendum 12 §5a, as the pure rule `_finalize` uses."""
    assert arms_mod.apply_template_discipline(True, 7, 0.875, False, {"tamper_count": 0}) == \
        (True, 7, 0.875, False)
    assert arms_mod.apply_template_discipline(True, 7, 0.875, False, {"tamper_count": 2}) == \
        (False, 0, 0.0, False)
    assert arms_mod.apply_template_discipline(True, 7, 0.875, False, None) == (True, 7, 0.875, False)


def test_allowed_zones_are_not_tamper(tmp_path):
    from daedalus_agent import d2_template_env as env
    project = tmp_path / "tpl"
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    out = env.restore(project, ["src/App.jsx", "src/data/rows.js", "src/index.css",
                                "src/components/generated/Card.jsx", "src/styles/app.css"])
    assert out["tamper"] == [] and out["extra_writes"] == []
    assert env.is_allowed_write("src/components/generated/Card.jsx")
    assert not env.is_allowed_write("src/components/ui/layout.jsx")
    assert not env.is_allowed_write("src/main.jsx")


def test_gate_uses_this_arms_template(tmp_path):
    """An unchanged template-arm project must FAIL the gate (the placeholder is not the model's work)."""
    from daedalus_agent import d2_template_env as env
    from runner import check as runner_check
    project = tmp_path / "tpl"
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    gate = runner_check.template_default_gate(project, env.OVERLAY_DIR)
    assert gate["flagged"] is True and gate["template_app"] is True
    # and the plain template's own gate is unaffected
    assert runner_check._TEMPLATE_DIR != env.OVERLAY_DIR


def test_overlay_and_sheet_are_unchanged_by_this_work():
    """The corrective action forbids rewriting the sheet and the KB; prove both are untouched."""
    import hashlib
    from daedalus_agent import d2_prompt
    recorded = {
        "daedalus-knowledge/entries/website_patterns.jsonl":
            "558b48d72dfd526dc542fde284fe0a64440bdb1e286369f907706b26101813d2",
        "daedalus-knowledge/schema.json":
            "b07e119afe7414975363059beaf7c69a78c2809af9c3899b0b9a66791b92c306",
        "daedalus-knowledge/retrieve.py":
            "22a82538662a9a989831ad9014c5c9b6da4bb77c3acbff915ad4d3392b1e27ed",
    }
    for rel, want in recorded.items():
        got = hashlib.sha256((REPO / rel).read_bytes()).hexdigest()
        assert got == want, f"{rel} changed: {got}"
    # the sheet text itself is produced by d2_components from the starter manifest, unchanged
    assert d2_prompt.d2_components.MAX_COMPONENTS == 15
    assert d2_prompt.d2_components.MAX_SHEET_BYTES == 3072


# ---------------------------------------------------------------- amendment 15: the alias rule
def test_alias_rule_semantics(tmp_path):
    """`@/…` is allowed only when it resolves under src/; everything else is unchanged."""
    from daedalus_agent import checks, d2_template_env as env
    project = tmp_path / "p"
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    app = project / "src" / "App.jsx"

    # the environment's own entry uses relative imports, so a fresh project is clean
    assert checks.forbidden_imports(project) == []
    # the placeholder page imports the library through the alias and resolves
    assert "@/components/ui" in (project / "src" / "App.jsx").read_text()
    assert checks.forbidden_imports(project) == []

    # a resolving library import passes
    app.write_text("import { Card } from '@/components/ui/data.jsx'\next default 1\n"
                   if False else "import { Card } from '@/components/ui/data.jsx'\nexport default Card\n")
    assert checks.forbidden_imports(project) == []

    # a missing aliased path is still rejected, with the reason
    app.write_text("import { X } from '@/missing/thing'\nexport default X\n")
    viol = checks.forbidden_imports(project)
    assert len(viol) == 1 and "no such file under src/" in viol[0]

    # escaping src/ is rejected
    app.write_text("import x from '@/../package.json'\nexport default x\n")
    assert checks.forbidden_imports(project)

    # an external package is rejected exactly as before
    app.write_text("import _ from 'lodash'\nexport default _\n")
    viol = checks.forbidden_imports(project)
    assert len(viol) == 1 and "lodash" in viol[0]
    # and react is still allowed
    app.write_text("import React from 'react'\nexport default React\n")
    assert checks.forbidden_imports(project) == []


def test_plain_arm_projects_have_no_alias_specifiers(tmp_path):
    """The rule change cannot reach A1/D2_KB/D2_KB_WEB: their projects contain no '@/…' import."""
    from daedalus_agent import checks, d2_template_env as env
    project = tmp_path / "plain"
    checks.prepare_react_project(project, checks.DEFAULT_TEMPLATE)
    # (a stray mention in a comment is harmless; what matters is that no *import* uses the alias)
    assert checks.forbidden_imports(project) == []
    import re
    specs = [sp for p in (project / "src").rglob("*") if p.is_file() and p.suffix in (".js", ".jsx")
             for sp in checks._check._IMPORT_RE.findall(p.read_text(errors="replace"))]
    assert not any(sp.startswith("@/") for sp in specs), specs
