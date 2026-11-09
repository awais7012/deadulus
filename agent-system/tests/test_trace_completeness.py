"""TRACE COMPLETENESS (build spec stage 3).

Every model_call_start has an end, every tool_call has a tool_result, every stage
has a start and an end, seq is strictly increasing, and every event has an agent
and a context_id. Every event also validates against the trace schema.
"""

import json

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import config as cfg
from daedalus_agent import results as results_mod
from daedalus_agent import router as router_mod
from daedalus_agent.trace import read_events
from tests.test_integration_fake import PLAN_JSON, WRITE_AND_CHECK, FINISH, run_dir_of


@pytest.fixture
def a3_run(fake_env, run_opts):
    opts, model = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, FINISH])
    rec = arms_mod.run_arm(opts)
    return opts, rec


def test_trace_completeness(a3_run):
    opts, rec = a3_run
    events = read_events(run_dir_of(opts) / "trace.jsonl")
    schema = json.loads((cfg.SCHEMAS_DIR / "trace_event.schema.json").read_text())

    seqs = [e["seq"] for e in events]
    assert seqs == list(range(1, len(seqs) + 1)), "seq must be strictly increasing from 1"

    from daedalus_agent.trace import AGENTS, validate_event
    for e in events:
        assert e["agent"] in AGENTS
        assert e["context_id"].startswith("ctx-")
        validate_event(e, schema)

    starts = {e["call_id"] for e in events if e["type"] == "model_call_start"}
    ends = {e["call_id"] for e in events if e["type"] == "model_call_end"}
    assert starts == ends and starts, "every model_call_start needs a model_call_end"

    tool_calls = {e["seq"]: e["name"] for e in events if e["type"] == "tool_call"}
    tool_results = {e["parent_seq"] for e in events if e["type"] == "tool_result"}
    for seq in tool_calls:
        assert seq in tool_results, f"tool_call {seq} has no tool_result"

    stage_starts = [(e["agent"], e["context_id"], e["stage"]) for e in events
                    if e["type"] == "stage_start"]
    stage_ends = [(e["agent"], e["context_id"], e["stage"]) for e in events
                  if e["type"] == "stage_end"]
    for key in stage_starts:
        assert key in stage_ends, f"stage {key} has no stage_end"

    assert events[0]["type"] == "run_start"
    assert events[-1]["type"] == "run_end"
    rs = events[0]
    assert rs["ollama_version"]
    # real v1 playbooks: not a MECHANICS_ONLY run
    assert rs["mechanics_only"] is False
    assert rs["config_hashes"] and rs["playbook_hashes"]
    assert (run_dir_of(opts) / "calls").exists()


def test_run_dir_write_once_refuses_second_run(fake_env, run_opts):
    opts, model = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, FINISH])
    arms_mod.run_arm(opts)
    opts2, model2 = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, FINISH])
    with pytest.raises(results_mod.WriteOnceError):
        arms_mod.run_arm(opts2)


def test_placeholder_playbooks_refused_without_flag(fake_env, run_opts, monkeypatch):
    # simulate a placeholder selection (real playbooks are all v1 now)
    monkeypatch.setattr(router_mod, "selected_has_placeholder",
                        lambda names: (True, ["site-ecommerce"]))
    opts, model = run_opts(responses=[PLAN_JSON, WRITE_AND_CHECK, FINISH],
                           allow_placeholders=False)
    with pytest.raises(arms_mod.RefuseToRun):
        arms_mod.run_arm(opts)


# --------------------------------------------------------------------------- #
# Stage 8: the controller-repair events also satisfy the completeness rules
# --------------------------------------------------------------------------- #
def test_oneshot_repair_trace_completeness(fake_env, run_opts):
    from tests.test_stage8 import FENCED_GEN, FENCED_FIX, smoke

    fake_env["state"]["smoke_results"] = [smoke(fails=["S3"]), smoke()]
    opts, model = run_opts(arm="A3m", responses=[PLAN_JSON, FENCED_GEN, FENCED_FIX],
                           generation_mode="oneshot")
    arms_mod.run_arm(opts)
    events = read_events(run_dir_of(opts) / "trace.jsonl")
    schema = json.loads((cfg.SCHEMAS_DIR / "trace_event.schema.json").read_text())

    seqs = [e["seq"] for e in events]
    assert seqs == list(range(1, len(seqs) + 1))
    from daedalus_agent.trace import AGENTS, validate_event
    for e in events:
        assert e["agent"] in AGENTS
        validate_event(e, schema)

    types = {e["type"] for e in events}
    assert {"repair_round_start", "repair_round_end", "problem_report",
            "apply_result"} <= types
    # every model call is paired, every stage has an end
    starts = {e["call_id"] for e in events if e["type"] == "model_call_start"}
    ends = {e["call_id"] for e in events if e["type"] == "model_call_end"}
    assert starts == ends
    pairs = {(e["agent"], e["context_id"], e["stage"]) for e in events
             if e["type"] == "stage_start"}
    for key in pairs:
        assert any(k == key for k in
                   ((e["agent"], e["context_id"], e["stage"]) for e in events
                    if e["type"] == "stage_end"))
    # repair_round_start / repair_round_end come in pairs
    assert (sum(1 for e in events if e["type"] == "repair_round_start")
            == sum(1 for e in events if e["type"] == "repair_round_end"))
