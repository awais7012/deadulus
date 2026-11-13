# Methodology changes (append-only)

Every rule, parameter or prompt change, with date, what, why, and its effect on comparability.

## 2026-10-22 -- React stage profile introduced (P1 -> React)
- WHAT: generation profile changes from num_ctx=8192 / num_predict=4096 (P1) to
  num_ctx=16384 / num_predict=8192 for the React prompts. temperature=0.2 and seed=trial
  are unchanged.
- WHY: React answers are longer (several files per answer) and qwen3:8b with thinking ON
  exhausted the entire P1 budget (dictated by the operator).
- EFFECT ON COMPARABILITY: React trials are NOT directly comparable to P1 trials on token
  counts or truncation rate. P1's own numbers keep the P1 profile. The qwen3-8b-nothink
  P1 runs use the P1 profile so they sit in the P1 table.
- Status: as specified by the operator.

## 2026-10-22 -- Feature results are measurements, not human verdicts
- WHAT: feature pass/fail now comes only from the pre-written Playwright tests, UI/UX only
  from the blinded judge, both with a stated error. A human verdict always overrides.
- WHY: operator decision for the React stage.
- EFFECT: the P1 human verdicts stay the reference for calibration only.

## 2026-10-22 -- Test and judge code may be fixed during R0 only
- WHAT: test/judge bugs may be fixed during R0 calibration, each logged with a reason; after
  evaluation/tests.freeze.sha256 is written, no test file may change. A test bug found later
  means stopping and telling the operator (everything run so far would need re-testing).
- WHY: operator decision.

## 2026-10-22 -- Calibration sample size raised from n=4 to n>=8
- WHAT: earlier the operator chose to calibrate the judge on P1 trial 1 only (n=4). This
  stage's spec requires listing P1 artifacts that lack verdicts and scoring at least 8 of 12.
  Operator confirmed the spec wins.
- WHY: n=4 is too small for Spearman/MAE to mean anything.
- EFFECT: test calibration (R0.3) and judge calibration (R0.4) run on the 8-12 artifacts that
  have verdicts; n is reported explicitly. Both are re-run if more verdicts arrive later.

## 2026-10-22 -- React num_ctx lowered 16384 -> 12288 (APPROVED by operator)
- WHAT: the React profile becomes num_ctx=12288 (was 16384), num_predict stays 8192,
  temperature 0.2, seed=trial. Applied identically to all five configs.
- WHY: pre-flight showed deepseek-coder:6.7b loading at 90% GPU (11.56 of 12.90 GB in VRAM) at
  num_ctx=16384 on this 16 GB machine. At 12288 it is 100% GPU (10.50 GB). The operator
  approved a single lower value for all models rather than a per-model value.
- EFFECT ON COMPARABILITY: React trials use a smaller context window than originally specified.
  Every React attempt records the actual num_ctx used in its meta file. P1 trials are unaffected
  and keep num_ctx=8192. The change applies uniformly, so comparisons BETWEEN React configs
  remain valid; comparisons against any future 16384 run would not be.

## 2026-10-22 -- Test calibration result (R0.3)
- WHAT: todo tests T1-T4 run against all 12 P1 artifacts and compared with the operator's CRUD
  verdicts. Agreement on decided cases = 91.7% (11/12). NOT_FOUND = 16.7% (8/48).
  Both within the fixed acceptance thresholds (>=85% agreement, <=20% NOT_FOUND).
- ONE DISAGREEMENT: deepseek-coder:6.7b trial 1, delete. Test says PASS, operator said no.
  Investigated in the artifact source: deleteTodo(index) does todos.splice(index,1) then
  renderTodos(), and the test observes the item disappearing along with the other two
  surviving. The test is behaviourally correct, so it is NOT changed; it is reported.
- 8 of the 12 P1 artifacts still lack any human verdict, so the decided-case count is 12.

## 2026-10-23 -- Judge calibration left INCOMPLETE (operator scoped it out)
- WHAT: R0.4 judge calibration against the operator's P1 UI/UX scores is left incomplete. Only
  4 of the 12 P1 artifacts (plus 3 new qwen3-8b-nothink rows) carry a human UI/UX score, and the
  operator chose to proceed to R1 rather than score more.
- WHY: operator decision ("i have scoped it ... move to next step").
- CONSEQUENCE, stated plainly: the UI and UX scales have NOT passed the fixed calibration
  thresholds (Spearman >= 0.7 and MAE <= 1.5). Therefore, per the spec's own rule, the judge
  scores for the React stage are SUPPLEMENTARY and must not be presented as the authoritative
  UI/UX measure. The operator's spot-check scores take precedence, and any judge number in
  REPORT.md will be labelled uncalibrated. R0.4 can be completed later: if the operator supplies
  P1 UI/UX scores, calibration is re-run and the scales are promoted to authoritative if they pass.

## 2026-10-23 -- evaluation/tests frozen (R0.3 close)
- WHAT: sha256 of every file in evaluation/tests/ written to evaluation/tests.freeze.sha256.
  Test calibration had already met acceptance (91.7% agreement on decided cases, 16.7%
  NOT_FOUND), so the freeze point was reached. After this, no file in evaluation/tests/ may
  change; a test bug found later means stopping and telling the operator.

## 2026-10-23 -- Extraction accepts a path label on the line BEFORE the fence
- WHAT: runner/extract.py now accepts a file label in EITHER of two positions: the block's
  first non-empty line (the form the React output-format line asks for) or the last non-empty
  line immediately before the opening fence. Uniform for all five configs.
- WHY: on the first React attempt, qwen2.5-coder:7b labelled every file as
  "// filepath: src/App.jsx" on the line before the fence. All three files were labelled and
  unambiguous, but the extractor rejected them as "no usable path labels" and the trial was
  burning repair attempts on label placement rather than on the app. The operator chose to
  accept both placements (2026-10-23).
- EFFECT ON COMPARABILITY: this changes what counts as a successful extraction, so it changes
  headline numbers. It applies uniformly to every config from the same run onwards, so
  comparisons BETWEEN configs stay valid. P1 (vanilla) is unaffected -- P1 has no file labels.
  Extrapolation: R1 was STOPPED mid-first-trial and restarted so that no config ran under the
  old rule. The aborted qwen2.5 trial-1 output was re-extracted offline to confirm the fix.

## 2026-10-23 -- Path label normalisation (markdown emphasis + trailing commentary)
- WHAT: a label line is now normalised before matching: leading markdown decoration (**, *, >,
  `, list dash) and trailing emphasis are stripped, and a captured value is reduced to the path
  itself by removing a trailing "(comment)" and trailing prose. The path is never guessed: after
  normalisation the line must still match one of the accepted path-comment patterns.
- WHY: llama3.1-8b labelled every file as `**// filepath: src/App.jsx**` and one as
  `**// filepath: src/api/todos.js (for API endpoints)**`. Same category as the previous change:
  the path is unambiguous and the decoration adds no information, so rejecting it would have
  measured markdown pedantry rather than the model's app.
- EFFECT ON COMPARABILITY: uniform for every config; changes what counts as a successful
  extraction, so it changes headline numbers. R1 was stopped again before any config completed
  and restarted from scratch under this single rule. P1 vanilla is unaffected.
- NOTE: this is the last extraction widening. If a future artifact labels files in some other
  non-standard way, that is recorded as an extraction failure rather than absorbed.

## 2026-10-23 -- Ollama version changed mid-experiment: 0.40.6 -> 0.40.8
- WHAT: the local Ollama server restarted and upgraded from 0.40.6 to 0.40.8 during R1. Detected
  because R1 crashed with httpx.RemoteProtocolError ("peer closed connection without sending
  complete message body") mid-generation on qwen3-8b-nothink, and /api/version afterwards
  reported 0.40.8.
- WHY: external to the experiment (an Ollama update/restart).
- EFFECT ON COMPARABILITY: real and unavoidable. All P1 runs and the first three R1 trials
  (qwen2.5-coder-7b, llama3.1-8b, deepseek-coder-6.7b) ran under 0.40.6; the remaining R1 trials
  and all later stages run under 0.40.8. Mitigation: every attempt's meta file will now record the
  Ollama version, so the split is visible per artifact rather than assumed. Any difference between
  configs run before and after the change cannot be separated from the version change.

## 2026-10-23 -- Label decoration strip completed (adds markdown heading '#')
- WHAT: the label-line normaliser now also strips a leading markdown heading marker, so
  "### // filepath: src/App.jsx" is read as "// filepath: src/App.jsx".
- WHY: qwen3-8b did exactly this on React todo attempt 2. This is the SAME class as the bold
  decoration already accepted -- markdown decoration on an unambiguous path label -- so it is the
  completion of that rule rather than a new one. The path is not guessed.
- SCOPE: only qwen3-8b's React todo trial 1 is re-run under this completion (--force --only
  qwen3-8b). qwen2.5 and llama3.1 were unaffected (their labels already matched); qwen3-8b-nothink
  is NOT affected because its failure was the absence of code fences altogether, which is not
  decoration and is deliberately not absorbed.

## 2026-10-23 -- Task 2: new extraction rules re-run over existing P1 raw outputs -- NO CHANGE
Re-ran the updated extractor (label line before the fence; markdown decoration stripped) over
every saved P1 attempt raw output: 18 attempts across all configs and trials.
Result: **no P1 outcome changed.** Same extraction_ok and the same files written for all of them.
Reason: P1 is the vanilla single-file prompt, which has no per-file path labels at all, so the
new rules cannot apply to it. Recorded here as the operator asked.

## 2026-10-23 -- Task 1: qwen3 React extraction failures are FORMAT failures, not truncation
| config | attempt | done_reason | eval_count | chars | fence markers |
|---|---|---|---|---|---|
| qwen3-8b | 1 | stop | 2386 | 6133 | 0 |
| qwen3-8b | 2 | stop | 2918 | 4898 | 0 |
| qwen3-8b | 3 | stop | 3152 | 5911 | 0 |
| qwen3-8b-nothink | 1 | stop | 1368 | 4775 | 0 |
| qwen3-8b-nothink | 2 | stop | 1368 | 4775 | 0 |
| qwen3-8b-nothink | 3 | stop | 1378 | 4807 | 0 |
Every one stopped of its own accord (done_reason=stop), well under num_predict=8192, and emitted
ZERO fence markers. So all six are REAL FORMAT FAILURES, not truncation. Outcome labels unchanged.

## 2026-10-23 -- Task 3: Ollama version pinning -- partially achievable, mitigation added
- ATTEMPTED: quit the Ollama.app and run our own `ollama serve`. The AppleScript quit is refused
  ("User canceled", -128). Killing the app and starting `/opt/homebrew/bin/ollama serve` produced a
  server reporting **0.21.1** -- the Homebrew CLI is old, and its "client version is 0.21.1"
  warning was the tell. That would have silently DOWNGRADED the study, so it was reverted.
- ACTUAL STATE: the app bundle is version 0.40.8 (Info.plist 0.40.8, binary dated Oct 22 16:39,
  which is when the mid-experiment upgrade happened). The server on :11434 reports 0.40.8. That is
  the version the study has been using since the upgrade, and it is restored.
- CONCLUSION: a hard CLI pin is NOT achievable for this machine's Ollama (GUI app, self-updating,
  refuses scripted quit). Mitigation instead: (a) the server version is recorded in EVERY attempt
  meta file, (b) the stage runner now checks /api/version before the stage and after every trial
  and STOPS THE STAGE if it has changed from the pinned 0.40.8. To restore the app after this
  study: `open -a Ollama`.
- EFFECT ON COMPARABILITY: unchanged from the earlier entry. Runs before 2026-10-22 16:39 used
  0.40.6; runs after use 0.40.8. The guard prevents any further silent drift.

## 2026-10-23 -- EXTRACTOR BUG: first code line deleted when the label was outside the fence
- WHAT: runner/extract.py stripped a React block's first line unconditionally, on the assumption
  that the first line was the `// filepath:` comment. When the label was on the line BEFORE the
  opening fence, the first line was real code, so it was deleted. Every file written from an
  outside-fence label lost its first line.
- SYMPTOM: the React builds failed with
  `[plugin vite:css-post] SyntaxError: [lightningcss minify] Invalid token in pseudo element:
  WhiteSpace(" ")`. The quoted source showed `}` immediately followed by a bare declaration,
  because the selector line (`.App {` / `.app {`) had been deleted from App.css.
- CAUSE: label-placement tolerance was added to _parse_path, but the caller still assumed an
  inside label. _parse_path now returns `source` ('inside' | 'outside') and the caller strips the
  first line ONLY for 'inside'.
- DATE: 2026-10-23.
- SCOPE: 72 of 94 extracted React files were affected. deepseek-coder-6.7b was NOT affected
  (22/22 labels inside the fence). P1 was NOT affected (vanilla mode never strips a line).
- ACTION: the old React results for llama3.1-8b, qwen2.5-coder-7b, qwen3-8b and qwen3-8b-nothink
  are KEPT but marked INVALID via an INVALID.json marker in each trial directory. They are not
  deleted and not overwritten.
- FURTHER CONSEQUENCE: repair attempts 2 and 3 were generated from the false build error, so they
  are invalid too. Only where attempt 1 still fails after the fix are repairs regenerated.
- TEST: runner/test_extract.py covers inside/outside/bold/heading labels and the CSS-selector
  regression; 7/7 pass.

## 2026-10-23 -- New check E7 "stability after interaction" added
- WHAT: E7 added for the e-commerce prompt. After adding a product it clicks increase 3x,
  decrease 1x, and (if a quantity input exists) types 5, clears the field, then types 0. After
  EVERY action it asserts (a) the page text contains none of "NaN", "undefined", "Infinity", and
  (b) the displayed total equals the sum of price x displayed quantity for lines where both can be
  read. If a quantity or the total cannot be read, the result is NOT_FOUND -- never PASS.
- WHY: the operator observed a NaN in a cart total by hand. The existing E1-E6 checks verify the
  total only once, in a clean state, and never probe quantity extremes or repeated interactions,
  so they cannot see a state that goes NaN or Infinity after interaction.
- IMPLEMENTATION: `evaluation/e7_stability.py` (check) and `runner/e7_run.py` (runner), kept
  OUTSIDE `evaluation/tests/` so the frozen suite and its manifest stay byte-identical. E1-E6 were
  not edited. Results go to `evaluation/results-e7/`; no existing result was overwritten.
- SCOPE: run only on e-commerce artifacts containing real model code (qwen2.5 trials 1-3,
  llama3.1 trials 1-3, qwen3-8b passing trials).
- RESULT (2026-10-23): 3 PASS, 5 NOT_FOUND, 0 FAIL. No artifact's page text contained NaN,
  undefined or Infinity. The 5 NOT_FOUND are genuine unreadability: two carts render no price on
  the cart line, three have no increase control to click.
- CAVEAT: E7 is NOT part of the frozen suite and is not counted in the E1-E6 pass rates. It is
  reported alongside them.
- DATE: 2026-10-23.

## 2026-10-23 -- Frozen e-commerce suite v2 (E1v2-E7v2) added; frozen suite untouched
- WHAT: a second implementation of the e-commerce checks lives in `evaluation/v2/` with its own
  hash manifest `evaluation/v2/tests.freeze.sha256`. E1-E6 in `evaluation/tests/` and
  `evaluation/tests.freeze.sha256` are untouched (re-verified: all 7 files OK).
- WHY: the frozen E1-E6 produced false negatives on a real artifact. Concretely, on the paid
  pilot: a product card whose add control is a SIBLING of the title element (E1 reported "9
  products but 0 with an add control"), a shipping banner reading "Free shipping over $60" counted
  as a product (which also corrupted E6's expected total: 102 vs the correct 110), and E5
  concluding "cart did not change" when remove demonstrably worked (bag 1 -> 0 with an empty state).
- v2 robustness rules (general, not tuned to any model's markup):
  * a product is anchored on its ADD CONTROL, then the nearest ancestor that also shows a price;
    a price with no add control (a banner) is never a product;
  * the add control may be a sibling of the title;
  * quantity is read as bare text between the minus and plus buttons, or a number input, or
    "x N", or "Quantity: N";
  * remove passes if the cart count drops, the line disappears, or an empty state appears - not
    only by a full text diff;
  * E4 raises the quantity to 2 before decreasing, because decrease at the minimum is usually
    disabled and a correct app must not be faulted for it;
  * clicks target DISTINCT product cards and distinct line controls, and cart lines are deduped,
    so a repeated click on one card (line subtotal) cannot be double-counted.
- BUGS FOUND WHILE BUILDING v2 (fixed before freezing): anchored label patterns never matched
  because the combined label gained a trailing space; lines were counted twice; the same add
  control was clicked N times, merging into one line whose price is a line subtotal and making
  price x quantity double-count.
- SCOPE: re-run on every existing e-commerce artifact with real model code (template-default
  builds excluded), local and paid.
- RESULT: 14 checks improved, 1 regressed (qwen2.5 p3 trial 1 E4 PASS -> NOT_FOUND, because that
  app exposes no increase control at all, so v2 cannot set up a decrease).
- DATE: 2026-10-23.

## 2026-10-24 -- Executing tool recorded per stage; the Opus 5.5 runs moved to Antigravity
- WHAT: the study was driven through two different tools. Recorded per stage:
  - WHAT IT IS FOR READERS: "tool" is the agentic IDE/CLI that ran the commands (the runner
    scripts call Ollama/OpenRouter; the tool is what the operator drove the stage through).
  - "driving agent model" is the LLM behind that tool, where the repo identifies it.

  | stage | tool | driving agent model | notes |
  |---|---|---|---|
  | P1 vanilla todo generation (`runner/run.py stage1`/`stage2`) | Command Code | deepseek/deepseek-v4-flash | agent model = the Command Code session agent (the repo records this same model as the judge) |
  | React generation R1/R3 (`runner/run_react_stage.py`) | Command Code | deepseek/deepseek-v4-flash | p2 pilot + p3 e-commerce |
  | Extractor-fix rebuild + repair regeneration (`runner/rebuild_fixed.py`, `runner/repair_fixed.py`) | Command Code | deepseek/deepseek-v4-flash | no new model generation for attempt 1 |
  | TEMPLATE_DEFAULT gated re-run (`runner/gated_rerun.py`) | Command Code | deepseek/deepseek-v4-flash | writes `results-gated/` only |
  | Frozen-suite evaluation + screenshots (`runner/evaluate_fixed.py`, `runner/eval_suite.py`) | Command Code | deepseek/deepseek-v4-flash |  |
  | E7 stability (`runner/e7_run.py`) | Command Code | deepseek/deepseek-v4-flash |  |
  | v2 e-commerce suite (`evaluation/v2/run_v2.py`) | Command Code | deepseek/deepseek-v4-flash |  |
  | Blinded judge (`runner/eval_judge.py`, `runner/judge.py`) | Command Code | deepseek/deepseek-v4-flash | recorded model: `deepseek/deepseek-v4-flash` (Command Code agent, vision tool) |
  | Paid pilot -- `openai/gpt-6-luna` (`runner/paid_pilot.py`, `runner/paid_batch.py`) | Command Code | deepseek/deepseek-v4-flash |  |
  | Paid pilot -- `anthropic/claude-opus-5.5` (`runner/paid_pilot_opus.py`) | **Antigravity** | **not recorded** | see below |
  | Report + manifest (`runner/make_report.py`, `runner/make_evidence.py`) | Command Code | deepseek/deepseek-v4-flash |  |

- WHY THE TOOL CHANGED: the **Command Code usage limit ran out**. To keep the paid comparison
  going, the `anthropic/claude-opus-5.5` runs were executed through **Antigravity** instead.
- WHAT CHANGED IN THE HARNESS: the Opus runs used a *different runner file*,
  `runner/paid_pilot_opus.py`, which is a superset of `paid_pilot.py` (it adds v2 checks and a
  blind-ratings pair). A full line-by-line comparison, with a verdict on each difference, is in
  `logs/opus-runner-comparison.md`. The generation parameters that matter (prompt text,
  temperature 0.2, seed=trial, no system prompt, fixed extractor, TEMPLATE_DEFAULT gate, strict
  404 rule, 3-attempt repair loop fed verbatim errors, `max_tokens=8192` for the matched
  condition, frozen-suite + E7 invocation) are the same code path. The differences that could
  change an outcome are the cost guard (threshold and pre-call vs post-call semantics) and the
  `max_tokens`/`SUBDIR` **defaults**, which were overridden by env for the matched run.
- EFFECT ON COMPARABILITY: the Opus numbers are produced by a **newer, non-byte-identical**
  harness, so they are not strictly comparable to the gpt-6-luna numbers at the level of
  run-control; at the level of the sampled prompt/params they are. Cost figures use a different
  basis (OpenRouter key spend delta) and must not be compared to the gpt catalogue-price figures.
  Nothing already on disk was changed.
- DATE: 2026-10-24.

## 2026-10-26 -- sys-domain experiment: 5 e-commerce variants, B vs D, and a resume option
- WHAT: a second system-prompt experiment. `sys-domain` (a concrete storefront brief) is compared
  against no system prompt on 5 new e-commerce variants (V1 coffee, V2 sneakers, V3 bookstore,
  V4 plants, V5 gadgets) with `qwen2.5-coder:7b` only. 5 variants x 2 conditions x 3 trials = 30
  generations, interleaved (variant -> trial -> condition) so a crash leaves balanced cells, 20 s
  between generations. New files only: `config/prompts_v2set.json` (per-variant sha256),
  `config/system_prompts.json` extended with id `sys-domain`, `runner/run_sysdomain.py`,
  `runner/smoke_v2set.py`, `runner/blind_ratings_v2set.py`, `runner/report_v2set.py`,
  `results-sys-domain/`. Plan frozen and committed before the first generation
  (`evaluation/sys-domain-plan.md`, sha256 `ca67df76...`).
- WHAT IT REUSES WITHOUT CHANGE: `runner/extract.py`, `runner/check.py` (including the
  TEMPLATE_DEFAULT gate and the strict 404 rule), `runner/run.py`'s `build_client`/`build_meta`/
  `REPAIR_PREFIX`/`MAX_ATTEMPTS`, the 3-attempt repair loop fed only the verbatim mechanical error,
  and the same react profile (temp 0.2, num_ctx 12288, num_predict 8192, seed = trial).
- RESUME OPTION ADDED: `run_sysdomain.py --resume`. A cell counts as complete when `trial.json`
  exists, which is written only after `final/dist` has been copied, so a completed cell is fully on
  disk. `--resume` skips those cells and never overwrites them; a directory without `trial.json`
  is a half-written cell and is renamed `trial-<n>.incomplete-<timestamp>` (files preserved) so the
  cell can be regenerated from scratch. `--resume` with `--force` is refused, because `--force`
  would overwrite results. Without `--resume` the driver already skipped completed cells; the flag
  makes that explicit and makes the half-written case safe too.
- WHY: the run was stopped deliberately mid-stage (laptop overheating, 2026-10-26) after 19 of 30
  cells, and it has to be resumable without re-generating or overwriting finished work.
- DATE: 2026-10-26.

## 2026-11-08 -- Daedalus agent system added (agent-system/): arms A1-A3m, tracing, smoke_v2
- WHAT: a new, additive build under `agent-system/` (package + config + tasks + tools_cli + tests)
  and a new smoke suite at `evaluation_agent/smoke_v2.py`. It turns one prompt into a Vite + React app
  through a ladder of arms: A1/A2 single-shot using the BASELINE output format (the frozen
  `runner/extract.py` extractor, `runner/check.py` build + TEMPLATE_DEFAULT gate + 404 rule, and the
  verbatim-error repair loop, max 3 attempts); A3/A3m tool loops using a text action protocol and 8
  guarded tools; A4 is a `selector.py` stub only. A3 uses one shared context; A3m separates the
  brief/plan/code/debug contexts, with hand-offs built by code (plan JSON, file list + hashes, last
  check report), never free text.
- MODEL / PARAMS: only `qwen2.5-coder:7b`; temperature 0.2, seed = trial, `num_ctx` 12288, per-stage
  `num_predict` (brief 768, plan 2048, code 6144, repair 3072, debug 3072). Ollama pinned to **0.40.15**;
  a version mismatch stops the run before the first call.
- WHAT IS REUSED UNCHANGED: the pristine Vite template and its project-creation; the build/gate/404
  path; the extractor; the repair prefix and 3-attempt cap. A1/A2 differ from the baseline only in the
  transport (this project's own HTTP client instead of LangChain) -- the output format, extractor,
  build, gate and repair loop are the baseline's.
- NEW ASSET, OUTSIDE THE FROZEN SUITES: `evaluation_agent/smoke_v2.py` (S1-S5 generic + E-a..E-c
  e-commerce). E-a finds the element whose visible integer text changed by +1 after an add click and
  does NOT rely on a class name or test id, because the earlier smoke could not find the cart count in
  ~27/30 apps. Hashed; the hash is recorded in every run.
- KNOWN CONFOUND (disclosed, not fixed): A1/A2 use the baseline output format and A3/A3m use the action
  protocol, so A2 -> A3 changes both the interface and the tools.
- MECHANICS_ONLY: playbooks are placeholders until supplied. A run that would use a placeholder without
  `--allow-placeholders` is refused; with the flag it runs but is flagged `MECHANICS_ONLY` in
  `trial.json` and the trace, and is never used in analysis.
- RESULT LAYOUT: `agent-system/runs/<arm>/<task>/trial-<n>/` with `final/{src,dist}`, `trace.jsonl`,
  `run.log`, `summary.json`, `calls/` and a `trial.json` superset of the baseline keys. Write-once
  guard on every result file; `--resume` renames a half-written run folder to `.incomplete-<timestamp>`.
- EFFECT ON COMPARABILITY: the agent arms are a new interface, not a tweak of the baseline; they are
  compared to the baseline arms, not pooled with them. Nothing already on disk was changed.
- DATE: 2026-11-08.

## 2026-11-08 -- Stage 6: agent-system protocol/format robustness fixes (new hashes)
- WHAT: four mechanics fixes to `agent-system/`, driven by the Stage 5 smoke. No frozen file touched;
  no prompt tuning for quality.
  1. >6 actions per turn is no longer a parse failure: the loop executes the first 6, ignores the
     rest, tells the model in TOOL RESULTS, and logs `actions_truncated`.
  2. Tolerant terminators: `<<<OLD` may be terminated by the next `<<<NEW`; `<<<NEW`/`<<<BODY` may end
     at the message end ONLY when done_reason=stop (never on length). Logged as `tolerant_terminator`.
  3. `edit_file` no_exact_match now returns the 8 closest current-file lines (difflib, line-numbered)
     plus an under-150-lines hint; `config/stages/code.md` and `repair.md` gained the rule "if a file
     is under 150 lines, fix it by rewriting the whole file with write_file".
  4. Brief runaway: the Stage 5 briefs were full App.jsx code (not briefs); brief `num_predict`
     lowered 768 -> 300, stop sequences `["```", "\n\n"]` added, and the brief parser is now tolerant.
- NEW CONFIG KEYS: `num_predict.single_shot` (8192), `brief_stop_sequences`, `note_brief`.
- BASELINE COMPATIBILITY: A1/A2's single-shot call now uses `num_predict=8192`, matching the baseline
  react profile (was 6144). The extra SystemMessage is intended (A1 = the system-prompt arm).
- CHANGED PROMPT HASHES: `config/stages/code.md` and `config/stages/repair.md` changed (v0 -> v0.1
  drafts), so their sha256 in the run `run_start` event and in MANIFEST.json are new. `agent_config.json`,
  `brief.md` unchanged except the num_predict/stop entries above.
- EFFECT ON COMPARABILITY: agent-system Stage 5 and Stage 6 runs are not byte-identical harnesses; the
  Stage 5 A3/A3m runs are preserved as `trial-1.stage5/` and are not pooled with the Stage 6 re-run.
- OLLAMA: agent-system runs on 0.40.15 (earlier trees: 0.40.8 / 0.40.11). REPRODUCE.md now warns that
  a comparison against those earlier baseline numbers needs the baseline re-run on 0.40.15.
- DATE: 2026-11-08.

## 2026-11-08 -- Stage 7: playbooks v1 + stage prompts v1, protocol simplified, edit_file off
- WHAT: installed the supplied content and simplified the protocol.
  1. `config/playbooks/*.md` replaced (v1 text from the Stage-7 brief); front-matter is
     `name`, `version: v1`, `tokens_estimate = round(chars/4)`.
  2. `config/stages/{plan,code,repair,debug}.md` replaced with v1; the previous versions are kept as
     `{plan,code,repair,debug}.v0.md`.
  3. `tasks/dev-portfolio-1.json` and `tasks/dev-landing-1.json` added (`set=dev`, `status=FINAL`),
     wrapped with the same p3 output-format section as the e-commerce tasks; the two DRAFT entries
     were removed from `tasks/draft_new_tasks.json`.
  4. `tools_enabled` added; **edit_file is OFF by default** and returns REFUSED `tool_disabled`. The
     code/debug protocol block is generated from `tools_enabled`.
  5. **Brief stage OFF** (`use_brief=false`); the planner takes the RAW user request.
  6. `plan.schema.json` requires `must_have`; the planner uses Ollama `format`.
  7. `<<<OLD` with no `<<<NEW` -> controller message "Use write_file with the whole file instead"
     (logged `edit_redirect`), not a format strike.
  8. Playbooks injected as ONE `PLAYBOOKS` block (`context.playbooks_block`).
- NEW HASHES (sha256, first 16):
  stages v1 plan=4d489b140d205bd0 code=fbf374834e0c28f4 repair=51695c823d1d7c63 debug=8bd45e6aeab99a7b;
  stages v0 plan=da900f0a86be55fb code=798880eeb91585cf repair=2463825bcb3949da debug=1598414ecaf87535;
  playbooks site-ecommerce=2120cc83a3f342e4 site-portfolio=dc3bb0acff5abe5f site-landing=67fedc2b20c224e4
  site-dashboard=a9df481ac78e8fca site-generic=a4c5ec06369762d7 design-layout=54c02a48a7d2ed3e
  design-typography=5f2b264138bee44c design-responsive=052eca689313d348 design-colour=b1301418abd632a1
  behaviour-state=2aa9bb342b79a879 behaviour-forms=9015ca06686fc98d behaviour-states=d92be00590c1767c.
- FINDINGS REPORTED (not fixed): the injected PLAYBOOKS block exceeds 1,400 tokens for e-commerce
  (1,700), dashboard (1,541), portfolio (1,466) and landing (1,427). All six palette presets pass
  the WCAG contrast thresholds.
- EFFECT ON COMPARABILITY: Stage 7 changes the prompt text, the tool set and the stage set, so its
  runs are not comparable to Stage 5/6 runs; the mechanics-smoke runs are marked `set=smoke` and
  kept out of analysis.
- DATE: 2026-11-08.

## 2026-11-09 -- Stage 8: A3/A3m = oneshot generation + controller-driven feedback repair
- WHAT:
  1. `generation_mode` (`config/agent_config.json`): `oneshot` (default for A3/A3m) or `tool_loop`
     (kept, unmaintained). The model-driven ACTION loop failed mechanics in **5 of 5 runs**
     (A3 x3, A3m x2) and is retired.
  2. A3/A3m generate in ONE shot via the exact A2 path (same system/user messages, baseline output
     format with `// filepath:` labels, the frozen extractor).
  3. The CONTROLLER runs `check()` then `smoke_v2` and drives repair: code-written problem reports,
     a bounded repair loop (`max_repair_rounds` 4 -> 3), files added through the write_file guards
     (`Toolbox.apply_file`), snapshots after every passing check, rollback when a round is worse.
     The final artifact is the best snapshot ranked by (build ok, gate ok, smoke fraction).
  4. `check()` / `run_smoke()` are controller functions, not model tools. smoke_v2 now gates PASS.
  5. A3 = one conversation; A3m = fresh ctx-debug per repair round (handoff with sizes/hashes).
     They differ only on runs that need repair (noted in README).
  6. `plan.files[].path` normalised in code before schema validation (`plan_path_normalised`).
  7. New trace events: `repair_round_start`, `repair_round_end`, `problem_report`, `apply_result`,
     `plan_path_normalised`.
- NEW/CHANGED FILES: `daedalus_agent/repair.py` (new); changed `arms.py`, `stages.py`, `checks.py`,
  `tools.py`, `trace.py`, `schemas/trace_event.schema.json`, `config/agent_config.json`,
  `tools_cli/summarize_trace.py`; docs `README.md`, `DESIGN.md`, `LOGGING.md`, `STAGE8-RESULTS.md`;
  tests `tests/test_stage8.py` (new), `tests/test_trace_completeness.py`, `tests/conftest.py`.
- EFFECT ON COMPARABILITY: A3/A3m are a different (code-driven) mechanism from the Stage 5-7 A3/A3m
  runs; those are NOT comparable and are preserved as `trial-1.stage5/6/7`. The Stage 8 mechanics
  smoke is `set=smoke` and kept out of analysis.
- DATE: 2026-11-09.

## 2026-11-09 -- Stage 9a: baseline arms B/D, uniform valid + measurement smoke, pause, sweep plan, freeze guard
- WHAT:
  1. **Arms B and D** added as thin wrappers over the BASELINE harness path (B = no system prompt,
     D = the stored `sys-domain` text). E-commerce only; refuse otherwise. Same message
     construction as `runner/run_sysdomain.py`, `num_predict` 8192, frozen extractor, `check_react`,
     verbatim-error repair (max 3). Verified by a test against the stored baseline
     `attempt-1.meta.json` (roles, `sent_chars` 770, sys-domain sha256).
  2. **Uniform `valid`** (builds, gate ok, no 404) and smoke fields (`smoke_fraction`,
     `smoke_score`, `smoke_applicable`, `smoke_pass`, `smoke_not_found`) on every `trial.json`;
     MEASUREMENT-ONLY smoke for B/D/A1/A2 (never gates). `runs_to_csv.py` gained the columns.
  3. **Rescore** of the stored baseline B/D builds with smoke_v2 ->
     `evaluation_agent/rescore/` (27 valid of 30; V1-V3 on Ollama 0.40.8, V4-V5 on 0.40.11;
     REFERENCE ONLY). Old results folders never written to.
  4. **Dev sweep plan** frozen + hashed before any run: `evaluation_agent/dev-sweep-plan.md`
     (+ `.sha256`); 52 runs; trial->task->arm interleaving; descriptive reporting only; at most two
     tuning iterations limited to playbook texts / plan prompt / repair prompt / smoke templates.
  5. **Freeze guard**: `tools_cli/make_frozen.py` writes `agent-system/FROZEN.json` (after tuning);
     test-set tasks are refused in code until it exists (`config.require_frozen_for`). Not created in
     this stage.
  6. **Graceful pause**: `agent-system/STOP` or `--max-minutes N` -> the batch starts nothing new,
     logs a `paused` event to `runs/paused.jsonl`, unloads the model, exits 0; `--resume` continues.
- FINDING (no code change): the Stage-8 repair loop was a no-op on dev-ecom-V1 — A3 returned
  byte-identical files every round; the `toFixed` crash lives in files the controller never sends.
  Recorded in `STAGE9-RESULTS.md`.
- NEW/CHANGED FILES: `evaluation_agent/dev-sweep-plan.md`(+`.sha256`), `evaluation_agent/rescore/*`
  (new); `agent-system/tools_cli/{repair_diag,make_frozen}.py` (new); changed `arms.py`, `cli.py`,
  `config.py`, `repair.py`, `stages.py`, `trace.py`, `schemas/trace_event.schema.json`,
  `tools_cli/runs_to_csv.py`, docs, `tests/test_stage9a.py` (new).
- EFFECT ON COMPARABILITY: B/D reproduce the frozen baseline conditions on the agent-system
  harness; their sweep runs are `set=dev-sweep` and must be compared only against each other on the
  same Ollama build (0.40.15).
- DATE: 2026-11-09.

## 2026-11-09 -- Stage 9b: repair-path fix (harness bug, before iteration 0)
- WHAT (addendum committed first: evaluation_agent/dev-sweep-plan-addendum-1.md + .sha256;
  dev-sweep-plan.md unchanged):
  1. Evidence-based repair file selection (`repair.select_repair_files`): runtime identifiers
     (S1/S4) -> files containing them ranked by match count; S3 -> files using the offending
     element's class/id + src/index.css; S5/E-c -> files ranked by price-formatting token weight;
     check error -> files it names; else App.jsx imports by size. Cap <=3 files / <=400 lines,
     truncation flagged; logged as `repair_files_selected` with a reason per file.
  2. Specific reports (checks.py): S3 names the element with px numbers, S5 quotes the offending
     text, S1/S4 quote the full message, E-c shows the numbers seen; smoke_v2 returns the S3
     offending elements and the S5 text snippets; `build_error_excerpt` surfaces the real build
     error instead of the vite banner.
  3. A distinct seed per repair round: seed = trial + 1000*round (recorded per call).
  4. No repeated answers: an unchanged src tree hash logs `repair_no_change` and the next round's
     message begins with the "changed nothing" line.
- SCOPE: this is a HARNESS BUG FIX, not a tuning iteration. It changes which files are sent, what
  the report says, and the seed. It does not change the model, the tasks, the tools, the guards,
  the budgets, the smoke checks or the loop control flow, and it does not consume one of the two
  tuning iterations. The sweep plan's arms/tasks/trials/count/metrics are unchanged.
- NEW/CHANGED FILES: `evaluation_agent/dev-sweep-plan-addendum-1.md`(+`.sha256`), changed
  `daedalus_agent/{repair,checks,stages,trace}.py`, `schemas/trace_event.schema.json`,
  `evaluation_agent/smoke_v2.py`, `tools_cli/repair_diag.py`, docs, `tests/test_stage9b.py` (new).
- DATE: 2026-11-09.

## 2026-11-09 -- Stage 9c: copy-through check, best-of-n upper bound, line_patch attempt (result: retire A3/A3m)
- WHAT:
  1. Copy-through check (`tools_cli/copy_through.py`, read-only): the Stage 9b repair answers returned
     their input unchanged (content, ignoring the final newline) in every round of A3 and A3m, and the
     returned bytes were identical across rounds.
  2. Best-of-n upper bound (`evaluation_agent/rescore/best_of_n.py` -> `best-of-n.csv` +
     `README-best-of-n.md`): mean vs best-of-3 smoke fraction per variant/condition, per condition
     and per Ollama set. Selecting and scoring on the same metric inflates the number; this is an
     upper bound and human scores are needed.
  3. Addendum 2 committed before code. `repair_mode` switch added (default `file_rewrite`);
     `line_patch` localizes the exact span in code, makes one small model call per problem, and
     applies the reply through `apply_patch` (write_file guards + span-must-match, not-identical,
     not->3x, esbuild syntax check). New events `patch_request` / `patch_result`.
- RESULT of the single verification run (A3, dev-ecom-V1, trial 1, line_patch, set=smoke): FAIL,
  final smoke 3/8. The model copied the line-number gutter into its replacements, so the accepted
  CSS patch was invalid CSS that esbuild accepted and lightningcss (at vite build) rejected; the
  build broke and was rolled back both times. No defect was removed. Per the pre-registered rule,
  **A3 and A3m are retired from the sweep**; the sweep will be reduced by a further addendum to
  B, D, A1, A2 with A4 (best-of-n among trials) from existing outputs.
- NOT DONE (by design): nothing was changed to make the run pass and it was not repeated. The
  gutter-echo and the esbuild-CSS-vs-lightningcss gap are recorded findings for a later stage.
- NEW/CHANGED FILES: `evaluation_agent/dev-sweep-plan-addendum-2.md`(+`.sha256`),
  `evaluation_agent/rescore/{best_of_n.py,best-of-n.csv,README-best-of-n.md}` (new),
  `agent-system/tools_cli/copy_through.py` (new), changed
  `daedalus_agent/{repair,tools,trace,cli,arms,config}.py` (+`config/agent_config.json`),
  `schemas/trace_event.schema.json`, `tools_cli/summarize_trace.py`, `tests/conftest.py`,
  docs, `tests/test_stage9c.py` (new).
- DATE: 2026-11-09.

## 2026-11-09 -- Stage 10: addendum 3, the reduced dev sweep (B, D, A1, A2), and A4
- PRE-REGISTERED (committed before anything ran): `evaluation_agent/dev-sweep-plan-addendum-3.md`
  (+`.sha256`). (a) A3/A3m are retired from the sweep — the addendum-2 rule required the single
  line_patch verification run to raise smoke above 3/8 or remove one of {S3, S4, E-c}; it did
  neither. (b) Near-miss findings recorded, not acted on; `line_patch` stays in the harness
  unmaintained; a follow-up "A5 localized patch repair" may be considered post-hoc, after the main
  results, never before the test phase. (c) The sweep is reduced to arms B, D (D e-commerce only),
  A1, A2 over dev-ecom-V1/V2/V3, dev-portfolio-1, dev-landing-1, 3 trials (seeds 1, 2, 3) =
  15 B + 9 D + 15 A1 + 15 A2 = 54 runs. (d) A4 = best-of-3 selection per arm and task over the
  existing runs, no extra generation, rule fixed now: highest valid, then highest smoke_fraction,
  then fewest check errors (the error count of the run's final `check_result`), then lowest trial
  number; reported as an upper bound because it selects and scores on the same metric.
  (e) Per-run metrics: valid, smoke_fraction (applicable checks only; invalid = 0 in means), model
  calls, tokens in/out, minutes; descriptive reporting only, no helpful/harmful labels.
- HARNESS CHANGES (both required by addendum 3(c), both logged in challenges.md): batch cells are
  interleaved task -> trial -> arm (a pause leaves whole (task, trial) blocks across arms), and the
  e-commerce-only guard now applies to arm D alone (`ECOMMERCE_ONLY_ARMS = ["D"]`), so B runs on all
  five tasks — the only way to reach the pre-registered 15 B runs.
- RAN: `python -m daedalus_agent batch --arms B,D,A1,A2 --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,
  dev-portfolio-1,dev-landing-1 --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120`.
  It paused itself at 120.0 min after 23 of 54 runs (finish current run, `ollama stop`, `paused`
  event, exit 0). Version pin 0.40.15 held; 0 mechanics-only runs; 3 pre-sweep trial-1 runs were
  preserved by renaming to `trial-1.pre-sweep/` before the sweep started.
- RESULTS (partial, 23 runs): 20 valid, 3 invalid (A2 dev-ecom-V1 t3 build; A2 dev-ecom-V2 t1 build;
  B dev-ecom-V2 t3 runtime). Mean smoke_fraction (invalid = 0): B 0.5417, D 0.7917, A1 0.7500,
  A2 0.3250. A4 best-of-3 (upper bound): B 0.6875, D 0.9375, A1 0.7500, A2 0.6250. Only e-commerce
  tasks have run so far, because the interleaved order puts them first.
- REPORT ARTIFACTS: `evaluation_agent/dev-sweep-results.csv` (per run, 23 rows),
  `evaluation_agent/dev-sweep-a4.csv`, generators `evaluation_agent/dev_sweep_report.py` and
  `evaluation_agent/a4_best_of_3.py` (both no-model), and `agent-system/STAGE10-RESULTS.md`.
  EVIDENCE.md, REPRODUCE.md and run-manifest.json updated; evidence zip rebuilt.
- HISTORICAL REFERENCE ONLY: the stored baseline rescore stays B 0.646 (n=12), D 0.800 (n=15) — those
  cells ran on Ollama 0.40.8/0.40.11, this sweep on 0.40.15. Never pooled.
- NOT DONE: no tuning iteration, no test task, no paid model. The remaining 31 runs were not started
  in this stage (the brief reserves the resume; run the same command with `--resume`).
- DATE: 2026-11-09.

## 2026-11-10 -- Stage 10b: addendum 4 (cut 8 A2 cells) and the sweep finished at 46 runs
- PRE-REGISTERED, committed before anything ran (`evaluation_agent/dev-sweep-plan-addendum-4.md`,
  sha256 ade85f8334b6aaf2aaf4a3e7e593f2d5256cf813c2cbf777d7338a95d16c85bf): the remaining A2 cells
  are **cut** to `dev-portfolio-1/t1` and `dev-landing-1/t1`; every other remaining cell (B 9, D 3,
  A1 9) is unchanged. **8 A2 cells are CUT, not failures**, and this was decided before seeing any
  result for them. Reason: `evaluation_agent/a2-diagnosis.md` — A2 costs x4.2 input tokens and
  x2.6 wall time versus A1 and its two failures are plan-induced multi-file contract errors, so
  more A2 trials on e-commerce tasks add cost, not information. Planned total 54 -> 46 runs.
- RAN: two `--resume` invocations (batch takes one --arms/--tasks/--trials set, so the reduced
  matrix needs two calls; no code change) — A2's two cells first, then B,D,A1 over
  dev-ecom-V3/dev-portfolio-1/dev-landing-1, both `--set dev --cooldown 20 --max-minutes 120`.
  Neither paused. Version pin 0.40.15 held; 6 intended D refusals; 23 earlier runs skipped;
  nothing overwritten; 0 mechanics-only runs.
- RESULT: 46 runs complete, 39 valid, 7 invalid. Mean smoke_fraction (invalid = 0): A1 0.7983
  (15/15), D 0.7778 (9/9), B 0.4850 (11/15), A2 0.3750 (4/7). A4 upper bound: A1 0.825, D 0.875,
  B 0.560, A2 0.5625. Per site type: ecommerce 0.6211, landing 0.8857 (7/7 valid), portfolio
  0.4000 (3/7 valid). A2's A4 covers 4 tasks vs A1's 5, so the A2/A1 A4 gap is not like-for-like.
- NEW FINDINGS: portfolio is where the sweep breaks (missing-asset 404s; one uninstalled
  `react-router-dom` caught by the forbidden-import gate); landing passes 7/7 and holds the sweep's
  only clean 1.000 (A2/dev-landing-1/t1). A2's failure mode is e-commerce-specific.
- ARTIFACTS: `evaluation_agent/dev-sweep-results.csv` (46 rows), `dev-sweep-a4.csv` (17 cells),
  `agent-system/STAGE10B-RESULTS.md`, the gallery regenerated for 46 runs, EVIDENCE.md and
  REPRODUCE.md updated, `run-manifest.json` updated, evidence zip rebuilt. Nothing in
  `daedalus_agent/`, `config/`, `schemas/` or `tasks/` changed, so MANIFEST.json is unchanged.
- NOT DONE: no tuning iteration, no test task, no paid model, no `FROZEN.json`.
- DATE: 2026-11-10.

## 2026-11-10 -- Stage 11: Knowledge Pack v1 (tuning iteration 1 of 2), arm K1
- PRE-REGISTERED FIRST: `evaluation_agent/dev-sweep-plan-addendum-5.md` (+`.sha256`, commit
  ab01756) was written and committed before any K1 run.
- WHAT K1 IS: the A1 arm (same router, same playbook selection, same generic system prompt, same
  baseline single-shot path, measurement-only smoke) **plus** the six rule files in
  `config/playbooks_k1/`, appended to the system prompt and always on for every site type. A1's
  config and `config/playbooks/*` are untouched, so A1/B/D/A2 prompts are byte-for-byte unchanged.
- PROVENANCE: the rule text was **authored by Claude (Sonnet 5.5)** from
  `evaluation_agent/error-catalog.md` and `a2-diagnosis.md`; the harness model copied it verbatim.
  The only edits are two placeholders:
  `[[INSTALLED_PACKAGES]]` -> `react, react-dom` (from `runner/.cache/vite-react/package.json`
  dependencies, names only) and `[[FILEPATH_LABEL_EXAMPLE]]` -> `// filepath: src/App.jsx`
  (the convention the task prompt states and the frozen extractor accepts).
  Concerns about the rule text were logged, not fixed: see `logs/challenges.md` (Stage 11), most
  importantly R-F3's "6 items" against the tasks' request for 8 products and S2's threshold of 6.
- RULEBOOK SHA256 (the treatment; also hashed into every run's
  `run_start.config_hashes.playbooks_k1`):
  - `config/playbooks_k1/R-assets.md`     e4468b141ab3f963fae6e65bf0fbb822f2392914f7589601177300d6a8955890
  - `config/playbooks_k1/R-imports.md`    7904d91778b30a6e47373e0e4da7470ce585ea297eba61c5ec66bc375a1e7720
  - `config/playbooks_k1/R-safety.md`     120b7f7b6ecd9b7d7468e1de40da1ce8c1e9fa11aa56a9e88d9cefb362172d3e
  - `config/playbooks_k1/R-state.md`      8d34ec670b96a644bd459d855625a93e612a5c9d3c7348a243abc3e7cb59d9cf
  - `config/playbooks_k1/R-responsive.md` a3ba41dfabc3fc9bff3e212e5fe476630809c5a5e2a22cbb359782b31b18a3c1
  - `config/playbooks_k1/R-format.md`     e024e8869fe83b9a0c61ccd823706f5b5ba013cba5879ea996ed421393263b66
  (composed block: 7,563 chars ≈ 1,891 tokens, appended to a ~2,290-token A1 prompt.)
- CODE: `config.py` gains `PLAYBOOKS_K1_DIR` + `K1_RULE_FILES` and hashes the directory into
  `manifest_hashes()`; `arms.py` gains `K1` in `ARMS`/`BASELINE_ARMS`, `k1_rulebook_block()`,
  a `playbook_inject` event naming the six files, and `_run_k1` = A1's system prompt + the pack.
  Nothing else changed; no existing prompt, playbook, task, schema or smoke check was edited.
- SNIPPET TESTS: all JS/CSS snippets in the pack were assembled into one scratch Vite app built
  from the starter; `npm run build` and `npm run lint` pass (exit 0). Proof:
  `logs/knowledge-pack-snippet-tests.txt`.
- TESTS: `tests/test_stage11.py` — the six files exist and are ≤ 45 lines, no placeholder remains,
  the two fills come from the right sources, the block carries all six, K1's prompt is A1's prompt
  plus exactly the pack, the pack is injected for K1 only (parametrised over A1/B/D/A2), and the
  rulebook hashes land in `run_start`. Suite: 205 pass.
- COMPARISON PLAN: K1 vs the existing A1 runs on the same 5 dev tasks × 3 trials (seeds 1,2,3) =
  15 runs, `--set dev`, pin 0.40.15; A1 is not re-run. Descriptive only; no winner declared.
- RAN (Stage 11, step 4): `batch --arms K1 --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,
  dev-portfolio-1,dev-landing-1 --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120`.
  **All 15 runs completed; no pause was needed.** Pin 0.40.15 held; no STOP; no write-once conflict;
  0 mechanics-only; model unloaded. The pack is verifiably applied: every run's `playbook_inject`
  names the six K1 files and `run_start.config_hashes.playbooks_k1` carries all six hashes.
- RESULT (descriptive; K1 vs A1, mean smoke_fraction with invalid = 0):
  overall **K1 13/15 valid, 0.7500** vs **A1 15/15, 0.7983**; A4 (upper bound) 0.8500 vs 0.8250.
  Per task: V1 0.75 vs 0.75 (equal) · **V2 0.25 vs 0.75 (K1 lower, 1/3 valid)** ·
  **V3 0.75 vs 0.625 (K1 higher)** · **landing 1.000 vs 0.933 (K1 higher, 3/3 perfect)** ·
  **portfolio 1.000 vs 0.933 (K1 higher, 3/3 perfect)**.
  Cost: input tokens ×2.11 (3,287 → 6,939), wall time ×1.68 (4.10 → 6.88 min), output tokens ~flat.
- SIGNATURES: **disappeared** — S3 375 px overflow 4 → **0** (R-responsive) and extract failures
  (missing `// filepath:` label) 1 → **0** (R-format/F2). **Rose** — missing-resource 404s 2 → 5
  (including the 👟 emoji used as a URL, which R-A1's own DON'T line names), the
  "X is not defined" family 0 → 3 (`selectedSize is not defined`, repeating across all 3 attempts),
  and smoke E-b 1 → 4. Structural: R-I3 took effect — K1 wrote App.jsx + data.js + index.css in
  **15/15** runs, A1 in 9/15.
- CONCERN OUTCOMES: R-F3's "6 items" cost nothing (all nine K1 e-commerce runs still shipped 8
  products, matching the task prompt); R-A1 was violated exactly where it warned; R-I7's scope was
  too narrow (declared-vs-used identifiers, not just hooks).
- ARTIFACTS: `agent-system/STAGE11-RESULTS.md`; `evaluation_agent/dev-sweep-results.csv` (61 rows)
  and `dev-sweep-a4.csv` (22 cells) — the report and A4 tools now include K1; gallery regenerated
  for 61 runs; EVIDENCE.md, REPRODUCE.md and run-manifest.json updated; evidence zip rebuilt.
  **Tuning iteration 1 of 2 is now used.**
- DATE: 2026-11-11.

## 2026-11-11 -- Stage 12: hosted condition `hosted-deepseek-v4.1-flash` (a separate condition)
- PRE-REGISTERED FIRST: `evaluation_agent/dev-sweep-plan-addendum-6.md` (+`.sha256`, commit dd127e0,
  re-hashed to ce8be3243d4f4546f7e6aad88494e8fe0fd5e249d2b1f722953af3ce56bc80c9 after the pre-run
  correction below) was committed **before any API call**.
- CONDITION: `deepseek/deepseek-v4.1-flash` via OpenRouter, POST /api/v1/chat/completions; arms
  B/A1/A2/K1; tasks dev-ecom-V1, dev-ecom-V2, dev-portfolio-1; trials 1-2 = **24 runs**; everything
  except the model held at the local settings (same prompts, router, playbooks, K1 pack, `check()`,
  `smoke_v2`, repair loop, `set=dev`). Hard cap `--max-usd 3`.
- ISOLATION: results go to `agent-system/runs-hosted/deepseek-v4.1-flash/<arm>/<task>/trial-N`, a
  **sibling** of `agent-system/runs/`. The local report tools glob `runs/*/*/trial-*` and cannot see
  it; `stage12_hosted_report.py` reads only `runs-hosted/`. Tests assert both directions. Nothing in
  this stage is pooled with the local 7B numbers.
- NEW CODE (the local path is untouched): `daedalus_agent/hosted_client.py` (OpenAI-compatible
  client: body-only dumps, content-only parsing, provider/cost/reasoning/latency per call, a
  CostLedger enforcing `--max-usd` before the next call, max two transport retries with backoff, no
  silent 4xx retry, explicit logged fallbacks for a rejected optional parameter);
  `ChatResponse.hosted`; `ModelRunner` logs it; `arms.py` skips the Ollama version pin on this path
  and records `backend`/`condition`; `cli.py` gains `--backend/--model/--max-usd/--runs-root/
  --condition` and pauses gracefully on the cap; `evaluation_agent/stage12_hosted_report.py`; the
  gallery gains a labelled hosted section.
- PRE-RUN CORRECTION (before any usable result): the endpoint's default reasoning effort is `high`
  and reasoning counts against `max_tokens`. At `max_tokens 16000` the first cell produced 14,756
  reasoning tokens and 1.2k tokens of code cut mid-file (`length`); a completed B run had 3/3 calls
  truncated (39,744 reasoning tokens); effort `low` still truncated. The condition therefore runs
  with `reasoning: {"effort": "none"}` (0 reasoning tokens, `finish_reason=stop`) and the 16,000
  floor unchanged. **All hosted numbers describe the model with reasoning disabled.**
- RESULT (descriptive only): 24/24 runs, **19 valid**, **$0.153871** of the $3 cap over 45 calls, 0
  truncated, 0 calls without a reported cost, 10 serving providers.
  Mean smoke_fraction (invalid = 0): **A2 6/6 at 1.0000** ($0.0561), **K1 5/6 at 0.8333** ($0.0353),
  A1 4/6 at 0.6667 ($0.0290), B 4/6 at 0.6250 ($0.0335). By task: V1 0.8750, V2 0.9688,
  portfolio 0.5000.
- FAILURES: **all five invalid runs failed at `extract`** — 22 of 45 answers (49%) had no fenced code
  block, only `// filepath:` labels followed by bare code. No build and no runtime failure caused an
  invalid run. Four of them additionally showed `sh: vite: command not found` on the retry with an
  empty `node_modules`; a copy of the same project installs and builds in 0.4 s and the error never
  appears locally, so it is recorded as a transient install, not a model or project defect.
- A2 SPECIFICS: the plan is largely decorative for this model — 3 of 6 plans are placeholders
  (`files: [{"path": "src/"}]`, 0 components). The multi-file failure mode of the local 7B did **not**
  recur (7-11 files per run, all built). Exactly one repair fixed a build error
  (`dev-portfolio-1/t2`: `<h3 style={{ margin-top: 0 }}>` → JSX syntax error, cleared on attempt 2).
- ARTIFACTS: `evaluation_agent/STAGE12-HOSTED.md`, `evaluation_agent/stage12-hosted-results.csv`
  (24 rows), `evaluation_agent/stage12_hosted_report.py`, the labelled gallery, EVIDENCE.md,
  REPRODUCE.md and run-manifest.json updated, evidence zip rebuilt.
- NOT DONE: no tuning (this is not a tuning iteration), no test tasks, no FROZEN.json, no other
  model.
- DATE: 2026-11-11.

## 2026-11-11 -- Stage 13: second hosted condition `hosted-moonshotai-kimi-k3` (PARTIAL, key limit)
- PRE-REGISTERED FIRST: `evaluation_agent/dev-sweep-plan-addendum-7.md`
  (sha256 249324b3bda5aa2ed7ce13239f6fda21c292f5d0b40f7bceab034b3d25a18e56), committed as 5a8234b
  before any call. Same protocol as addendum 6, one model changed.
- CONDITION: `moonshotai/kimi-k3` via OpenRouter; arms B/A1/A2/K1; dev-ecom-V1, dev-ecom-V2,
  dev-portfolio-1; trials 1-2 = 24 runs; hard `--max-usd 3`; results in
  `agent-system/runs-hosted/kimi-k3/` (sibling of `runs/` and of the deepseek tree, so nothing
  pools). Reasoning `effort: none` and a 16,000-token `max_tokens` floor, decided from the free
  model catalogue before the run (kimi-k3 supports reasoning with default effort `max`).
- STOPPED EARLY BY THE KEY, NOT BY THE BUDGET: the key's own OpenRouter account limit is **$1.00 and
  does not reset**; at **$1.02 used** every call returned **HTTP 403 "Key limit exceeded (total
  limit)"**. 6 of 24 cells completed, **$0.701267** spent; the harness's $3 cap was never reached.
- RESULT (the 6 completed cells: dev-ecom-V1 trial 1 for all four arms, trial 2 for B and A1):
  **6/6 valid, mean smoke_fraction 1.0000 in every arm** (8/8 e-commerce smoke each).
  B 2/2 ($0.1440), A1 2/2 ($0.2724), A2 1/1 ($0.1643), K1 1/1 ($0.1205). Providers: Relace, KT,
  Wafer, InferenceNet. Reasoning tokens: 0.
- FINDINGS: (a) this model's answers use **fenced code blocks** (no format failure in any completed
  run, versus 49% fence-less answers on deepseek-flash); (b) A2's plan was **real and followed**
  (5 components, 8 planned files, 13 written, 0 planned-missing) with a clean first build and no
  repair — the opposite of its behaviour on deepseek-flash.
- HARNESS (mechanics only, no treatment change): `HostedAccessDenied` for 401/402/403, and
  `cmd_batch` now pauses gracefully on it (`paused` event, exit 0) instead of failing every
  remaining cell; the hosted condition label now derives from the model. The 18 unrun cells are
  preserved as `trial-N.crashed-keylimit/` (not failures) so `--resume` can complete them.
- ARTIFACTS: `evaluation_agent/STAGE13-HOSTED-KIMI.md`,
  `evaluation_agent/stage12-hosted-kimi-k3-results.csv` (6 rows — one CSV per hosted condition),
  `runs-hosted/kimi-k3/CONDITION-LABEL-NOTE.md`, the gallery (91 cards, hosted sections labelled
  per condition), EVIDENCE.md, REPRODUCE.md and run-manifest.json updated, evidence zip rebuilt.
- NOT DONE: no tuning iteration, no test tasks, no FROZEN.json, no other model.
- DATE: 2026-11-11.

## 2026-11-11 -- Stage 14: offline re-extraction of the hosted deepseek answers (post-hoc)
- NO MODEL OR API CALLS. This stage only re-reads answers already on disk and rebuilds them
  locally. It changes no recorded result, adds no arm, and is **not a pre-registered metric**.
- NEW FILES: `evaluation_agent/tolerant_extract.py` (label-tolerant parser; the frozen
  `runner/extract.py` path is untouched and remains the only extractor used by a run),
  `evaluation_agent/reextract_hosted.py` (offline rebuild + `check_react` + `smoke_v2`),
  `agent-system/tests/test_stage14.py` (23 tests), `evaluation_agent/STAGE14-REEXTRACT.md`,
  `evaluation_agent/reextract-deepseek-v4.1-flash-results.csv` (12 rows), and the re-extracted tree
  `agent-system/runs-hosted/reextract-deepseek-v4.1-flash/` (`final/src`, `final/dist`,
  `result.json` per answer; build scratch removed).
- SCOPE: 22 fence-less answers in the deepseek-v4.1-flash condition; 10 excluded as planner answers;
  **12 coder answers in 4 runs** re-extracted.
- RESULT (descriptive, post-hoc): **22/24 valid instead of 19/24** — B 4→6 (0.6250→0.8750), K1 5→6
  (0.8333→0.9583), A1 and A2 unchanged. Three runs change (B/dev-portfolio-1/t1, B/dev-portfolio-1/t2,
  K1/dev-portfolio-1/t2, each to 6/8 = 0.75). 8 of 12 individual answers would have been valid;
  A1's three answers contain only `src/data.js` and stay invalid at the `template_default` gate.
- RETRY/REPAIR, from the stored traces: A2 1 repair (JSX `margin-top` build error cleared on attempt
  2) + 7 planner format retries; A1 2 failed first answers / 0 recovered; B 2 / 0; K1 1 / 0.
- The official Stage 12 tables are unchanged; `STAGE12-HOSTED.md` now points at this reading.
- DATE: 2026-11-11.

## 2026-11-12 -- Stage 15: K2 pack + two harder dev tasks (tuning iteration 2 of 2, the LAST)
- PRE-REGISTERED FIRST: `evaluation_agent/dev-sweep-plan-addendum-8.md`
  (sha256 5974ea820eafdfbc486cb7f513f357a82b1620af23bb9c1bd76dd59bbb570f1f), committed as 0e75a05
  before any run, with the hashes of the five rule files, the two task files, the checker and the
  four fixtures.
- K2 = A1 + five positively-phrased rule files (config/playbooks_k2/), always on; K1/A1/B/D/A2
  configs untouched. Pack 5,356 chars vs K1's 7,563 (29% shorter). Copied verbatim; two placeholders
  filled (`react, react-dom`; `// filepath: src/App.jsx`).
- TWO NEW DEV TASKS (dev-tasks-1, dev-lms-1), set=dev, NOT final; both match zero router keywords and
  take the fallback (site_type=other, site-generic) — the path no task had exercised. Each prompt is
  the brief's text verbatim as one paragraph plus the standard output-format paragraph every dev task
  carries (byte-identical, required by the frozen extractor); no word of the task text changed.
- NEW SMOKE TEMPLATE `smoke_crud` (C1 add, C2 remove/undo, C3 visible state change, C4 filter/search,
  C5 no NaN/undefined/error text), applicable in addition to S1-S5; NOT_FOUND is not a pass and is
  excluded from the applicable count. Validated on four hand-written fixtures BEFORE any run: 8/8
  cases as required (the good app passes every check; the broken one fails only C2). Never changed
  after the first model run.
- HARNESS: run_smoke now honours a task's declared `checks` and runs the CRUD block (task id passed
  through). For every existing task the declared list equals the site-type default, so no existing
  smoke number changed. A bug from the first P1 invocation (bare `import smoke_crud` failing on the
  package import path → 15 K2 runs with null smoke) was fixed with a fallback import + regression
  test; those runs are preserved as `trial-N.no-smoke/` and P1 was re-run (logged in challenges.md).
- RAN: 45 runs in three phases — P1 (K2 e-commerce trials 1-5 = 15; A1 e-commerce trials 4-5 = 6),
  P2 (B, A1, K2 × dev-tasks-1/dev-lms-1 × trials 1-3 = 18), P3 (K2 × landing/portfolio × trials 1-3 =
  6). All `--set dev --cooldown 20 --max-minutes 120`, pin 0.40.15, no pause needed.
- DECISION (computed, not tuned): **A1 chosen for the test phase** — cond1 K2 0.6750 vs A1 0.6917
  (−0.0167, needed ≥ +0.05) FAILS; cond2 14 ≥ 14 PASSES; cond3 0.8688 vs 0.9130 (−0.0442) PASSES.
  **FROZEN.json is not written in this stage.**
- RESULT HIGHLIGHTS: this stage's only invalid run is K2/dev-ecom-V2/t3 (build). K2 killed 404s
  (3→0) and nearly killed S3 (5→1) but worsened E-b (3→6) and regressed on landing (0.8000 vs
  0.9333); on the new tasks K2 is best on tasks-1 (0.9333) and worst on lms-1 (0.8042 vs A1 0.9259).
  Cost: +1,219 input tokens and −0.55 min per run. A4 best-of-n (upper bound): K2 0.8484, A1 0.8607.
- ARTIFACTS: `agent-system/STAGE15-RESULTS.md`, `evaluation_agent/dev-sweep-results.csv` (106 rows),
  `dev-sweep-a4.csv`, the gallery, EVIDENCE.md, REPRODUCE.md, run-manifest.json, evidence zip.
- NOT DONE: no test task, no FROZEN.json, no paid model, no third tuning iteration.
- DATE: 2026-11-12.

## 2026-11-12 -- Stage 16: arm T (fixed template / kit) — pre-registered, BLOCKED before any run
- PRE-REGISTERED FIRST (before any run): `evaluation_agent/dev-sweep-plan-addendum-9.md`
  (sha256 recorded in the .sha256 file), with T/T0 definitions, the examples disclosure, the 33 runs
  (P1 21 + P2 12), the metrics (incl. kit-tamper and example-similarity) and the decision rule.
- THE KIT: `daedalus-kit.zip` (15 files) unzipped byte-for-byte to
  `agent-system/templates/daedalus-kit/`; verified identical with `diff -r` against a fresh
  extraction; every sha256 recorded in addendum 9, MANIFEST.json and logs. No kit file was edited.
- NEW MODULE `daedalus_agent/arm_kit.py` (arms T and T0). A1's router, playbooks, prompt, extractor,
  repair loop, caps, smoke_v2 and smoke_crud are used exactly as A1 uses them. `arms.py` gained the
  registry entries, the dispatch, and `state.template_dir` threading in `_finalize` (default = the
  pristine starter, so every existing arm is unchanged). Trace gained `kit_overlay`, `kit_tamper`,
  `kit_extra_file` (LOGGING.md updated).
- THE GATE: the frozen `template_default_gate` is already parameterised by `template_dir`, so the
  module composes `starter + kit` as a template dir and passes it in — the kit's unchanged
  placeholder App.jsx now fails the gate like the starter page did. NO runner/ file was edited.
- TAMPER RULE: only src/App.jsx, src/data.js, src/index.css may be written; src/kit.jsx, src/kit.css
  and src/main.jsx are restored byte-for-byte after every answer and each write attempt logs a
  `kit_tamper` event with the file name.
- FIXTURES (pre-run gate): `evaluation_agent/validate_kit_fixtures.py` pushed the five examples
  through the REAL build+gate+smoke. 4/5 pass. `examples/tasks` fails C3 (the kit renders rows as
  divs, so the C3 row-signature heuristic can never fire) and `examples/lms` loses C3+C4 as
  NOT_FOUND (seats word order; cards are divs). Per the brief this means report-and-STOP, and no
  checker was changed. Full evidence in logs/kit-fixtures.txt and STAGE16-RESULTS.md.
- NO RUNS: 0 of 33 pre-registered runs executed; no runs/T or runs/T0 directory exists; no
  FROZEN.json; no test task; no paid model; no arm re-tuned.
- TESTS: 28 new for this stage; suite 298 pass.
- DATE: 2026-11-12.

## 2026-11-12 -- Stage 16b: smoke_crud v2 (unblocks arm T), pre-registered in addendum 10
- PRE-REGISTERED FIRST (before any T/T0 run): `evaluation_agent/dev-sweep-plan-addendum-10.md`,
  sha256 0c49bb19b8d18bdb77885c47f851bede466a246fbd0717b8d2a1586db12d504e.
- WHY: addendum 9 stopped the stage because smoke_crud v1 cannot score a kit-built app (rows looked
  up among li,tr,article; "3 seats left" word order; li/article card headings; a filter test that a
  one-row page cannot satisfy). The user authorised a versioned checker.
- NEW `evaluation_agent/smoke_crud_v2.py`: the SAME C1-C5 assertions, DOM-generic location — a row is
  the nearest ancestor containing exactly one control of that kind; checkboxes win as the done
  control and a button labelled exactly "Done"/"Completed" is treated as a FILTER tab; the delete
  control is tagged and clicked directly; both seat word orders; the search box is found by
  placeholder/label; every course card is counted whatever its state; and the checks ESTABLISH the
  state they need (two rows with a mixed done/not-done list; an enrollable card when S4 enrolled them
  all) instead of failing on state they did not create. NOT_FOUND still means "not a pass and not in
  the denominator".
- SELECTION: config `smoke.crud_version` = "v2" (agent_config.json). `smoke_v2.run_smoke` takes
  `crud_version`; `checks.run_smoke` defaults it from the config. **v1 (`smoke_crud.py`) is
  byte-identical to Stage 15** (sha256 92fa4cf1...) and stays the checker recorded for Stages <= 15.
- VALIDATED BEFORE ANY MODEL RUN (logs/kit-fixtures.txt): the four Stage-15 fixtures with v2 give
  8/8, exactly as v1 (good apps pass every check; broken apps fail only C2); the five kit examples
  with v2 give 5/5 with every check running (tasks 10/10, lms 10/10) where v1 gave tasks 8/10 and
  lms 6/6 with C3+C4 NOT_FOUND.
- OFFLINE RE-SCORE of the stored Stage-15 runs (no model calls, run trees untouched,
  `evaluation_agent/rescore_crud_v2.py` -> smoke-crud-v2-rescore.csv): dev-tasks-1 A1 0.9000->1.0000,
  B 0.6333->0.7333, K2 0.9333->0.9333; dev-lms-1 A1 0.9259->0.9667, B 0.7460->0.8333,
  K2 0.8042->0.8857. Part of Stage 15's two new-task reading was a checker artefact; the Stage-15
  decision is unchanged (K2 still below A1 on dev-lms-1 by 0.081).
- SCORING BASIS for the T-vs-A1 comparison: T live with v2; A1 re-measured with v2 on the two CRUD
  cells and unchanged on the rest (no C* checks there). Every comparison is v2-for-v2.
- TESTS: 5 more for this stage (v1 byte-identical, version selection, v2 == v1 verdicts on the
  fixtures, and a kit-built app passing every CRUD check end to end). Suite green.
- DATE: 2026-11-12.

## 2026-11-13 -- Stage 16 runs: arm T 21/21 (A1 chosen), T0 10/12 (stalled)
- RAN with the v2 checker and the scoring basis fixed in addendum 10 (T live with v2; A1 stored, with
  its two CRUD cells re-measured under v2 and its other cells unchanged because they carry no C*
  checks). Local 0.40.15, --set dev, seeds = trial number, write-once, --cooldown 20 --max-minutes 120,
  resumed with --resume. A1/K1/K2/B/D/A2 were not re-run.
- P1 arm T: 21/21 runs, 16 valid, mean 0.7167 (landing 1.0000 3/3 and tasks-1 1.0000 3/3 perfect;
  ecom-V2 0.9167; held-out lms 0.2667 1/3; 5 invalid -- 3 runtime, 1 build, 1 extract).
- P2 arm T0: 10/12 runs, 2 valid, mean 0.1232; the two missing cells are dev-lms-1 t2 (stopped while
  stalled for 8 h in one generation; preserved as trial-2.interrupted) and t3 (not started).
- DECISION: all three conditions of the addendum-10 rule FAIL -> A1 is chosen; FROZEN.json not written.
- KIT METRICS (offline, uniform, evaluation_agent/kit_metrics.py -> kit-metrics.csv): T example
  similarity mean 0.6000, 9 kit_tamper events, 3 extra files, 1 invented kit name (`useSort`);
  T0: no example, 11 kit_tamper events, 0 invented.
- TRUNCATION: T 5 of 34 calls hit the token cap (CSS repetition loop), A1 0/34, T0 0/28.
- ARTIFACTS: STAGE16-RESULTS.md, evaluation_agent/{smoke_crud_v2.py,rescore_crud_v2.py,kit_metrics.py,
  stage16_report.py,kit-metrics.csv,smoke-crud-v2-rescore.csv}, logs/kit-fixtures.txt,
  logs/agent-system-stage16-{p1,p1b,p2}.log; gallery/run-manifest/EVIDENCE/REPRODUCE/zip updated.
- NOT DONE: no FROZEN.json, no test task, no paid model, no further tuning of any arm.

## 2026-11-13 -- Stage 17: arm A5 (A1 + deterministic fixers); A1 kept
- PRE-REGISTERED FIRST (before any run): `evaluation_agent/dev-sweep-plan-addendum-11.md`,
  sha256 d067fa5091ee073dc3d470c81f08f05a994153f9e404b7f38fe5126ab32573ed.
- NEW `agent-system/daedalus_agent/fixers/` (7 modules) + `arm_fixers.py`: F1 tolerant_extract (only
  when the strict extractor returns no files), F2 images (missing local / emoji / external URL -> a
  deterministic inline-SVG data-URI gradient), F3 css_truncation_and_loops, F4 imports (path with a
  unique basename; style only when nothing would be dropped), F5 box_guard. A1's loop gained one
  defaulted `fixers=None` hook, so A1/A2/B/D/K1/K2/T/T0 behaviour is untouched (tests assert it).
- VALIDATION BEFORE ANY RUN (logs/fixer-tests.txt): 29 unit tests; real-artifact fixtures >=3 per fixer
  class, each cited by run path and rebuilt through the real check/gates/smoke; a NON-HARM sweep over
  every stored VALID A1 run (27 runs, 27 changed, 0 pass->fail, 0 smoke-worse, 2 smoke-better); the key
  grep. Three real bugs were found by this gate and fixed before any model run: F2 cascaded over its own
  output, F2's data-URI was not context-safe, and F4 silently dropped extra names when rewriting a
  named->default import.
- RUNS: A5 21/21 (local 0.40.15, --set dev, seeds = trial, write-once, --max-minutes 120, one window).
  A1 was not re-run; its stored runs (v2 basis) are the baseline.
- RESULT: A5 21/21 valid, mean smoke_fraction 0.8667 vs A1 0.8512 (+0.0155). Per cell: portfolio-1
  0.9333 -> 1.0000, e-com V3 0.6250 -> 0.6667, all other cells unchanged, none worse. A4 best-of-3
  0.8929 vs A1 0.8750. Fixers fired in 21/21 runs (F2 23x, F5 21x; F1/F3/F4 never -- A1's answers had
  no extraction, CSS or import faults). No logged-only detections.
- DECISION (rule fixed in addendum 11 before the runs): condition 1 FAILS (+0.0155 < +0.03); conditions
  2-5 pass, including **fixer_harm = 0**. **A1 remains the arm for the test phase.** FROZEN.json NOT
  written. This matches the addendum's own disclosure: A1 is at or near ceiling on four of seven cells,
  so +0.03 was unreachable on dev even for a useful fixer.
- OFFLINE REPLAY (post hoc, descriptive only, never a decision input): 24 stored invalid runs with files
  on disk were rebuilt with the pipeline; **2 become valid**, both stored `runtime` 404 failures fixed by
  F2 (B/dev-ecom-V2/t3 -> 0.875, K1/dev-ecom-V2/t2 -> 0.75). A2/K2/T/T0 gained nothing.
- ARTIFACTS: STAGE17-RESULTS.md, the fixer package, tests/test_stage17.py, evaluation_agent/
  {fixer_fixtures,check_fixer_harm,replay_fixers,stage17_report}.py, logs/{fixer-tests.txt,
  fixer-fixture-results.json,fixer-nonharm.json,replay-fixers.txt,fixer-replay.json,
  agent-system-stage17-a5.log}; dev-sweep-results.csv, EVIDENCE, REPRODUCE, run-manifest, MANIFEST,
  gallery (188 cards), evidence zip. Two existing tests were updated for the new arm and for the
  addendum that quotes the key prefix (documented in place).
- NOT DONE: no FROZEN.json, no test task, no paid model, no tuning of any arm or fixer after the first
  A5 run.
