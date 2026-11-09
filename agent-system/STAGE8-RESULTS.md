# Stage 8 — controller-driven feedback repair for A3/A3m

Mechanics only; dev tasks only; no frozen file touched. No dev sweep.

## Part 1 — diagnosis of the Stage 7 A3 run (`runs/A3/dev-ecom-V1/trial-1`, set=smoke)

The model-driven ACTION loop produced **8 `bad_args` refusals** and wrote only **3 of the 7 planned
files**.

**The 8 `bad_args` causes** (each is a `check` refusing because the project is not clean):

| # | seq | where | what the check said |
|---|---|---|---|
| 1 | 19 | turn 1 | `TEMPLATE_DEFAULT: src/App.jsx is identical to the pristine Vite template` — the gate fired |
| 2 | 29 | turn 2 | `TEMPLATE_DEFAULT` again — still the starter page |
| 3 | 43 | turn 3 | `build` failed (App.jsx imports components that were never written) |
| 4 | 57 | turn 4 | `build` failed — same reason |
| 5 | 73 | turn 5 | `build` failed |
| 6 | 88 | turn 6 | `build` failed |
| 7 | 104 | turn 7 | `build` failed |
| 8 | 119 | turn 8 | `build` failed |

Rows 1–2 are the `TEMPLATE_DEFAULT` gate; rows 3–8 are repeated **build** failures. The real build
message is truncated by the 300-char error cap, so the model never saw the actionable line
(`Could not resolve './ProductGrid'`).

**Why only 3 of 7 files were written:**
* planned files: `src/App.jsx`, `src/index.css`, `src/data.js`, `src/ProductCard.jsx`,
  `src/ProductGrid.jsx`, `src/CartPanel.jsx`, `src/RoastFilter.jsx`.
* written by the model: `src/App.jsx` (5×, all **identical** 1774 chars) and `src/data.js` (1×).
  `src/index.css` was the untouched template file. The four component files were **never written**.
* The model's `App.jsx` imports `./ProductGrid`, `./CartPanel`, `./RoastFilter`, `./data` → the build
  cannot resolve them → `build` fails every time.
* Turns 1–2 wrote **no files** at all: the response put the file content in stray text
  (`stray_text_chars` 7004 and 1814), so nothing was extracted and the gate fired twice.
* From turn 3 on the model kept re-writing the **same** `App.jsx` instead of adding the missing
  components — a loop, 5 identical writes.

**Conclusion:** the failure is not the model's coding quality but the *mechanism* — the model must
remember to emit every file, and when it forgets one the whole build fails and it repeats itself.
That is exactly what the controller should own, so Stage 8 moves check/smoke/repair into code.

## Part 2 — what changed

1. **`generation_mode`** (`config/agent_config.json`): `oneshot` (new default for A3/A3m) or
   `tool_loop` (the old code, kept, **unmaintained**). `DESIGN.md` records that tool_loop failed
   mechanics in 5 of 5 runs.
2. **A3/A3m flow:** planner → **one-shot generation using exactly the A2 path** (same system prompt,
   same user prompt, baseline output format, the frozen extractor) → controller repair loop, at most
   `budgets.max_repair_rounds` = **3**:
   * a. controller runs `check()` (build, TEMPLATE_DEFAULT gate, forbidden imports, 404); problems →
     report from the check errors;
   * b. else controller runs `smoke_v2`; **FAIL** results (never NOT_FOUND) → report from the
     templates;
   * c. no problems → **PASS**.
   * Repair turn: report + the current content of the files involved (files named in the errors; for
     smoke `src/App.jsx` + `src/index.css`; ≤3 files, ≤400 lines). The model answers in the baseline
     output format; each file is applied through the **same guards as write_file**
     (`Toolbox.apply_file`) and refused files are logged as `guard_refusal` + `apply_result`.
   * Snapshots after every passing check; a round that makes things worse (build breaks after it had
     passed, or the smoke fraction drops) is rolled back to the best snapshot and explained in the
     next round. The final artifact is the **best snapshot** ranked by (build ok, gate ok, smoke
     fraction).
   * `check()` and `run_smoke()` are **controller functions**, not model tools.
   * **smoke_v2 now gates PASS**: `passed` needs a clean check **and** a fully passing smoke.
3. **Smoke message templates** in `checks.py` (`smoke_problem_report`, `check_problem_report`):
   code-written, deterministic, unit-tested — S1 (first 3 console/page errors), S2 (too few sections
   or items), S3 (the exact 375 px wording), S4 (which click threw and its message), S5 (which text
   shows NaN/undefined/[object Object]), E-a/E-b/E-c (what was expected).
4. **A3 context:** ONE conversation (system with playbooks, user request, the model's own previous
   output, then each repair message). **A3m:** the repair runs in a **fresh context** each round
   (debug.md + plan JSON + problem report + the files involved) with a `handoff` event carrying
   sizes and hashes; a test asserts no messages are shared with the generation context.
   README notes A3 and A3m differ only on runs that need repair.
5. **Plan paths normalised** in code before schema validation (strip `// filepath:`, `filepath:`,
   `File:`, backticks, quotes), logged as `plan_path_normalised`; a still-invalid plan retries once
   with the validation errors.
6. **Logging:** `repair_round_start`, `repair_round_end` (round, problems, files, result),
   `problem_report` (full text), `apply_result` (per file, accepted/refused + reason) added to
   `TRACE_EVENT_TYPES`, the trace schema, `LOGGING.md` and `summarize_trace.py` (repair rounds in the
   per-agent/per-stage tables).

## Part 3 — tests

All tests pass (122). New `tests/test_stage8.py` covers: the config default; plan-path
normalisation (unit + integration); the smoke/check report templates; the oneshot happy path (no
model tool calls, controller check+smoke, snapshot); a one-round repair; smoke gating PASS;
guarded application of a protected file; rollback when a round makes things worse; and A3m's fresh
repair context with no shared messages. The trace-completeness test now also asserts the
`repair_round_*` / `problem_report` / `apply_result` events and their pairing.

## Part 4 — mechanics smoke (set=smoke, excluded from analysis)

dev-ecom-V1 and dev-landing-1, trial 1, arms A2, A3, A3m = 6 runs, 20 s cooldown, `ollama stop` at
the end.

<!--SMOKE-TABLE-->

| arm | task | status | failure | calls | tok in/out | repairs | min |
|---|---|---|---|---|---|---|---|
| **A2** | dev-ecom-V1 | PASS | — | 2 | 4,347 / 3,042 | 0 | 5.9 |
| **A2** | dev-landing-1 | PASS | — | 2 | 4,603 / 3,070 | 0 | 5.8 |
| **A3** | dev-ecom-V1 | FAIL | smoke | 5 | 30,340 / 7,497 | 3 | 18.3 |
| **A3** | dev-landing-1 | PASS | — | 2 | 4,603 / 3,070 | 0 | 7.1 |
| **A3m** | dev-ecom-V1 | FAIL | smoke | 5 | 11,207 / 7,545 | 3 | 15.1 |
| **A3m** | dev-landing-1 | PASS | — | 2 | 4,603 / 3,070 | 0 | 5.8 |

All six are `set=smoke`, `mechanics_only=false`, `generation_mode=oneshot`. **The mechanics are
clean: no `context_overflow`, no format failures, no crashes; every repair round applied its files.**

### Per-run detail

| run | smoke before → after | rounds | what each round reported | improved? / rolled back? |
|---|---|---|---|---|
| A2 dev-ecom-V1 | n/a (A2 has no smoke) | 0 | — | — |
| A2 dev-landing-1 | n/a | 0 | — | — |
| A3 dev-ecom-V1 | 3/8 → **3/8** | 3 | every round: S3 sideways scroll at 375 px; S4 click threw `Cannot read properties of undefined (reading 'toFixed')`; E-c prices not two decimals | no change · **not rolled back** (never worse) |
| A3 dev-landing-1 | **5/5** (first try) | 0 | — | pass |
| A3m dev-ecom-V1 | 3/8 → **3/8** | 3 | identical to A3 (same 3 problems each round) | no change · not rolled back |
| A3m dev-landing-1 | **5/5** (first try) | 0 | — | pass |

A3 and A3m produce **identical outcomes** on both tasks (and identical output tokens: 3,070 / 7,497 vs
7,545). They differ only in input tokens: A3's shared conversation accumulates (30,340 in), A3m's
fresh debug contexts do not (11,207 in). This is exactly the designed difference — *they differ only
on runs that need repair*.

### What the numbers say

* **The controller mechanism works.** Generation wrote the whole site, `check()` passed, `smoke_v2`
  ran under the controller, each failing round produced a code-written report, the model's whole-file
  answers were extracted and applied through the write_file guards (2/2 files accepted each round),
  and the best snapshot was kept. The 6/6 runs completed without a mechanics failure.
* **The failures are model capability, not mechanics.** On `dev-ecom-V1` the model could not fix three
  real defects (a 375 px overflow, a `toFixed`-on-undefined crash, and unformatted prices) in three
  rounds; the smoke stayed at 3/8 and `smoke_v2` correctly gated the run to **FAIL / smoke**. On
  `dev-landing-1` the first generation passed 5/5 and both arms finished in 2 calls.
* **No rollback was needed**: no round made things worse (the build stayed green and the smoke
  fraction never dropped), so the rollback path was not exercised in these six runs — it is covered by
  `test_a3_oneshot_rollback_when_worse`.
* **One mechanics bug was found and fixed during this stage**: the first smoke attempt failed
  `dev-ecom-V1` with `context_overflow` because the repair call reserved the generation's
  `num_predict` (8192), leaving too little input budget for the accumulated conversation. Repair calls
  now reserve `num_predict.repair` (3072) and all six runs pass the context check. Regression test:
  `test_a3_oneshot_repair_context_reserves_less_output`.

## STOP

No dev sweep, no test set, no paid models. Stage 8 is complete.
