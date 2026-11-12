# LOGGING

The hard requirement: after any run, a reader can reconstruct **exactly what each
agent saw, said and did, in order**, and compare arms. Every other module writes
through the tracer from its first line of work (`daedalus_agent/trace.py`).

## Per-run files

| file | what it holds |
|---|---|
| `trace.jsonl` | one JSON event per line, append-only, flushed after every event |
| `run.log` | human-readable one-line-per-event mirror, also printed to the console |
| `summary.json` | per-agent and per-stage table, status, failure stage, artifact paths |
| `calls/0007-code-request.json` | the exact messages + options sent on model call 0007 |
| `calls/0007-code-response.txt` | the exact raw response of model call 0007 |

## The event envelope (every event)

```json
{"seq": 11, "ts": "2026-11-08T18:13:14.127+00:00", "t_ms": 39,
 "run_id": "A3-dev-ecom-V1-t1", "arm": "A3", "task_id": "dev-ecom-V1", "trial": 1,
 "agent": "planner", "context_id": "ctx-main", "stage": "plan",
 "type": "model_call_end", "parent_seq": 10, "...": "type-specific fields"}
```

* `seq` — monotonic integer from 1.
* `t_ms` — milliseconds since run start.
* `agent` — one of `controller, brief, planner, coder, repairer, debugger, router, tool`.
* `context_id` — identifies the message history: `ctx-main` in A1–A3; `ctx-brief`,
  `ctx-plan`, `ctx-code`, `ctx-debug` in A3m. This is how context separation is visible.
* `parent_seq` — links an event to the event that caused it (e.g. a `model_call_end`
  points at its `model_call_start`; a `tool_result` points at its `tool_call`).

Validated against `schemas/trace_event.schema.json` by `tests/test_trace_completeness.py`.

## Event types

`run_start`, `stage_start`, `stage_end`, `context_build`, `context_trim`,
`model_call_start`, `model_call_end`, `parse_result`, `plan_validation`,
`playbook_inject`, `router_decision`, `tool_call`, `tool_result`, `guard_refusal`,
`snapshot`, `rollback`, `check_result`, `smoke_result`, `budget_update`, `handoff`,
`truncated_turn`, `format_retry`, `run_end`, `note`, `model_error`,
`actions_truncated`, `tolerant_terminator`, `edit_redirect`,
`repair_round_start`, `repair_round_end`, `problem_report`, `apply_result`,
`plan_path_normalised`, `paused`, `repair_files_selected`, `repair_no_change`,
`patch_request`, `patch_result`.

Stage 16 (arms T/T0): `kit_overlay` (once per run, with the kit file list, the chosen
example and the allowed writes), `kit_tamper` (the answer wrote a kit-owned file — `file`, `attempt`;
the file is restored byte-for-byte) and `kit_extra_file` (a written path outside the allowed three —
`file`, `restored`, `attempt`).

Key fields worth knowing:
* `repair_round_start` — `round`, `problems` (the bullet lines sent), `files` (paths sent).
* `repair_files_selected` — `round`, `files`: one entry per file with `path`, `reason` (why the
  evidence-based selector chose it), `lines`, `truncated`.
* `repair_no_change` — `round`, `files`, `seed`, `note`: the repair answer left every source file
  byte-identical, so the next round's message begins with the "changed nothing" line.
* `repair_round_end` — `round`, `files`, `accepted`, `refused`, `changed`, `seed`, `result`.
* Every model call records its `seed`; repair round *r* uses `seed = trial + 1000*r`
  (`line_patch`: `seed = trial + 1000*round + patch index`).
* `patch_request` — `round`, `index`, `file`, `start`, `end`, `original` (the exact span), `problem`.
* `patch_result` — `round`, `index`, `file`, `start`, `end`, `accepted`, `reason_code`, `reason`,
  `original`, `replacement` (the before/after text). `repair_round_end` carries `mode`
  (`file_rewrite` | `line_patch`).
* `problem_report` — `round`, full `text`, `files`: the exact code-written report the model saw.
* `apply_result` — `path`, `accepted`, `reason_code`, `bytes`: one per file extracted from a repair
  answer, applied through the write_file guards.
* `plan_path_normalised` — `index`, `before`, `after`.
* `paused` — `reason` (`stop_file` | `max_minutes`), `detail`. Written to `runs/paused.jsonl`
  (same envelope as a trace event: `run_id`/`arm`/`task_id` = `batch`) when the batch starts
  nothing new because `agent-system/STOP` exists or `--max-minutes` is spent.
* `smoke_result` — `score`, `applicable`, `not_found`, `results`; `measurement: true` marks the
  measurement-only smoke run for arms B, D, A1, A2 (it never gates).

* `run_start` — `config_hashes`, `task_sha256`, `playbook_hashes`, `ollama_version`,
  `ollama_version_pin`, `model`, `options`, `seed`, `mechanics_only`.
* `model_call_end` — `call_id`, `prompt_eval_count`, `eval_count`, `eval_duration_ms`,
  `load_duration_ms`, `total_ms`, `wall_ms`, `done_reason`, `estimate_error` (the
  chars/4 estimate minus the real `prompt_eval_count`).
* `tool_result` / `guard_refusal` — `reason_code` (e.g. `protected_file`,
  `path_traversal`, `ambiguous_match`, `too_large`, `tool_disabled`). A tool not in
  `config.tools_enabled` returns `tool_disabled` with the enabled list (Stage 7).
* `actions_truncated` — `count`, `kept`, `total`: a turn had more than 6 actions; the
  first 6 ran and the model was told to resend the rest (Stage 6).
* `tolerant_terminator` — `rule` (`old_terminated_by_new`, `new_ends_at_message_end`,
  `body_ends_at_message_end`): a tolerant heredoc terminator fired (Stage 6).
* `edit_redirect` — an `<<<OLD` with no `<<<NEW` was answered with a controller message
  ("Use write_file with the whole file instead"), not a format strike (Stage 7).
* `check_result` — `build_ok`, `gate_ok`, `forbidden_ok`, `runtime_ok`, `n_errors`,
  `first_errors`, `duration_ms`.
* `rollback` — `to_snapshot`, `error_signature`.
* `handoff` (A3m) — `from_context`, `to_context`, `passed` (a label, plus a hash of the
  structured payload). No free text is passed by a model.

## summary.json

```json
{"arm": "A3", "task_id": "dev-ecom-V1", "trial": 1, "status": "PASS",
 "failure_stage": null, "mechanics_only": true,
 "per_agent": {"coder": {"model_calls": 2, "tokens_in": 240, "tokens_out": 120,
                         "model_ms": 4, "tool_actions": 3, "format_retries": 0,
                         "refusals": {}, "wall_ms": 4}, "...": {}},
 "per_stage": {"brief": {...}, "plan": {...}, "code": {...}, "final": {...}},
 "refusals_by_reason": {}, "check_rounds": 2, "smoke_runs": 0, "rollbacks": 0,
 "snapshots": 1, "n_events": 43, "tokens": {"in": 240, "out": 120},
 "model_calls": 4,
 "artifacts": {"trace": "trace.jsonl", "run_log": "run.log", "calls": "calls/",
               "final_src": "final/src", "final_dist": "final/dist"}}
```

`status` is one of `PASS`, `FAIL`, `BUDGET_EXHAUSTED`, `REFUSED_PLACEHOLDER`.
`failure_stage` uses the closed taxonomy in `DESIGN.md`.

## A real example run

`examples/run-A3-fake/A3/dev-ecom-V1/trial-1/` is a complete A3 run driven by a
scripted FakeModel (no Ollama, no npm). Its `summary.txt` begins:

```
status=PASS failure_stage=None mechanics_only=True events=43
check_rounds=2 smoke_runs=0 rollbacks=0 snapshots=1

[0001       4ms controller ctx-main   -       ] run_start: model=qwen2.5-coder:7b arm=A3 mechanics_only=True
[0002       4ms router     ctx-main   -       ] router_decision: site_type=ecommerce playbooks=[...]
[0005       4ms brief      ctx-main   brief   ] model_call_start: call=0001 stage=brief num_predict=768 msgs=2
[0006       4ms brief      ctx-main   brief   ] model_call_end: call=0001 in=120 out=60 done=stop 2ms est_err=247
[0011      39ms planner    ctx-main   plan    ] model_call_end: call=0002 in=120 out=60 done=stop 2ms est_err=1060
[0012      44ms planner    ctx-main   plan    ] plan_validation: schema_ok=True errors=0 via=text
```

The raw JSONL line for event 5 is:

```json
{"seq": 5, "ts": "2026-11-08T18:13:14.092+00:00", "t_ms": 4, "run_id": "A3-dev-ecom-V1-t1",
 "arm": "A3", "task_id": "dev-ecom-V1", "trial": 1, "agent": "brief", "context_id": "ctx-main",
 "stage": "brief", "type": "model_call_start", "parent_seq": null, "call_id": "0001",
 "num_predict": 768, "n_messages": 2, "model": "qwen2.5-coder:7b", "seed": 1, "est_tokens": 367,
 "request_file": "calls/0001-brief-request.json"}
```

and its `calls/` folder holds the exact request/response pair for every call.

## Tools

```bash
python tools_cli/summarize_trace.py <run_dir>     # timeline + per-agent/per-stage tables
python tools_cli/trace_to_html.py   <run_dir>     # one self-contained HTML (no CDN), filters
python tools_cli/runs_to_csv.py     <runs_root>   # one row per run
```

## Redaction

Nothing important is redacted. Environment variables and paths outside the repository
are never logged; the run dir, config hashes and message contents are logged in full.
