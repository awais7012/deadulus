# Dev sweep plan — addendum 6 (Stage 12): the hosted capacity-control condition

`dev-sweep-plan.md` and addenda 1-5 are **unchanged**. This addendum is committed **before any
API call is made**.

## The condition

| | |
|---|---|
| condition name | **`hosted-deepseek-v4.1-flash`** |
| endpoint | OpenRouter, `POST https://openrouter.ai/api/v1/chat/completions` |
| model | `deepseek/deepseek-v4.1-flash` (a hosted, much larger model than the local 7B) |
| arms | **B, A1, A2, K1** |
| tasks | **dev-ecom-V1, dev-ecom-V2, dev-portfolio-1** |
| trials | **1, 2** |
| runs | **24** (4 arms × 3 tasks × 2 trials), interleaved by task, trial, arm |
| budget | **hard `--max-usd 3`** — the batch stops gracefully and reports what is done |
| set label | `set=dev` (the tasks are the dev tasks; the *condition* is what differs) |

**Question.** Does the planner/repair design (**A2**) work when the model is stronger, and how do
**B, A1, K1** compare?

**Everything except the model is held at the local settings**: the same task prompts, the same router
and playbook selection, the same stage prompts, the same K1 rulebook, the same `check()` and
`smoke_v2` checks, the same smoke thresholds, the same repair loop and budgets. A2's plan schema and
K1's pack are the same files, hashed into every run.

## This is a SEPARATE labelled condition — never pooled

Results live under `agent-system/runs-hosted/deepseek-v4.1-flash/<arm>/<task>/trial-N`, a sibling of
`agent-system/runs/`, so the report tooling (which globs `runs/*/*/trial-*`) cannot see them. Every
number is labelled `hosted-deepseek-v4.1-flash` and is reported **beside**, never inside, the local
7B tables. The local 7B numbers are a different condition: different model, different runtime,
different provider.

## Secrets

* The API key is read **only** from the environment variable `OPENROUTER_API_KEY`. It is never
  printed, never written to any file, `calls/` dump, trace event, log, commit or evidence zip.
* `calls/*-request.json` keeps the **JSON body only** — no headers, so no `Authorization` line.
* A unit test greps the repository **and the evidence zip** for the OpenRouter key prefix
  (`sk-…`, assembled at runtime in the test so that no file in the repo contains it) and fails
  if it is found. If the variable is missing, the run stops and says so.

## Accounting, and what is NOT controlled

The backend requests usage accounting and records, per call: the provider that served it, the model
string returned, prompt/completion/reasoning tokens, cost in USD, and latency. A running cost total
is kept and the batch stops before exceeding `--max-usd`; a provider change mid-batch raises a
warning event (the Ollama version pin does not apply on this path — it is replaced by that
provider/model log). Transport errors retry at most twice with backoff; a 4xx is never retried
silently.

**Limitations, stated up front** (these are properties of a hosted endpoint, not of the harness):

1. **Provider routing is not controlled** — OpenRouter may route to different backends, and the
   serving provider can change between calls; the warning event records when it does.
2. **Precision/quantisation is not controlled** — the served weights may differ from the published
   configuration and can change without notice.
3. **Seed support is not guaranteed** — a `seed` is sent best-effort; the provider may ignore it, so
   trials are not guaranteed to be reproducible.
4. **Hidden reasoning tokens are not controlled** — reasoning tokens may be billed and may not
   appear in the visible content; `max_tokens` is set high (16,000) so reasoning cannot truncate the
   code, and reasoning text is **never** parsed as code (only the final message content is).
5. **Cost is not exactly predictable** — the total is whatever the provider reports; the `--max-usd`
   cap is enforced from that reported number, so the last call can overshoot the cap slightly.
6. Wall-clock and throughput differ; no local/ hosted latency comparison is meaningful.

## Reporting

`evaluation_agent/STAGE12-HOSTED.md`: per arm and per task — runs, valid, mean `smoke_fraction`
(invalid = 0), calls, tokens in/out/reasoning, USD, minutes; the failure stage of every invalid run;
for **A2** specifically whether the plan was followed, whether the multi-file architecture failed
again, and whether any repair attempt fixed a build error (listed); **K1 vs A1** side by side; total
USD spent; and a side-by-side table against the local 7B numbers, explicitly labelled a different
condition. **Descriptive only — no helpful/harmful labels, no winner declared.**

No tuning, no test tasks, no FROZEN.json, and no model other than `deepseek/deepseek-v4.1-flash`.

## PRE-RUN CORRECTION: hidden reasoning truncated every answer (before any usable result)

The first batch cell produced **no usable output**, so the generation settings were corrected
before the sweep. Evidence, all recorded in the traces and run logs:

| configuration | reasoning tokens | finish_reason | visible answer | usable? |
|---|---|---|---|---|
| endpoint default (`effort: high`), `max_tokens 16000` | **14,756** of 16,000 | `length` | 1,244 tokens, cut mid-`data.js` | **no** |
| the completed `B/dev-ecom-V1/trial-1` under that setting | 39,744 of 48,000 over 3 calls | `length` ×3 | truncated every time; run FAIL at the gate | **no** |
| `effort: low`, `max_tokens 16000` (probe) | 10,185 | `length` | 19.7k chars, cut mid-CSS | **no** |
| **`effort: none`, `max_tokens 16000` (probe)** | **0** | **`stop`** | 20,458 chars, 8 files, complete | **yes** |

**Decision:** the condition runs with **`reasoning: {"effort": "none"}`** and the addendum's
`max_tokens` floor of **16,000 unchanged**. Rationale: the brief requires that hidden reasoning must
not truncate the code; on this endpoint that is only achievable at this cap by switching reasoning
off (the endpoint advertises `supported_efforts: [max, high, low, none]`, default **high**). It also
makes the condition closer to the local 7B, which has no hidden reasoning at all. `max_tokens` is
not raised instead, so the per-call cost stays comparable and inside `--max-usd 3`.

**Consequence for reading the results:** every hosted number describes this model **with reasoning
disabled**. It is not evidence about the model's reasoning capability. The two reasoning-enabled
configurations were not usable for code generation on this endpoint.

**Provenance of the aborted attempt:** the tree produced under the first setting is preserved (never
deleted) at `agent-system/runs-hosted/deepseek-v4.1-flash.config-a-maxhigh/` — one completed run
(`B/dev-ecom-V1/trial-1`, FAIL, 3/3 calls truncated) and one aborted run (A1, mid-attempt). The
sweep writes to a fresh `runs-hosted/deepseek-v4.1-flash/`.

**One more observed fact:** the serving provider changed on its own — DeepInfra, Cohere, Wafer and
CoreWeave all appeared across the probes and the aborted cell — which is exactly the
provider-routing limitation listed above, now measured rather than assumed.
