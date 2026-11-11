# Stage 12 — hosted condition `hosted-deepseek-v4.1-flash`

**Status: COMPLETE — 24 of 24 runs, $0.153871 spent of the $3 cap, no pause needed.**
Pre-registered in `dev-sweep-plan-addendum-6.md` (+`.sha256`, committed before any API call).
Model `deepseek/deepseek-v4.1-flash` via OpenRouter; arms **B, A1, A2, K1**; tasks
**dev-ecom-V1, dev-ecom-V2, dev-portfolio-1**; trials **1, 2**; `set=dev`; the same prompts, router,
playbooks, K1 rulebook, `check()`, `smoke_v2` and repair loop as the local sweep.

> **This is a SEPARATE condition.** Every number below is `hosted-deepseek-v4.1-flash` and is
> reported *beside*, never inside, the local 7B results. Different model, different runtime,
> different provider. Nothing is pooled.

## The parameter correction that made the condition runnable

The endpoint's default reasoning effort is **`high`**, and its reasoning tokens count against
`max_tokens`. Measured:

| configuration | reasoning tokens | finish_reason | visible answer | usable |
|---|---|---|---|---|
| default (`high`), `max_tokens 16000` | **14,756 / 16,000** | `length` | 1,244 tokens, cut mid-`data.js` | no |
| completed `B/dev-ecom-V1/trial-1` under that setting | 39,744 / 48,000 (3 calls) | `length` ×3 | truncated every time; FAIL | no |
| `low`, 16000 | 10,185 | `length` | 19.7k chars, cut mid-CSS | no |
| **`none`, 16000** | **0** | **`stop`** | 20,458 chars, 8 files, complete | **yes** |

The condition therefore runs with **`reasoning: {"effort": "none"}`** and the addendum's 16,000
`max_tokens` floor unchanged. **Every hosted number below describes this model with reasoning
disabled** — it is not evidence about the model's reasoning capability. The tree produced under the
first setting is preserved (never deleted) at
`agent-system/runs-hosted/deepseek-v4.1-flash.config-a-maxhigh/`.

## Per arm

| arm | runs | valid | mean smoke_fraction | calls | tokens in | tokens out | reasoning | USD | min |
|---|---|---|---|---|---|---|---|---|---|
| B | 6 | 4 | 0.6250 | 1.67 | 5,834 | 8,980 | 0 | $0.033451 | 0.89 |
| A1 | 6 | 4 | 0.6667 | 1.67 | 5,864 | 8,276 | 0 | $0.029007 | 0.84 |
| **A2** | 6 | **6** | **1.0000** | 2.83 | 6,877 | 10,674 | 0 | $0.056071 | 1.15 |
| **K1** | 6 | 5 | **0.8333** | 1.33 | 8,570 | 9,096 | 0 | $0.035342 | 0.82 |

## Per task

| task | runs | valid | mean smoke_fraction | mean calls | tokens in | USD |
|---|---|---|---|---|---|---|
| dev-ecom-V1 | 8 | 7 | 0.8750 | 1.62 | 3,862 | $0.037040 |
| dev-ecom-V2 | 8 | 8 | **0.9688** | 1.38 | 2,964 | $0.047108 |
| dev-portfolio-1 | 8 | 4 | 0.5000 | 2.62 | 13,533 | $0.069723 |

## Per arm and task

| group | runs | valid | mean smoke_fraction | calls | tokens in | USD |
|---|---|---|---|---|---|---|
| B / dev-ecom-V1 | 2 | 2 | 1.0000 | 1.00 | 175 | $0.007108 |
| B / dev-ecom-V2 | 2 | 2 | 0.8750 | 1.00 | 180 | $0.008539 |
| B / dev-portfolio-1 | 2 | 0 | 0.0000 | 3.00 | 17,148 | $0.017804 |
| A1 / dev-ecom-V1 | 2 | 1 | 0.5000 | 2.00 | 5,600 | $0.007761 |
| A1 / dev-ecom-V2 | 2 | 2 | 1.0000 | 1.00 | 2,233 | $0.009316 |
| A1 / dev-portfolio-1 | 2 | 1 | 0.5000 | 2.00 | 9,758 | $0.011930 |
| A2 / dev-ecom-V1 | 2 | 2 | 1.0000 | 2.50 | 5,398 | $0.013047 |
| A2 / dev-ecom-V2 | 2 | 2 | 1.0000 | 2.50 | 5,160 | $0.019322 |
| A2 / dev-portfolio-1 | 2 | 2 | 1.0000 | 3.50 | 10,072 | $0.023702 |
| K1 / dev-ecom-V1 | 2 | 2 | 1.0000 | 1.00 | 4,277 | $0.009124 |
| K1 / dev-ecom-V2 | 2 | 2 | 1.0000 | 1.00 | 4,282 | $0.009931 |
| K1 / dev-portfolio-1 | 2 | 1 | 0.5000 | 2.00 | 17,152 | $0.016287 |

## Invalid runs — all five, with their failure stage

| arm | task | trial | status | failure_stage | what happened |
|---|---|---|---|---|---|
| A1 | dev-ecom-V1 | 1 | FAIL | **extract** | three answers, all with `// filepath:` labels and **no fenced block** → nothing extractable |
| A1 | dev-portfolio-1 | 2 | FAIL | **extract** | same; on one attempt the project stayed the pristine template (`template_default` gate) |
| B | dev-portfolio-1 | 1 | FAIL | **extract** | three answers, 0 fences, 20 labels |
| B | dev-portfolio-1 | 2 | FAIL | **extract** | three answers, 0 fences, 33 labels |
| K1 | dev-portfolio-1 | 2 | FAIL | **extract** | three answers, 0 fences, 15 labels — R-F1 ("fenced code blocks only") did not prevent it |

**No build failure and no runtime failure caused a run to be invalid.** Every failure is a
**format** failure: **22 of the 45 answers (49%) contained no fenced code block at all** — the model
writes `// filepath: src/X` followed by bare code, and the frozen extractor requires a fence
(measured per run in the table above). That is an interface mismatch between this model's output
style and the harness's extractor, not a code-quality problem.

Secondary observation, unexplained and not attributed to the model: in four of those runs the
retry's `npm run build` reported `sh: vite: command not found` (empty `node_modules`). A copy of the
identical project installs 25 packages and builds in 0.4 s, and the error never appears in the 61
local runs, so it was a transient install, not a project defect. Logged in `logs/challenges.md`.

## A2 specifically — the three questions

| task | trial | plan JSON | placeholder plan | components | must_have | planned files | written | planned-missing | attempts (stage) | repair | smoke |
|---|---|---|---|---|---|---|---|---|---|---|---|
| dev-ecom-V1 | 1 | valid | **YES** | 0 | 7 | 1 | 11 | 1 | a1 ok | – | 8/8 |
| dev-ecom-V1 | 2 | valid | no | 4 | 8 | 3 | 8 | 0 | a1 ok | – | 8/8 |
| dev-ecom-V2 | 1 | valid | **YES** | 0 | 8 | 1 | 8 | 1 | a1 ok | – | 8/8 |
| dev-ecom-V2 | 2 | valid | no | 4 | 8 | 5 | 10 | 0 | a1 ok | – | 8/8 |
| dev-portfolio-1 | 1 | valid | **YES** | 0 | 6 | 1 | 7 | 1 | a1 ok | – | 5/5 |
| dev-portfolio-1 | 2 | valid | no | 5 | 6 | 8 | 7 | 8 | a1 **build** → a2 ok | **fixed on attempt 2** | 5/5 |

**1. Did the plan get followed?** Half the time there was no plan to follow. **3 of 6 plans are
placeholders**: `"files": [{"path": "src/"}]`, **0 components**, while `must_have` still lists 6-8
items. The stronger model treats the plan step as a formality and writes the app anyway (7-11 files
per run). Where the plan *is* real (4-5 components, 3/5/8 planned files) the coder largely follows
it: planned-missing = 0, 0 — except `dev-portfolio-1/t2`, where the plan named 8 paths and the coder
wrote 7 under different names (planned-missing 8). **So "A2 succeeded" here does not mean "the plan
worked": in three of six runs the plan contributed nothing.**

**2. Did the multi-file architecture fail again?** **No.** The local-7B failure mode (a wrong
`../data`, an invented `cartSlice.js` with a missing export) does not recur: A2 wrote 7-11 files per
run and built them. The single build failure was a **JSX syntax error** in the model's own styles —
`<h3 style={{ margin-top: 0 }}>` (`margin-top` is not a valid JS object key; esbuild: "Expected `,`
or `}` but found `-`" at `src/App.jsx:141:38`) — and it was cleared on the next attempt.

**3. Did any repair attempt fix a build error?** **Yes, exactly one:** `A2/dev-portfolio-1/trial-2`,
attempt 1 build → attempt 2 clean, same 5/5 smoke. Across the whole condition 6 runs needed a retry
and 5 were never rescued, all five for the format reason above. Repairs also ran on A2's planner
turns (2.83 calls per run) without changing any plan into a real one.

## K1 vs A1 (hosted)

| arm | runs | valid | mean smoke_fraction | USD | tokens in | min |
|---|---|---|---|---|---|---|
| A1 (no pack) | 6 | 4 | 0.6667 | $0.029007 | 5,864 | 0.84 |
| **K1 (pack)** | 6 | 5 | **0.8333** | $0.035342 | 8,570 | 0.82 |

K1 differs by one run: it converts one `dev-portfolio-1` failure into a pass and costs ~2,700 more
input tokens per run (the 7.5k-char pack). Its one failure is the same format failure, so R-F1 did
not protect it.

## Spend

**$0.153871 total** over 45 calls (0 calls without a reported cost), i.e. **5.1% of the $3 cap**.
Ten different serving providers appeared: Alibaba, Cohere, CoreWeave, Crusoe, DeepInfra,
InferenceNet, Makora, OpenInference, Venice, Wafer — the provider-routing limitation is measured,
not assumed. Reasoning tokens: **0** by construction (reasoning disabled).

## Side by side with the local 7B — DIFFERENT CONDITIONS, not comparable

| arm | hosted valid / frac (n) | local 7B valid / frac (n) | hosted tokens in | local tokens in | hosted min | local min |
|---|---|---|---|---|---|---|
| B | 4 / 0.6250 (6) | 11 / 0.4850 (15) | 5,834 | 1,677 | 0.89 | 3.28 |
| A1 | 4 / 0.6667 (6) | 15 / 0.7983 (15) | 5,864 | 3,287 | 0.84 | 4.10 |
| **A2** | **6 / 1.0000 (6)** | **4 / 0.3750 (7)** | 6,877 | 12,064 | 1.15 | 9.01 |
| K1 | 5 / 0.8333 (6) | 13 / 0.7500 (15) | 8,570 | 6,939 | 0.82 | 6.88 |

The one large movement is **A2** (0.375 → 1.0000) — the planner arm is the only one that beats the
local arm decisively, and on the hosted side it is also the only arm with no invalid run. But note
what carried it: in 3 of 6 runs the plan was an empty placeholder, so the improvement is the
*coder*, not the plan. The hosted condition also has fewer trials (6 per arm vs 7-15 locally) and a
different failure mode (format, not code), so the two columns are descriptive only.

## Limitations (as pre-registered, now measured)

1. **Provider routing is uncontrolled** — 10 providers in 45 calls; the per-call provider is
   recorded in every trace and a change raises a warning event (11 changes fired).
2. **Precision/quantisation is uncontrolled** — the served weights vary by provider.
3. **Seed support is not guaranteed** — `seed` is sent best-effort; per-call values are logged.
4. **Hidden reasoning is not controlled** — it was switched **off** to make the condition runnable,
   so this is not a test of the model's reasoning.
5. **Cost is reported, not predicted** — the cap is enforced from the provider's own `usage.cost`.
6. Wall-clock is not comparable with the local runtime.

## Artifacts

* `evaluation_agent/stage12-hosted-results.csv` — 24 rows (per run, with provider, tokens, USD).
* `evaluation_agent/stage12_hosted_report.py` — the tables above (reads only `runs-hosted/`).
* `agent-system/runs-hosted/deepseek-v4.1-flash/<arm>/<task>/trial-N/` — traces, calls, final trees.
* `evaluation_agent/dev-sweep-plan-addendum-6.md` — the pre-registration + the correction.
* Gallery: a labelled hosted section (`--include-hosted`).
* No secret was written anywhere: `calls/*-request.json` holds the JSON body only, and a test greps
  the repo and the evidence zip for the key prefix.

## Still open

* The **extract/format mismatch** is the biggest obstacle for this model: 49% of answers had no
  fenced block. **A post-hoc, offline re-reading of those answers exists** —
  `evaluation_agent/STAGE14-REEXTRACT.md` (tolerant extractor, not a pre-registered metric): with a
  label-tolerant parser the condition would have been **22/24 valid instead of 19/24** (B 4→6, K1
  5→6), and the two A1 failures turn out to be incomplete answers (only `src/data.js`), not
  extractor casualties. The numbers in this document are unchanged. A future condition could use a fence-tolerant extractor, but that would change the
  harness, so it was not done here.
* A2's plan step is effectively unused by this model (placeholder plans 3/6) — a plan-schema change
  (or a stronger plan prompt) would be the next thing to try, and would be a further tuning
  iteration.
* No test tasks, no FROZEN.json, no other model, no second tuning iteration.
