# Addendum 17 — hosted reference run: `moonshotai/kimi-k3` via OpenRouter (arms B and A1)

**Status: PRE-REGISTERED before any paid call.** Written and hashed before the first request to the
provider. Development tasks only; no selection decision follows from it.

Date: 2026-11-16. Branch `feature/daedalus-2-architecture`.

---

## 1. Purpose (and what it is not)

A **reference measurement** of a large open-weight model on the **same four development tasks and the same
nine checks** used in the Daedalus 2.0 panel, so the project has a hosted point of comparison on
established cells.

* The tasks are the panel's **development** tasks: `dev-booking-1`, `dev-dashboard-1`, `dev-blog-1`,
  `dev-quiz-1`. **No held-out task is used**, and nothing here is a test-phase result.
* **No selection decision follows.** The results are descriptive. No arm is chosen, no threshold is
  applied, no condition of addendum 12 is evaluated against them.
* **Hosted results are a separate condition** and are never pooled with the local `qwen2.5-coder:7b`
  results — different model, different hosting, different provider routing.

## 2. Model and provider

| item | value |
|---|---|
| model id | **`moonshotai/kimi-k3`** (exists in OpenRouter's public list at registration time) |
| input price | **$0.192 per million tokens** (`0.000000192`/token) |
| output price | **$16.00 per million tokens** (`0.000016`/token) |
| context length | **1,048,576** tokens |
| max output | **943,718** tokens (per the provider's `top_provider.max_completion_tokens`) |
| reasoning | supported (`reasoning`, `reasoning_effort` are in the model's `supported_parameters`) |
| client | the **existing** hosted path (`daedalus_agent/hosted_client.py`, the one used for the earlier deepseek and kimi runs) — no second client is written |

**Provider routing is not controlled.** OpenRouter may serve a request from any provider that lists the
model, so the serving provider can differ between cells. It is recorded per call and disclosed in the
report; a change of provider is **not** treated as an infrastructure failure unless the request itself
fails.

## 3. Cells — 24

| factor | value |
|---|---|
| arms | **B** (no system prompt) and **A1** (the frozen A1 composition, unchanged) |
| tasks | the four development tasks above |
| trials | **1, 2, 3**; seed = the trial number **where the API accepts a seed** (OpenRouter lists `seed` for this model; whether the serving provider honours it is recorded, not assumed) |
| order | **task → trial → arm**, so a stop leaves balanced data |
| total | 4 × 3 × 2 = **24 cells** |
| results root | `agent-system/runs/HOSTED-KIMI-K3` — write-once, `--resume` supported, `--cooldown 20`, a 30-minute watchdog per call, one documented retry only for infrastructure failures |

## 4. Settings — fixed now

| setting | value |
|---|---|
| temperature | **0.2** |
| `max_tokens` | **16384** |
| reasoning | **disabled**: the request sends `reasoning: {"effort": "none"}` (the parameter actually sent is recorded; if the provider rejects `none`, the minimum it accepts is used and the exact value is recorded) |
| repair loop | **A1's**, `MAX_ATTEMPTS = 3`, verbatim errors — identical to the local A1 arm |
| checks | `check_react`, `checks.check_project`, `smoke_v2`, `smoke_crud` **v2**, `smoke_genre` **v1.3** — the same nine checks per task |
| scoring | **invalid = 0**, identical to the panel |
| capture | per call: the provider/slug that served it, input and output tokens, `finish_reason`, latency, and the provider's reported cost |

## 5. Extraction — decided now

* **PRIMARY** is the **frozen strict extractor** (`runner/extract.py`, the one every local arm uses). All
  reported scores are produced from it.
* **SECONDARY** is a **tolerant extractor** that also accepts bare code blocks labelled by a file path
  without fences. It is applied **offline to the stored raw outputs** and reported **separately**, labelled
  *post-hoc but pre-registered*. **The secondary never replaces the primary**: the primary score is the
  result; the secondary is a robustness note.

## 6. Budget — rule decided now

* Hard cap: **USD 4.00** total. The cost ledger stops the batch **between cells** when the cumulative cost
  reaches it.
* **After the first paid cell**, the projected 24-cell cost is computed (per-cell cost × 24, using that
  cell's measured cost).
  * If the projection is **> $4.00**, only **trials 1 and 2** run (4 tasks × 2 trials × 2 arms = **16
    cells**), and the report says so.
  * If even the 16-cell projection is **> $4.00**, the run **stops** and the report says so.
* This rule is recorded here as already decided; it is not re-opened after seeing results.

## 7. Reporting scope — exactly this

Only: valid count, mean `smoke_fraction`, per-task means, failure taxonomy, tokens, cost, truncations
(`finish_reason == "length"`), and the providers seen. The local A1 mean (**0.8102**, re-scored) may be
quoted **as context only**, explicitly labelled *different model, different hosting*.

## 8. Hard rules

* The OpenRouter key is read **only** from `OPENROUTER_API_KEY`; it is never printed, logged, written into a
  file, committed or placed in a prompt. Its presence is reported only as *set* or *not set*. After the run
  the whole repository and all run directories are grepped for `sk-or-`; **any hit is a blocker**.
* No push. `runner/serve_domain.py` stays untouched and untracked. No other model, no other provider, no
  GPU.
* No mid-run fixes. If anything breaks, the run stops and the report says where.

## 9. What would make this invalid

A key leak (`sk-or-` anywhere in the repo or run trees), a paid call made before the pre-flight test passed,
pooling with local results, a change to the checks or the extraction path mid-run, or reporting the
secondary extractor as if it were the primary.
