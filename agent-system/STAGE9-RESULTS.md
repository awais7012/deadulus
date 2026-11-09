# Stage 9a — repair diagnostics + dev-sweep preparation

No sweep, no model runs. New files only inside `agent-system/` and `evaluation_agent/`; no frozen
file touched; results written once.

## Part 1 — repair diagnostics (read-only, from the Stage 8 A3 / A3m dev-ecom-V1 trial-1 runs)

Generated with `tools_cli/repair_diag.py <run_dir>` (read-only; it never edits a run).

**Headline:** in both arms the model returned the **same two files every round** — and in A3 the
three repair responses are **byte-identical** (`sha256 12261b7832d08470…`, 4859 bytes each; A3m:
`69e07d57e7808e71…`). The S4 `toFixed` crash is thrown by `src/CartPanel.jsx` and
`src/ProductCard.jsx`, but the controller sends only `src/App.jsx` and `src/index.css` for smoke
problems, so the file that actually contains the failing `toFixed` is **never sent**. The report
therefore points at code the model is shown, but the model only re-emits that code unchanged, and
the smoke fraction is identical before and after every round (3/8).

### A3 — arm A3, dev-ecom-V1, trial 1

### A3/dev-ecom-V1 (snapshots: 4, repair rounds: 3)

#### Round 1

**Problems sent** (4 lines), files sent: src/App.jsx, src/index.css

```
The smoke test on the built page reported these problems:
- At 375 px wide the page scrolls sideways: make wide elements use max-width:100% and let grids wrap
- clicking a button or link threw an error: Cannot read properties of undefined (reading 'toFixed')
- prices are not shown with a currency symbol or two decimals; money must be shown with two decimals
```
**Files the model returned**: `src/App.jsx` (applied), `src/index.css` (applied)

- `src/App.jsx`: +0/-0 lines (unchanged)

- `src/index.css`: +0/-0 lines (unchanged)

**Lines containing `toFixed`**
- `src/App.jsx` before: (none)  ->  after: (none)
- `src/index.css` before: (none)  ->  after: (none)

**375 px overflow CSS token counts (max-width / overflow / flex-wrap / grid-template-columns)**
- before: {'max-width': 1, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  ->  after: {'max-width': 1, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  (unchanged)

**Smoke**
- before: 3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}
- after:  3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}

**Conclusion:** Round 1: the model did NOT change the code the report pointed at (no watched file changed).

#### Round 2

**Problems sent** (4 lines), files sent: src/App.jsx, src/index.css

```
The smoke test on the built page reported these problems:
- At 375 px wide the page scrolls sideways: make wide elements use max-width:100% and let grids wrap
- clicking a button or link threw an error: Cannot read properties of undefined (reading 'toFixed')
- prices are not shown with a currency symbol or two decimals; money must be shown with two decimals
```
**Files the model returned**: `src/App.jsx` (applied), `src/index.css` (applied)

- `src/App.jsx`: +0/-0 lines (unchanged)

- `src/index.css`: +0/-0 lines (unchanged)

**Lines containing `toFixed`**
- `src/App.jsx` before: (none)  ->  after: (none)
- `src/index.css` before: (none)  ->  after: (none)

**375 px overflow CSS token counts (max-width / overflow / flex-wrap / grid-template-columns)**
- before: {'max-width': 1, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  ->  after: {'max-width': 1, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  (unchanged)

**Smoke**
- before: 3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}
- after:  3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}

**Conclusion:** Round 2: the model did NOT change the code the report pointed at (no watched file changed).

#### Round 3

**Problems sent** (4 lines), files sent: src/App.jsx, src/index.css

```
The smoke test on the built page reported these problems:
- At 375 px wide the page scrolls sideways: make wide elements use max-width:100% and let grids wrap
- clicking a button or link threw an error: Cannot read properties of undefined (reading 'toFixed')
- prices are not shown with a currency symbol or two decimals; money must be shown with two decimals
```
**Files the model returned**: `src/App.jsx` (applied), `src/index.css` (applied)

- `src/App.jsx`: +0/-0 lines (unchanged)

- `src/index.css`: +0/-0 lines (unchanged)

**Lines containing `toFixed`**
- `src/App.jsx` before: (none)  ->  after: (none)
- `src/index.css` before: (none)  ->  after: (none)

**375 px overflow CSS token counts (max-width / overflow / flex-wrap / grid-template-columns)**
- before: {'max-width': 1, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  ->  after: {'max-width': 1, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  (unchanged)

**Smoke**
- before: 3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}
- after:  3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}

**Conclusion:** Round 3: the model did NOT change the code the report pointed at (no watched file changed).

**Rollbacks:** none

### A3m — arm A3m, dev-ecom-V1, trial 1

### A3m/dev-ecom-V1 (snapshots: 4, repair rounds: 3)

#### Round 1

**Problems sent** (4 lines), files sent: src/App.jsx, src/index.css

```
The smoke test on the built page reported these problems:
- At 375 px wide the page scrolls sideways: make wide elements use max-width:100% and let grids wrap
- clicking a button or link threw an error: Cannot read properties of undefined (reading 'toFixed')
- prices are not shown with a currency symbol or two decimals; money must be shown with two decimals
```
**Files the model returned**: `src/App.jsx` (applied), `src/index.css` (applied)

- `src/App.jsx`: +0/-0 lines (unchanged)

- `src/index.css`: +2/-0 lines (changed)

**Lines containing `toFixed`**
- `src/App.jsx` before: (none)  ->  after: (none)
- `src/index.css` before: (none)  ->  after: (none)

**375 px overflow CSS token counts (max-width / overflow / flex-wrap / grid-template-columns)**
- before: {'max-width': 1, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  ->  after: {'max-width': 2, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  (CHANGED)

**Smoke**
- before: 3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}
- after:  3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}

**Conclusion:** Round 1: the model changed the code the report pointed at (src/index.css).

#### Round 2

**Problems sent** (4 lines), files sent: src/App.jsx, src/index.css

```
The smoke test on the built page reported these problems:
- At 375 px wide the page scrolls sideways: make wide elements use max-width:100% and let grids wrap
- clicking a button or link threw an error: Cannot read properties of undefined (reading 'toFixed')
- prices are not shown with a currency symbol or two decimals; money must be shown with two decimals
```
**Files the model returned**: `src/App.jsx` (applied), `src/index.css` (applied)

- `src/App.jsx`: +0/-0 lines (unchanged)

- `src/index.css`: +0/-0 lines (unchanged)

**Lines containing `toFixed`**
- `src/App.jsx` before: (none)  ->  after: (none)
- `src/index.css` before: (none)  ->  after: (none)

**375 px overflow CSS token counts (max-width / overflow / flex-wrap / grid-template-columns)**
- before: {'max-width': 2, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  ->  after: {'max-width': 2, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  (unchanged)

**Smoke**
- before: 3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}
- after:  3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}

**Conclusion:** Round 2: the model did NOT change the code the report pointed at (no watched file changed).

#### Round 3

**Problems sent** (4 lines), files sent: src/App.jsx, src/index.css

```
The smoke test on the built page reported these problems:
- At 375 px wide the page scrolls sideways: make wide elements use max-width:100% and let grids wrap
- clicking a button or link threw an error: Cannot read properties of undefined (reading 'toFixed')
- prices are not shown with a currency symbol or two decimals; money must be shown with two decimals
```
**Files the model returned**: `src/App.jsx` (applied), `src/index.css` (applied)

- `src/App.jsx`: +0/-0 lines (unchanged)

- `src/index.css`: +0/-0 lines (unchanged)

**Lines containing `toFixed`**
- `src/App.jsx` before: (none)  ->  after: (none)
- `src/index.css` before: (none)  ->  after: (none)

**375 px overflow CSS token counts (max-width / overflow / flex-wrap / grid-template-columns)**
- before: {'max-width': 2, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  ->  after: {'max-width': 2, 'overflow': 0, 'flex-wrap': 0, 'grid-template-columns': 2}  (unchanged)

**Smoke**
- before: 3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}
- after:  3/8 {'S1': 'PASS', 'S2': 'PASS', 'S3': 'FAIL', 'S4': 'FAIL', 'S5': 'PASS', 'E-a': 'NOT_FOUND', 'E-b': 'NOT_FOUND', 'E-c': 'FAIL'}

**Conclusion:** Round 3: the model did NOT change the code the report pointed at (no watched file changed).

**Rollbacks:** none

**One factual sentence per round.** A3: round 1 *did not* change the pointed-at code (0/0 lines in
both files); round 2 *did not*; round 3 *did not*. A3m: round 1 *changed* `src/index.css` (+2/-0,
`max-width` count 1→2) but the smoke stayed 3/8; rounds 2 and 3 *did not* change anything.

**No repair path change was made in this stage** (per the brief). The two facts above — the
controller sends the wrong files, and the model echoes them unchanged — are inputs to the dev-sweep
tuning rule, not to a code change here.

## Part 2 — arms B and D (baseline wrappers)

* **B** = no system prompt (`baseline_messages(prompt, None)` → `[Human]`).
* **D** = the `sys-domain` text exactly as stored in `config/system_prompts.json`
  (`[System(sys-domain), Human]`), byte-for-byte, hash-checked.
* Both reuse the baseline harness path: `num_predict` 8192 (`num_predict.single_shot`), the frozen
  extractor, `check_react` (build + TEMPLATE_DEFAULT gate + 404), and the verbatim-error repair loop
  (max 3 attempts) with the same `REPAIR_PREFIX`.
* **E-commerce only**: B/D raise `RefuseToRun` for any task that routes to another site type.
* Runs are marked `arm: B|D` in `trial.json` (plus `system_prompt_id` / `system_prompt_sha256`).
* **Verified against the stored baseline**: `tests/test_stage9a.py` compares
  `baseline_messages()` with the stored `attempt-1.meta.json` for V1 (B and D): identical message
  roles, identical `sent_chars` (770), and D's system-message sha256 equals the stored
  `system_prompt_sha256`. The repair prefix and `MAX_ATTEMPTS` are asserted equal to
  `runner/run.py`.

## Part 3 — measurement smoke + uniform `valid`

* After the final artifact exists, arms **B, D, A1, A2** get a **measurement-only** smoke_v2 run
  (logged with `measurement: true`). It never gates, repairs or changes status.
* Every `trial.json` now carries `valid` (builds, gate ok, no 404 — the uniform cross-arm
  definition), `smoke_fraction`, `smoke_score`, `smoke_applicable`, `smoke_pass`, `smoke_not_found`.
  A3/A3m report the smoke numbers of their **final artifact** (the best snapshot).
* `runs_to_csv.py` gained `smoke_fraction`, `smoke_score`, `smoke_applicable`, `smoke_pass`,
  `smoke_not_found`, and `valid` now reads the uniform field.

## Part 4 — rescore of the stored baseline (reference only)

`evaluation_agent/rescore/` (`rescore.py`, `rescore.csv`, `README.md`). Read-only over
`results-sys-domain/`; 27 of 30 cells are valid (3 skipped: `V2/B/trial-3`, `V4/B/trial-3`,
`V5/B/trial-3`).

| variant/condition | n | mean fraction | build | E-a/E-b/E-c passes |
|---|---|---|---|---|
| V1/B | 3 | 0.625 | 0.40.8 | 0/0/3 |
| V1/D | 3 | 0.833 | 0.40.8 | 1/1/3 |
| V2/B | 2 | 0.688 | 0.40.8 | 1/1/2 |
| V2/D | 3 | 0.750 | 0.40.8 | 1/0/3 |
| V3/B | 3 | 0.542 | 0.40.8 | 0/0/3 |
| V3/D | 3 | 0.750 | 0.40.8 | 0/0/3 |
| V4/B | 2 | 0.750 | 0.40.11 | 1/0/2 |
| V4/D | 3 | 0.917 | 0.40.11 | 2/2/3 |
| V5/B | 2 | 0.688 | 0.40.11 | 0/0/2 |
| V5/D | 3 | 0.750 | 0.40.11 | 0/0/3 |
| **overall B** | 12 | **0.646** | | |
| **overall D** | 15 | **0.800** | | |

**Reference only**: V1-V3 ran on Ollama **0.40.8**, V4-V5 on **0.40.11**, and agent-system runs use
**0.40.15** — the builds differ, so these numbers are not comparable to agent-system runs. On this
stored sample `sys-domain` (D) scores higher than no system prompt (B); n is small and the builds
are split, so that is descriptive, not a tested difference. Never written into the old results
folders.

## Part 5 — dev sweep plan + freeze

* `evaluation_agent/dev-sweep-plan.md` (sha256
  `8cc1d8710d406308eedd887e6a5dc1e33ee58ff988cb5c18796736d7a85190d3`, stored in
  `dev-sweep-plan.md.sha256`) — written and hashed **before** anything runs.
* **Run count: 52 runs** — 26 cells × 2 trials: `dev-ecom-V1/V2/V3` run 6 arms each (B, D, A1, A2,
  A3, A3m), `dev-portfolio-1` and `dev-landing-1` run 4 arms each (A1, A2, A3, A3m).
  Interleaved **trial → task → arm** so a pause leaves whole (task, trial) blocks.
* **Estimated duration ≈ 6 h 37 min of runs (≈ 6 h 54 min including 20 s cooldowns)**, from the
  measured per-arm minutes (A1 3.1, A2 5.9, A3 12.7 mean, A3m 10.5 mean) with B 6.0 / D 6.5 as
  estimates (no measurement yet). Dominated by A3/A3m; treat as ±50 %.
* **Tuning rule** (in the plan): iteration 0 = the sweep; at most **two** tuning iterations, allowed
  to change only the playbook texts, the plan prompt, the repair prompt and the smoke
  problem-report templates — never tools, guards, budgets or the smoke checks. Each iteration is
  re-run on dev tasks only, arms A2 + A3, 1 trial per task (10 runs), with a version tag and hashes.
* **Freeze**: `tools_cli/make_frozen.py` writes `agent-system/FROZEN.json` (hashes of every config,
  stage prompt, playbook, schema, task and `smoke_v2.py`) — to be run after tuning. **Test-set tasks
  are refused in code until it exists** (`config.require_frozen_for`, called from `run_arm` and
  `cmd_batch`); not created in this stage, so test tasks remain blocked.
* Reporting is **descriptive only** — counts, fractions, failure-stage distributions; no
  helpful/harmful labels and no declared winner.

## Part 6 — graceful pause

* `agent-system/STOP` present → the batch starts nothing new, logs a `paused` event to
  `runs/paused.jsonl` (same envelope as a trace event; schema-valid), unloads the model, exits 0.
* `--max-minutes N` → the current run finishes, then the batch pauses the same way.
* `--resume` → complete cells are skipped; half-written cells are quarantined
  (`*.incomplete-<ts>`), never overwritten.
* Tests: `test_stop_file_pauses_and_starts_nothing`, `test_max_minutes_pauses_after_current_run`,
  `test_resume_skips_complete_cells`.

## Part 7 — tests

**145 passed** (was 123), including the trace-completeness test (which validates every event,
now including `paused`).

## STOP

No sweep, no model runs, no test-set runs. Stage 9a is complete.
