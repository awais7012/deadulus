"""Stage 9a: baseline arms B/D, uniform `valid` + measurement smoke, pause, freeze guard."""

import argparse
import json
import sys
from pathlib import Path

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import checks as checks_mod
from daedalus_agent import cli
from daedalus_agent import config as cfg
from daedalus_agent.trace import read_events, validate_event
from tests.test_integration_fake import PLAN_JSON, run_dir_of, events_of

REPO = cfg.REPO_ROOT
BASELINE = REPO / "results-sys-domain"


def _prompt(vid="V1"):
    for p in json.loads((REPO / "config" / "prompts_v2set.json").read_text())["prompts"]:
        if p["id"] == vid:
            return p
    raise AssertionError(vid)


# --------------------------------------------------------------------------- #
# Part 2: B/D build the same messages as the stored baseline
# --------------------------------------------------------------------------- #
def test_b_messages_match_baseline_metadata():
    v1 = _prompt("V1")
    meta = json.loads((BASELINE / "V1" / "B" / "trial-1" / "attempt-1.meta.json").read_text())
    assert meta["system_prompt_sha256"] is None and meta["system_prompt_id"] is None
    msgs = arms_mod.baseline_messages(v1["text"], None)
    # the stored roles include the trailing AIMessage; the sent messages are roles[:-1]
    sent_roles = [r for r in meta["message_roles"] if r != "AIMessage"]
    assert sent_roles == ["HumanMessage"]
    assert [m["role"] for m in msgs] == ["user"]
    assert len(msgs[0]["content"]) == meta["sent_chars"] == v1["chars"] == 770


def test_d_messages_match_baseline_metadata():
    v1 = _prompt("V1")
    meta = json.loads((BASELINE / "V1" / "D" / "trial-1" / "attempt-1.meta.json").read_text())
    sys_text = cfg.sys_domain_text()
    assert cfg.sha256_text(sys_text) == meta["system_prompt_sha256"] == cfg.sys_domain_sha256()
    msgs = arms_mod.baseline_messages(v1["text"], sys_text)
    sent_roles = [r for r in meta["message_roles"] if r != "AIMessage"]
    assert sent_roles == ["SystemMessage", "HumanMessage"]
    assert [m["role"] for m in msgs] == ["system", "user"]
    assert msgs[0]["content"] == sys_text
    assert len(msgs[1]["content"]) == meta["sent_chars"]


def test_baseline_repair_prefix_matches():
    # the agent-system repair loop must use the same verbatim-error prefix as the baseline
    sys.path.insert(0, str(REPO / "runner"))
    import run as baseline_runner  # noqa: E402
    assert arms_mod.REPAIR_PREFIX == baseline_runner.REPAIR_PREFIX
    assert arms_mod.MAX_ATTEMPTS == baseline_runner.MAX_ATTEMPTS == 3


# --------------------------------------------------------------------------- #
# Part 2: D refuses non-e-commerce tasks
# --------------------------------------------------------------------------- #
# Stage 10: only D carries the e-commerce sys-domain prompt and is refused elsewhere; B, the
# plain no-system-prompt baseline, runs on every site type (see addendum 3). The Stage 10 tests
# cover B on a non-e-commerce task and the 54-run matrix.
@pytest.mark.parametrize("arm", ["D"])
def test_bd_refuse_non_ecommerce(fake_env, run_opts, arm):
    opts, model = run_opts(arm=arm, task_id="dev-landing-1", responses=["x"])
    with pytest.raises(arms_mod.RefuseToRun):
        arms_mod.run_arm(opts)


@pytest.mark.parametrize("arm", ["B", "D"])
def test_bd_run_on_ecommerce(fake_env, run_opts, arm):
    from tests.test_integration_fake import FENCED
    opts, model = run_opts(arm=arm, task_id="dev-ecom-V1", responses=[FENCED])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS" and rec["arm"] == arm
    if arm == "B":
        assert rec["system_prompt_id"] is None
        # no system message was sent on the first call (FakeModel keeps the same list
        # object, which the loop later appends the assistant message to)
        first = model.sent[0]
        assert first[0]["role"] == "user"
    else:
        assert rec["system_prompt_id"] == "sys-domain"
        assert rec["system_prompt_sha256"] == cfg.sys_domain_sha256()
        first = model.sent[0]
        assert [m["role"] for m in first[:2]] == ["system", "user"]
        assert first[0]["content"] == cfg.sys_domain_text()


# --------------------------------------------------------------------------- #
# Part 3: uniform `valid` + measurement smoke (never gates B, D, A1, A2)
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("arm", ["A1", "A2", "B", "D"])
def test_measurement_smoke_recorded_and_does_not_gate(fake_env, run_opts, arm):
    from tests.test_integration_fake import FENCED
    # smoke says 0/N pass, but the run must still be PASS: measurement never gates.
    fake_env["state"]["smoke"] = {"site_type": "ecommerce",
                                  "checks": {c: "FAIL" for c in ("S1", "S2", "S3", "S4", "S5")},
                                  "applicable": 5, "score": 0, "not_found": 0, "details": {}}
    responses = [FENCED] if arm in ("A1", "B", "D") else [PLAN_JSON, FENCED]
    opts, model = run_opts(arm=arm, task_id="dev-ecom-V1", responses=responses)
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS" and rec["passed"] is True   # smoke did NOT gate
    assert rec["valid"] is True
    assert rec["smoke_fraction"] == 0.0 and rec["smoke_pass"] is False
    evs = events_of(opts)
    smoke = [e for e in evs if e["type"] == "smoke_result"]
    assert smoke and smoke[-1].get("measurement") is True


@pytest.mark.parametrize("arm", ["A3", "A3m"])
def test_oneshot_arms_carry_smoke_fields(fake_env, run_opts, arm):
    from tests.test_stage8 import FENCED_GEN
    opts, model = run_opts(arm=arm, task_id="dev-ecom-V1", responses=[PLAN_JSON, FENCED_GEN],
                           generation_mode="oneshot")
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    assert rec["smoke_fraction"] == 1.0 and rec["smoke_pass"] is True
    assert rec["smoke_applicable"] == 8 and rec["valid"] is True


def test_valid_uniform_field_present_everywhere(fake_env, run_opts):
    from tests.test_integration_fake import FENCED
    opts, model = run_opts(arm="A2", responses=[PLAN_JSON, FENCED])
    rec = arms_mod.run_arm(opts)
    assert "valid" in rec and rec["valid"] in (True, False)


# --------------------------------------------------------------------------- #
# Part 6: graceful pause
# --------------------------------------------------------------------------- #
def _batch_args(**over):
    base = dict(arms="A1", tasks="dev-ecom-V1", trials="1", allow_placeholders=True,
                final=False, resume=False, cooldown=0, max_minutes=None, set="smoke",
                unload=False)
    base.update(over)
    return argparse.Namespace(**base)


def test_stop_file_pauses_and_starts_nothing(tmp_path, fake_env, monkeypatch):
    monkeypatch.setattr(cfg, "RUNS_DIR", tmp_path / "runs")
    monkeypatch.setattr(cli, "STOP_FILE", tmp_path / "STOP")
    cli.STOP_FILE.write_text("pause\n")
    rc = cli.cmd_batch(_batch_args())
    assert rc == 0                                        # exit 0
    # nothing ran
    assert not list((tmp_path / "runs").glob("*/*/trial-*"))
    # a valid `paused` event was logged
    events = read_events(tmp_path / "runs" / "paused.jsonl")
    assert events and events[-1]["type"] == "paused" and events[-1]["reason"] == "stop_file"
    schema = json.loads((cfg.SCHEMAS_DIR / "trace_event.schema.json").read_text())
    validate_event(events[-1], schema)


def test_max_minutes_pauses_after_current_run(tmp_path, fake_env, monkeypatch):
    monkeypatch.setattr(cfg, "RUNS_DIR", tmp_path / "runs")
    monkeypatch.setattr(cli, "STOP_FILE", tmp_path / "STOP")   # not present
    rc = cli.cmd_batch(_batch_args(max_minutes=0.0))
    assert rc == 0
    assert not list((tmp_path / "runs").glob("*/*/trial-*"))   # paused before the first run
    events = read_events(tmp_path / "runs" / "paused.jsonl")
    assert events[-1]["reason"] == "max_minutes"


def test_resume_skips_complete_cells(fake_env, run_opts, tmp_path, monkeypatch):
    from tests.test_integration_fake import FENCED
    opts, model = run_opts(arm="A1", responses=[FENCED])
    arms_mod.run_arm(opts)
    monkeypatch.setattr(cfg, "RUNS_DIR", opts.runs_root)
    monkeypatch.setattr(cli, "STOP_FILE", tmp_path / "STOP")
    rc = cli.cmd_batch(_batch_args(arms="A1", resume=True))
    assert rc == 0
    # the completed cell was skipped, so no paused marker and no extra run dir
    assert len(list((opts.runs_root).glob("A1/*/trial-1"))) == 1


# --------------------------------------------------------------------------- #
# Part 5: the freeze guard
# --------------------------------------------------------------------------- #
def test_test_tasks_refused_before_freeze(monkeypatch, tmp_path):
    monkeypatch.setattr(cfg, "FROZEN_PATH", tmp_path / "FROZEN.json")
    with pytest.raises(ValueError):
        cfg.require_frozen_for([{"id": "test-ecom-V4", "set": "test"}])


def test_test_tasks_allowed_after_freeze(monkeypatch, tmp_path):
    frozen = tmp_path / "FROZEN.json"
    frozen.write_text("{}")
    monkeypatch.setattr(cfg, "FROZEN_PATH", frozen)
    cfg.require_frozen_for([{"id": "test-ecom-V4", "set": "test"}])   # no raise
    # dev tasks are never blocked
    monkeypatch.setattr(cfg, "FROZEN_PATH", tmp_path / "absent.json")
    cfg.require_frozen_for([{"id": "dev-ecom-V1", "set": "dev"}])


# --------------------------------------------------------------------------- #
# Part 1: the repair diagnostics tool runs on a real Stage 8 run
# --------------------------------------------------------------------------- #
def test_repair_diag_on_stage8_run():
    # the committed Stage-8 run (3 repair rounds); never the in-flight/partial trial-1
    base = cfg.RUNS_DIR / "A3" / "dev-ecom-V1"
    run = next((base / name for name in ("trial-1.stage8", "trial-1.stage7", "trial-1")
                if (base / name / "trace.jsonl").exists()), None)
    if run is None:
        pytest.skip("no completed A3 dev-ecom-V1 run present")
    sys.path.insert(0, str(cfg.AGENT_DIR))
    from tools_cli.repair_diag import report
    text = report(run)
    assert "#### Round 1" in text and "toFixed" in text and "375 px overflow CSS" in text
    assert "Files sent (and why)" in text
    assert "Conclusion:" in text


# --------------------------------------------------------------------------- #
# Part 4: the rescore output exists and is well-formed
# --------------------------------------------------------------------------- #
def test_rescore_csv_present():
    p = cfg.EVALUATION_AGENT_DIR / "rescore" / "rescore.csv"
    if not p.exists():
        pytest.skip("rescore.csv not generated in this checkout")
    import csv
    rows = list(csv.DictReader(p.open()))
    assert rows and "variant" in rows[0] and "fraction" in rows[0]
    assert all(r["ollama_version"] in ("0.40.8", "0.40.11") for r in rows)
    assert (cfg.EVALUATION_AGENT_DIR / "rescore" / "README.md").exists()


def test_sweep_plan_frozen_hash():
    plan = cfg.EVALUATION_AGENT_DIR / "dev-sweep-plan.md"
    sha = cfg.EVALUATION_AGENT_DIR / "dev-sweep-plan.md.sha256"
    assert plan.exists() and sha.exists()
    assert cfg.sha256_file(plan) == sha.read_text().strip()
