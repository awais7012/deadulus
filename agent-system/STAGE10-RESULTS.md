# Stage 10 — the reduced dev sweep (arms B, D, A1, A2): report

**Status: PAUSED by its own 120-minute budget — 23 of the 54 runs are done.** The batch finished
the run in progress, unloaded the model, appended a `paused` event and exited 0. Nothing was
tuned, no test task was run, no paid model was used. The remaining **31 runs** are resumed with
`--resume` (command below).

Pre-registration: `evaluation_agent/dev-sweep-plan-addendum-3.md`
(sha256 `e5d9f3a46ed1a5eac140397d3cceec3faca4bb2bf6c8651686ecdc58d20fd63b`), committed **before**
the sweep started. `dev-sweep-plan.md` and addenda 1–2 are unchanged. A3 and A3m are retired from
the sweep per the addendum-2 rule; they were not run.

## What ran

```
python -m daedalus_agent batch --arms B,D,A1,A2 \
  --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,dev-portfolio-1,dev-landing-1 \
  --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120
```

* 60 cells planned, **54 runs** expected (15 B + 9 D + 15 A1 + 15 A2); the 6 D cells on
  non-e-commerce tasks are refused by the harness and are not counted.
* Cells are interleaved **by task and trial** (task → trial → arm), so the completed prefix is
  whole (task, trial) blocks across arms: **dev-ecom-V1 trials 1–3** (all four arms) and
  **dev-ecom-V2 trials 1–2** (all four arms), plus trial 3 of V2 for B, D and A1.
* Ollama build **0.40.15** throughout (matches the pin; recorded in every run's `run_start`).
* 0 runs are flagged `MECHANICS_ONLY`. All 23 are `set=dev`.

## Per arm and task

`valid` = builds, passes the gate, no 404. `mean smoke_fraction` counts an invalid run as **0**.

| group | runs | valid | mean smoke_fraction | mean calls | mean tokens in | mean tokens out | mean min |
|---|---|---|---|---|---|---|---|
| B / dev-ecom-V1 | 3 | 3 | 0.6250 | 1.00 | 196 | 1392 | 2.35 |
| B / dev-ecom-V2 | 3 | 2 | 0.4583 | 2.00 | 2060 | 2109 | 4.23 |
| D / dev-ecom-V1 | 3 | 3 | 0.8333 | 1.00 | 662 | 2383 | 3.84 |
| D / dev-ecom-V2 | 3 | 3 | 0.7500 | 1.00 | 667 | 2481 | 4.91 |
| A1 / dev-ecom-V1 | 3 | 3 | 0.7500 | 1.00 | 2291 | 1592 | 2.83 |
| A1 / dev-ecom-V2 | 3 | 3 | 0.7500 | 1.33 | 3733 | 2469 | 4.38 |
| A2 / dev-ecom-V1 | 3 | 2 | 0.3333 | 3.00 | 10391 | 4221 | 8.87 |
| A2 / dev-ecom-V2 | 2 | 1 | 0.3125 | 3.50 | 15778 | 5560 | 10.42 |

*A2 / dev-ecom-V2 has **2 of 3** runs — its trial 3 was the cell in flight when the budget ran out;
the mean is over the 2 runs that exist.*

## Per arm

| arm | runs | valid | mean smoke_fraction | mean calls | mean tokens in | mean tokens out | mean min |
|---|---|---|---|---|---|---|---|
| B | 6 | 5 | 0.5417 | 1.50 | 1128 | 1751 | 3.29 |
| D | 6 | 6 | 0.7917 | 1.00 | 664 | 2432 | 4.38 |
| A1 | 6 | 6 | 0.7500 | 1.17 | 3012 | 2030 | 3.60 |
| A2 | 5 | 3 | 0.3250 | 3.20 | 12546 | 4756 | 9.49 |

## Per site type

| site type | runs | valid | mean smoke_fraction | mean calls | mean tokens in | mean tokens out | mean min |
|---|---|---|---|---|---|---|---|
| ecommerce | 23 | 20 | 0.6141 | 1.65 | 3981 | 2655 | 5.00 |

Only e-commerce tasks have run so far (the interleaved order puts the three e-commerce tasks
first); portfolio and landing have no runs yet.

## Invalid runs (failure stage of every invalid run)

| arm | task | trial | status | failure_stage | detail |
|---|---|---|---|---|---|
| A2 | dev-ecom-V1 | trial 3 | FAIL | build | build failed after all 3 attempts (4 model calls: plan + 3 code) |
| A2 | dev-ecom-V2 | trial 1 | FAIL | build | build failed after all 3 attempts (4 model calls) |
| B | dev-ecom-V2 | trial 3 | FAIL | runtime | builds and passes the gate, but a `console.error` (a failed sub-resource load) leaves `runtime_ok=false` after all 3 attempts; smoke 6/8 but the run is invalid |

20 of 23 runs are valid. The three invalid runs count as 0 in every mean above.

## A4 — best-of-3 selection (**UPPER BOUND**)

A4 adds no generation: it picks one of the three existing trials per arm and task by the rule fixed
in addendum 3 — highest `valid`, then highest `smoke_fraction`, then fewest check errors, then
lowest trial number — and reports the selected trial's `smoke_fraction`. **It selects and scores on
the same metric, so it is inflated by construction and is reported as an upper bound, not a
capability claim.**

| arm | task | trials | selected trial | selected valid | A4 smoke_fraction | mean smoke_fraction | difference |
|---|---|---|---|---|---|---|---|
| A1 | dev-ecom-V1 | 3 | 1 | True | 0.7500 | 0.7500 | 0.0000 |
| A1 | dev-ecom-V2 | 3 | 1 | True | 0.7500 | 0.7500 | 0.0000 |
| A2 | dev-ecom-V1 | 3 | 2 | True | 0.6250 | 0.3333 | 0.2917 |
| A2 | dev-ecom-V2 | 2 | 2 | True | 0.6250 | 0.3125 | 0.3125 |
| B | dev-ecom-V1 | 3 | 1 | True | 0.6250 | 0.6250 | 0.0000 |
| B | dev-ecom-V2 | 3 | 2 | True | 0.7500 | 0.4583 | 0.2917 |
| D | dev-ecom-V1 | 3 | 3 | True | 1.0000 | 0.8333 | 0.1667 |
| D | dev-ecom-V2 | 3 | 2 | True | 0.8750 | 0.7500 | 0.1250 |

| arm | tasks | mean smoke_fraction | A4 mean smoke_fraction | difference |
|---|---|---|---|---|
| A1 | 2 | 0.7500 | 0.7500 | 0.0000 |
| A2 | 2 | 0.3229 | 0.6250 | 0.3021 |
| B | 2 | 0.5416 | 0.6875 | 0.1459 |
| D | 2 | 0.7916 | 0.9375 | 0.1459 |

The A2 / dev-ecom-V2 cell selects among **2** available trials, not 3 (its trial 3 has not run yet).

## Historical B/D reference — **different builds, not comparable**

From `evaluation_agent/rescore/` (the **stored** sys-domain artifacts re-scored with `smoke_v2`):
condition **B mean 0.646 (n=12)**, condition **D mean 0.800 (n=15)**. Those cells ran on **Ollama
0.40.8** (V1–V3) and **0.40.11** (V4–V5); this sweep runs on **0.40.15**. The numbers are quoted
**for reference only** — a real comparison needs the baseline arms re-run on one build, which is
exactly what this sweep does. Never pool them with the numbers above.

## Deliverables

* `evaluation_agent/dev-sweep-results.csv` — one row per run (23 rows).
* `evaluation_agent/dev-sweep-a4.csv` — the A4 selections.
* Generators (no model): `evaluation_agent/dev_sweep_report.py`, `evaluation_agent/a4_best_of_3.py`.

## Remaining work (not started)

31 runs: dev-ecom-V2 trial 3 (A2), dev-ecom-V3 trials 1–3 (4 arms, 12 cells), dev-portfolio-1
trials 1–3 (B, A1, A2 = 9 runs) and dev-landing-1 trials 1–3 (B, A1, A2 = 9 runs); the 6 D cells
on portfolio/landing are refused. Resume with the same command plus `--resume`.
