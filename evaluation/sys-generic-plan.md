# sys-generic experiment — pre-registered plan and primary metrics

**Frozen before the first generation.** `evaluation/sys-generic-plan.sha256` holds the sha256 of
this file as written. Date: 2026-10-25.

## The change under test

One constraint of the raw-prompt baseline is relaxed: a `SystemMessage` is sent before the single
`HumanMessage` on the first attempt, and is kept in the conversation on repair attempts. Nothing
else changes.

## Fixed conditions

| item | value |
|---|---|
| models | `qwen2.5-coder:7b` (`qwen2.5-coder-7b`), then `qwen3:8b` (`qwen3-8b`, thinking ON) |
| prompt | `p3` from `config/prompts.json`, byte-for-byte unchanged |
| profile | react: `temperature=0.2`, `num_ctx=12288`, `num_predict=8192`, `seed = trial number` |
| repair | 3 attempts max, verbatim mechanical error only, never a design or feature complaint |
| gates | same extractor, same TEMPLATE_DEFAULT gate, same strict 404 rule |
| runtime | Ollama pinned at 0.40.8, verified before the stage and after every trial |
| scaffold | the same pristine Vite React template, same `npm install` / `npm run build` |

### Conditions and sample sizes

| condition | system prompt | trials | total n per model |
|---|---|---|---|
| `sys-generic` | yes — id `sys-generic` | seeds 1, 2, 3, 4, 5 | 5 |
| `baseline-extra` | no | seeds 4, 5 | 2 new (+ 3 existing from `results-fixed`) = 5 |

The baseline for the comparison is `results-fixed/<model>/p3-storefront/trial-{1,2,3}` (already on
disk, unchanged) plus the new `baseline-extra` seeds 4–5, giving n=5 per model per condition.

### The system prompt (byte-for-byte)

Stored in `config/system_prompts.json` under id `sys-generic`.

- **sha256 of the exact text sent: `2a2dbccedb762bbefdf0b54f51c32ade582bf97b33f0e9a00c425a1db52a9874`**
- 1165 characters, no trailing newline, no leading whitespace.

## Primary metrics — the ONLY metrics that may be reported

**(a) Valid-app count, out of 5.**
An app is *valid* when **all** of the following hold:
1. the extractor wrote files and the run reached a check (`extraction.ok`);
2. `npm run build` succeeded and `dist/index.html` exists;
3. the TEMPLATE_DEFAULT gate did not flag it (no starter-page build, no unreachable model code);
4. headless Chromium loaded `dist/` with zero console errors, zero page errors, zero failed
   requests and zero HTTP ≥ 400 responses, under the existing strict 404 rule with the existing
   implicit-favicon exception.
This is exactly the baseline's `passed` definition.

**(b) v2 feature score, and E7.**
The frozen v2 e-commerce checks (`evaluation/v2/ecommerce_v2.CHECKS`) run on every valid artifact:
the score is the count of PASS among the non-E7 checks (denominator 6). E7 is reported by its
status value from the same run (`PASS` / `FAIL` / `NOT_FOUND` / `NOT_RUNNABLE` / `HARNESS_ERROR`).

**(c) Attempt-1 pass count.**
Number of trials, out of 5, whose **first** attempt passed the mechanical check — i.e. no repair
was needed.

**(d) Human UI, UX and function from the blind pack.**
Collected from the operator's own completed rating sheet on the blind pack. This experiment
**collects** the pack and the sheet but **computes no human metric**: no correlation, no mean, no
agreement figure, no interpretation. Reporting it is out of scope here.

### Aggregate reporting

Per model, one row per condition: valid apps, attempt-1 passes, v2 mean, E7 statuses, failure
stages seen, mean tokens (input+output summed across attempts), mean wall seconds. Facts only.

## What may not change after seeing results

No metric may be added, removed or redefined once the runs have started. In particular:

- no threshold, correlation, agreement or "improvement" metric is introduced here;
- no re-scoring of a trial, no re-run of a failed trial, no retry of a truncated attempt;
- a truncated response, a TIMEOUT, an infrastructure error, a template-default build and an
  extraction failure are all **results**. They are recorded and counted, never repaired by hand
  and never discarded;
- the human scores are not compared to the model conditions in this report.

## What would make the metric set invalid

If the system prompt text is changed after freezing (hash mismatch), if any artifact is
regenerated after evaluation, or if any parameter in the Fixed-conditions table drifts, the run is
reported as invalid rather than adjusted.

## Stop conditions (log to `logs/sys-generic-2026-10-25.md`, then stop)

- Ollama server version differs from `0.40.8` before the stage or after any trial;
- free disk below 5 GB;
- three consecutive TIMEOUTs;
- two consecutive infrastructure errors from Ollama;
- a harness crash that cannot be recorded;
- NOT_FOUND in more than 30% of one condition's required checks (the baseline's brittleness guard).

Any stop is reported with the reason, and the partial results are kept and labelled partial.
