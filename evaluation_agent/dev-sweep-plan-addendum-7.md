# Dev sweep plan — addendum 7 (Stage 13): hosted condition `hosted-moonshotai-kimi-k3`

`dev-sweep-plan.md` and addenda 1-6 are **unchanged**. This addendum is committed **before any API
call** for this condition.

## The condition

| | |
|---|---|
| condition name | **`hosted-moonshotai-kimi-k3`** |
| endpoint | OpenRouter, `POST https://openrouter.ai/api/v1/chat/completions` |
| model | `moonshotai/kimi-k3` |
| arms | **B, A1, A2, K1** |
| tasks | **dev-ecom-V1, dev-ecom-V2, dev-portfolio-1** |
| trials | **1, 2** |
| runs | **24** (4 arms × 3 tasks × 2 trials), interleaved by task, trial, arm |
| budget | **hard `--max-usd 3`** — the batch stops gracefully and reports what is done |
| results root | `agent-system/runs-hosted/kimi-k3/` (derived from the model slug) |

Same question, same protocol, same held-constant settings as `hosted-deepseek-v4.1-flash`
(addendum 6): same task prompts, router, playbook selection, stage prompts, K1 rulebook, `check()`,
`smoke_v2`, repair loop and `set=dev`. Only the model differs, so the two hosted conditions are
directly comparable to each other — and **both remain separate from the local 7B condition**.

## Generation settings, and why

Measured from the model catalogue (free endpoint, no completion call):

* `reasoning` is supported with `supported_efforts: [max, high, low, none]` and **default effort
  `max`**;
* `context_length` 1,048,576 and `max_completion_tokens` 943,718;
* **price: $0.192 per 1M prompt tokens, $16.00 per 1M completion tokens** — completion is ~28×
  `deepseek/deepseek-v4.1-flash` ($0.567/M).

Decision, taken before the run and for the same reason as addendum 6's correction: the condition
runs with **`reasoning: {"effort": "none"}`** and a **16,000 `max_tokens` floor**. With the default
effort `max`, hidden reasoning would consume the budget (it did on the other hosted model: 14,756 of
16,000 tokens) and completion tokens are the expensive ones here. Reasoning text is never parsed as
code; only the final message content is.

**Cost expectation, stated up front.** A successful one-shot answer of ~6,000 completion tokens
costs ≈ **$0.10**; 24 runs at one call each ≈ **$2.4**, so a few retries can push the sweep past the
`$3` cap. If the cap is reached the batch stops gracefully, and because the schedule is interleaved
by task → trial → arm, a stop at a multiple of four leaves **whole (task, trial) blocks** for all
four arms. The report will then cover the completed blocks and say exactly which cells were not run.
The cap is **not** raised here and the matrix is **not** reduced here: the pre-registered budget and
matrix stand, and a shortfall is reported as a shortfall.

## Reporting

`evaluation_agent/STAGE13-HOSTED-KIMI.md`: per arm and per task — runs, valid, mean `smoke_fraction`
(invalid = 0), calls, tokens in/out/reasoning, USD, minutes; the failure stage of every invalid run;
for A2, whether the plan was followed, whether the multi-file architecture failed, and whether any
repair fixed a build error; K1 vs A1; total spend; and **two** side-by-side tables — against
`hosted-deepseek-v4.1-flash` (same protocol, different model) and against the local 7B — each
labelled a different condition. Descriptive only: no helpful/harmful labels, no winner declared.

## Rules carried over unchanged

* Results are isolated: `runs-hosted/kimi-k3/` is a sibling of `runs/` and of the other condition's
  tree; the report tools never pool conditions, and the gallery labels each hosted card.
* Secrets: the key comes only from `OPENROUTER_API_KEY`, is never printed or written to any file,
  `calls/` dump (JSON body only, no headers), trace, log, commit or evidence zip; the same two tests
  grep the repo and the evidence zip for the key prefix.
* Accounting per call: serving provider, returned model string, prompt/completion/reasoning tokens,
  cost USD, latency; a provider change raises a warning event; transport errors retry at most twice,
  4xx never silently.
* No tuning iteration is consumed by this stage; no test tasks; no FROZEN.json; no other model.
