# Stage 13 — hosted condition `hosted-moonshotai-kimi-k3` (PARTIAL: 6 of 24 runs)

**Status: STOPPED BY THE API KEY'S OWN LIMIT, not by the harness budget.** The pre-registered
`--max-usd 3` was never reached: OpenRouter rejected the key at **$1.02 of a $1.00 account limit**
(HTTP 403, "Key limit exceeded (total limit) … does not reset"), so the sweep stopped after **6 of
24 runs** with **$0.701267** spent. Pre-registration: `dev-sweep-plan-addendum-7.md`
(sha256 `249324b3bda5aa2ed7ce13239f6fda21c292f5d0b40f7bceab034b3d25a18e56`), committed before any
call.

> **Separate condition.** Everything below is `hosted-moonshotai-kimi-k3` (tree:
> `runs-hosted/kimi-k3/`). It is never pooled with `hosted-deepseek-v4.1-flash` or with the local 7B.

## What completed, and what did not

| | |
|---|---|
| planned | 24 runs (B, A1, A2, K1 × dev-ecom-V1, dev-ecom-V2, dev-portfolio-1 × trials 1-2) |
| **completed** | **6** — `dev-ecom-V1` trial 1 for all four arms, plus trial 2 for B and A1 |
| valid | **6 of 6** |
| not run | **18** — `dev-ecom-V1/t2` (A2, K1), all of `dev-ecom-V2` and `dev-portfolio-1` |
| spend | **$0.701267** (key limit); the `--max-usd 3` harness cap was never hit |
| providers | Relace, KT, Wafer, InferenceNet |

The 18 unrun cells are **not failures**: each was created and then rejected with the same 403 before
any model output existed. They are preserved (never deleted) as
`runs-hosted/kimi-k3/<arm>/<task>/trial-N.crashed-keylimit/`, so `--resume` can pick them up once the
key has budget. Nothing in the 6 completed runs was altered.

The condition's own label is also mis-recorded in those 6 `trial.json` files (`hosted-deepseek-v4.1-flash`):
the label defaulted to a fixed string because `--condition` was not passed. The model is unambiguous
everywhere — `run_start.model`, `trial.json.model`, `trial.json.hosted.models` and every
`model_call_end.hosted.model` say `moonshotai/kimi-k3` — and the tree carries
`CONDITION-LABEL-NOTE.md` explaining it. The label now derives from the model, so it cannot recur.
Results are write-once, so the stored label is left as recorded.

## Per arm

| arm | runs | valid | mean smoke_fraction | calls | tokens in | tokens out | reasoning | USD | min |
|---|---|---|---|---|---|---|---|---|---|
| B | 2 | 2 | **1.0000** | 1.00 | 183 | 7,083 | 0 | $0.144025 | 1.25 |
| A1 | 2 | 2 | **1.0000** | 1.00 | 2,192 | 8,580 | 0 | $0.272397 | 1.28 |
| A2 | 1 | 1 | **1.0000** | 3.00 | 8,170 | 10,394 | 0 | $0.164314 | 2.28 |
| K1 | 1 | 1 | **1.0000** | 1.00 | 4,177 | 7,200 | 0 | $0.120531 | 0.91 |

Every completed run is valid with a **perfect smoke score** (e-commerce `8/8`), so **there is no
invalid run to list** and no failure stage to report. With n = 1 or 2 per arm this is a small
sample, not a ranking.

## Per arm and task (everything completed is `dev-ecom-V1`)

| group | runs | valid | mean smoke_fraction | calls | tokens in | tokens out | USD |
|---|---|---|---|---|---|---|---|
| B / dev-ecom-V1 | 2 | 2 | 1.0000 | 1.00 | 183 | 7,083 | $0.144025 |
| A1 / dev-ecom-V1 | 2 | 2 | 1.0000 | 1.00 | 2,192 | 8,580 | $0.272397 |
| A2 / dev-ecom-V1 | 1 | 1 | 1.0000 | 3.00 | 8,170 | 10,394 | $0.164314 |
| K1 / dev-ecom-V1 | 1 | 1 | 1.0000 | 1.00 | 4,177 | 7,200 | $0.120531 |

Per-site-type and per-task aggregates would be a single row each (`ecommerce` / `dev-ecom-V1`,
6/6 at 1.0000), so they are omitted rather than presented as if they were a sweep.

## A2 specifically (one completed run — `dev-ecom-V1/trial-1`)

| plan JSON | placeholder plan | components | must_have | planned files | written | planned-missing | attempts | repair | smoke |
|---|---|---|---|---|---|---|---|---|---|
| valid | **no** | 5 | 5 | 8 | 13 | **0** | a1 ok (+2 repair turns not needed for a build error) | – | 8/8 |

**The plan was followed** for the first time in a hosted condition: unlike
`hosted-deepseek-v4.1-flash` (where 3 of 6 plans were placeholders naming only `src/`), kimi-k3
produced a real 5-component, 8-file plan and the coder wrote every planned file (13 files total,
**0 planned-missing**). **The multi-file architecture did not fail**: the build was clean on the
first attempt. **No repair was needed** to fix a build error in this run — the 3 calls were the plan
plus two further turns, and the first check passed.

## K1 vs A1 (this condition, completed cells)

| arm | runs | valid | mean smoke_fraction | USD | tokens in | min |
|---|---|---|---|---|---|---|
| A1 (no pack) | 2 | 2 | 1.0000 | $0.272397 | 2,192 | 1.28 |
| K1 (pack) | 1 | 1 | 1.0000 | $0.120531 | 4,177 | 0.91 |

No separation is visible on this sample: both are perfect on the cells that ran. The pack again
costs ~2,000 extra input tokens per run.

## Cost — and why the key, not the budget, was the constraint

Measured per call: prompt ≈ 2,200 tokens, completion ≈ 6,700-9,100 tokens, **$0.1057-0.1438 per
run**. At that rate the full 24-run matrix would cost roughly **$2.5-3.0** — inside the
pre-registered `--max-usd 3`, but the **key's own $1.00 account limit** stopped it at $0.70 of
usage on this condition (plus $0.154 from the deepseek condition and ~$0.17 of probes ≈ $1.02).

Completion is **$16.00 per 1M tokens** on this model, ~28× `deepseek/deepseek-v4.1-flash`
($0.567/M). The `max_tokens` floor stays 16,000 and reasoning is **disabled**
(`reasoning: {"effort": "none"}`, the reason given in addendum 7), so 0 reasoning tokens were billed
in every completed run.

## Side by side — three DIFFERENT conditions, never pooled

| arm | kimi-k3 (completed cells) | deepseek-v4.1-flash (24 runs) | local 7B (15 runs) |
|---|---|---|---|
| B | 2/2 · 1.0000 | 4/6 · 0.6250 | 11/15 · 0.4850 |
| A1 | 2/2 · 1.0000 | 4/6 · 0.6667 | 15/15 · 0.7983 |
| A2 | 1/1 · 1.0000 | 6/6 · 1.0000 | 4/7 · 0.3750 |
| K1 | 1/1 · 1.0000 | 5/6 · 0.8333 | 13/15 · 0.7500 |

Read the kimi column as **one task, one or two trials per arm** — it is not comparable in weight to
the other two columns, and no winner is declared. The one thing the completed slice does show is
that on `dev-ecom-V1` this model is clean on the first attempt for every arm, with no format failure
(its answers used fenced blocks; extraction succeeded offline before the sweep started).

## Limitations (measured, not assumed)

1. **The key's account limit ($1.00, non-resetting) binds before the harness budget** — 6/24 runs.
2. Provider routing is uncontrolled: Relace, KT, Wafer and InferenceNet served the six calls.
3. Precision/quantisation and seed support are uncontrolled, as in addendum 6.
4. Hidden reasoning is **off**, so this is not a test of the model's reasoning.
5. n = 1-2 per arm on one task: no per-task or per-site-type conclusion is possible.

## What it would take to finish

Raise (or remove) the key's usage limit at OpenRouter, then:

```bash
cd agent-system
export OPENROUTER_API_KEY=...      # environment only
../.venv/bin/python -m daedalus_agent batch --backend openrouter \
    --model moonshotai/kimi-k3 --condition hosted-moonshotai-kimi-k3 \
    --arms B,A1,A2,K1 --tasks dev-ecom-V1,dev-ecom-V2,dev-portfolio-1 --trials 1,2 \
    --set dev --max-usd 3 --resume
```

`--resume` skips the 6 completed cells and renames nothing; the 18 `.crashed-keylimit` directories
are not treated as completed runs.

## Artifacts

* `evaluation_agent/stage12-hosted-kimi-k3-results.csv` — 6 rows (per run: provider, tokens, USD).
* `evaluation_agent/dev-sweep-plan-addendum-7.md` (+`.sha256`) — the pre-registration.
* `agent-system/runs-hosted/kimi-k3/` — traces, calls, final trees + `CONDITION-LABEL-NOTE.md`.
* Harness fix made here: a hosted **401/402/403 now stops the batch gracefully** (`paused` event,
  exit 0) instead of letting every remaining cell fail the same way — the 18 no-op cells above are
  what motivated it. Test added.
