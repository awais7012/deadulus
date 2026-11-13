"""The tracer (build spec section 6 -- hard requirement).

One JSON event per line in `trace.jsonl` (append-only, flushed after every event),
a human-readable mirror in `run.log`, and a summary builder. Every other module is
expected to emit through this from its first line of work, so that after any run a
reader can reconstruct exactly what each agent saw, said and did, in order.
"""

from __future__ import annotations

import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path

AGENTS = ["controller", "brief", "planner", "coder", "repairer", "debugger", "router", "tool"]

TRACE_EVENT_TYPES = [
    "run_start", "stage_start", "stage_end", "context_build", "context_trim",
    "model_call_start", "model_call_end", "parse_result", "plan_validation",
    "playbook_inject", "router_decision", "tool_call", "tool_result",
    "guard_refusal", "snapshot", "rollback", "check_result", "smoke_result",
    "budget_update", "handoff", "truncated_turn", "format_retry", "run_end",
    "note", "model_error", "actions_truncated", "tolerant_terminator", "edit_redirect",
    "repair_round_start", "repair_round_end", "problem_report", "apply_result",
    "plan_path_normalised", "paused", "repair_files_selected", "repair_no_change",
    "patch_request", "patch_result",
    # Stage 16 (arms T/T0): the kit overlay, a write to a kit-owned file, and a non-kit extra file
    "kit_overlay", "kit_tamper", "kit_extra_file",
    # Stage 17 (arm A5): one deterministic fixer event, a logged-only detection, and the
    # pre-fixer build that watches for fixer harm.
    "fixer", "fixer_detect", "fixer_harm_watch",
]

# Closed failure taxonomy (used by summary.json and trial.json).
FAILURE_STAGES = [
    "format", "truncated", "context_overflow", "build", "gate", "runtime",
    "smoke", "guard_violation", "budget", "model_error", "version_drift",
]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def _one_line(s, cap: int = 240) -> str:
    return re.sub(r"\s+", " ", str(s or "")).strip()[:cap]


def _detail(ev: dict) -> str:
    t = ev.get("type")
    g = ev.get
    if t == "run_start":
        return f"model={g('model')} arm={g('arm')} mechanics_only={g('mechanics_only')}"
    if t == "stage_start":
        return f"stage={g('stage')} agent={g('agent')}"
    if t == "stage_end":
        return f"stage={g('stage')} status={g('status')} {g('duration_ms')}ms"
    if t == "context_build":
        parts = g("parts") or []
        return f"agent={g('agent')} parts={len(parts)} est_tokens={g('est_tokens_total')}"
    if t == "context_trim":
        return f"rule={g('rule')} freed={g('freed_tokens')} detail={g('detail')}"
    if t == "model_call_start":
        return f"call={g('call_id')} stage={g('stage')} num_predict={g('num_predict')} msgs={g('n_messages')}"
    if t == "model_call_end":
        return (f"call={g('call_id')} in={g('prompt_eval_count')} out={g('eval_count')} "
                f"done={g('done_reason')} {g('total_ms')}ms est_err={g('estimate_error')}")
    if t == "parse_result":
        return (f"ok={g('ok')} actions={g('n_actions')} errors={g('n_errors')} "
                f"tolerant={g('tolerant_pass_used')} stray={g('stray_text_chars')}")
    if t == "plan_validation":
        return f"schema_ok={g('schema_ok')} errors={g('n_errors')} via={g('via')}"
    if t == "playbook_inject":
        return f"names={g('names')} tokens={g('token_estimate')}"
    if t == "router_decision":
        return f"site_type={g('site_type')} playbooks={g('playbooks')} matched={g('matched')}"
    if t == "tool_call":
        return f"{g('name')} {g('args_summary')}"
    if t == "tool_result":
        return (f"{g('name')} ok={g('ok')} reason={g('reason_code')} "
                f"{_one_line(g('output_summary'))}")
    if t == "guard_refusal":
        return f"{g('tool')} reason={g('reason_code')} detail={_one_line(g('detail'))}"
    if t == "actions_truncated":
        return f"ignored={g('count')} (kept {g('kept')})"
    if t == "tolerant_terminator":
        return f"rule={g('rule')} key={g('key')}"
    if t == "edit_redirect":
        return f"{g('path')} OLD-with-no-NEW -> use write_file"
    if t == "repair_round_start":
        return (f"round={g('round')} problems={len(g('problems') or [])} "
                f"files={g('files')}")
    if t == "repair_round_end":
        return (f"round={g('round')} applied={g('accepted')}/{g('files')} "
                f"changed={g('changed')} seed={g('seed')} result={g('result')}")
    if t == "repair_files_selected":
        fs = g("files") or []
        return f"round={g('round')} files={[f.get('path') for f in fs]}"
    if t == "repair_no_change":
        return (f"round={g('round')} files={g('files')} seed={g('seed')} "
                f"(answer was byte-identical)")
    if t == "patch_request":
        return (f"round={g('round')} #{g('index')} {g('file')}:{g('start')}-{g('end')} "
                f"seed={g('seed')} {_one_line(g('problem'))}")
    if t == "patch_result":
        return (f"round={g('round')} #{g('index')} {g('file')}:{g('start')}-{g('end')} "
                f"accepted={g('accepted')} reason={g('reason_code')}")
    if t == "problem_report":
        return f"round={g('round')} files={g('files')} chars={len(str(g('text') or ''))}"
    if t == "apply_result":
        return (f"{g('path')} accepted={g('accepted')} reason={g('reason_code')} "
                f"{g('bytes')}B")
    if t == "plan_path_normalised":
        return f"{g('before')!r} -> {g('after')!r}"
    if t == "paused":
        return f"reason={g('reason')} {_one_line(g('detail'))}"
    if t == "snapshot":
        return f"id={g('snapshot_id')} tree={g('tree_hash')}"
    if t == "rollback":
        return f"from={g('from_snapshot')} to={g('to_snapshot')} sig={g('error_signature')}"
    if t == "check_result":
        return (f"build_ok={g('build_ok')} gate_ok={g('gate_ok')} errors={g('n_errors')} "
                f"{g('duration_ms')}ms")
    if t == "smoke_result":
        return f"score={g('score')}/{g('applicable')} nf={g('not_found')}"
    if t == "budget_update":
        return f"{g('counter')} {g('used')}/{g('limit')}"
    if t == "handoff":
        return f"{g('from_context')}->{g('to_context')} passed={g('passed')}"
    if t == "truncated_turn":
        return f"call={g('call_id')} last_body={g('payload')}"
    if t == "format_retry":
        return f"attempt={g('attempt')} problem={g('problem')}"
    if t == "run_end":
        return f"status={g('status')} reason={g('reason')} failure_stage={g('failure_stage')}"
    if t == "model_error":
        return f"{g('error_type')}: {g('error')}"
    return ""


def format_log_line(ev: dict) -> str:
    detail = _detail(ev)
    stage = ev.get("stage") or "-"
    head = (f"[{ev.get('seq', 0):04d} {ev.get('t_ms', 0):>7}ms "
            f"{ev.get('agent', '?'):<10} {ev.get('context_id', '?'):<10} {stage:<8}] "
            f"{ev.get('type', '?')}")
    return f"{head}: {detail}" if detail else head


class Tracer:
    """Append-only event log for one run."""

    def __init__(self, run_dir: Path | str, run_id: str, arm: str, task_id: str, trial: int,
                 echo: bool = True):
        self.run_dir = Path(run_dir)
        self.run_dir.mkdir(parents=True, exist_ok=True)
        self.run_id = run_id
        self.arm = arm
        self.task_id = task_id
        self.trial = int(trial)
        self.echo = echo
        self._seq = 0
        self._t0 = time.monotonic()
        self._jsonl = (self.run_dir / "trace.jsonl").open("a", encoding="utf-8")
        self._log = (self.run_dir / "run.log").open("a", encoding="utf-8")

    @property
    def seq(self) -> int:
        return self._seq

    @property
    def elapsed_ms(self) -> int:
        return int((time.monotonic() - self._t0) * 1000)

    def event(self, type_: str, *, agent: str = "controller", context_id: str = "ctx-main",
              stage: str | None = None, parent_seq: int | None = None, **fields) -> dict:
        if type_ not in TRACE_EVENT_TYPES:
            raise ValueError(f"unknown trace event type {type_!r}")
        if agent not in AGENTS:
            raise ValueError(f"unknown agent {agent!r}")
        self._seq += 1
        ev = {
            "seq": self._seq,
            "ts": now_iso(),
            "t_ms": self.elapsed_ms,
            "run_id": self.run_id,
            "arm": self.arm,
            "task_id": self.task_id,
            "trial": self.trial,
            "agent": agent,
            "context_id": context_id,
            "stage": stage,
            "type": type_,
            "parent_seq": parent_seq,
        }
        ev.update(fields)
        line = json.dumps(ev, default=str)
        self._jsonl.write(line + "\n")
        self._jsonl.flush()
        self._log.write(format_log_line(ev) + "\n")
        self._log.flush()
        if self.echo:
            print(format_log_line(ev))
        return ev

    def close(self) -> None:
        try:
            self._jsonl.close()
        finally:
            self._log.close()


# --------------------------------------------------------------------------- #
# reading + summarising
# --------------------------------------------------------------------------- #
def read_events(path: Path | str) -> list[dict]:
    p = Path(path)
    if p.is_dir():
        p = p / "trace.jsonl"
    events = []
    for line in p.read_text().splitlines():
        line = line.strip()
        if line:
            events.append(json.loads(line))
    return events


def _blank_bucket() -> dict:
    return {
        "model_calls": 0, "tokens_in": 0, "tokens_out": 0, "model_ms": 0,
        "tool_actions": 0, "format_retries": 0, "repair_rounds": 0, "refusals": {}, "wall_ms": 0,
    }


def _bump(bucket: dict, key: str) -> None:
    bucket[key] = bucket.get(key, 0) + 1


def summarize_events(events: list[dict]) -> dict:
    by_agent: dict[str, dict] = {}
    by_stage: dict[str, dict] = {}
    refusals: dict[str, int] = {}
    check_rounds = 0
    smoke_runs = 0
    repair_rounds = 0
    patches_proposed = 0
    patches_accepted = 0
    rollback_count = 0
    snapshot_count = 0
    status = None
    failure_stage = None
    reason = None
    mechanics_only = None

    for ev in events:
        if ev["type"] == "run_start":
            mechanics_only = ev.get("mechanics_only")
        ag = ev.get("agent", "?")
        st = ev.get("stage") or "-"
        a = by_agent.setdefault(ag, _blank_bucket())
        s = by_stage.setdefault(st, _blank_bucket())
        t = ev["type"]

        if t == "model_call_end":
            for b in (a, s):
                b["model_calls"] += 1
                b["tokens_in"] += ev.get("prompt_eval_count") or 0
                b["tokens_out"] += ev.get("eval_count") or 0
                b["model_ms"] += ev.get("total_ms") or 0
                b["wall_ms"] += ev.get("wall_ms") or ev.get("total_ms") or 0
        elif t == "tool_call":
            for b in (a, s):
                b["tool_actions"] += 1
        elif t == "guard_refusal":
            code = ev.get("reason_code", "unknown")
            refusals[code] = refusals.get(code, 0) + 1
            a["refusals"][code] = a["refusals"].get(code, 0) + 1
            s["refusals"][code] = s["refusals"].get(code, 0) + 1
        elif t == "format_retry":
            for b in (a, s):
                b["format_retries"] += 1
        elif t == "check_result":
            check_rounds += 1
        elif t == "smoke_result":
            smoke_runs += 1
        elif t == "repair_round_start":
            repair_rounds += 1
            a["repair_rounds"] += 1
            s["repair_rounds"] += 1
        elif t == "patch_result":
            patches_proposed += 1
            if ev.get("accepted"):
                patches_accepted += 1
        elif t == "rollback":
            rollback_count += 1
        elif t == "snapshot":
            snapshot_count += 1
        elif t == "run_end":
            status = ev.get("status")
            failure_stage = ev.get("failure_stage")
            reason = ev.get("reason")

    return {
        "by_agent": by_agent,
        "by_stage": by_stage,
        "refusals_total": refusals,
        "check_rounds": check_rounds,
        "smoke_runs": smoke_runs,
        "repair_rounds": repair_rounds,
        "patches_proposed": patches_proposed,
        "patches_accepted": patches_accepted,
        "rollbacks": rollback_count,
        "snapshots": snapshot_count,
        "status": status,
        "failure_stage": failure_stage,
        "reason": reason,
        "mechanics_only": mechanics_only,
        "n_events": len(events),
    }


def validate_event(ev: dict, schema: dict) -> None:
    import jsonschema

    jsonschema.validate(ev, schema)
