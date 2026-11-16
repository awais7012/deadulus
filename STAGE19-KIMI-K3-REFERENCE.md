# Stage 19 — hosted reference run: `moonshotai/kimi-k3` via OpenRouter

**A separate, hosted condition.** These results are never pooled with the local `qwen2.5-coder:7b` results
or with any panel decision. The tasks are the panel's **development** tasks; no held-out task was used and
nothing here is a test-phase result.

---

## 1. What ran

| item | value |
|---|---|
| model | **`moonshotai/kimi-k3`** via OpenRouter |
| prices (public list, addendum 17 §2) | **$0.192/M input, $16.00/M output**; context 1,048,576; max output 943,718 |
| arms | **A1** (frozen A1 composition) and **B** (no system prompt) |
| tasks | `dev-booking-1`, `dev-dashboard-1`, `dev-blog-1`, `dev-quiz-1` |
| trials | 1–3, seed = trial number |
| cells | **24/24 completed**, one paid probe (`A1`/booking/t1) then 23 in one batch |
| order | task → trial → arm |
| runs root | `agent-system/runs/HOSTED-KIMI-K3` (write-once, `--resume` used for the batch) |
| settings sent | temperature **0.2**, `max_tokens` **16384**, `reasoning: {"effort": "none"}`, `usage.include: true`, `seed: <trial>` |
| protocol | `--cooldown 20`, `--max-minutes 120`, one documented stop threshold (`--max-usd 4.00`) |
| pre-flight | `logs/hosted-kimi-k3-preflight.txt` — 8/8 stub cells at 9/9 through the hosted path, cost accounting, cap stop, 402/429 as infrastructure stops, no key material |

**Seed honouring is unverified.** `seed` was sent on every request; the provider does not report whether it
applied it, so this is recorded as *unknown*, not asserted.

**Provider routing is not controlled.** Nine providers served the 24 cells — `InferenceNet`, `Io Net`,
`KT`, `Makora`, `Nebius`, `Relace`, `River`, `Together`, `Wafer` (8 for A1, 6 for B). A change of provider
was **not** treated as a failure; it is disclosed here because it is a confound this design cannot remove.

## 2. PRIMARY results — the frozen strict extractor (this is the result)

| arm | valid | **mean smoke_fraction** | booking / dashboard / blog / quiz | truncations |
|---|---|---|---|---|
| **A1** | **12/12** | **0.8993** | 0.875 / 1.000 / 0.944 / 0.778 | **0** |
| **B** | **12/12** | **0.8750** | 0.833 / 1.000 / 1.000 / 0.667 | **0** |

Every cell built, passed the gate and the runtime check, and scored on all nine checks. **Failure
taxonomy: empty** — 0 invalid cells, 0 build failures, 0 gate failures, 0 runtime failures, 0 extraction
failures, 0 `finish_reason == "length"`.

For context only — **a different model on different hardware**: the local A1 baseline (re-scored under the
amended instrument) is **0.8102**, 12/12 valid. It is quoted for scale, not compared.

## 3. SECONDARY — tolerant extractor, offline, post-hoc but pre-registered

Applied to the **stored raw responses**, never to the run itself, and never replacing the primary.

| arm | valid | mean | agreeing with the primary verdict |
|---|---|---|---|
| A1 | **3/12** | 0.2315 | 3/12 |
| B | **4/12** | 0.2951 | 4/12 |

The tolerant extractor is much **worse** here: accepting `// filepath:` labels outside a fence splits
prose and nested file mentions into separate files, so most re-extractions do not build. That is a
property of the tolerant path, not of the model's output — the strict extractor is the right one for these
responses, and this note is why the choice was pre-registered rather than decided after seeing results.

## 4. Tokens, cost, latency

| arm | calls | tokens in | tokens out | cost (provider-reported) | mean latency |
|---|---|---|---|---|---|
| A1 | 15 | 45,979 | 65,719 | **$0.921433** | 30.4 s (15.8–54.2) |
| B | 12 | 3,204 | 37,820 | **$0.534067** | 18.5 s (8.9–38.2) |
| **total** | **27** | **49,183** | **103,539** | **$1.455500** of the **$4.00** cap | — |

Cross-check: the batch process's own ledger reported **$1.397147 over 26 calls, none without a reported
cost**; the difference is the probe cell, which ran in its own process (~$0.058). Cost is the provider's
`usage.cost`, summed per call (`logs/stage19-costs.json`). A1's 15 calls over 12 cells means **3 extra
calls** — the A1 repair loop firing on three cells; B needed exactly one call per cell.

## 5. Blind visual pack

`logs/blind-packs/stage19-kimi-k3/` — **48 screenshots** (375 px and 1280 px) for all 24 runs, shuffled
ids (seed 999389070), private `KEY.json`, gitignored. A presentation aid; not part of any score.

## 6. Limitations

1. **Development tasks only.** No held-out task was used; nothing here speaks to the held-out gap, and no
   claim about it is made.
2. **Hosted, with uncontrolled provider routing.** Nine providers served the cells; latency and token
   accounting vary with them, and a provider change mid-cell is possible by design of the endpoint.
3. **One model, three trials per task, no inferential test.** The means are descriptive; no significance is
   claimed and no selection rule is applied.
4. **Not pooled** with the local results, and not part of any panel decision.
5. **`seed` honouring is unknown** (sent, not confirmed by the provider).
6. **The harness measures S2 with the router's site type, not the task's declared one.** For these four
   tasks the router says `ecommerce` for booking and dashboard, so S2 asks for **six repeated items** there
   rather than three landmarks. This is pre-existing harness behaviour (unchanged by this run), it is the
   same for every arm, and it was discovered during the pre-flight: the booking fixture initially scored
   8/9 because it seeded only two rows. The fixture now seeds six and scores 9/9 under both branches.
7. **The tolerant extractor's low score** (§3) is a property of that extractor, not of the model.

## 7. Integrity

* The OpenRouter key was read only from `OPENROUTER_API_KEY`. It was **never** printed, logged, written into
  the repository, put in a prompt or committed; the pre-flight log reports its presence only as *set*.
* **Key audit after the run:** no file in the repo or in any run directory contains a key-shaped string —
  `sk-or-v1-` appears **0** times, and a full-key regex (`sk-or-v1-` + 64 hex) matches **0** files. Five
  files contain the bare *pattern* `sk-or-` as prose or bytecode — addendum 11 (which names the pattern as
  an instruction), addendum 17 §8, `hosted_preflight.py`'s docstring, the pre-flight log's own result line,
  and a gitignored `__pycache__/*.pyc`. None is key material.
* `runner/serve_domain.py` untouched and untracked; nothing pushed; no other model, provider or GPU used.

## 8. Status

**24/24 cells valid at 0.8993 (A1) and 0.8750 (B); $1.4555 of the $4.00 cap; 0 truncations; 9 providers.**
Separate hosted condition — no panel decision, no pooling, no claim about the held-out gap.
