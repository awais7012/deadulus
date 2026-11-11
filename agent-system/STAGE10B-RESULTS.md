# Stage 10b — the reduced sweep, completed (46 runs)

**Status: COMPLETE.** The remaining cells ran under addendum 4
(`evaluation_agent/dev-sweep-plan-addendum-4.md`, sha256
`ade85f8334b6aaf2aaf4a3e7e593f2d5256cf813c2cbf777d7338a95d16c85bf`, committed before they ran).
Two `--resume` invocations, `--set dev --cooldown 20 --max-minutes 120`, version pin 0.40.15 held,
six intended D refusals on non-e-commerce tasks, **no pause needed** (the second invocation finished
in ~85 min) and no `STOP` file. Write-once respected: 23 earlier runs skipped, nothing overwritten.
No tuning, no test task, no paid model.

| | value |
|---|---|
| runs in the sweep (set=dev, 0.40.15) | **46** = 54 planned − 8 A2 cells cut by addendum 4 |
| valid | 39 |
| invalid | 7 |
| arms × trials | B 15, D 9, A1 15, A2 7 |

**CUT by addendum 4 (never run, not failures):** `A2/dev-ecom-V2/t3`, `A2/dev-ecom-V3/t1-3`,
`A2/dev-portfolio-1/t2-3`, `A2/dev-landing-1/t2-3` — 8 cells. A2 therefore has **7 runs across 4
tasks** (e-commerce V1 ×3, V2 ×2, portfolio ×1, landing ×1) instead of 15 across 5; its per-arm
numbers are thinner than the others' and are footnoted wherever they appear.

## Per arm

| arm | runs | valid | mean smoke_fraction | A4 best-of-3 (UPPER BOUND) | mean calls | mean tokens in | mean tokens out | mean min |
|---|---|---|---|---|---|---|---|---|
| B | 15 | 11 | 0.4850 | 0.5600 | 1.67 | 1,677 | 1,865 | 3.28 |
| D | 9 | 9 | **0.7778** | 0.8750 | 1.00 | 663 | 2,360 | 4.20 |
| A1 | 15 | **15** | **0.7983** | 0.8250 | 1.27 | 3,287 | 2,341 | 4.10 |
| A2 | 7 | 4 | 0.3750 | 0.5625 | 3.14 | 12,064 | 4,614 | 9.01 |

`mean smoke_fraction` counts an invalid run as **0**. A4 selects one of the existing trials per arm
and task (highest valid, then highest `smoke_fraction`, then fewest check errors, then lowest trial)
**and scores on the same metric, so it is an upper bound** — not a capability claim. See the A4
table below.

## Per arm and task

| group | runs | valid | mean smoke_fraction | mean calls | mean tokens in | mean min |
|---|---|---|---|---|---|---|
| B / dev-ecom-V1 | 3 | 3 | 0.6250 | 1.00 | 196 | 2.35 |
| B / dev-ecom-V2 | 3 | 2 | 0.4583 | 2.00 | 2,060 | 4.23 |
| B / dev-ecom-V3 | 3 | 3 | 0.5417 | 1.00 | 195 | 2.01 |
| B / dev-portfolio-1 | 3 | **0** | **0.0000** | 3.00 | 5,260 | 4.37 |
| B / dev-landing-1 | 3 | 3 | 0.8000 | 1.33 | 672 | 3.46 |
| D / dev-ecom-V1 | 3 | 3 | 0.8333 | 1.00 | 662 | 3.84 |
| D / dev-ecom-V2 | 3 | 3 | 0.7500 | 1.00 | 667 | 4.91 |
| D / dev-ecom-V3 | 3 | 3 | 0.7500 | 1.00 | 661 | 3.86 |
| A1 / dev-ecom-V1 | 3 | 3 | 0.7500 | 1.00 | 2,291 | 2.83 |
| A1 / dev-ecom-V2 | 3 | 3 | 0.7500 | 1.33 | 3,733 | 4.38 |
| A1 / dev-ecom-V3 | 3 | 3 | 0.6250 | 1.67 | 5,079 | 4.43 |
| A1 / dev-portfolio-1 | 3 | 3 | 0.9333 | 1.00 | 2,032 | 3.91 |
| A1 / dev-landing-1 | 3 | 3 | 0.9333 | 1.33 | 3,298 | 4.93 |
| A2 / dev-ecom-V1 | 3 | 2 | 0.3333 | 3.00 | 10,391 | 8.87 |
| A2 / dev-ecom-V2 | 2 | 1 | 0.3125 | 3.50 | 15,778 | 10.42 |
| A2 / dev-portfolio-1 | 1 | **0** | 0.0000 | 4.00 | 17,113 | 9.67 |
| A2 / dev-landing-1 | 1 | 1 | **1.0000** | 2.00 | 4,603 | 5.97 |

## Per site type

| site type | runs | valid | mean smoke_fraction | mean calls | mean tokens in | mean tokens out | mean min |
|---|---|---|---|---|---|---|---|
| ecommerce | 32 | 29 | 0.6211 | 1.53 | 3,418 | 2,445 | 4.56 |
| landing | 7 | 7 | **0.8857** | 1.43 | 2,359 | 2,522 | 4.45 |
| portfolio | 7 | 3 | 0.4000 | 2.29 | 5,570 | 2,960 | 4.93 |

Two site-type facts stand out:

* **dev-portfolio-1 is where the sweep breaks**: 3 of 7 valid. Every failure there is a **runtime
  404 or a forbidden/unresolvable import**, not a build-system problem — the portfolio prompts ask
  for a portrait and project imagery, the models reference files they never create, and there is no
  such asset in the template to reuse. `B/dev-portfolio-1/t1` additionally imported
  **`react-router-dom`**, which is not installed: the build failed, then the gate flagged
  `forbidden import 'react-router-dom'`. B is 0/3 valid on portfolio.
* **dev-landing-1 passes everywhere** (7/7 valid) and is the highest-scoring site type (0.8857) —
  and it is the one place A2 shines: `A2/dev-landing-1/t1` is a **5/5 clean pass** (plan + one code
  call), the only 1.000 in the sweep. A2's failure mode is e-commerce-specific (cart, cross-file
  state, multi-component layout), not a general one.

## Invalid runs (all 7, with failure stage)

| arm | task | trial | status | failure_stage | what it was |
|---|---|---|---|---|---|
| A2 | dev-ecom-V1 | 3 | FAIL | build | a mis-pathed `../data` import in `src/ProductGrid.jsx` (see `a2-diagnosis.md`) |
| A2 | dev-ecom-V2 | 1 | FAIL | build | an invented `cartSlice.js` with a missing export (see `a2-diagnosis.md`) |
| A2 | dev-portfolio-1 | 1 | FAIL | runtime | attempt 1 `net::ERR_INVALID_URL`, then 404s for missing assets, through all 3 attempts |
| B | dev-ecom-V2 | 3 | FAIL | runtime | `placeholder.jpg` 404 through all 3 attempts |
| B | dev-portfolio-1 | 1 | FAIL | runtime | `react-router-dom` imported but not installed: attempt 1 fails the build, attempts 2-3 fail at runtime; the final artifact is then flagged by the gate (`forbidden import 'react-router-dom'`) |
| B | dev-portfolio-1 | 2 | FAIL | runtime | missing-asset 404s through all 3 attempts |
| B | dev-portfolio-1 | 3 | FAIL | runtime | 404s; attempt 2 additionally answered without `// filepath:` labels (nothing to extract) |

## A4 — best-of-3 selection (**UPPER BOUND**)

| arm | task | trials | selected trial | selected valid | A4 smoke_fraction | mean smoke_fraction | difference |
|---|---|---|---|---|---|---|---|
| A1 | dev-ecom-V1 | 3 | 1 | ✔ | 0.7500 | 0.7500 | 0.0000 |
| A1 | dev-ecom-V2 | 3 | 1 | ✔ | 0.7500 | 0.7500 | 0.0000 |
| A1 | dev-ecom-V3 | 3 | 1 | ✔ | 0.6250 | 0.6250 | 0.0000 |
| A1 | dev-portfolio-1 | 3 | 1 | ✔ | 1.0000 | 0.9333 | 0.0667 |
| A1 | dev-landing-1 | 3 | 1 | ✔ | 1.0000 | 0.9333 | 0.0667 |
| A2 | dev-ecom-V1 | 3 | 2 | ✔ | 0.6250 | 0.3333 | 0.2917 |
| A2 | dev-ecom-V2 | 2 | 2 | ✔ | 0.6250 | 0.3125 | 0.3125 |
| A2 | dev-portfolio-1 | 1 | 1 | ✘ | 0.0000 | 0.0000 | 0.0000 |
| A2 | dev-landing-1 | 1 | 1 | ✔ | 1.0000 | 1.0000 | 0.0000 |
| B | dev-ecom-V1 | 3 | 1 | ✔ | 0.6250 | 0.6250 | 0.0000 |
| B | dev-ecom-V2 | 3 | 2 | ✔ | 0.7500 | 0.4583 | 0.2917 |
| B | dev-ecom-V3 | 3 | 1 | ✔ | 0.6250 | 0.5417 | 0.0833 |
| B | dev-portfolio-1 | 3 | 1 | ✘ | 0.0000 | 0.0000 | 0.0000 |
| B | dev-landing-1 | 3 | 1 | ✔ | 0.8000 | 0.8000 | 0.0000 |
| D | dev-ecom-V1 | 3 | 3 | ✔ | 1.0000 | 0.8333 | 0.1667 |
| D | dev-ecom-V2 | 3 | 2 | ✔ | 0.8750 | 0.7500 | 0.1250 |
| D | dev-ecom-V3 | 3 | 1 | ✔ | 0.7500 | 0.7500 | 0.0000 |

| arm | tasks | mean smoke_fraction | A4 mean | difference |
|---|---|---|---|---|
| A2 | 4 | 0.4114 | 0.5625 | 0.1511 |
| B | 5 | 0.4850 | 0.5600 | 0.0750 |
| D | 3 | 0.7778 | 0.8750 | 0.0972 |
| A1 | 5 | 0.7983 | 0.8250 | 0.0267 |

A2's A4 cell for `dev-portfolio-1` has **one** trial (the addendum-4 cut), so its A4 is that single
run. The A2 row covers 4 tasks against A1's 5 — the A2/A1 A4 gap is not a like-for-like comparison.

## Historical B/D reference — **different builds, not comparable**

`evaluation_agent/rescore/` (stored sys-domain artifacts re-scored): condition **B 0.646 (n=12)**,
condition **D 0.800 (n=15)**, generated on Ollama **0.40.8 / 0.40.11**. This sweep runs on
**0.40.15**. Reference only; never pooled.

## Deliverables

* `evaluation_agent/dev-sweep-results.csv` — 46 rows (per run).
* `evaluation_agent/dev-sweep-a4.csv` — the A4 selections above.
* Generators (no model): `dev_sweep_report.py`, `a4_best_of_3.py`.
* `agent-system/gallery/index.html` + `shots/` regenerated for all 46 runs.
* EVIDENCE.md, REPRODUCE.md, run-manifest.json updated; evidence zip rebuilt.

## What is still open

### Housekeeping note: the six D refusal directories

`runs/D/dev-portfolio-1/trial-1..3` and `runs/D/dev-landing-1/trial-1..3` exist but hold only
`trace.jsonl` + `run.log` (a `run_start`, a `router_decision` and the refusal) and an **empty**
`calls/` — there is **no `trial.json`**, because the arm refused to run before any model call. They
are therefore excluded from every count above (the sweep is 46 runs, not 52) and appear in the
report only as the 6 intended D refusals. They are kept as evidence of the refusal, not deleted;
note that a naive "directory exists ⇒ partial run" check would misread them, which is why the
counts in this report key on `trial.json`.

* `agent-system/FROZEN.json` does not exist, so `set=test` runs are refused in code (intended).
* No tuning iteration has been run (the plan allows at most two, touching only playbook texts, the
  plan prompt, the repair prompt and smoke templates).
* A3/A3m stay retired; `line_patch` stays in the harness, unmaintained. A follow-up "A5 localized
  patch repair" remains a post-hoc option, not started.
* A2's remaining cells are cut, not failed; re-running them is a deliberate future choice.
