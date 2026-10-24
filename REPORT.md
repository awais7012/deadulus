# langchain-baseline — REPORT

_Regenerated 2026-10-23T19:15:07+00:00 from results/ and evaluation/._

Raw-prompt baseline, two stages. One HumanMessage per attempt plus conversation history on repairs; no system prompt, no agent, no tools, no chain, no retrieval. The model's output is never edited, patched or completed; extraction only splits what the model produced.

## Profiles

| profile | temperature | num_ctx | num_predict | seed | used by |
|---|---|---|---|---|---|
| p1 | 0.2 | 8192 | 4096 | trial no. | P1 and the qwen3-8b-nothink P1 runs |
| react | 0.2 | 12288 | 8192 | trial no. | React prompts |

The React profile was specified as num_ctx=16384 and lowered to **12288** because deepseek-coder:6.7b loaded at 90% GPU at 16384 on this 16 GB machine (operator-approved). See logs/methodology-changes.md.

## Setup

- **Ollama server version: 0.40.8 (pinned).** The server restarted and upgraded from 0.40.6 to 0.40.8 on 2026-10-22 16:39 (Ollama.app auto-update), which crashed one R1 attempt mid-generation. A hard CLI pin is **not possible** on this machine: the server is the self-updating GUI app and it refuses a scripted quit, and running the Homebrew binary instead yields an older 0.21.1 server. Mitigation: the version is recorded in **every attempt's meta file**, and the stage runner checks `/api/version` before the stage and after every trial, stopping the run if it drifts from 0.40.8. To restore the app afterwards: `open -a Ollama`.
- Runtime: Python 3.11 venv, node/npm, Playwright Chromium. Machine: 16 GB RAM, 161 GB free disk.

## Analysis and interpretation limits

**Do not draw conclusions from the judge scores.** Calibration against the operator's P1 UI/UX scores was never completed, so the judge has not met the fixed thresholds (Spearman >= 0.7, MAE <= 1.5) for either scale. The judge numbers in this report are supplementary only.

**Floor effect.** If most configs come out UNRESOLVED on the e-commerce (R3) and portfolio (R4) prompts, the baseline has a **floor effect**: the tasks are simply beyond these models, and the distribution of outcomes carries little information. On those prompts the **number of builds is therefore the main result**, not the feature pass rates -- a config that never builds has no feature result to compare, and averaging over the few that do would overstate capability.

**qwen3 React extraction failures are format failures, not truncation** (R1, all six attempts across both variants -- done_reason and token counts from each attempt's meta file):

| config | attempt | done_reason | eval_count | chars | fence markers | reading |
|---|---|---|---|---|---|---|
| qwen3-8b | 1 | stop | 2386 | 6133 | 0 | real format failure |
| qwen3-8b | 2 | stop | 2918 | 4898 | 0 | real format failure |
| qwen3-8b | 3 | stop | 3152 | 5911 | 0 | real format failure |
| qwen3-8b-nothink | 1 | stop | 1368 | 4775 | 0 | real format failure |
| qwen3-8b-nothink | 2 | stop | 1368 | 4775 | 0 | real format failure |
| qwen3-8b-nothink | 3 | stop | 1378 | 4807 | 0 | real format failure |

Every one stopped of its own accord (`done_reason=stop`) well under the 8192-token budget and emitted **zero** fence markers, so none of these is a truncation. Outcome labels are unchanged from R1.

## Prompt p1 (p1-todo-vanilla)

| config | trial | outcome | attempt-1 pass | final-attempt pass | attempts | TRUNC/CONTEXT-NEAR | required features | NOT_FOUND | fully functional | judge UI/UX (runs, mean) | human UI/UX | tokens in/out | time s | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| deepseek-coder-6.7b | 1 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | 2/2 | 156/596 | 49.1 |  |
| deepseek-coder-6.7b | 2 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 156/663 | 53.4 |  |
| deepseek-coder-6.7b | 3 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 156/870 | 64.9 |  |
| llama3.1-8b | 1 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | 4/7 | 87/1185 | 132.2 |  |
| llama3.1-8b | 2 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 87/1110 | 107.1 |  |
| llama3.1-8b | 3 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 87/1170 | 107.9 |  |
| qwen2.5-coder-7b | 1 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | 4/7 | 106/890 | 70.0 |  |
| qwen2.5-coder-7b | 2 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 106/804 | 72.6 |  |
| qwen2.5-coder-7b | 3 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 106/735 | 63.0 |  |
| qwen3-8b | 1 | passed | FAIL | PASS | 2 | 2/0 | 0/0 | 0 | no | — | 0/0 | 226/8192 | 980.2 |  |
| qwen3-8b | 2 | passed | FAIL | PASS | 2 | 1/0 | 0/0 | 0 | no | — | — | 226/6373 | 663.5 |  |
| qwen3-8b | 3 | passed | FAIL | PASS | 2 | 1/0 | 0/0 | 0 | no | — | — | 226/7790 | 839.9 |  |
| qwen3-8b-nothink | 1 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 93/1131 | 106.5 |  |
| qwen3-8b-nothink | 2 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 93/1094 | 102.8 |  |
| qwen3-8b-nothink | 3 | passed | PASS | PASS | 1 | 0/0 | 0/0 | 0 | no | — | — | 93/1151 | 116.6 |  |

### p1 summary across configs

| config | trials | mechanical pass | not passed | fully functional |
|---|---|---|---|---|
| qwen2.5-coder-7b | 3 | 3 | 0 | 0/3 |
| qwen3-8b | 3 | 3 | 0 | 0/3 |
| qwen3-8b-nothink | 3 | 3 | 0 | 0/3 |
| llama3.1-8b | 3 | 3 | 0 | 0/3 |
| deepseek-coder-6.7b | 3 | 3 | 0 | 0/3 |

## Prompt p2 (p2-todo-react)

| config | trial | outcome | attempt-1 pass | final-attempt pass | attempts | TRUNC/CONTEXT-NEAR | required features | NOT_FOUND | fully functional | judge UI/UX (runs, mean) | human UI/UX | tokens in/out | time s | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| deepseek-coder-6.7b | 1 | passed | PASS | PASS | 1 | 0/0 | 3/4 | 0 | no | UI [2, 2]→2 / UX [3, 3]→3 | — | 198/566 | 59.2 |  |
| deepseek-coder-6.7b | 2 | passed | PASS | PASS | 1 | 0/0 | 3/4 | 0 | no | — | — | 198/542 | 45.7 |  |
| deepseek-coder-6.7b | 3 | passed | PASS | PASS | 1 | 0/0 | 3/4 | 0 | no | — | — | 198/1184 | 91.5 |  |
| llama3.1-8b | 1 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/4 | 2 | no | — | — | not recorded | not recorded |  |
| llama3.1-8b | 2 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |
| llama3.1-8b | 3 | FAIL (template default) | FAIL | FAIL | 2 | 0/0 | 0/4 | 4 | no | — | — | not recorded | not recorded | original label: passed |
| qwen2.5-coder-7b | 1 | FAIL (template default) | FAIL | FAIL | 2 | 0/0 | 0/4 | 4 | no | — | — | not recorded | not recorded | original label: passed |
| qwen2.5-coder-7b | 2 | FAIL (template default) | FAIL | FAIL | 2 | 0/0 | 0/4 | 4 | no | — | — | not recorded | not recorded | original label: passed |
| qwen2.5-coder-7b | 3 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/4 | 2 | no | — | — | not recorded | not recorded |  |
| qwen3-8b | 1 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |
| qwen3-8b | 2 | passed | PASS | PASS | 1 | 0/0 | 4/4 | 0 | YES | — | — | not recorded | not recorded |  |
| qwen3-8b | 3 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |
| qwen3-8b-nothink | 1 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |
| qwen3-8b-nothink | 2 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |
| qwen3-8b-nothink | 3 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |

### p2 summary across configs

| config | trials | mechanical pass | not passed | fully functional |
|---|---|---|---|---|
| qwen2.5-coder-7b | 3 | 0 | 3 | 0/3 |
| qwen3-8b | 3 | 1 | 2 | 1/3 |
| qwen3-8b-nothink | 3 | 0 | 3 | 0/3 |
| llama3.1-8b | 3 | 0 | 3 | 0/3 |
| deepseek-coder-6.7b | 3 | 3 | 0 | 0/3 |

## Prompt p3 (p3-storefront)

| config | trial | outcome | attempt-1 pass | final-attempt pass | attempts | TRUNC/CONTEXT-NEAR | required features | NOT_FOUND | fully functional | judge UI/UX (runs, mean) | human UI/UX | tokens in/out | time s | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| deepseek-coder-6.7b | 1 | FAIL (template default) | FAIL | FAIL | 2 | 0/0 | 0/6 | 5 | no | — | — | 2020/1981 | 187.6 | original label: passed |
| deepseek-coder-6.7b | 2 | FAIL (template default) | FAIL | FAIL | 2 | 0/0 | 0/6 | 5 | no | — | — | 1744/2082 | 188.5 | original label: passed |
| deepseek-coder-6.7b | 3 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | 5238/3161 | 321.7 | template default (was already unresolved) |
| llama3.1-8b | 1 | passed | PASS | PASS | 1 | 0/0 | 1/6 | 4 | no | — | — | not recorded | not recorded |  |
| llama3.1-8b | 2 | passed | PASS | PASS | 1 | 0/0 | 1/6 | 4 | no | — | — | not recorded | not recorded |  |
| llama3.1-8b | 3 | passed | PASS | PASS | 1 | 0/0 | 1/6 | 4 | no | — | — | not recorded | not recorded |  |
| qwen2.5-coder-7b | 1 | passed | PASS | PASS | 1 | 0/0 | 5/6 | 1 | no | — | — | not recorded | not recorded |  |
| qwen2.5-coder-7b | 2 | passed | PASS | PASS | 1 | 0/0 | 3/6 | 2 | no | — | — | not recorded | not recorded |  |
| qwen2.5-coder-7b | 3 | passed | PASS | PASS | 1 | 0/0 | 6/6 | 0 | YES | — | — | not recorded | not recorded |  |
| qwen3-8b | 1 | passed | FAIL | PASS | 2 | 0/0 | 5/6 | 0 | no | — | — | not recorded | not recorded |  |
| qwen3-8b | 2 | passed | FAIL | PASS | 2 | 0/0 | 6/6 | 0 | YES | — | — | not recorded | not recorded |  |
| qwen3-8b | 3 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |
| qwen3-8b-nothink | 1 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |
| qwen3-8b-nothink | 2 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |
| qwen3-8b-nothink | 3 | UNRESOLVED at cap | FAIL | FAIL | 3 | 0/0 | 0/0 | 0 | no | — | — | not recorded | not recorded | template default (was already unresolved) |

### p3 summary across configs

| config | trials | mechanical pass | not passed | fully functional |
|---|---|---|---|---|
| qwen2.5-coder-7b | 3 | 3 | 0 | 1/3 |
| qwen3-8b | 3 | 2 | 1 | 1/3 |
| qwen3-8b-nothink | 3 | 0 | 3 | 0/3 |
| llama3.1-8b | 3 | 3 | 0 | 0/3 |
| deepseek-coder-6.7b | 3 | 0 | 3 | 0/3 |

## Extraction bug and what was invalidated (2026-10-23)

A bug in `runner/extract.py` deleted the **first line of every React code block** whose `// filepath:` label sat on the line *before* the opening fence, because it stripped the block's first line unconditionally. The deleted line was real code — for example the CSS selector `.App {`, which made `App.css` start with a bare declaration and made the build fail in lightningcss with `Invalid token in pseudo element: WhiteSpace(" ")`. **The build failures were ours, not the models'.**

- Scope: 72 of 94 extracted React files. `deepseek-coder-6.7b` was unaffected (all labels inside the fence); the P1 stage is unaffected (vanilla mode strips no line).
- Fix: `_parse_path` now reports whether the label was inside or outside the block, and the first line is stripped only for an inside label. Regression test: `runner/test_extract.py`, 7/7 passing.
- Consequence: the **attempt 2–3 repairs were driven by a false error**, so they are invalid as well. Repairs were regenerated from the corrected error only where attempt 1 still failed.
- The old trials are kept on disk, never deleted or overwritten, and each carries `INVALID.json`. Rebuilt trials live under `results-fixed/` and supersede them in the tables; anything still marked **INVALID** is an original that has no rebuild.
- Effect on the conclusions: with the fix, several React results move from failure to success, and one config moves from *build* failure to *runtime* failure. The earlier React numbers must not be cited.

## Scope

The **portfolio prompt (R4) was not run**: the operator stopped the study after the e-commerce prompt because of laptop heat. No portfolio results exist and none are implied.

## Gated re-run (2026-10-23)

The seven template-default trials re-run from their saved attempt-1 output, with the TEMPLATE_DEFAULT gate active, into `results-gated/`. Old results untouched. Max 3 attempts; attempts 2-3 regenerated from the real error.

| config | prompt | trial | outcome as recorded | outcome after gate relabel | gated re-run | attempts | changed vs recorded |
|---|---|---|---|---|---|---|---|
| deepseek-coder-6.7b | p3 | 1 | passed | FAIL (template default) | UNRESOLVED at cap | 3 | yes |
| deepseek-coder-6.7b | p3 | 2 | passed | FAIL (template default) | UNRESOLVED at cap | 3 | yes |
| deepseek-coder-6.7b | p3 | 3 | UNRESOLVED at cap | UNRESOLVED at cap | UNRESOLVED at cap | 3 | no |
| llama3.1-8b | p2 | 2 | UNRESOLVED at cap | UNRESOLVED at cap | UNRESOLVED at cap | 3 | no |
| llama3.1-8b | p2 | 3 | passed | FAIL (template default) | UNRESOLVED at cap | 3 | yes |
| qwen2.5-coder-7b | p2 | 1 | passed | FAIL (template default) | UNRESOLVED at cap | 3 | yes |
| qwen2.5-coder-7b | p2 | 2 | passed | FAIL (template default) | UNRESOLVED at cap | 3 | yes |

**Changed vs the outcome as recorded: 5 of 7.** The five false `passed` labels all became `UNRESOLVED at cap` — with the gate on, the starter page no longer terminates the loop, and none of the five produced a real app in the two remaining attempts. The two trials that were already `UNRESOLVED` stayed `UNRESOLVED`.
**Changed vs the relabelled table: 0. ** Both sets were already failures; what changed is the *reason* — the five no longer fail as `FAIL (template default)` but as genuine cap-exhausted failures. No new passing artifact was produced, so the frozen feature suite had nothing to run on.

## Paid model — openai/gpt-6-luna (OpenRouter)

Primary rows are the **matched condition** (max_tokens 8192, temperature 0.2, seed = trial number, no system prompt). The **SUPPLEMENTARY** row uses max_tokens 32768 — a different condition, never pooled with the primary rows.

| condition | prompt | trial | outcome | attempts | finish (last) | in/out/reasoning | cost | frozen | v2 | E7 |
|---|---|---|---|---|---|---|---|---|---|---|
| primary (matched) | p2 | 1 | passed | 1 | length | 121/8192/1012 | $0.0041081 | 0/4 | n/a | — |
| primary (matched) | p2 | 2 | passed | 1 | length | 121/8192/729 | $0.0041081 | 0/4 | n/a | — |
| primary (matched) | p2 | 3 | passed | 3 | stop | 16062/4533/63 | $0.0125101 | 4/4 | n/a | — |
| **SUPPLEMENTARY** | p3 | 1 | passed | 1 | stop | 143/9689/1003 | $0.0048588 | 2/6 | 5/6 | NOT_FOUND |
| primary (matched) | p3 | 1 | passed | 1 | length | 143/8192/1674 | $0.0041103 | 3/6 | 6/6 | NOT_FOUND |
| primary (matched) | p3 | 2 | passed | 3 | stop | 16146/4067/141 | $0.0123761 | 1/6 | 2/6 | NOT_FOUND |
| primary (matched) | p3 | 3 | passed | 1 | length | 143/8192/513 | $0.0041103 | 4/6 | 6/6 | NOT_FOUND |

## Frozen (E1-E6, E7) vs v2 — every e-commerce artifact with real model code

| artifact | frozen E1-E6 | frozen E7 | v2 E1-E6 | v2 E7 | changes |
|---|---|---|---|---|---|
| llama3.1-8b__p3__trial-1 | 1/6 | NOT_FOUND | 4/6 | NOT_FOUND | E2:FAIL->PASS, E3:NOT_FOUND->PASS, E4:NOT_FOUND->FAIL, E5:NOT_FOUND->PASS |
| llama3.1-8b__p3__trial-2 | 1/6 | NOT_FOUND | 4/6 | NOT_FOUND | E2:FAIL->PASS, E5:NOT_FOUND->PASS, E6:NOT_FOUND->PASS |
| llama3.1-8b__p3__trial-3 | 1/6 | NOT_FOUND | 4/6 | NOT_FOUND | E2:FAIL->PASS, E5:NOT_FOUND->PASS, E6:NOT_FOUND->PASS |
| openai-gpt-6-luna__p3__trial-1 | 3/6 | NOT_FOUND | 6/6 | PASS | E1:FAIL->PASS, E5:FAIL->PASS, E6:FAIL->PASS, E7:NOT_FOUND->PASS |
| qwen2.5-coder-7b__p3__trial-1 | 5/6 | NOT_FOUND | 4/6 | NOT_FOUND | E4:PASS->NOT_FOUND |
| qwen2.5-coder-7b__p3__trial-2 | 3/6 | NOT_FOUND | 3/6 | NOT_FOUND | — |
| qwen2.5-coder-7b__p3__trial-3 | 6/6 | PASS | 6/6 | PASS | — |
| qwen3-8b__p3__trial-1 | 5/6 | PASS | 6/6 | PASS | E5:FAIL->PASS |
| qwen3-8b__p3__trial-2 | 6/6 | PASS | 6/6 | PASS | — |

**14 checks improved, 1 regressed.** The single regression (qwen2.5 p3 trial 1 E4) is an app that exposes no increase control at all, so v2 cannot set up a decrease and returns NOT_FOUND where the frozen check passed by a text diff.

## Measurement validity

### A mechanical PASS can be the untouched Vite template

Some outcomes originally labelled `passed` are builds of the **pristine starter page**: the model's answer never replaced `src/App.jsx` (it wrote orphan components that nothing imports, or only CSS), so the project still builds and the browser check found no errors. Detected on 2026-10-23 by comparing each built `src/App.jsx` with the template's. **Five trials are affected** and now read `FAIL (template default)`, with the original label kept in the `notes` column: deepseek-coder-6.7b p3 trials 1-2, llama3.1-8b p2 trial 3, qwen2.5-coder-7b p2 trials 1-2. The on-disk results were NOT modified; the re-label is in this report only.

**The repair loop is why these slipped through.** In all five, attempt 1 failed, attempt 2 returned nothing but the starter page, and the loop stopped there because the template passed the mechanical check (clean build, clean console). The loop was never told the model had produced nothing.

**Gate added:** `runner/check.py` now fails an artifact as `template_default` when either (a) `src/App.jsx` is byte-identical to the template, or (b) model-written sources exist and none is reachable from `src/main.jsx` via relative imports. Unit tests `runner/test_template_gate.py`, 3/3. New runs only; no existing result was rewritten.

Consequence: `mechanical pass` counts overstate capability. Read `required features` and the NOT_FOUND column together with it, not the pass column alone.

### Judge status

The blinded judge has **not** been run on the rebuilt artifacts, so the judge column is empty throughout. Feature tests were run; UI/UX was not. Any earlier judge numbers refer only to deepseek-coder-6.7b p2 trial 1 and remain supplementary (calibration was never completed).

### Other limits

- **Judge model**: the Command Code agent model `deepseek/deepseek-v4-flash`, used through its vision tool. It shares the **DeepSeek family with deepseek-coder:6.7b**, a model under test — a bias risk toward DeepSeek outputs. The same bias would apply to any DeepSeek-family paid model later.
- **Judge scores are SUPPLEMENTARY, not authoritative.** Calibration against the operator's P1 UI/UX scores was left incomplete (operator scoped it out) and the fixed thresholds (Spearman >= 0.7 and MAE <= 1.5) were not evaluated, so by the spec's own rule the judge cannot carry the UI/UX measure. The operator's spot-check scores take precedence.
- **Blinding is procedural**: artifacts are judged under random blind ids and the judge reads only screenshots, prompt text and rubric. The judge is the same agent that wrote the tests; it does not read evaluation/blind-map.json.
- **Judge mechanics**: the vision path accepts ONE image per call, and one call aborted mid-run, so scoring is slow and needs retry handling.
- The judge sees **static screenshots only** and cannot interact.
- Feature results depend on **locator heuristics**; NOT_FOUND is never counted as FAIL and is always routed to the operator's spot-check.
- The operator's P1 scores are **unblinded and subjective**, and n is small.
- **Parameters differ from P1** (React profile), and **qwen3-8b default and qwen3-8b-nothink are separate rows**, never merged.
- An **Ollama upgrade (0.40.6 -> 0.40.8) happened mid-experiment**; every attempt records the version it ran under.
- Some trials failed **before** any test or screenshot could run (build or extraction failure), so they have no feature counts. That is recorded, not hidden.

## Anomalies

- TRUNCATED: qwen3-8b p1 trial 1 attempt 1 — results/qwen3-8b/p1-todo-vanilla/trial-1/attempt-1.meta.json
- EXTRACTION FAILURE: qwen3-8b p1 trial 1 attempt 1 — results/qwen3-8b/p1-todo-vanilla/trial-1/attempt-1.check.log
- TRUNCATED: qwen3-8b p1 trial 1 attempt 2 — results/qwen3-8b/p1-todo-vanilla/trial-1/attempt-2.meta.json
- TRUNCATED: qwen3-8b p1 trial 2 attempt 1 — results/qwen3-8b/p1-todo-vanilla/trial-2/attempt-1.meta.json
- EXTRACTION FAILURE: qwen3-8b p1 trial 2 attempt 1 — results/qwen3-8b/p1-todo-vanilla/trial-2/attempt-1.check.log
- TRUNCATED: qwen3-8b p1 trial 3 attempt 1 — results/qwen3-8b/p1-todo-vanilla/trial-3/attempt-1.meta.json
- EXTRACTION FAILURE: qwen3-8b p1 trial 3 attempt 1 — results/qwen3-8b/p1-todo-vanilla/trial-3/attempt-1.check.log
- BUILD FAILURE: llama3.1-8b p2 trial 2 attempt 1 — results/llama3.1-8b/p2-todo-react/trial-2/attempt-1.check.log
- BUILD FAILURE: llama3.1-8b p2 trial 2 attempt 2 — results/llama3.1-8b/p2-todo-react/trial-2/attempt-2.check.log
- BUILD FAILURE: llama3.1-8b p2 trial 2 attempt 3 — results/llama3.1-8b/p2-todo-react/trial-2/attempt-3.check.log
- EXTRACTION FAILURE: deepseek-coder-6.7b p3 trial 3 attempt 2 — results/deepseek-coder-6.7b/p3-storefront/trial-3/attempt-2.check.log
- EXTRACTION FAILURE: deepseek-coder-6.7b p3 trial 3 attempt 3 — results/deepseek-coder-6.7b/p3-storefront/trial-3/attempt-3.check.log

