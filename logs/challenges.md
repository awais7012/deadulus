# Challenges log (append-only)

## 2026-10-23 -- Extractor deleted real code; React results for 4 configs invalidated
- WHAT HAPPENED: react-mode extraction removed each code block's first line unconditionally,
  to drop the `// filepath:` label. When a model put that label on the line BEFORE the fence
  (which most did), the deleted line was real code -- for example `.App {` at the top of App.css.
- HOW IT SURFACED: six React build failures that all ended in a lightningcss minify error about an
  "Invalid token in pseudo element". The quoted source was `}` followed by a bare declaration.
- CAUSE: inconsistency between label MATCHING (tolerant of placement) and label STRIPPING (still
  assuming inside). One line: `body = code.split("\n",1)[1]`.
- FIX: _parse_path returns where the label was found; strip only when it was inside the block.
  Unit test runner/test_extract.py added (7 cases) and passing.
- WHAT WAS LOST: the React outcomes for llama3.1-8b, qwen2.5-coder-7b, qwen3-8b and
  qwen3-8b-nothink, including their repaired attempts (which were driven by the false error).
  deepseek-coder-6.7b's React results are unaffected. P1 is unaffected.
- WHAT WE DID NOT DO: no model output was edited, no results were deleted or overwritten; the
  invalid trials carry an INVALID.json marker and stay on disk as evidence.
- LESSON: when widening a parser's acceptance, check every consumer of the parse result, not just
  the matcher.

## 2026-10-23 -- TEMPLATE_DEFAULT: a "passed" build that was the untouched starter page
- WHAT HAPPENED: five trials were recorded as `passed` although the artifact was the pristine
  Vite starter page ("Count is 0"), not the model's app. In each case the model's answer never
  replaced `src/App.jsx`; deepseek additionally wrote components (`ProductGrid.jsx`,
  `ProductList.jsx`, `Cart.jsx`) that nothing imports.
- HOW IT WAS FOUND: while auditing why deepseek showed 0/6 e-commerce features on apps the
  mechanical check called passing. Dumping the served page's body text showed the starter page.
  Then every built React trial's `src/App.jsx` was compared byte-for-byte with the template's:
  5 of 20 built trials were template-default and all had been labelled `passed`.
- WHAT IT AFFECTED (all five):
  * deepseek-coder-6.7b  p3 e-commerce  trial 1  (attempt 2)
  * deepseek-coder-6.7b  p3 e-commerce  trial 2  (attempt 2)
  * llama3.1-8b          p2 react todo  trial 3  (attempt 2)
  * qwen2.5-coder-7b     p2 react todo  trial 1  (attempt 2)
  * qwen2.5-coder-7b     p2 react todo  trial 2  (attempt 2)
  In every one of the five, the REPAIR LOOP STOPPED because the template page passed the
  mechanical check. The loop was not told the model had produced nothing; it saw a clean build
  and a clean console and stopped. That is the root cause of the false passes.
- FIX: `runner/check.py` now runs `template_default_gate()` after a successful build and before
  the browser check. An artifact fails with stage `template_default` when either (a) `src/App.jsx`
  is identical to the pristine template, or (b) model-written source files exist and none of them
  is reachable from `src/main.jsx` through relative imports. The failure text is fed back through
  the normal repair loop, so the model is told what is wrong instead of the loop stopping.
  Unit tests: `runner/test_template_gate.py` (3 cases: template -> flagged, orphan component ->
  flagged, genuine model-written App.jsx -> not flagged), 3/3 passing.
- SCOPE OF THE FIX: applies to new runs only. No existing result was deleted, regenerated or
  overwritten; the five historical trials keep their original label on disk and are re-labelled
  only in REPORT.md, with the original label preserved in a notes column.
- DATE: 2026-10-23.
- LESSON: a mechanical check that only asks "does it build and run" cannot distinguish the
  model's app from the scaffold it was handed.

## 2026-10-24 -- Paid Opus 5.5 runs executed through a different tool (Antigravity)
- WHAT HAPPENED: the `anthropic/claude-opus-5.5` paid runs were executed through **Antigravity**,
  not Command Code. They used `runner/paid_pilot_opus.py`, which is a superset of the
  `runner/paid_pilot.py` the gpt-6-luna runs used (adds v2 checks and a blind-ratings screenshot
  pair). All other stages were driven by Command Code.
- CAUSE: the **Command Code usage limit ran out** part-way through the paid stage; Antigravity was
  used to finish it.
- WHAT IT AFFECTS: (a) provenance — two different tools produced the paid tree; (b) the harness is
  not byte-identical — `paid_pilot_opus.py` differs from `paid_pilot.py` in the cost guard
  (threshold 1.00 -> 1.40 and pre-call projected vs post-call cumulative), the `max_tokens` and
  `SUBDIR` **defaults**, and the cost basis; the prompt text, temperature, seed, extractor, gate,
  404 rule, repair loop, 3-attempt cap, truncation policy and frozen-suite + E7 invocation are the
  same code path. Full comparison: `logs/opus-runner-comparison.md`.
- WHAT WAS LOST / RISK: the Opus cost figures are OpenRouter *key spend delta* based, not
  catalogue-price based, so they are not directly comparable to the gpt-6-luna cost figures. The
  Antigravity driving agent model is **not recorded** anywhere in the repo (the Command Code
  stages' agent model is the recorded one, `deepseek/deepseek-v4-flash`).
- WHAT WE DID NOT DO: no existing result, screenshot or frozen test was changed; the gpt-6-luna
  artefacts and every local result are untouched, and nothing was deleted or overwritten. The
  Opus tree under `results-paid/anthropic-claude-opus-5.5/` is additive.
- LESSON: when a stage is run under a different tool, record the tool its artefacts were produced
  by alongside the model, because "same prompt, same parameters" is not the same as "same harness".
- DATE: 2026-10-24.

## 2026-10-26 -- sys-domain run stopped mid-stage for laptop heat; resume path
- PROBLEM: the sys-domain stage (30 generations) was running hot; at ~75 minutes the operator
  stopped it. Local generation is the whole cost: the D condition (system prompt) produces much
  longer answers than B, so D trials averaged 251-342 s of generation against 98-191 s for B on
  the same variant. Projected total was roughly 100-115 minutes against the ~60-minute target,
  so the 1-hour budget was not met. Cause: output length, not a fault in the harness.
- HOW IT WAS STOPPED: not killed mid-write. The waiter watched for the next `trial.json` to appear
  (which is written after `final/dist` is copied, i.e. the cell is complete), waited 2 s, then sent
  SIGINT; SIGTERM followed when SIGINT was not enough. 19 of 30 cells were complete at that point
  and no cell directory was left half-written. `ollama stop qwen2.5-coder:7b` unloaded the model;
  no harness process was left running.
- FIX: `run_sysdomain.py --resume` (see logs/methodology-changes.md, same date). Completed cells are
  skipped by their `trial.json`; a half-written cell is quarantined by rename, never overwritten.
- NO HAND-FIXING: no generated code was edited, and no result was re-run or re-scored.
- DATE: 2026-10-26.

## 2026-10-26 -- sys-domain run interrupted once for thermal reasons, then resumed
- INTERRUPTION: the sys-domain stage was stopped **once**, deliberately, because the laptop was
  overheating. It stopped **after V4-B-t1**, the 19th of 30 cells:
  - `results-sys-domain/V4/B/trial-1/trial.json` written 2026-10-26T05:13:46-0700
    (2026-10-26T12:13:46Z) -- the last cell completed before the stop.
  - stop signalled 2026-10-26T05:12-05:13-0700 (2026-10-26T12:12-12:13Z): the waiter watched for the
    next `trial.json` (written only after `final/dist` is copied, so the cell is complete), paused
    2 s, then sent SIGINT, escalating to SIGTERM. `ollama stop qwen2.5-coder:7b` unloaded the model.
  - No cell directory was left half-written; 19 complete cells, 11 remaining (V4-B-t2, V4-B-t3,
    V4-D-t1..t3, V5-B-t1..t3, V5-D-t1..t3).
- RESUMPTION: 2026-10-26T07:06-0700 (2026-10-26T14:06Z), `runner/run_sysdomain.py --resume`. The 19
  completed cells are skipped by their `trial.json` and are not re-generated, re-scored or
  overwritten; only the 11 missing cells are generated. Same model (`qwen2.5-coder:7b`), same
  variants, same `sys-domain` system prompt (sha256 `f128f5cd...`), same seeds (seed = trial number),
  same profile (temp 0.2, num_ctx 12288, num_predict 8192), same extractor, gate, strict 404 rule,
  3-attempt repair loop and 20 s pause between generations.
- CAVEAT RECORDED BEFORE THE FACT: the resumed cells start from a **cooler machine** -- the laptop
  had cooled during the pause, and the first resumed generation did not face the sustained thermal
  load of the earlier ones. Generation **wall time may therefore be shorter in the resumed cells**
  than it would have been in a single continuous run. Seeds and every generation setting are
  unchanged, so this affects **timing only, not the sampled outputs**; wall-time comparisons between
  the pre-interruption cells (V1-V3, V4-B-t1) and the resumed cells (V4, V5) should be read with
  that in mind. No temperature, sampling or context parameter differs.
- DATE: 2026-10-26.

## 2026-10-26 -- sys-domain resume blocked: Ollama auto-updated 0.40.8 -> 0.40.11
- WHAT HAPPENED: the resume was started at 2026-10-26T07:06-0700 (14:06Z) with
  `runner/run_sysdomain.py --resume`. It skipped the 19 completed cells, then the pre-flight
  version guard fired and the stage aborted **before any generation**:
  `STOP -- Ollama version drifted: 0.40.11 != pinned 0.40.8`.
- EVIDENCE: `curl /api/version` reports **0.40.11** (the CLI also reports 0.40.11); all 19 completed
  cells record `ollama_version: 0.40.8` in their `attempt-*.meta.json`. The update happened during
  the thermal pause between the first run and the resume -- the same auto-update behaviour seen
  earlier in the study (0.40.6 -> 0.40.8 on 2026-10-23), which is why the guard exists.
- EFFECT: nothing was generated, nothing was overwritten, no cell is half-written. Still 19/30
  complete, all at 0.40.8. The 11 remaining cells (V4-B-t2, V4-B-t3, V4-D-t1..t3, V5-B-t1..t3,
  V5-D-t1..t3) were not run.
- WHY NOT JUST CONTINUE: the pre-registered plan (`evaluation/sys-domain-plan.md`) names Ollama
  version drift as a stop condition and requires the same runtime for the whole stage. Generating
  the remaining cells (all of the held-out set V4/V5) on 0.40.11 would put the in-domain and
  held-out halves of this experiment on two different Ollama builds, and would silently break the
  frozen comparison. The guard is doing its job; the decision to continue at 0.40.11 -- or to
  restore 0.40.8 -- is the operator's, not the harness's.
- DATE: 2026-10-26.

## 2026-10-26 -- drift probe: 0.40.8 vs 0.40.11 reproduce byte-for-byte
- WHAT: per `evaluation/sys-domain-plan-addendum-2.md`, V1-B-t1 and V1-D-t1 were regenerated on
  **0.40.11** with the same seed and settings into `results-sysdomain-probe/` (a separate tree that
  never enters analysis), and compared against the 0.40.8 originals in `results-sys-domain/`.
  Comparison script: `runner/probe_compare.py`; raw data: `evaluation/drift-probe.json`.
- RESULT (identical in every compared respect):

  | cell | raw identical (byte-for-byte) | raw bytes/lines | extracted files | outcome / attempts / stage | output tokens | generation wall (s) | smoke |
  |---|---|---|---|---|---|---|---|
  | V1-B-t1 | **yes** (`6746d4a8e255a32c...`) | 4048/144 = 4048/144 | 12 = 12 | passed / 1 / ok = passed / 1 / ok | 1232 = 1232 | 104.389 -> 104.122 | 3/5 = 3/5 |
  | V1-D-t1 | **yes** (`cdbbe87a0545e1a3...`) | 7379/315 = 7379/315 | 12 = 12 | passed / 1 / ok = passed / 1 / ok | 2128 = 2128 | 189.346 -> 190.953 | 3/5 = 3/5 |

- READING: for these two requests the Ollama update changed **nothing** in the generated output --
  same bytes, same token count, same build and smoke result -- and wall time moved by under 2 s.
  This is evidence that the 19 cells generated on 0.40.8 and the cells generated on 0.40.11 are
  comparable in practice, but it is n=2 and is reported as a probe, not as proof.
- NOTE: the originals' `trial.json` predates the `ollama_version` field added with the amendment, so
  it reads `None` there; their `attempt-1.meta.json` records **0.40.8**, and every cell generated
  after the amendment records the observed version **and** the pinned version in both files.
- DATE: 2026-10-26.

### 2026-11-08 -- Daedalus agent system: bugs found and fixed while building and testing (new files only)
All fixes are in NEW files under `agent-system/` (and `evaluation_agent/`); no frozen file was touched.
- BUG: the action-protocol parser only tried its tolerant pass when the strict pass produced an error,
  so a response in all-lowercase `action:` form (no structural error, just no recognised blocks) was
  reported "no ACTION block found" instead of being parsed. FIX: `parse()` now tries the tolerant pass
  whenever the strict pass does not yield a valid action list. CAUSE: the tolerant-pass gate was on
  `errors or unterminated`, not on "parsed nothing". EFFECT: would have wasted format retries on every
  lowercase turn. TEST: `tests/test_protocol.py::test_tolerant_lowercase_action`.
- BUG: `Toolbox._dispatch` passed the Action to `list_files`/`check`/`run_smoke`, which take no
  argument, raising `TypeError` (surfaced as a `tool_error` refusal). FIX: zero-arg tools are called
  through lambdas. TEST: `tests/test_tools.py::test_list_files`, `test_run_smoke_requires_build`.
- BUG: budget exhaustion was overwritten to `PASS` by the final check in `_finalize`, so a run that
  ran out of calls could be reported as a success. FIX: a `BUDGET_EXHAUSTED` run keeps that status and
  is flagged; the artifact is the last passing snapshot (restored) or the last state. TEST:
  `tests/test_integration_fake.py::test_a3_budget_exhaustion`.
- BUG: the tracer's summary double-counted refusals (once from `guard_refusal`, once from
  `tool_result ok=false`). FIX: count refusals from `guard_refusal` only. TEST: exercised by the
  integration runs; `summary.json.refusals_by_reason`.
- NOTE (ambiguity, conservative default chosen -- see DESIGN.md "Open questions"): the build spec does
  not define what happens if a model emits more than 6 actions in one turn; we treat it as a parse
  failure rather than silently truncating.
- NOTE (ambiguity, conservative default chosen): "passed" is defined as the final build+gate+runtime
  check passing with no file changed since, matching the baseline's meaning, rather than trusting a
  model's `finish`.
- DATE: 2026-11-08.

### 2026-11-08 -- Stage 6: protocol-robustness fixes (agent-system only)
Driven by the Stage 5 smoke. No frozen file touched; no prompt tuning for quality.
- CHANGE 1 (too many actions): >6 ACTION blocks per turn was a parse failure (Stage 5: A3m hit it at
  8 and 7). Now the parser returns every action and the loop executes the FIRST 6, ignores the rest,
  tells the model in TOOL RESULTS ("N further actions were ignored; send them in your next turn"),
  and logs `actions_truncated` (count/kept/total). Files: protocol.py, stages.py, trace.py, schema.
  Cause: an over-strict parser rule; Effect: format retries and wasted turns. Tests added.
- CHANGE 2 (unterminated blocks, tolerant): (a) `<<<OLD` with no `OLD>>>` is terminated by the next
  `<<<NEW`; (b) `<<<NEW`/`<<<BODY` with no terminator is accepted ONLY when done_reason=stop, ending
  at the message end; a length turn is still rejected as truncated. Each logs `tolerant_terminator`
  with the rule name. Files: protocol.py, stages.py. Cause: the model emits edit blocks with the OLD
  marker left open (Stage 5 A3m). Tests added, incl. the length case.
- CHANGE 3 (stale OLD text): `edit_file` no_exact_match now returns the 8 best-matching lines of the
  current file (difflib, with line numbers) plus a "rewrite small files with write_file" hint, and
  that text is appended to the TOOL RESULTS line the model sees. read_file numbering is display-only.
  code.md/repair.md gained the under-150-lines rule (v0.1 draft, new hashes). Files: tools.py,
  stages.py, config/stages/{code,repair}.md. Cause: Stage 5 A3 burned 4/8 tool actions on stale OLD.
- CHANGE 4 (brief runaway): CAUSE established by reading the Stage 5 brief responses -- the model
  ignored the brief instruction and emitted a full src/App.jsx, cut off by the 768 cap; it was not
  repetition or rambling. FIX: brief num_predict 768 -> 300, stop sequences ["```","\n\n"], and a
  tolerant brief parser that strips code and keeps only the SITE_TYPE..STYLE block. Files:
  config/agent_config.json, stages.py.
- CHANGE 5 (baseline compatibility): diffed A1 against the sys-domain/B path. One real difference:
  num_predict was 6144 vs the baseline react profile's 8192 -> fixed (num_predict.single_shot=8192).
  The extra SystemMessage is intended (A1 is the system-prompt arm).
- CHANGE 6 (Ollama): recorded that agent-system runs on 0.40.15 while earlier trees ran on 0.40.8 /
  0.40.11; pin kept at the installed version; REPRODUCE.md warns that cross-build comparison needs a
  baseline re-run.
- DATE: 2026-11-08 (Stage 6).

### 2026-11-08 -- Stage 7: content install + protocol simplification (agent-system only)
- WHY: Stage 5/6 showed the 7B model follows the USER message, not the system message, and cannot
  reproduce exact OLD text; so a stage other than "build the app" is better removed, and exact-match
  edit_file is the wrong repair mechanism.
- CHANGE (Brief removed): `use_brief=false` by default in all arms; the planner takes the RAW user
  request. Code kept behind the flag for ablation. Cause: Stage 5/6 briefs were full App.jsx.
- CHANGE (edit_file off): `tools_enabled` default excludes edit_file; a disabled tool returns REFUSED
  `tool_disabled` + the enabled list; the code/debug protocol block is generated from `tools_enabled`.
- CHANGE (unusable edit): `<<<OLD` with no `<<<NEW` -> controller message "Use write_file with the
  whole file instead", logged `edit_redirect`, NOT a format strike. Cause: Stage 6 A3 failed format on
  exactly this turn shape.
- CHANGE (content): playbooks v1 (Appendix B), stage prompts v1 (Appendix A, old kept as *.v0.md),
  dev-portfolio-1 / dev-landing-1 tasks (Appendix C, FINAL). Plan schema now requires `must_have`.
- FLAGGED (not fixed): the injected PLAYBOOKS block is over the 1,400-token limit for e-commerce
  (1,700), dashboard (1,541), portfolio (1,466) and landing (1,427); config/site_types.json lists
  FOUR design-* playbooks (the brief's size note said three), which the v1 plan prompt also names.
  design-colour alone is 405 tokens. All six palette presets PASS the WCAG contrast thresholds.
- DATE: 2026-11-08 (Stage 7).

### 2026-11-09 -- Stage 8: A3/A3m become controller-driven oneshot + feedback repair
- WHY: the model-driven ACTION tool loop failed mechanics in 5 of 5 runs (A3 x3, A3m x2). The Stage 7
  A3 run produced 8 bad_args refusals (2 TEMPLATE_DEFAULT gate + 6 build) and wrote only 3 of the 7
  planned files: the model wrote App.jsx five times, all identical, importing four component files it
  never wrote; the build could not resolve them, and it looped. The failure is mechanical, not
  coding-quality, so check/smoke/repair move into code.
- CHANGE: `generation_mode` added; default `oneshot` for A3/A3m. Generation now uses the EXACT A2 path
  (same system/user messages, baseline output format, frozen extractor). `tool_loop` is kept but
  unmaintained.
- CHANGE: `check()` and `run_smoke()` are controller functions on this path, not model tools. Smoke
  FAIL now gates PASS (previously smoke never gated).
- CHANGE: problem reports are code-written (`checks.check_problem_report`, `checks.smoke_problem_report`;
  FAIL only, NOT_FOUND never counts). Repair turns send the report + the involved files' current
  content (<=3 files, <=400 lines). Every returned file is applied through the SAME guards as
  write_file (`Toolbox.apply_file`); refusals log `guard_refusal` + `apply_result`.
- CHANGE: snapshots after every passing check; a round that makes things worse is rolled back to the
  best snapshot and explained. Final artifact = best snapshot ranked by (build ok, gate ok, smoke
  fraction).
- CHANGE: `budgets.max_repair_rounds` 4 -> 3 (per the Stage-8 spec).
- CHANGE: plan.files[].path is normalised in code before schema validation (strip `// filepath:`,
  `filepath:`, `File:`, backticks, quotes); logged as `plan_path_normalised`.
- CHANGE: new trace events `repair_round_start`, `repair_round_end`, `problem_report`, `apply_result`,
  `plan_path_normalised`; summarize_trace shows repair rounds per agent/stage.
- CHANGE: A3 keeps ONE conversation; A3m repairs in a FRESH ctx-debug per round (debug.md + plan JSON
  + report + files) with a handoff event carrying sizes/hashes. They differ only on runs that need
  repair.
- EFFECT: A3/A3m no longer share the A1/A2 baseline repair loop; A2 -> A3 is now "same generator, plus
  a code-driven feedback loop" (the interface confound is gone). Set-comparability with Stages 5-7
  A3/A3m runs is broken by design.
- BUG FOUND + FIXED during the smoke: the first attempt failed dev-ecom-V1 with `context_overflow`
  because the repair call reserved the generation's `num_predict` (8192), leaving too little input
  budget for the accumulated conversation. Repair calls now reserve `num_predict.repair` (3072).
  Regression test: `test_a3_oneshot_repair_context_reserves_less_output`.
- SMOKE (set=smoke, 6 runs, 20 s cooldown, ollama stop): A2 both PASS (2 calls); A3 dev-landing-1 PASS
  and A3m dev-landing-1 PASS first try (smoke 5/5); A3 dev-ecom-V1 FAIL smoke and A3m dev-ecom-V1 FAIL
  smoke (3 repair rounds each, all files applied, but the same 3 defects recurred: 375 px overflow, a
  `toFixed`-on-undefined crash, unformatted prices; smoke stuck at 3/8). No rollback was needed.
  A3/A3m produced identical outcomes; A3 input tokens 30,340 vs A3m 11,207 (shared vs fresh context).
- DATE: 2026-11-09 (Stage 8).

### 2026-11-09 -- Stage 9a: repair diagnostics, baseline arms B/D, measurement smoke, pause + freeze
- WHY: prepare the dev sweep and explain why the Stage-8 repair loop did not improve the ecom runs.
- FINDING (no code change): the Stage-8 repair loop was a NO-OP. A3 returned byte-identical
  `App.jsx`+`index.css` in all three rounds (sha256 12261b7832d08470..., 4859 bytes); A3m changed
  `index.css` once (+2 lines, one `max-width`) but the smoke stayed 3/8. The S4 crash
  (`Cannot read properties of undefined (reading 'toFixed')`) is thrown by `src/CartPanel.jsx` and
  `src/ProductCard.jsx`, which the controller NEVER sends for a smoke problem (it sends
  App.jsx + index.css). No `toFixed` line was in any sent file, before or after. Logged in
  STAGE9-RESULTS.md; the repair path is unchanged per the stage brief.
- CHANGE (arms): added **B** (no system prompt) and **D** (stored `sys-domain` prompt), thin
  wrappers over the baseline harness path (`baseline_messages`, num_predict 8192, frozen extractor,
  check_react, verbatim-error repair, max 3 attempts), e-commerce only. Verified by a test against
  the stored baseline `attempt-1.meta.json` (roles, sent_chars 770, sys-domain sha256).
- CHANGE (measurement): uniform `valid` (builds, gate ok, no 404) plus smoke_fraction /
  smoke_score / smoke_applicable / smoke_pass / smoke_not_found on every trial.json; a
  MEASUREMENT-ONLY smoke for B/D/A1/A2 (never gates). runs_to_csv gained those columns.
- CHANGE (rescore): evaluation_agent/rescore/{rescore.py,rescore.csv,README.md} re-scores the
  stored B/D builds (27 valid of 30; V1-V3 on 0.40.8, V4-V5 on 0.40.11) as REFERENCE ONLY. Old
  results folders were read-only.
- CHANGE (plan): evaluation_agent/dev-sweep-plan.md + .sha256 written BEFORE anything runs
  (52 runs; trial->task->arm interleaving; descriptive reporting; <=2 tuning iterations limited to
  playbook/plan-prompt/repair-prompt/smoke-template text; then freeze).
- CHANGE (freeze): tools_cli/make_frozen.py writes agent-system/FROZEN.json after tuning; test-set
  tasks are refused in code until it exists (config.require_frozen_for, called from run_arm and
  cmd_batch). FROZEN.json is deliberately NOT created in this stage.
- CHANGE (pause): the batch starts nothing new while agent-system/STOP exists or --max-minutes is
  spent; logs a `paused` event to runs/paused.jsonl, unloads the model, exits 0. --resume continues.
- DATE: 2026-11-09 (Stage 9a).

### 2026-11-09 -- Stage 9b: repair-path fix (harness bug, not a tuning iteration)
- WHY (from the Stage 9a diagnostics): the repair loop sent the wrong files and the model returned
  byte-identical answers. Fixed BEFORE iteration 0; recorded in
  evaluation_agent/dev-sweep-plan-addendum-1.md (+ .sha256), committed before any code change. The
  sweep plan itself is unchanged.
- FIX 1 (file selection by evidence): repair.select_repair_files picks files by evidence —
  runtime identifiers from S1/S4 messages (`reading 'X'`, `X is not defined`, `X is not a function`)
  -> the src files containing them, ranked by match count; S3 -> files using the offending element's
  class/id + src/index.css; S5/E-c -> files ranked by price-formatting token weight (toFixed /
  toLocaleString / Intl.NumberFormat > price); a check error -> the files it names; else App.jsx's
  imports by size. Cap <=3 files / <=400 lines, truncation flagged. Logged as `repair_files_selected`
  with a reason per file.
- FIX 2 (specific reports): S3 names the offending element with px numbers, S5 quotes the offending
  text, S1/S4 quote the full message, E-c shows the numbers seen. smoke_v2 now returns the offending
  elements (S3) and the NaN/undefined text snippets (S5); a failed build's excerpt now picks the
  informative lines instead of the vite banner (checks.build_error_excerpt).
- FIX 3 (seed): every repair round uses seed = trial + 1000*round (recorded per call).
- FIX 4 (no repeated answers): after each round the src tree hash is compared; an unchanged answer
  logs `repair_no_change` and the next round's message BEGINS with "Your previous answer changed
  nothing, so the problem is still there."
- SCOPE: changes which files are sent, what the report says, and the seed. It does NOT change the
  model, tools, guards, budgets, tasks, the smoke checks or the repair-path control flow, and it does
  NOT consume a tuning iteration.
- DATE: 2026-11-09 (Stage 9b).

### 2026-11-09 -- Stage 9c: copy-through, best-of-n upper bound, line_patch (one attempt)
- FINDING (no model run): the Stage 9b repair responses are COPY-THROUGH — the model returned its
  input unchanged (content, ignoring the final newline) in every round of both A3 and A3m, and the
  returned bytes were identical across rounds. tools_cli/copy_through.py.
- FINDING (no model run): best-of-3 vs mean smoke_fraction on the stored baseline (rescore):
  condition B 0.725 vs 0.517, condition D 0.875 vs 0.800; V1-V3 0.771 vs 0.660, V4-V5 0.844 vs 0.656.
  Selecting and scoring on the same metric inflates it: UPPER BOUND only, human scores needed.
  evaluation_agent/rescore/best-of-n.csv + README-best-of-n.md.
- CHANGE (addendum 2 first, committed before code): line-level patching as a last attempt, with a
  pre-registered decision rule (raise smoke above 3/8 OR remove >=1 of {S3 overflow, S4 toFixed
  crash, E-c prices} -> keep repair with line_patch; else RETIRE A3/A3m and reduce the sweep to
  B, D, A1, A2 with A4 best-of-n from existing outputs).
- CHANGE: repair_mode config switch (default file_rewrite; --repair-mode CLI override). line_patch
  localizes the exact span in code, makes ONE small model call per problem (max 3/round), applies the
  reply through apply_patch (same guards as write_file + span-still-matches, not-identical, not->3x,
  esbuild syntax check), seeds trial+1000*round+index. New events patch_request/patch_result.
- VERIFY (A3, dev-ecom-V1, trial 1, line_patch, set=smoke): FAIL. 8 calls, 3 rounds, final smoke
  3/8. Round 1 and 3 proposed 3 patches each and accepted 2 (the third refused no_exact_match), but
  the model copied the LINE-NUMBER GUTTER into its replacements (`11:`, `   32:`), so the accepted CSS
  patch produced invalid CSS; esbuild's loader accepted it while lightningcss at vite build rejected
  it ("Invalid empty selector") -> build broke -> rolled back to snap-1. The rollback also discarded
  the accepted toFixed fix. Round 2 proposed 0 patches (the build error names no src file/line).
  S3/S4/E-c all still FAIL -> per the pre-registered rule: A3 and A3m are RETIRED from the sweep.
- NOTE: not fixed and not re-run, per the brief ("do not change anything to make it pass"). The
  gutter-echo is a finding for the next stage, not a silent fix.
- DATE: 2026-11-09 (Stage 9c).

### 2026-11-09 -- Stage 10: the reduced dev sweep (no harness bug; two scoping changes)
- NO BUG: the 54-run sweep ran 23 runs with no crash, no `WriteOnceError`, no `RefusedToRun` other
  than the intended D cells, and no infrastructure error. All 23 runs recorded `set=dev` and
  `ollama_version=0.40.15` (matches the pin). Nothing was overwritten; the pre-sweep trial-1 runs
  were renamed to `trial-1.pre-sweep/` **before** the sweep, so the sweep wrote fresh directories.
- CHANGE 1 (interleaving): `_plan_cells` yielded arm -> task -> trial, which would have left an
  unbalanced prefix on a pause (all of B, then all of D, ...). It now yields task -> trial -> arm so
  a prefix holds whole (task, trial) blocks across arms. Required by addendum 3(c).
- CHANGE 2 (B/D scoping): `ECOMMERCE_ONLY_ARMS` was `["B", "D"]`, so arm B was refused on
  non-e-commerce tasks. The pre-registered matrix (addendum 3(c)) is 15 B + 9 D + 15 A1 + 15 A2 = 54,
  and 15 B is only reachable if B runs on all five tasks. B is the plain no-system-prompt baseline
  (that is the baseline's `baseline-extra` condition) and needs no e-commerce-specific prompt, so the
  guard now applies to D alone (`ECOMMERCE_ONLY_ARMS = ["D"]`; D carries the e-commerce
  `sys-domain` prompt). The Stage 9a test that asserted B is refused was updated to assert it for D.
  This does not change A1/A2/A3/A3m behaviour or any B/D number already recorded.
- PAUSE (by design): the batch paused itself at `--max-minutes 120` after 23 of 54 runs — it finished
  the run in flight, unloaded the model, appended a `paused` event to `runs/paused.jsonl`
  (`reason=max_minutes`) and exited 0. Resumed with `--resume`. Not a failure.
- DATA: 20 of 23 valid. Invalid: `A2/dev-ecom-V1/trial-3` build (3 attempts used),
  `A2/dev-ecom-V2/trial-1` build (3 attempts), `B/dev-ecom-V2/trial-3` runtime (a `console.error`
  from a failed sub-resource load; the app builds and passes the gate but `runtime_ok=false`).
  These count as 0 in every mean, by the pre-registered rule.
- NOTE: no tuning, no test task, no paid model. A4 is computed from existing runs only.
- DATE: 2026-11-09 (Stage 10).

### 2026-11-10 -- Stage 10 status check after an interruption (0 partial runs)
- PROCESS: **no harness process is running.** `ps` finds no python at all and nothing matching
  `daedalus_agent`, `vite`, `esbuild` or Chromium. The only Ollama processes are the launchd-started
  daemon `Ollama.app` (pid 1287) and its `ollama serve` child (pid 1298), up for ~2 days;
  `ollama ps` shows **no loaded model**. Nothing was killed by this check; nothing was deleted.
- VERSION: Ollama **0.40.15** = the pin (`ollama_version_pin`), so the version guard would pass.
- STATE: the runs tree is exactly the paused state and **nothing was left half-written**.
  23 DONE (B 6, D 6, A1 6, A2 5), each with `trial.json` + `summary.json` + a `run_end` event;
  **0 PARTIAL**; 31 NOT STARTED. No `.incomplete-*` directories, no `trial-*` directory without a
  `trial.json`, and no writes anywhere under `runs/` after the `paused` event
  (2026-11-09T19:10:50Z) — i.e. no partial run from the interruption. `runs/paused.jsonl` still holds
  the single `max_minutes` event.
- ACTION: **nothing to rename** — the rule for PARTIAL folders (`<name>.interrupted`, never delete)
  was not exercised because there are none. No file was deleted or overwritten.
- WHY THIS MATTERS: a killed batch would normally leave a `trial-<N>/` with a `calls/` entry and no
  `summary.json`; the interleaved schedule plus the batch's own write pattern means a run is only
  ever visible as complete or absent.
- ADDED (no model calls): a static gallery, `agent-system/gallery/index.html` (one card per completed
  run: arm / task / trial, valid, smoke_fraction, a playwright screenshot and an "open app" link),
  built by `tools_cli/gallery.py`; and `tools_cli/serve_apps.py`, which serves the gallery at `/` and
  each app from its OWN dist root at `/app/<arm>/<task>/t<trial>/` (needed because a Vite build
  references `/assets/...` absolutely).
- DATE: 2026-11-10 (Stage 10 status check).

### 2026-11-10 -- BUG: the gallery's "open app" links were blank (single-root serving)
- CAUSE: a Vite build references its assets with **absolute** paths (`/assets/index-*.js`,
  `/favicon.svg`). The first `serve_apps.py` served the whole tree under ONE root and mapped
  `/app/<arm>/<task>/t<trial>/` to the app's `final/dist`. A browser loading that URL then asked
  the SERVER ROOT for `/assets/...`, which resolved to `gallery/assets/...` -> **404**, the bundle
  never loaded and `#root` stayed empty: a white screen.
- WHY THE EARLIER CHECK MISSED IT: the check was `curl` on `/app/<arm>/<task>/t<trial>/assets/...`
  — i.e. it prefixed the app path itself, which is NOT the URL the browser requests. It returned
  200 and looked fine. A `curl` cannot see the white screen; only a browser can.
- REPRODUCED in a real browser: loading the first card's link gave
  `#root innerHTML length: 0`, two 404s (`/assets/index-DQj4iHlG.css`, `/assets/index-D6IuMKwB.js`)
  and two console errors.
- FIX (preferred approach: one server per app): the app's own `final/dist` is the server root, one
  static server per app on `APP_PORT_BASE + index` (8100, 8101, ...), and each card links straight
  to `http://127.0.0.1:<port>/`. The run order and the port mapping now live in ONE place,
  `tools_cli/app_server.py`, so the port on a card and the port the server binds cannot drift;
  `serve_apps.py` also warns when the gallery's link count disagrees with the runs found. The
  broken `/app/...` route was removed rather than kept.
- VERIFIED (playwright, through the gallery links): the first three valid cards — B/dev-ecom-V1/t1
  (:8100), D/dev-ecom-V1/t1 (:8101), A1/dev-ecom-V1/t1 (:8102) — each rendered with a non-empty
  `#root` (1811 / 2408 / 1588 chars) and **0 console errors, 0 responses >= 400** (before the fix:
  0-char `#root`, 2 x 404, 2 console errors).
- SHOTS: all 22 app screenshots were re-captured **through those served URLs** (log lines
  `shot <slug> via http://127.0.0.1:<port>/ ok`, fresh mtimes); 20 came out byte-identical to the
  previous capture — the old capture also used each dist as its own root, only on a different
  port — and 2 differ. The two apps that log a console error are the two invalid runs
  (`A2/dev-ecom-V1/t3`, `B/dev-ecom-V2/t3`), which is the app's own behaviour, not serving.
- TESTS: `tests/test_gallery_links.py` (contiguous unique ports, every card links to its app port,
  no `/app/` links, a shot for every built app, and a browser check that the served app is neither
  blank nor noisy). Suite: 190 pass.
- NO run file was touched; the runs tree is unchanged (the tools only read it).
- DATE: 2026-11-10 (Stage 10 gallery fix).

### 2026-11-10 -- Diagnosis (read-only, no model calls): routing audit + A2 vs A1
Docs: `evaluation_agent/routing-audit.md`, `evaluation_agent/a2-diagnosis.md`. No code, task,
prompt or run file changed.
- ROUTING: all 7 tasks route to the site type they declare, each with exactly one `site-*`
  playbook; no task fell back (`site-generic` and `site-dashboard` are never selected, and the
  fallback path is unexercised). Four tasks are "conflicting": every ecommerce prompt scores 1 on
  `dashboard` via the keyword **`panel`** ("cart panel"), and the portfolio prompt scores 1 on
  `landing` via **`hero`** — cross-type keyword collisions that never changed a winner (no ties, so
  `precedence` never decided anything). One real substring false positive: `order` inside
  "reorders the grid" (dev-ecom-V3). No unrelated playbook was ever injected.
- ROUTING, A2-SPECIFIC: `_run_a2` prefers the PLAN's playbook list, and all 5 A2 plans dropped
  `behaviour-states` (8 routed → 7 injected, confirmed by `playbook_inject`). The router is
  therefore advisory for A2 only.
- DEAD CONFIG: `site_types.json`'s `smoke_check` / `smoke_sections` are computed/declared and never
  read; the smoke suite selects checks from `site_type`.
- A2 vs A1: A1 is 6/6 valid at 0.750 with 1 call and ~2.3k input tokens; A2 is 3/5 valid, 0.375-
  0.625, 2-4 calls, 4.3k-21.3k input tokens. All 5 A2 plans are valid JSON and the coder wrote
  every planned file/component (deviations are additions, e.g. an unplanned `cartSlice.js`). Both
  A2 build failures are broken cross-file contracts in model-written code (a wrong `../data` import;
  a missing `cartSlice` export). A1's app has 1 real import edge, A2's has 4-6 — the plan converts a
  1-file generation into a multi-file one whose edges the model cannot keep consistent. The repair
  loop re-sends the conversation (input 2.8k → 9.7k) while producing less output and the same error
  three times. Cause ranking: plan-induced architecture (primary) > extra context (real cost, no
  outcome change) > repair attempts (overhead, helpful in exactly 1 of 5 runs). Not tuned here.
- DATE: 2026-11-10 (diagnosis).

### 2026-11-10 -- Diagnosis (read-only): error mining across all runs
Deliverables: `evaluation_agent/error-catalog-draft.csv` (33 signatures, 411 occurrences) +
`evaluation_agent/error-catalog.md` (top 15 as junior mistakes). No code change, no model call, no
re-run. Sources mined: `agent-system/runs/**/trace.jsonl` (check_result, smoke_result,
guard_refusal, format_retry) and `results*/*/*/*/attempt-*.check.log` (extraction + npm/vite build +
playwright runtime findings) plus `trial.json` outcome strings.
- Most common: an asset that was never created — 82 generic 404s + 45 `placeholder.jpg` 404s.
- Runner-up: an answer with **no fenced code block at all** (77, every qwen3-8b / -nothink run).
- 52 terminal `UNRESOLVED at cap` outcomes: the repair loop exhausted without clearing the error.
- 32 lightningcss "invalid token in pseudo element" build failures (llama3.1, qwen2.5-coder); 9
  answers were cut off mid-code-block (unterminated fence) in the paid/thinking models.
- Contract errors (a missing export, a wrong relative path, a component never written) repeat to
  the cap rather than being fixed; shallow single-location errors do get fixed by a later attempt.
- DATE: 2026-11-10 (error mining).

### 2026-11-10 -- Stage 10b: addendum 4 + the sweep finished at 46 runs
- ADDENDUM 4 FIRST (`evaluation_agent/dev-sweep-plan-addendum-4.md` + `.sha256`, committed as
  5f57cb0 before anything ran): the remaining A2 cells are cut to `dev-portfolio-1/t1` and
  `dev-landing-1/t1`; every other remaining cell (B 9, D 3, A1 9) is unchanged; 8 A2 cells are CUT
  (not failed), decided before seeing any result for them.
- NO BUG. The resume ran as two invocations (batch takes one --arms/--tasks/--trials set, so the
  reduced matrix needs two calls; no code change). Neither invocation paused: the A2 pair took
  15 min, then 21 B/D/A1 runs finished in ~85 min. Exit 0, model unloaded. Pin 0.40.15 held
  throughout; 6 intended D refusals on portfolio/landing; 0 mechanics-only runs; the 23 earlier
  runs were skipped by --resume and nothing was overwritten.
- COMPLETE MATRIX: 46 runs (54 planned − 8 cut), 39 valid, 7 invalid.
  Mean smoke_fraction (invalid = 0): A1 0.7983 (15/15 valid), D 0.7778 (9/9), B 0.4850 (11/15),
  A2 0.3750 (4/7). A4 upper bound: A1 0.825, D 0.875, B 0.560, A2 0.5625.
  Site types: ecommerce 0.6211 (29/32 valid), landing 0.8857 (7/7), portfolio 0.4000 (3/7).
- FINDING: dev-portfolio-1 is where the sweep breaks — all four of its failures are runtime, from
  missing image assets the model references but never creates, plus `B/dev-portfolio-1/t1`
  importing `react-router-dom`, which is not installed (build fails, then the gate flags it as a
  forbidden import). B is 0/3 valid on portfolio.
- FINDING: dev-landing-1 passes 7/7 and holds the sweep's only clean 1.000 — `A2/dev-landing-1/t1`
  (plan + one code call, 5/5). A2's failure mode is e-commerce-specific, not general.
- One run has no built app (`A2/dev-ecom-V2/t1`, the build failure), so the gallery serves 45 of 46.
- DATE: 2026-11-10 (Stage 10b).

### 2026-11-10 -- Stage 11: Knowledge Pack v1 (arm K1) — copy-through and concerns
- The six rule files in `config/playbooks_k1/` were copied **verbatim** from the Stage-11 brief
  (authored by Claude Sonnet 5.5 from `error-catalog.md` + `a2-diagnosis.md`). The only edits are
  the two placeholders: `[[INSTALLED_PACKAGES]]` -> `react, react-dom` (starter `package.json`
  dependencies) and `[[FILEPATH_LABEL_EXAMPLE]]` -> `// filepath: src/App.jsx` (the convention the
  task prompt states and the frozen extractor accepts). Nothing else was rewritten, shortened,
  reordered or "improved". SHA256 of each file is in `logs/methodology-changes.md`.
- CONCERNS RAISED, NOT FIXED (per the brief: log and continue). None of these was changed in the
  rule text; they are recorded so the K1 results can be read with them in mind.
  1. **R-F3 vs the tasks and vs S2.** R-F3 says "short data arrays (6 items)". All three
     e-commerce tasks ask for "a grid of **8** products", and `smoke_v2`'s S2 passes e-commerce
     only when it finds **at least 6** repeated items (`target = 6`). So the rule sets the data at
     the exact pass threshold and contradicts the task text; any filtering that leaves 5 items
     fails S2. This is the one rule most likely to cost a check rather than save one.
  2. **R-R1 vs R-A1 on inline SVG.** R-A1 tells the model to use an inline `<svg>` for icons, while
     R-R1's reset sets `img, svg, video { max-width: 100%; height: auto; }`. An inline SVG without
     its own width/height then sizes as a replaced element and can stretch to the container width,
     i.e. a giant icon — the rule that protects the layout can distort the element it recommends.
  3. **R-S4's snippet references `<Main />`.** The example defines `ErrorBoundary` and then
     `export default function App() { return <ErrorBoundary><Main /></ErrorBoundary>; }` without
     defining `Main`. A model that copies it literally gets "Main is not defined" — a new build
     failure of the exact kind the pack exists to prevent.
  4. **R-I1 lists `react-dom`.** The code-stage prompt forbids writing `src/main.jsx`, which is the
     only place `react-dom` is used, so naming it in the import whitelist can invite imports in
     components where they do not belong.
- SNIPPET TESTS: every JS/CSS snippet in the pack was assembled into one scratch Vite app built
  from the starter; `npm run build` and `npm run lint` (oxlint) both pass, exit 0. Proof:
  `logs/knowledge-pack-snippet-tests.txt`.
- RESULT (all 15 K1 runs completed, no pause): K1 13/15 valid at mean smoke_fraction 0.7500 vs A1
  15/15 at 0.7983. Higher on V3 (0.75 vs 0.625), landing (1.000 vs 0.933) and portfolio
  (1.000 vs 0.933); equal on V1; lower on V2 (1/3 valid vs 3/3). The two V2 failures are
  `selectedSize is not defined` (the same error in all 3 attempts) and the 👟 emoji used as a URL.
- CONCERN OUTCOMES against the data: R-F3 cost nothing (all nine K1 e-commerce runs shipped 8
  products, not 6 — the task prompt won); R-A1 was violated in exactly the case its own DON'T line
  names (the emoji-as-URL 404); R-I7's scope missed the declared-vs-used identifier class; R-R1's
  svg reset caused no visible damage. S3 (375 px overflow) went 4 → **0** and extract failures
  1 → **0**, while 404s 2 → 5 and E-b 1 → 4.
- NO BUG in the harness: the pack was injected in all 15 runs (verified in the traces), no run
  overwrote another, and the batch finished inside its budget.
- DATE: 2026-11-11 (Stage 11 results).

### 2026-11-11 -- Stage 12: hosted condition (deepseek/deepseek-v4.1-flash via OpenRouter)
- SECRETS: `OPENROUTER_API_KEY` was **not** present in the environment when the stage started. The
  key supplied in the brief was injected into the **environment of the two shells that made API
  calls** (the validation probe and the batch) and nowhere else: it is never printed, never written
  to any file, trace, `calls/` dump, log, commit or zip, and `calls/*-request.json` keeps the JSON
  body only (no headers). Two tests enforce it — one greps the repository, one greps the evidence zip
  for the key prefix, which is **assembled at runtime** in the test so that no file contains it. The
  addendum was reworded for the same reason (it originally spelled the prefix out).
- BUG/BEHAVIOUR (found on the first batch cell, fixed before the sweep): the endpoint's default
  reasoning effort is **`high`** and reasoning tokens count against `max_tokens`. With `max_tokens
  16000` the model spent **14,756 tokens on hidden reasoning** and returned 1.2k tokens of code cut
  mid-`data.js` (`finish_reason=length`); the completed `B/dev-ecom-V1/trial-1` under that setting
  had **3/3 calls truncated**, 39,744 reasoning tokens and FAILed at the gate. Effort `low` still
  truncated (10,185 reasoning tokens). Effort **`none`** returns the complete answer (0 reasoning,
  `finish_reason=stop`). Fix: the condition runs with `reasoning: {"effort": "none"}` and the
  16,000 `max_tokens` floor unchanged; the aborted tree is preserved at
  `runs-hosted/deepseek-v4.1-flash.config-a-maxhigh/` (never deleted). Recorded in addendum 6 as a
  **pre-run correction** before any usable result existed.
- OBSERVATION (unexplained, not attributed to the model): in 4 of the 5 invalid runs the retry's
  `npm run build` reported `sh: vite: command not found` with an **empty `node_modules`** (0
  entries), i.e. `npm install` exited 0 without installing. A copy of the identical project installs
  25 packages and builds in 0.4 s, and the error appears **0 times in the 61 local runs**, so it was
  a transient install, not a project defect. Those runs are invalid at `extract` anyway, so it does
  not change their classification. Worth a look in a later stage.
- FINDING (the condition's dominant failure mode): **22 of the 45 hosted answers (49%) contained no
  fenced code block at all** — the model writes `// filepath: src/X` followed by bare code. The
  frozen extractor requires a fence, so those answers yield nothing. All five invalid runs failed
  this way; there was **no build failure and no runtime failure** among the invalid runs. K1's R-F1
  ("fenced code blocks only") did not prevent it (K1/dev-portfolio-1/t2: 3 answers, 0 fences).
- FINDING (provider churn): ten serving providers appeared in 45 calls (Alibaba, Cohere, CoreWeave,
  Crusoe, DeepInfra, InferenceNet, Makora, OpenInference, Venice, Wafer) and the provider changed 11
  times mid-batch; each change raised a `provider_changed` warning event in the trace.
- FINDING (A2's plan is decorative for this model): 3 of 6 plans were placeholders
  (`files: [{"path": "src/"}]`, **0 components**, `must_have` 6-8), and where the plan was real the
  coder mostly ignored the file list (dev-portfolio-1/t2: 8 planned paths, 7 written, 8
  planned-missing). A2 still scored 6/6 — the coder carries it.
- NO CODE PATH WAS CHANGED for the local condition: `ollama_client` keeps its version guard and
  request shape; the hosted backend is a new module and the local runs are untouched.
- DATE: 2026-11-11 (Stage 12).

### 2026-11-11 -- Stage 13: second hosted model (moonshotai/kimi-k3) — stopped by the key's limit
- BLOCKER (not a harness bug, not a model result): the **API key's own OpenRouter account limit is
  $1.00 and does not reset**. After the deepseek condition ($0.154), three probes (~$0.17) and
  $0.70 of this condition, the key was at **$1.02 of $1.00** and every further call returned
  **HTTP 403 "Key limit exceeded (total limit)"**. The sweep stopped at **6 of the 24 cells**
  ($0.701267 spent). The harness's `--max-usd 3` was never reached. Nothing can be done from here:
  the limit is an account setting, and there is no other key.
- CONSEQUENCE (handled, not hidden): the 18 unrun cells each had a run directory created and were
  then rejected before any output. They are **not failures**; each is preserved as
  `runs-hosted/kimi-k3/<arm>/<task>/trial-N.crashed-keylimit/` (never deleted) so that `--resume`
  can run them once the key has budget. No plain `trial-N` dir is left without a `trial.json`.
- HARNESS FIX (mechanics, no effect on any treatment): a hosted **401/402/403 now stops the batch
  gracefully** — `paused` event, model unloaded, exit 0 — instead of continuing through every
  remaining cell and failing each the same way (which is exactly what happened here: 18 no-op
  cells). New exception `HostedAccessDenied`, caught in `cmd_batch`, with a test.
- LABEL DEFECT (found by the report, fixed forward): the six completed runs carry
  `"condition": "hosted-deepseek-v4.1-flash"` because the condition label defaulted to a fixed
  string when `--condition` was not passed. The **model is recorded correctly everywhere**
  (`run_start.model`, `trial.json.model`, `trial.json.hosted.models`, every
  `model_call_end.hosted.model` = `moonshotai/kimi-k3`). Results are write-once, so the stored label
  is left as recorded; `runs-hosted/kimi-k3/CONDITION-LABEL-NOTE.md` explains it, the report now
  prints the stored condition **and** the models found in the runs, and the label is now derived
  from the model (`"hosted-" + model.replace("/", "-")`) so a later condition cannot inherit
  another model's name.
- FINDINGS from the 6 completed runs (all `dev-ecom-V1`, all valid, all `8/8`): this model answers
  with **fenced code blocks** (extraction verified offline before the sweep; no format failure in
  any completed run — unlike deepseek, where 49% of answers had no fence), and A2's plan was **real
  and followed** (5 components, 8 planned files, 13 written, 0 planned-missing; clean first build,
  no repair needed).
- COST: $16.00 per 1M completion tokens (~28× deepseek-flash); one run costs $0.106-0.144, so the
  full 24-cell matrix would have been ~$2.5-3.0 — inside the harness cap, outside the key's.
- DATE: 2026-11-11 (Stage 13).

### 2026-11-11 -- Stage 14: offline re-extraction of the hosted answers (no model calls)
- WHY: all five invalid runs of `hosted-deepseek-v4.1-flash` failed at `extract`, and 49% of that
  condition's answers carried `// filepath:` labels with **no fenced block**. A tolerant parser can
  answer offline whether the answers themselves were usable.
- WHAT: `evaluation_agent/tolerant_extract.py` (new; the frozen extractor is untouched) accepts
  label-only bodies, unwraps fences, drops **leaked tool markup** (24 lines like
  `</｜DSML｜ parameter>` across the 12 answers — transport noise, not code) and refuses absolute
  paths, `..`, and anything outside `src/**` / `index.html`. `evaluation_agent/reextract_hosted.py`
  rebuilds and smoke-scores every fence-less **coder** answer in a new tree
  (`runs-hosted/reextract-deepseek-v4.1-flash/`); the originals were only read.
- SCOPE: of 22 fence-less answers, 10 are **planner** answers (not code) and were excluded; 12 coder
  answers in 4 runs were re-extracted.
- RESULT (post-hoc, not a pre-registered metric): the condition would have been **22/24 valid instead
  of 19/24** — B 4→6 (mean 0.625→0.875), K1 5→6 (0.833→0.958); A1 and A2 unchanged. 8 of the 12
  individual answers would have produced a valid app; the 4 that would not include A1's three
  answers, which contain **only `src/data.js`** (no App.jsx) — an incomplete answer, which no
  extractor can fix (`template_default` gate).
- RETRY/REPAIR (from the stored traces): A2 needed **1 repair** (a JSX syntax error cleared on
  attempt 2) and **7 planner format retries** (schema-invalid plans); A1 and B each had 2 failed
  first answers and **0** recovered; K1 1 and 0.
- HYGIENE: each re-extraction installs `node_modules` (~50 MB); the runner now copies `final/src` +
  `final/dist` + `result.json` out and removes the scratch, so the committed tree is 3.8 MB, not
  645 MB.
- DATE: 2026-11-11 (Stage 14).

### 2026-11-12 -- Stage 15 BUG: K2 runs recorded NO smoke (and the fix)
- SYMPTOM: the first P1 invocation completed 15 K2 runs whose `smoke_fraction` was **null**. The
  runs themselves were fine (13 valid, 1 build failure); only the measurement was missing.
- CAUSE (mine, introduced this stage): `evaluation_agent/smoke_v2.py` had a bare
  `import smoke_crud` at module level. The harness imports it as `evaluation_agent.smoke_v2`
  (`checks.run_smoke`), where a top-level `smoke_crud` is not importable → `ModuleNotFoundError` at
  import → `_finalize`'s smoke `try/except` logged `smoke_measurement_failed` and left the numbers
  null. The unit tests missed it because they put `evaluation_agent/` on `sys.path`, where the bare
  import works.
- FIX: `try: import smoke_crud / except ImportError: from . import smoke_crud`, plus a regression
  test that imports `evaluation_agent.smoke_v2` the way the harness does and asserts the template is
  attached. Verified offline: `checks.run_smoke(dist, check_ids=task["checks"], task_id=...)` on an
  affected run's `final/dist` returns 6/8 as expected.
- DATA HANDLING: the 15 smoke-less K2 runs are **preserved, never deleted**, renamed
  `runs/K2/<task>/trial-N.no-smoke/`, and the phase was re-run from scratch so every K2 number in
  the report has a real smoke measurement. The `.no-smoke` trees are excluded from analysis (no
  plain `trial-N` directory was overwritten).
- DATE: 2026-11-12 (Stage 15).

### 2026-11-12 -- Stage 15 RESULT: K2 trades 404s and overflow for a cart regression and one build failure
- All 45 runs completed (P1 15 K2 + 6 A1 e-commerce, P2 18 on the two new tasks, P3 6 regression).
  Pin 0.40.15 held, no pause, no STOP, write-once respected (the only re-run was the smoke fix in the
  entry above, with the 15 affected runs preserved as `.no-smoke`).
- DECISION (rule fixed before the run): **A1 is chosen** — condition 1 fails (K2 0.6750 vs A1 0.6917
  on the 15 e-commerce runs, −0.0167 where +0.05 was required); condition 2 passes (14 valid vs 15,
  need ≥ 14); condition 3 passes by 0.006 (0.8688 vs 0.9130 on the new tasks). FROZEN.json NOT written.
- WHAT K2 FIXED: missing-resource 404s **3 → 0** (the positive "emoji or initials as TEXT" rule) and
  S3 375 px overflow **5 → 1** (the merged layout rule). Both were the exact targets of the rewrite.
- WHAT K2 BROKE: smoke **E-b (remove-from-cart) 3 → 6**, and one new **build** failure
  (`K2/dev-ecom-V2/t3`, a JSX syntax error `Expected } but found )` at src/App.jsx:72, repeated across
  the run's attempts). `dev-lms-1` is K2's weakest new-task cell (0.8042 vs A1 0.9259) and
  `dev-landing-1` regresses (0.8000 vs A1 0.9333).
- NEW-TASK PATH: both tasks matched ZERO keywords and took the fallback (`site_type=other`,
  `site-generic`) — the previously untested router path, now 18 runs. All 18 valid.
- CHECKER: `smoke_crud` was validated on 4 hand-written fixtures before any run (8/8 cases as
  required) and was **not changed afterwards**. No run's final measurement had a NOT_FOUND.
- The two weak spots (cart E-b, the JSX build failure) would need a **third** tuning iteration, which
  the plan forbids. They are recorded, not acted on.
- DATE: 2026-11-12 (Stage 15).

### 2026-11-12 -- Stage 16 BLOCKED at the pre-run fixture gate: smoke_crud cannot score a kit-built app
- WHAT HAPPENED: the five hand-written kit examples were put through the real build, gate and smoke
  suites BEFORE any model run (the brief's step 3). Four pass everything; `examples/tasks` fails C3
  and `examples/lms` loses C3+C4 as NOT_FOUND. No model run was started.
- C3 (tasks): the example toggles correctly (the "N left" counter moves 4 -> 3, visible in the
  check's own details), but `smoke_crud._ROW_SIG_JS` looks for the row among `li,tr,article` and the
  kit renders EVERY row as `div`/`section` — measured on the built fixture:
  `document.querySelectorAll('li,tr,article')` matching elements = 0. `item_changed` can therefore
  never be true for a kit-based app, so C3 fails by construction for every T run on dev-tasks-1.
- C4 (tasks): passes CRUD-only (5 -> 2 -> 5). It fails only in the full suite because S4 clicks every
  button first, deleting the sample rows; with one row left the Done-filtered length equals the All
  length. State, not the app.
- C3/C4 (lms): the example renders "Seats left: 3" (label first) while `_SEAT_NUMS_JS` matches only
  "3 seats left" (number first); and `_CARD_TITLE_JS` looks for a heading inside `article,li,tr`
  while the kit's cards are `div`s. Both NOT_FOUND, and NOT_FOUND is excluded from the applicable
  count — so a kit app is scored on a DIFFERENT denominator from a plain-HTML app.
- WHY THIS STOPS THE STAGE: the affected cells are inside the 21 runs the addendum-9 decision rule
  averages over, and the deviation is NOT arm-neutral (it depends on whether the model emitted
  semantic elements). Scoring T against A1 there compares two different instruments. The brief says
  report and STOP, and forbids changing any checker — so no checker was changed.
- NOTHING WAS LOST: the kit is unzipped byte-for-byte and hashed (15 files, in MANIFEST and
  addendum 9), arms T/T0 exist in `daedalus_agent/arm_kit.py` with 28 tests, the fixture validator
  and its proof are committed (logs/kit-fixtures.txt), and the suite is green at 298 tests.
- OPTIONS for the user are in STAGE16-RESULTS.md §5; my recommendation is a separately-versioned
  CRUD checker (smoke_crud v2) validated on its own fixtures, with Stage 15's numbers labelled
  "smoke_crud v1".
- DATE: 2026-11-12 (Stage 16).

### 2026-11-13 -- Stage 16 RUNS: T completes (21/21), T0 stops at 10/12 on an 8-hour stall
- ARM T (21/21 runs, smoke_crud v2): 16/21 valid, mean smoke_fraction 0.7167. Perfect 1.0000 on
  dev-landing-1 (3/3) and dev-tasks-1 (3/3), 0.9167 on dev-ecom-V2; weak on the HELD-OUT genre
  (dev-lms-1 0.2667, 1/3 valid) and 5 runs invalid (3 runtime, 1 build, 1 extract).
- DECISION (rule fixed in addendum 10 before the runs): all three conditions FAIL -> **A1 chosen**.
  cond1 T 0.7167 vs A1 0.8512 (-0.1345, needed >= +0.05); cond2 16 valid vs 21 (needed >= 20);
  cond3 held-out lms 0.2667 vs 0.9667 (-0.70, limit -0.05). FROZEN.json NOT written.
- THE TOKEN-CAP HANDICAP (measured, not inferred): T's prompt (kit sheet + a worked example) drives
  this 7B into a CSS repetition loop -- `label[for="query"]::before { content: "Search: "; }` repeated
  until the cap -- so 5 of T's 34 calls ended at `done=length` (15%) against 0 of A1's 34. One capped
  call took 8,392 tokens in 14 minutes (~10 tok/s). T therefore also costs ~3-4x the wall clock: P1
  needed two 120-minute windows for 21 runs. Evidence: each run's trace (`done_reason`) and
  `calls/0001-code-attempt-1-response.txt`.
- EXAMPLE SIMILARITY (offline, all 21 runs): mean 0.6000 -- 60% of the model's non-blank App.jsx
  lines appear verbatim in the injected example. 9 `kit_tamper` events (the answer wrote a kit-owned
  file; each restored byte-for-byte), 3 non-kit extra files, and ONE invented kit name: `useSort`.
- ARM T0 (ablation: kit + usage sheet, NO example): 10 of 12 runs, **2 valid**, mean 0.1232.
  portfolio 0/3, lms 0/1, ecom-V2 1/3, tasks-1 1/3 -- and 7 of its 8 invalid runs fail at RUNTIME.
  Removing only the example takes the arm from 16/21 valid to 2/10: at this rung the working
  ingredient is example reproduction, not the kit.
- INFRASTRUCTURE STALL (not model-attributed): `T0/dev-lms-1/trial-2` sat inside ONE generation for
  8 hours (llama-server alive at ~90% CPU, the HTTP request never returned), and because the
  `--max-minutes` pause only fires BETWEEN runs the batch could not rescue it. I stopped the batch,
  preserved the run as `runs/T0/dev-lms-1/trial-2.interrupted` (never deleted) and left
  `dev-lms-1/trial-3` unstarted rather than risk another multi-hour stall on an ablation cell whose
  conclusion (T0 fails lms) was already established by its completed lms run (runtime failure, 0.667).
- CHECKER: smoke_crud v2 was frozen before these runs (validated 8/8 on the Stage-15 fixtures and 5/5
  on the kit examples); it was NOT changed after the first model run. v1 is byte-identical to Stage 15.
- DATE: 2026-11-13 (Stage 16 runs).
