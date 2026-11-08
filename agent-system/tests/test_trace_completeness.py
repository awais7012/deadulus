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
from daedalus_agent.trace import read_events
from tests.test_integration_fake import BRIEF, PLAN_JSON, WRITE_AND_CHECK, FINISH, run_dir_of


@pytest.fixture
def a3_run(fake_env, run_opts):
    opts, model = run_opts(responses=[BRIEF, PLAN_JSON, WRITE_AND_CHECK, FINISH])
    rec = arms_mod.run_arm(opts)
    return opts, rec


def test_trace_completeness(a3_run):
    opts, rec = a3_run
    events = read_events(run_dir_of(opts) / "trace.jsonl")
    schema = json.loads((cfg.SCHEMAS_DIR / "trace_event.schema.json").read_text())

    seqs = [e["seq"] for e in events]
    assert seqs == list(range(1, len(seqs) + 1)), "seq must be strictly increasing from 1"

    for e in events:
        assert e["agent"] in __import__("daedalus_agent.trace", fromlist=["AGENTS"]).AGENTS
        assert e["context_id"].startswith("ctx-")
        from daedalus_agent.trace import validate_event
        validate_event(e, schema)

    # model calls
    starts = {e["call_id"] for e in events if e["type"] == "model_call_start"}
    ends = {e["call_id"] for e in events if e["type"] == "model_call_end"}
    assert starts == ends and starts, "every model_call_start needs a model_call_end"

    # tool calls
    tool_calls = {e["seq"]: e["name"] for e in events if e["type"] == "tool_call"}
    tool_results = {e["parent_seq"] for e in events if e["type"] == "tool_result"}
    for seq in tool_calls:
        assert seq in tool_results, f"tool_call {seq} has no tool_result"

    # stages
    stage_starts = [(e["agent"], e["context_id"], e["stage"]) for e in events
                    if e["type"] == "stage_start"]
    stage_ends = [(e["agent"], e["context_id"], e["stage"]) for e in events
                  if e["type"] == "stage_end"]
    for key in stage_starts:
        assert key in stage_ends, f"stage {key} has no stage_end"

    # run envelope
    assert events[0]["type"] == "run_start"
    assert events[-1]["type"] == "run_end"
    rs = events[0]
    assert rs["ollama_version"]
    # this run used placeholder playbooks, so it must be flagged MECHANICS_ONLY
    assert rs["mechanics_only"] is True
    assert rs["config_hashes"] and rs["playbook_hashes"]
    # check artifacts written
    assert (run_dir_of(opts) / "calls").exists()


def test_run_dir_write_once_refuses_second_run(fake_env, run_opts):
    opts, model = run_opts(responses=[BRIEF, PLAN_JSON, WRITE_AND_CHECK, FINISH])
    arms_mod.run_arm(opts)
    opts2, model2 = run_opts(responses=[BRIEF, PLAN_JSON, WRITE_AND_CHECK, FINISH])
    with pytest.raises(results_mod.WriteOnceError):
        arms_mod.run_arm(opts2)


def test_placeholder_playbooks_refused_without_flag(fake_env, run_opts):
    opts, model = run_opts(responses=[BRIEF, PLAN_JSON, WRITE_AND_CHECK, FINISH],
                           allow_placeholders=False)
    with pytest.raises(arms_mod.RefuseToRun):
        arms_mod.run_arm(opts)
