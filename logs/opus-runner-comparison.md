# `paid_pilot_opus.py` vs `paid_pilot.py` — full line-by-line comparison

Scope: the two paid-model runners in `runner/`. `paid_pilot.py` drove the
`openai/gpt-6-luna` runs; `paid_pilot_opus.py` drove the `anthropic/claude-opus-5.5`
runs. This compares them in full and states, for every difference, whether it could
change the outcome.

```
paid_pilot.py        sha256 130518e5d62c85672422285351918222024e2531d142803d985a14aa934a50a3
paid_pilot_opus.py   sha256 dd5468de61ae44ab8f4b1db4e8a1f6aed658208cb96dfccf9f8aba9130bd29fb
```

`paid_pilot_opus.py` is the gpt script plus additions. It is **not** a copy: the
module docstring, the model constants, two default parameters, the cost guard, the
cost bookkeeping, and four new side-effect functions all differ.

## 1. Differences, by area

### Prompt text
| # | Difference | Could it change the outcome? |
|---|---|---|
| P1 | No code difference: both call `runner.prompt_by_id(PROMPT_ID)` and send `HumanMessage(content=prompt["text"])` as attempt 1, with `runner.REPAIR_PREFIX` + the verbatim error on repairs. | **No.** For p3 the prompt is byte-identical (same `config/prompts.json`). |

### Parameters sent to the model
| # | Difference | Could it change the outcome? |
|---|---|---|
| PA1 | `temperature`: both `0.2`. Identical. | No. |
| PA2 | `max_tokens`: both use `MAX_OUT`, but the **default** differs — gpt `int(os.environ.get("PAID_MAX_TOKENS","8192"))`, opus `int(...,"32768")`. | **Yes, if the env var is not set.** The opus file defaults to a *different condition* (32k). The opus **matched** run set `PAID_MAX_TOKENS=8192` explicitly (every matched attempt records `max_tokens: 8192` and `output_tokens: 8192`), so the matched run is the same condition; the *file default* is not. |
| PA3 | No system prompt in either (`system_prompt: null` recorded). Identical. | No. |
| PA4 | `timeout=45*60`, `base_url`, `default_headers` — same values (headers only reformatted). | No. |
| PA5 | `params_sent["messages"]`: gpt records hard-coded `["HumanMessage"]` / `["HumanMessage","AIMessage","HumanMessage"]`; opus records `[type(m).__name__ for m in messages]`. | No — metadata formatting only; the messages actually sent are the same shape. |

### Seed handling
| # | Difference | Could it change the outcome? |
|---|---|---|
| S1 | `SEED = TRIAL` in both; `seed=SEED` passed to the client in both; `seed_honoured` recorded as "unknown (no seed echo)". Identical. | No. |

### Extractor
| # | Difference | Could it change the outcome? |
|---|---|---|
| EX1 | `extract_and_check()` is **byte-identical**: `checkmod.prepare_react_project`, `extractmod.extract(raw, dest, "react")`, then `checkmod.check_react(...)`. Same fixed extractor in both. | No. |

### TEMPLATE_DEFAULT gate
| # | Difference | Could it change the outcome? |
|---|---|---|
| G1 | No code difference — the gate lives inside `checkmod.check_react`, which both call. Both are "gate active". | No. |

### Repair loop
| # | Difference | Could it change the outcome? |
|---|---|---|
| R1 | Loop is `for k in range(1,4)` in both (max 3 attempts). Both feed back only the verbatim mechanical error (`last_error = (chk.error_text or "")[-4000:]`). Both stop on `chk.ok`. | No. |
| R2 | Early-stop condition differs: gpt stops after a call when `total_cost > MAX_COST` (1.00); opus stops **before** a call when `projected_spend > HARD_BUDGET_CAP` (1.40). | **Yes.** A run that gpt would cut short could continue under opus, and vice-versa; it changes `attempts_used`. See C2. |

### 404 rule
| # | Difference | Could it change the outcome? |
|---|---|---|
| H1 | No code difference. The strict-404 behaviour is inside the shared `checkmod.check_react` (failed 404s surface as `failed_requests`). Both import the same module. | No. |

### Retries
| # | Difference | Could it change the outcome? |
|---|---|---|
| RT1 | Max attempts 3 in both. Neither retries on truncation or on an empty answer; both record and move on. | No. |
| RT2 | On an API exception both write an empty raw, a check.log, append an `api_error` attempt and `break`. Identical. | No. |
| RT3 | opus can also terminate the loop via the pre-call cost guard, writing an `api_error` attempt with the guard text. gpt's guard only fires post-call. | **Yes** (same as R2/C2). |

### Token cap logic
| # | Difference | Could it change the outcome? |
|---|---|---|
| T1 | Truncation is **recorded, never retried** in both. gpt prints `"!! TRUNCATED (finish_reason=length) -- recording, not retrying with new limits"`; opus prints `"[FLAG] finish_reason = length (TRUNCATED output)"` and writes a `truncated` field plus a `thinking_flag` block into `attempt-N.meta.json`. | No — behaviourally identical (record, don't retry); opus only records more. |
| T2 | opus adds reasoning/thinking detection (`additional_kwargs.reasoning/thinking`, `<thinking>` tags, `reasoning_tokens`). | No — reporting only. |

### Cost handling
| # | Difference | Could it change the outcome? |
|---|---|---|
| C1 | Prices: gpt `PRICE_IN=0.0000001`, `PRICE_OUT=0.0000005`; opus `PRICE_IN=0.000004`, `PRICE_OUT=0.000020` (40×). | **Only through the guard** (the computed cost feeds `total_cost`, which the worst-case projection uses). It does not change tokens sent. |
| C2 | Guard: gpt `MAX_COST=1.00`, checked **after** a call on cumulative `total_cost`; opus `HARD_BUDGET_CAP` (default 1.40, env `PAID_BUDGET_CAP`), checked **before** each call on a projected worst-case. | **Yes.** Different threshold *and* different semantics (pre-call projection vs post-call cumulative) can change how many attempts run and therefore the outcome. |
| C3 | opus adds `get_key_spend()` (OpenRouter `/api/v1/auth/key`) and records `cost_spend_delta`, `cost_basis` "key spend delta", `cost_computed`, `cost_reported`, `cost_used`. gpt records `cost_reported`/`cost_computed`/`cost_used` with basis "from API response" or "computed from catalogue price". | **Only through the guard**, because `cost_used`/`total_cost` feed the projection. The recorded cost **figure/basis** differs (opus uses the key spend delta), which changes the reported `total_cost_usd`, not the model's behaviour. Note: in the saved opus metas `cost_spend_delta` is `0.0`, so `cost_used` fell back to `cost_computed`). |

### Test invocation
| # | Difference | Could it change the outcome? |
|---|---|---|
| V1 | Frozen suite + E7 are invoked identically: `eval_suite.serve_website(final,"react")` → `eval_suite.run_suite(SUITE,url,browser)` → `eval_suite.capture(...)`; E7 via `checkmod.serve(final/"dist")` + `e7_stability`. gpt writes `e7.json` only when `PROMPT_ID=="p3"`; opus always writes it (it only supports p3, so equivalent). | No. |
| V2 | opus **adds** `run_v2_checks(final/"dist")` (frozen v2 E1v2–E7v2 → `evaluation/v2/results-paid/…` and `OUT_BASE/v2_features.json`) and `run_blind_ratings(...)` (→ `evaluation/blind-ratings-opus/…`). | **No** — both run strictly after the run's outcome is fixed. They cannot change pass/fail. |

### File writing
| # | Difference | Could it change the outcome? |
|---|---|---|
| F1 | Same per-attempt files in both: `attempt-{k}.raw.txt`, `attempt-{k}.check.log`, `attempt-{k}.meta.json`, and `trial.json` at the end. Same `OUT_BASE = results-paid/<slug>/<prompt_dir>/<subdir>` layout. | No. |
| F2 | `SUBDIR` **default** differs: gpt `f"trial-{TRIAL}"`, opus `"supplementary-32k/trial-1"`. | **Yes, if not overridden** — the opus default would write the matched run into the *supplementary* folder and mislabel the condition. The matched opus run set `PAID_SUBDIR=trial-1` (its artefacts are in `…/trial-1/`), so this did not happen; but the default is wrong for a matched run. |
| F3 | opus writes extra files: `e7.json`, `v2_features.json`, `final/dist/` copy (same as gpt), and the two blind-rating files under `evaluation/`. | No (see V2). |
| F4 | `PROMPT_DIR`/`SUITE`: gpt maps `{"p2":..., "p3":...}` and `todo`/`ecommerce`; opus hard-codes `"p3-ecommerce-react"`/`"ecommerce"`. | **Yes, for scope**: opus can only run p3. It is not able to produce a p2 run at all. For a p3 run: no difference. |

### Other (non-behavioural)
| # | Difference | Could it change the outcome? |
|---|---|---|
| O1 | Docstring rewritten (model name + explicit "conditions identical to the gpt-6-luna primary runs" list). | No. |
| O2 | Extra imports (`csv`, `re`, `urllib.request`, `sys.path` for `evaluation/v2`, `import ecommerce_v2`). | No. |
| O3 | `client()`: key read `os.environ.get("OPENROUTER_API_KEY")` vs `.get(...,"").strip()`. | No. |
| O4 | Heavier stdout diagnostics (banner, per-attempt cost projection). | No. |

## 2. Differences that could change an outcome (summary)

Only six differences can move a result:

1. **PA2** — `max_tokens` default 8192 → 32768. Neutralised for the matched run by
   the env override (matched metas record 8192); it is the correct value for the
   supplementary run.
2. **C2 / RT3** — the cost guard: threshold 1.00 → 1.40, and **pre-call projected**
   instead of **post-call cumulative**. This genuinely changes loop control.
3. **C1 / C3** — pricing (40×) and the `cost_spend_delta` basis feed that guard and
   the reported total. No effect on the tokens the model sees.
4. **F2** — `SUBDIR` default flipped to the supplementary path. Neutralised by the
   env override on the matched run.
5. **F4** — opus is p3-only.

Everything else — prompt text, temperature, seed, extractor, gate, repair loop,
404 rule, 3-attempt cap, truncation policy, frozen-suite + E7 invocation, and the
per-attempt file set — is **the same code path**.

## 3. Is the Opus run equivalent to the gpt-6-luna run?

**The sampling protocol is equivalent; the harness is not byte-identical.** For the
p3 matched condition the Opus run used the same prompt text, the same
`temperature=0.2`, the same `seed=trial`, no system prompt, the same fixed
extractor, the same TEMPLATE_DEFAULT gate, the same strict-404 rule, the same
3-attempt repair loop fed verbatim errors, the same `max_tokens=8192`, and the same
frozen-suite + E7 invocation. Those are the parameters that determine what the model
produces, and they match.

What differs and *could* matter:

- the **cost guard** (threshold and pre-call vs post-call semantics) — the only
  behavioural difference left in the control flow. Neither run hit its guard (the
  opus matched run spent $0.55 across 3 attempts; the gpt runs ~$0.004–0.012), so in
  practice it did not fire, but it is not the same control.
- the **reported cost** is derived differently (key spend delta vs catalogue price),
  so cost figures are not directly comparable between the two runners.
- the **file defaults** (`max_tokens`, `SUBDIR`) are wrong for a matched run and were
  neutralised by env overrides; a future run that forgets them would silently change
  the condition.

So: **not equivalent in a way that invalidates the comparison, but not identical
either.** The differences that matter are confined to run-control (cost guard) and
reporting (cost basis); the generation parameters — model aside — are the same.
The one thing to state plainly: Opus was run under a *newer* runner, so the Opus
numbers are not produced by a byte-identical harness to the gpt-6-luna numbers, and
the cost guard is the one place where behaviour (number of attempts) could differ.

## 4. Executing tool

These runs were **not** driven by Command Code. The Command Code usage limit had run
out, so the Opus 5.5 runs were executed through **Antigravity**. See
`logs/methodology-changes.md` (2026-10-24) for the per-stage tool record.
