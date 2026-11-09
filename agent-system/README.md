# Daedalus agent system

A build-and-evaluate system for a **small local model generating React websites**,
built for a final-year project. It turns one prompt into a working Vite + React app
through an explicit, fully-traced pipeline. Plain Python: no LangChain, no LangGraph,
no agent framework — the control flow is ordinary Python so every step can be traced.

Everything new lives in `agent-system/`. Nothing frozen was changed: `runner/*`,
`evaluation/tests`, `evaluation/v2`, `config/prompts*.json` and the existing
`results*` trees are read-only to this build. The new smoke suite is a separate
folder, `evaluation_agent/`.

## Why it exists

Baseline results: small open models (qwen2.5-coder:7b, qwen3:8b, llama3.1:8b,
deepseek-coder:6.7b) are far behind paid models at website generation. A generic
system prompt did not help; an e-commerce-specific one did help qwen2.5-coder-7b
(valid apps 15/15 vs 12/15, first-attempt 15/15 vs 9/15), because it told the model
what such a site contains. This system does the same for **any** site type through
short "playbooks" chosen by a planner (or a deterministic router), not one big domain
prompt. It is built as a **ladder of arms** so each component's contribution can be
measured.

## The arms

| Arm | Mode | Adds over the previous arm |
|---|---|---|
| **A1** | single_shot | Generic system prompt + playbooks chosen by a deterministic keyword router. No plan, no tools. Baseline output format + the existing extractor + the verbatim-error repair loop (max 3 attempts). |
| **A2** | single_shot | + Plan stage. The planner (Ollama JSON-schema `format`) produces a site spec with `must_have`, picks the playbooks and a palette preset, and the spec is injected into the coder prompt. Same baseline output format and repair loop. |
| **A3** | oneshot + controller repair | + Plan stage (as A2). The site is generated in **one shot** with the exact A2 message construction; the **controller** then runs `check()` and `smoke_v2()` itself, writes the problem report, and asks for corrected files in the baseline output format. **One shared conversation** for plan → generation → repair. |
| **A3m** | oneshot + controller repair | Identical to A3 except context sharing: the **repair runs in a fresh context** each round (debug.md + plan JSON + problem report + the files involved) with a `handoff` event carrying sizes and hashes. No messages are shared with the generation context. |
| **A4** | (not built) | Best-of-n with selection. Only the `selector.py` stub exists. |
| **B** | single_shot | **Baseline wrapper** — no system prompt at all (`[Human]`). E-commerce tasks only. |
| **D** | single_shot | **Baseline wrapper** — the stored `sys-domain` system prompt (`[System, Human]`), byte-for-byte from `config/system_prompts.json`. E-commerce tasks only. |

B and D are thin wrappers over the **baseline harness path**: identical message construction to
`runner/run_sysdomain.py`, `num_predict` 8192, the frozen extractor, `check_react` (build +
TEMPLATE_DEFAULT gate + 404) and the verbatim-error repair loop (max 3 attempts). They refuse any
task that is not e-commerce. A test compares their messages against the stored baseline
`attempt-1.meta.json` (roles, `sent_chars`, system-prompt sha256).

Every run records a uniform `valid` field (builds, gate ok, no 404) and the smoke numbers
(`smoke_fraction`, `smoke_score`, `smoke_applicable`, `smoke_pass`, `smoke_not_found`). For arms
**B, D, A1, A2** the smoke is a **measurement only** — it never gates or repairs; A3/A3m gate on it.

**A3 and A3m differ only on runs that need repair.** If generation passes both `check()` and
`smoke_v2()` on the first try, they are the same run (same prompts, same model calls). They diverge
only when a repair round happens, because A3 keeps one conversation and A3m starts a fresh debug
context per round.

Three deliberate simplifications:
* **Brief stage off** (`use_brief=false`): the 7B model ignored the brief instruction and wrote
  `App.jsx`; the planner takes the raw request.
* **`edit_file` off** (`tools_enabled`): the model cannot reproduce exact old text; the loop answers
  an `<<<OLD` with no `<<<NEW` with "Use write_file with the whole file instead".
* **The model no longer drives a tool loop.** `generation_mode=oneshot` (default) makes the
  controller own check/smoke/repair/rollback; the old model-driven ACTION loop is kept as
  `generation_mode=tool_loop` but is **unmaintained — it failed mechanics in 5 of 5 runs** (A3 ×3,
  A3m ×2). `check()` and `run_smoke()` are now controller functions, not model tools.

**A2 → A3 confound (Stage 8 note).** A1/A2/A3/A3m now all *generate* with the same baseline
output format (fenced blocks with `// filepath:` labels, one shot, the frozen extractor). What A3/A3m
add over A2 is **feedback repair**: the controller runs `check()` + `smoke_v2()` and, if they fail,
feeds a plain-words problem report and the files back for a bounded number of rounds. So A2 → A3 is
"same generator, plus a code-driven feedback loop" — the interface is no longer a confound.

## Playbooks

Domain knowledge enters through short playbook files (`config/playbooks/*.md`, **v1 content
installed**: the in-context instructions a site type needs) chosen by the planner (or the
router for A1). The six palette presets live as a machine-readable block inside
`design-colour.md`; the planner picks a preset by name and the controller injects its CSS
variables — the model never invents hex codes. `tools_cli/playbook_sizes.py` reports the
token estimate of each playbook and the largest injected block per site type.

## Layout

```
agent-system/
  README.md DESIGN.md LOGGING.md requirements.txt
  config/agent_config.json config/site_types.json
  config/stages/{brief,plan,code,repair,debug,generic}.md
  config/playbooks/*.md
  schemas/plan.schema.json schemas/trace_event.schema.json
  tasks/*.json                       # dev (V1-V3) + test (V4-V5) + draft_new_tasks.json
  daedalus_agent/                    # the package (see DESIGN.md)
  tools_cli/{summarize_trace,trace_to_html,runs_to_csv}.py
  tests/                             # pytest suite (no model, no npm, no browser except smoke)
  examples/run-A3-fake/              # a complete FakeModel run + summary.txt + trace.html
  runs/                              # live results (created at run time)
evaluation_agent/smoke_v2.py         # new generic smoke suite (frozen)
```

## Running

```bash
cd agent-system
# unit + integration tests (no Ollama, no npm; smoke tests launch Chromium)
../.venv/bin/python -m pytest tests -q

# one run (mechanics only, since playbooks are placeholders)
../.venv/bin/python -m daedalus_agent run --arm A3 --task dev-ecom-V1 --trial 1 --allow-placeholders

# a batch with a 20 s cooldown, resumable, model unloaded at the end
../.venv/bin/python -m daedalus_agent batch \
    --arms A1,A2,A3,A3m --tasks dev-ecom-V1 --trials 1 \
    --allow-placeholders --cooldown 20

../.venv/bin/python -m daedalus_agent unload          # ollama stop <model>
../.venv/bin/python -m daedalus_agent capabilities    # format-schema + ollama show, logged
```

`set=test` tasks are refused unless `--final` is passed.

## Results layout

```
agent-system/runs/<arm>/<task_id>/trial-<n>/
  final/src/            # final source
  final/dist/           # built site (works with the existing blind-pack/gallery tools)
  trace.jsonl           # one JSON event per line (append-only, flushed per event)
  run.log               # human-readable mirror, also printed to console
  summary.json          # per-agent and per-stage tables, status, failure stage
  calls/                # 0007-code-request.json / 0007-code-response.txt (exact artifacts)
```

`trial.json` is a superset of the baseline trial keys (`valid`, attempts/rounds, gate
result, ollama version, tokens, wall time) plus `arm`, `status`, `failure_stage`, `flags`.
Every result file is written through a write-once guard: an existing result is never
overwritten (the write is refused and logged); `--resume` renames a half-written run
folder to `<name>.incomplete-<timestamp>` instead of deleting it.

## Trace tooling

```bash
../.venv/bin/python tools_cli/summarize_trace.py  runs/A3/dev-ecom-V1/trial-1
../.venv/bin/python tools_cli/trace_to_html.py    runs/A3/dev-ecom-V1/trial-1
../.venv/bin/python tools_cli/runs_to_csv.py       runs
```

A worked example is checked in at `examples/run-A3-fake/A3/dev-ecom-V1/trial-1/`
(`summary.txt`, `trace.html`, `runs.csv`).
