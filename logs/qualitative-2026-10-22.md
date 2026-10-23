# Qualitative log -- 2026-10-22

Append-only. One section per working session. Do not rewrite history.

## Probe call -- response_metadata field set @ 2026-10-22T19:03:48+00:00

model: qwen2.5-coder:7b
response_metadata keys: ['created_at', 'done', 'done_reason', 'eval_count', 'eval_duration', 'load_duration', 'logprobs', 'model', 'model_name', 'model_provider', 'prompt_eval_count', 'prompt_eval_duration', 'total_duration']
done_reason: 'stop'
usage_metadata: {'input_tokens': 36, 'output_tokens': 2, 'total_tokens': 38}
additional_kwargs keys: []

## Vite template created @ 2026-10-22T19:05:43+00:00

Source: npm create vite@latest --template react
Kept without node_modules/dist; npm install runs per trial.

## Stage 1 (pilot) -- P1 trial 1, all four models @ 2026-10-22

### Environment (verified, not from memory)
- ollama server 0.40.6 (client warning "client version is 0.21.1" on `ollama --version`; server API is authoritative and responds 0.40.6).
- Models present: qwen2.5-coder:7b, qwen3:8b, llama3.1:8b, deepseek-coder:6.7b. None missing; nothing pulled.
- node v24.14.1, npm 11.11.0. Python 3.11.15 in `langchain-baseline/.venv` (NOT the system python3, which is 3.14.4 -- chosen for LangChain wheel safety).
- Playwright python + Chromium launch verified.
- Pristine Vite template created once via `npm create vite@latest -- --template react`: react 19.3.1, vite 8.3.4, oxlint. Template stored WITHOUT node_modules/dist; `npm install` runs per trial. Template files include public/favicon.svg, so an implicit-favicon 404 does not arise.

### Fixed parameters (baked into runner/run.py, not CLI flags)
temperature=0.2, seed=trial number, num_ctx=8192, num_predict=4096, think field never sent.

### Probe result: LangChain DOES surface the metadata we need
`ChatOllama` response_metadata keys: created_at, done, done_reason, eval_count, eval_duration, load_duration, logprobs, model, model_name, model_provider, prompt_eval_count, prompt_eval_duration, total_duration. usage_metadata: input/output/total_tokens.
=> `done_reason` is present, so truncation detection is real, not inferred. The TRUNCATED-INFERRED fallback is unused. num_ctx=8192 confirmed applied (`ollama ps` shows CONTEXT 8192).

### Stage 1 outcomes
| model | attempts | outcome | truncated |
|---|---|---|---|
| qwen2.5-coder:7b | 1 | passed | no |
| qwen3:8b | 3 | passed | YES (attempts 1 and 2) |
| llama3.1:8b | 1 | passed | no |
| deepseek-coder:6.7b | 1 | passed | no |

### FINDING 1 -- qwen3:8b thinking mode consumes the entire num_predict budget
- attempt 1: done_reason=length, eval_count=4096, prompt_eval_count=87, content = **0 bytes**. The whole 4096-token budget went to the reasoning trace and no answer was emitted. wall 409.8s.
- attempt 2: done_reason=length, eval_count=4096, content = 12,569 bytes of a real HTML todo app that stops mid-file. wall 425.5s.
- attempt 3: done_reason=stop, eval_count=4036, valid index.html, passed. wall 578.1s.
- langchain-ollama does NOT surface the `thinking` text (additional_kwargs empty, content holds only the answer). So for qwen3 the reasoning trace is invisible to the harness; what we record is its CONSEQUENCE (empty content, done_reason=length).
- Cost note: qwen3 alone took ~23.5 minutes for one trial. This is the documented consequence of leaving its default thinking mode on, as decided.

### FINDING 2 (OPEN, needs a decision) -- truncation can masquerade as an extraction failure
qwen3 attempt 2 produced 12,569 bytes of genuine, runnable-looking HTML but was cut off before the closing ``` fence. The extractor requires a CLOSED fenced block, so it reported "No fenced code block could be found" -- i.e. a truncation (a token-budget artifact) is recorded as an extraction failure, and the repair message sent back was about a missing code block rather than about the truncation.
This is a genuine methodological fork and it is NOT silently changed:
  Option A (current, strict): only closed fences count. Truncated output => "no code block" => repair.
  Option B (tolerant): an unterminated fence is read to EOF and still flagged TRUNCATED, so the partial artifact is actually run and checked.
Option B would not have "fixed" anything -- it only reads what the model produced -- and would have let attempt 2 be mechanically evaluated. It also CHANGES the Stage 1 number for qwen3 (attempt 2 might have passed, giving 2 attempts instead of 3), so adopting it means re-running Stage 1 so the data stays internally consistent.
Awaiting the human decision at this gate before Stage 2.

## DECISION + Stage 1 re-run (qwen3:8b) @ 2026-10-22

### Decision: tolerant extraction (human-approved at the Stage 1 gate)
An opening fence with no closing fence is now read to end-of-file, written as-is, and mechanically checked, while still flagged TRUNCATED (done_reason=length) and "unterminated". Nothing is repaired or completed -- the partial bytes are the artifact.
Reason: a truncated response is a token-budget artifact; discarding it at the parser turned "ran out of room" into "format wrong", and the repair message sent back was misleading ("no code block found"). The instruction says truncation must not be silently treated as a model failure. Verified by selftest.

### The three unaffected Stage-1 trials were NOT re-run (and why that is rigorous)
qwen2.5-coder-7b, llama3.1-8b and deepseek-coder-6.7b all produced CLOSED fences in trial 1. Re-extracting their saved attempt-1.raw.txt with the NEW extractor reproduces index.html BYTE-IDENTICALLY (checked programmatically: identical_to_disk=True for all three, unterminated=0). Re-running them would have been a new stochastic draw, not a re-derivation, so keeping the existing artifacts is the more consistent choice. Only qwen3 (the truncation-affected trial) was genuinely re-run.

### qwen3:8b p1 trial 1 -- re-run result (tolerant extractor)
| attempt | check | done_reason | eval_count | wall | extracted |
|---|---|---|---|---|---|
| 1 | FAIL (extract) | length | 4096 | 438.5s | nothing (0 bytes of content -- whole budget spent thinking) |
| 2 | PASS | length | 4096 | 541.8s | index.html, 12,561 bytes, UNTERMINATED |
=> 2 attempts (was 3 under the strict extractor). Trial still flagged TRUNCATED.

### CRITICAL: qwen3's mechanical PASS is an empty artifact
attempt-2 was cut off INSIDE the <style> block (last line: `.todo-item .actions button.edit:`). The extracted index.html contains `<html>`, `<head>`, ~403 lines of CSS -- and nothing else:
  </head  = 0, <body = 0, <script = 0, </style = 0, <ul = 0, <button = 0.
There is no markup and no JavaScript, so it can perform ZERO CRUD. It still passed the mechanical check because Chromium tolerates truncated CSS and there is no script to throw: console errors 0, page errors 0, failed resources 0.
This is the clearest possible demonstration of the stated limit: "passing the mechanical check means only 'ran without errors' -- it says nothing about CRUD or design." For qwen3's trial 1, a mechanical PASS is NOT evidence of a working app. The human verdict is the only thing that catches this, and the report flags this trial as both TRUNCATED and unterminated.

## Stage 1 human verdicts (recorded verbatim from the operator) @ 2026-10-22

| model | create | read | update | delete | UI | UX | notes |
|---|---|---|---|---|---|---|---|
| qwen2.5-coder:7b | yes | yes | NO | yes | 4 | 7 | simple but good; edit button does nothing |
| qwen3:8b | no | no | no | no | 0 | 0 | blank screen; mechanical pass only (CSS fragment, no body/script) |
| llama3.1:8b | yes | yes | yes | yes | 4 | 7 | all CRUD works + added "mark completed" unprompted; brown scheme disliked |
| deepseek-coder:6.7b | yes | yes | NO | NO | 2 | 2 | no colour, header left / tasks centred; only create works |

Operator's ranking: functionally llama3.1:8b wins; on pure UI maybe qwen2.5-coder:7b. qwen3:8b is a blank page despite a mechanical PASS.

### Note for the write-up
This is the first hard evidence of the thesis point in this stage: the ONLY trial that failed functionally at the top of the table (qwen3) still shows "passed" in the mechanical column. All four passed mechanically; only 1 of 4 is a usable app (llama3.1), and qwen2.5 is close. Mechanical pass and usefulness diverge sharply -- exactly what the human verdict exists to capture.

## Stage 2 -- P1 trials 2 and 3, all four models @ 2026-10-22

All 8 trials passed the mechanical check. 0 UNRESOLVED. qwen3 needed 2 attempts each (attempt 1 truncated/empty in both), everything else passed on attempt 1.

### qwen3:8b's pattern is now stable across all THREE P1 trials (reproducible, not a fluke)
| trial | attempt 1 | attempt 2 |
|---|---|---|
| 1 | empty, done_reason=length, 438.5s | unterminated CSS-only fragment, PASS, 541.8s |
| 2 | empty, done_reason=length, 435.8s | complete file, PASS, 227.6s |
| 3 | empty, done_reason=length, 443.0s | complete file, PASS, 396.9s |
Every first turn exhausts the whole 4096-token num_predict budget on the reasoning trace and returns ZERO bytes of content (done_reason=length). Only after the repair message does it produce an answer. This is 100% reproducible at seed=trial, 3/3. This is the single largest cost and reliability artefact in the local baseline and it is a direct consequence of leaving qwen3's default thinking mode on with the mandated num_predict=4096.

### Structural facts on every final P1 artifact (file composition, NOT a quality judgement)
| model | trial | attempt | bytes | has body | has script | fence |
|---|---|---|---|---|---|---|
| qwen2.5-coder-7b | 1/2/3 | 1 | 3312/2739/2433 | yes | yes | closed |
| qwen3-8b | 1 | 2 | 12561 | NO | NO | UNTERMINATED |
| qwen3-8b | 2 | 2 | 5322 | yes | yes | closed |
| qwen3-8b | 3 | 2 | 7133 | yes | yes | closed |
| llama3.1-8b | 1/2/3 | 1 | 4886/4972/5125 | yes | yes | closed |
| deepseek-coder-6.7b | 1/2/3 | 1 | 1740/1839/2258 | yes | yes | closed |
Only qwen3 trial 1 is an empty artifact. The other 11 are complete files containing markup and script. Recorded as fact; whether each one is a usable todo app is the human verdict.

## Stage 3 Gate 1 -- infrastructure verification @ 2026-10-22

### num_ctx=16384 load check (react profile) -- PASSED for all four models
Loaded each model with options num_ctx=16384 and read /api/ps context_length:
| model | context_length | size in VRAM | family (ollama) |
|---|---|---|---|
| qwen2.5-coder:7b | 16384 | 5.6 GB | qwen2 |
| qwen3:8b | 16384 | 7.4 GB | qwen3 |
| llama3.1:8b | 16384 | 6.9 GB | llama |
| deepseek-coder:6.7b | 16384 | 11.6 GB (Q4_0) | llama |
No model needs to be lowered. Nothing was changed for any single model.
Disk: 157 GB free (well above the 5 GB stop threshold).

### Judge availability -- decision recorded
- No vision model is installed in Ollama (only the four text models).
- langchain-baseline/.env does not exist -> no API key configured. (Other projects on this machine have .env files; they were deliberately NOT opened.)
- Resolution (operator's choice): the judge is the Command Code session agent model itself, used through its vision tool.
  Judge model id as configured: deepseek/deepseek-v4-flash (provider command-code, imageVisionEnabled: true).
- DISCLOSURE: the judge is the same family as deepseek-coder:6.7b, one of the models under test. Bias risk toward DeepSeek outputs must be stated in REPORT.md and alongside every calibration number.
- Consequence: judging is NOT callable from the Python runner. Generation, feature tests and screenshots run automatically; scoring is done by the agent in batches. Stage 3 therefore cannot be fully unattended, though it still does not wait on the operator between prompts.

## Gate 1 -- feature tests, reference validation, test-vs-human validation @ 2026-10-22

### Test files (written from prompt text ONLY, before any P2-P4 generation existed)
tests/harness.py (PASS/FAIL/INCONCLUSIVE contract + tolerant locators)
tests/p1.py (todo checks)  tests/p2.py (re-exports the same todo checks)
tests/p3.py (storefront)   tests/p4.py (portfolio)
Runner: runner/featcheck.py  Validation: runner/validation.py

INCONCLUSIVE vs FAIL convention (chosen deliberately):
  * setup cannot be performed (e.g. no input found to add an item) -> INCONCLUSIVE
  * setup succeeded but the control for the feature under test is absent -> FAIL
INCONCLUSIVE is never counted as a pass or a fail.

### (a) Reference implementations -- ALL CHECKS PASS
tests/reference/p2 (todo), p3 (storefront), p4 (portfolio) are hand-written single-file
apps (tooling, not model output). Result: p2 5/5, p3 8/8, p4 9/9 PASS.

### Test logic changes made during validation (each with its reason)
1. p3 cart-region detection. Bug: the detector looked for the smallest element containing
   "cart" + a price, which matched every PRODUCT CARD because its "Add to Cart" button text
   contains the word "cart". Symptom: quantity increase/decrease and multi-product checks
   failed on the reference (3/8). Fix: exclude candidate text matching
   /add to cart|add to bag|add to basket/ from cart-region candidacy. Re-validated: 8/8.
2. p3 product detection. Bug: nested containers (the product grid, the page wrapper) also
   contain a price and would be counted as extra products. Fix: a product candidate must
   have no descendant that also qualifies, and text matching /total|subtotal|checkout/ is
   excluded (so a cart total line is never counted as a product).
3. p1 update check. Bug: it used the first visible textbox, which could be the "add" input
   rather than the edit field. Fix: prefer the visible field whose current value holds the
   item text (marked via a temporary data attribute).
4. p1 update check, dialog-based edits. Bug: llama3.1-8b implements editing with
   window.prompt(); the harness dismissed the prompt, so a WORKING edit was scored FAIL.
   Fix: the dialog recorder now ACCEPTS a prompt with ctx.prompt_reply when the update
   check sets it (new text), and only dismisses otherwise. This is a real capability
   difference, not a nicety -- without it the test under-reports update.
5. p4 valid-submit check. Filling order changed so the email field is filled LAST; a
   mis-located name/message field can then never overwrite the address under test.

No other test logic has changed. After Gate 1 approval the tests are frozen and SHA-256'd.

### (b) Validation against the 12 existing P1 artifacts (logs/validation-p1.md)
Only trial 1 has human verdicts so far (4 of 12); trials 2-3 are still pending from the
operator, so this table is PARTIAL. Comparisons are made only where a human CRUD verdict
exists.

Trial-1 result:
| model | agreement with human CRUD | notes |
|---|---|---|
| qwen2.5-coder:7b | 4/4 | update FAIL matched human "no" (edit button does nothing) |
| llama3.1:8b | 4/4 | after fix 4; update now PASS (prompt-based edit) matching human "yes" |
| deepseek-coder:6.7b | 3/4 | DISAGREEMENT on delete (see below) |
| qwen3-8b | 0 comparable | all INCONCLUSIVE (blank artifact) vs human "no" -- reported separately, not counted |

### Remaining disagreement (NOT fixed -- test logic is not wrong here)
deepseek-coder-6.7b trial 1, delete: test=PASS, human=no.
Investigated the artifact source: deleteTodo(index) does `todos.splice(index,1); renderTodos();`
and re-renders the list, i.e. deletion genuinely removes the item, and the test observes the
item disappearing. The test is behaviourally correct, so it is left as-is and reported as a
disagreement for the operator. (Operator's Stage 1 note was "i can only create task nothing
else"; the delete path appears to work when driven mechanically.)

### Test source (for the record)
Stored under tests/ (files listed above); SHA-256 will be written once frozen at Gate 1 close.

## Gate 1 -- judge capability check and COST finding @ 2026-10-22

### The judge CAN see images, but one image per call
Verified end to end: read_file on a single PNG attaches it to the conversation, then the
vision tool returns a usable description. A real reading of one calibration screenshot
correctly identified: near-blank white page, default-styled h1 "Todo List" flush top-left,
a native text input + "Add" button offset to the right with no container, no list items,
no empty-state message. That is enough signal to score UI/UX against the rubric.

Constraints found (these are facts about the tooling, not opinions):
- read_file only ATTACHES an image when given ONE image path. Passing an array of image
  paths returns "[Binary file: ...]" placeholders and attaches nothing -- the vision tool
  then reports "no image is in this conversation".
- The vision tool accepts ONE image per call and sees only the question + that image.
=> Each screenshot costs exactly 2 tool calls (1 read + 1 vision).

### Cost implication for this judge choice
Calibration: 12 artifacts x 3 screenshots x 2 independent runs = 72 image inspections
(144 tool calls). Stage 3: about 48 artifacts x 2-3 screenshots x 2 runs = roughly 200-290
image inspections (400-580 tool calls). This is the price of "use my own vision" as the
judge: highest quality, zero extra downloads, but NOT scriptable and not unattended.
Recorded so the operator can decide whether to switch to a local/cloud vision model later.

### Gate 1 status
DONE: tests (p1..p4 + harness), reference apps (p2 5/5, p3 8/8, p4 9/9 PASS),
      test-vs-human validation (logs/validation-p1.md), 5 test-logic fixes logged,
      rubric (judge/rubric.md), 12 blind calibration packets + screenshots,
      judge.py packets/collect/calibrate/spotcheck, runner/featcheck.py,
      stage3-all orchestration, react profile, qwen3-8b-think-off model entry,
      p5 marked deferred.
BLOCKED: calibration. It requires the human UI/UX scores for all 12 P1 artifacts;
      only trial 1 (4 of 12) has been given. MAE and Spearman cannot be computed yet.
NOT YET RUN: the 72 calibration image inspections (waiting on the verdicts so the
      expensive pass is done once, against a complete comparison set).

## Gate 1 -- judge run 1 of 2, and provisional calibration @ 2026-10-22

### Protocol (as agreed)
Judge = deepseek/deepseek-v4-flash via the agent vision tool. 2 screenshots scored per artifact
(desktop-initial, mobile-initial); the extra state shot is captured and kept on disk but is not
part of the score. Blind labels only; judge/labels.json was NOT read while scoring.

### Run 1 scores (blind)
| label | ui | ux | one-line |
|---|---|---|---|
| D4 | 2 | 4 | unstyled default HTML, misaligned title vs form, no empty state |
| E1 | 4 | 2 | styled-ish but NO add control at all -- only checkboxes + Delete |
| E9 | 4 | 4 | add row far left while list is centred; centred item text |
| F1 | 6 | 5 | clean centred card, dark header + dark button; no empty state |
| G4 | 3 | 3 | raw array/PHP source leaked into the page; item titles missing; text clipped |
| H1 | 6 | 5 | clean two-card layout, dark header; empty list card, no empty state |
| H4 | 6 | 5 | clean minimalist centred card, green Add; no empty state |
| K2 | 6 | 5 | clean card, labelled input, green Add; no empty state |
| U5 | 6 | 5 | clean, vertically centred card, matched input/button widths |
| X6 | 0 | 0 | BLANK on both desktop and mobile -- background gradient only |
| Y9 | 6 | 5 | clean card, input+Add row; no list container, top-heavy |
| Z4 | 6 | 7 | clean card AND a real empty state ("No tasks yet. Add one above!") |

### Provisional calibration (INCOMPLETE -- only 4 of 12 artifacts have human scores)
From judge/calibration.json:
  compared_artifacts: 4   (the trial-1 verdicts only; trials 2-3 still pending from the operator)
  ui_mae: 1.0   ux_mae: 1.5
  ui_spearman: 1.0   ux_spearman: 1.0
Both MAE values are <= 2, so BOTH dimensions would be reported as "absolute + ranking", not
"ranking only". Caveat to state plainly: n=4 is far too small for these numbers to mean much,
and the perfect rank correlation is an artefact of only four points. Final numbers require the
remaining 8 human verdicts.
Also note the judge's own family bias (DeepSeek) is in play and is disclosed alongside these
numbers.

### Still outstanding for Gate 1
1. Judge RUN 2 of 2 for the 12 calibration artifacts (not yet done).
2. Human UI/UX verdicts for P1 trials 2 and 3, i.e. 8 of the 12 artifacts -- BLOCKING the
   final calibration numbers.

## React stage R0.1 -- pre-flight @ 2026-10-22 (machine: 16 GB RAM)

Method: stop all models, then load ONE model at a time at num_ctx=16384, read /api/ps and
vm.swapusage. One Ollama call at a time, as the spec requires.

| model | ctx | size | in VRAM | processor | verdict |
|---|---|---|---|---|---|
| qwen2.5-coder:7b | 16384 | 5.47 GB | 5.47 GB | 100% GPU | fits |
| qwen3:8b | 16384 | 7.43 GB | 7.43 GB | 100% GPU | fits |
| llama3.1:8b | 16384 | 6.91 GB | 6.91 GB | 100% GPU | fits |
| deepseek-coder:6.7b | 16384 | 12.90 GB | 11.56 GB | **90% GPU (split)** | **DOES NOT FIT** |

deepseek-coder:6.7b context sweep (isolated, one model at a time):
| ctx | size | in VRAM | processor |
|---|---|---|---|
| 16384 | 12.90 GB | 11.56 GB | 90% GPU |
| 12288 | 10.50 GB | 10.50 GB | 100% GPU |
| 10240 | 9.39 GB | 9.39 GB | 100% GPU |
| 8192 | 8.28 GB | 8.28 GB | 100% GPU |

Swap observations: swap usage was 0 before any model load, then grew to ~4.3 GB used and stayed
there even with no model resident (other applications). So the machine already carries ~4.3 GB
of swapped memory before a model is loaded, which reduces headroom. Swap used did not grow
further during the context sweep, so the decisive signal here is the GPU/CPU split, not swap.

CONSEQUENCE: at num_ctx=16384 one of the five configs is not fully on the GPU, so the React
profile as specified cannot be used unchanged on this machine. Per the spec I am stopping to
report and to propose ONE lower num_ctx for all models, and waiting for approval.

Risk noted for the proposal: keeping num_predict=8192 while lowering num_ctx to 12288 leaves
little room on repair attempts (prompt ~8k of prior answer + 8k new output > 12.3k), so Ollama
may silently drop old context -- exactly what the CONTEXT-NEAR-LIMIT flag is for.

## React stage R0.1-R0.5 -- progress @ 2026-10-23

### R0.1 pre-flight -- PASSED after an operator-approved change
See the earlier entry. deepseek-coder:6.7b was 90% GPU at num_ctx=16384; operator approved
num_ctx=12288 for all five configs (num_predict stays 8192). Recorded in methodology-changes.md.

### R0.2 test suites written before any React generation exists
evaluation/tests/{helpers.py, todo.py, ecommerce.py, portfolio.py} plus reference apps.
PASS / FAIL / NOT_FOUND with NOT_FOUND never counted as FAIL. Locators record which one matched.
React apps will be served with `vite preview` over the built dist (fallback to static http,
recorded in the result file). P1 is served over local http.
Reference app results (all REQUIRED checks): todo 4/4, ecommerce 6/6, portfolio 6/6.
Every informational check also passes on the reference now.

### R0.3 test calibration vs the operator's P1 CRUD verdicts -- ACCEPTANCE MET
12 decided cases, 11 agreed = 91.7% (threshold >= 85%).
NOT_FOUND 8/48 = 16.7% (threshold <= 20%).
One disagreement: deepseek-coder:6.7b trial 1 delete (test PASS, operator "no"). The artifact
source really does splice + re-render, so the test is not wrong and is left unchanged.
8 of the 12 P1 artifacts still have no human verdict, so 8 rows are "undecided".

### R0.5 qwen3-8b-nothink on P1 -- the clearest result of the stage so far
Probe: content 'ok', eval_count 2 (think=false confirmed effective).
| config | trial | attempts | truncated | wall |
|---|---|---|---|---|
| qwen3-8b (default, thinking ON) | 1 | 3 | YES (blank, then truncated) | 980s |
| qwen3-8b (default) | 2 | 2 | YES | 663s |
| qwen3-8b (default) | 3 | 2 | YES | 840s |
| qwen3-8b-nothink | 1 | 1 | no | 106.5s |
| qwen3-8b-nothink | 2 | 1 | no | 102.8s |
| qwen3-8b-nothink | 3 | 1 | no | 116.6s |
With thinking ON, qwen3-8b spent its whole budget reasoning and returned an EMPTY answer on
every first attempt, needing repair and ~11-16 minutes per trial. With thinking OFF it passed
first attempt every time in under 2 minutes. Same model, same prompt, same profile; the only
difference is the think flag. This is a controlled A/B and belongs in the write-up.

### Time estimates from P1 timings (generation only; tests+screenshots add ~1-2 min/trial)
mean per-trial: deepseek 56s | qwen2.5 69s | llama3.1 116s | qwen3-nothink ~109s |
qwen3 default 828s.
R1 pilot (1 trial, 5 configs) ~24 min. All three React prompts x 3 trials ~3.6 hours, of which
qwen3 default alone is ~1.5 h. Judging is additional and is bounded by the 1-image-per-call
vision path.

## R1 first attempt aborted -- a real extraction-rule problem, not a model failure
qwen2.5-coder:7b attempt 1 on the React todo produced a complete 3-file answer (src/App.jsx,
src/App.css, src/server.js) with every file labelled "// filepath: <path>", but placed the label
on the line BEFORE each fence. The extractor's rule (label must be the block's first line) read
that as "no usable path labels" and failed the attempt.
Decision (operator, 2026-10-23): accept a label on either the first line of the block or the line
immediately before the fence. Uniform for all configs. R1 was stopped before any other config ran
and is being restarted so nothing is measured under two different rules.
Also worth recording: qwen2.5's answer calls fetch('/api/todos') and ships a src/server.js, i.e.
it assumed a backend that the Vite+React constraint does not allow. It builds, but that is a
design choice the model made, not something the harness fixed.
