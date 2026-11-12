# Stage 15 — K2 rulebook + harder dev tasks (tuning iteration 2 of 2, the LAST)

**Complete: 45 of 45 runs**, all three phases, local Ollama **0.40.15**, `set=dev`, seeds = trial
number, write-once, no pause needed, no `STOP` file, no API and no paid model. Pre-registered in
`evaluation_agent/dev-sweep-plan-addendum-8.md` (sha256 `5974ea82…`), committed before any run.

**Decision: A1 is chosen for the test phase.** The pre-registered rule's first condition fails — see
§3. `FROZEN.json` is **not** written in this stage.

## 0. A bug this stage hit, and how the data was protected

The first P1 invocation produced 15 K2 runs with **`smoke_fraction = null`**: a bare
`import smoke_crud` in `smoke_v2.py` fails when the harness imports the suite as
`evaluation_agent.smoke_v2`, and `_finalize`'s smoke `try/except` swallowed it. Fixed
(`try/except ImportError → from . import smoke_crud`, plus a regression test), the 15 smoke-less runs
were **preserved as `runs/K2/<task>/trial-N.no-smoke/`** (never deleted, excluded from every number
below), and P1 was re-run from scratch. Every K2 number here carries a real measurement.

## 1. What K2 is

**K2 = A1 + five rule files** (`config/playbooks_k2/`: R-assets, R-imports, R-state, R-safety,
R-layout-format), always on for every site type. Positive phrasing (no broken code shown), an explicit
"declare every variable you use" rule, one worked size-keyed cart example, layout+format merged.
Pack: **5,356 chars (~1,339 tokens)**, 5 files, versus K1's 7,563 (~1,891), 6 files — **29% shorter**.
K1/A1/B/D/A2 configs untouched; none of them re-run.

## 2. P1 — K2 vs A1 on e-commerce, 15 runs each (trials 1-5)

| task | K2 valid | K2 mean | A1 valid | A1 mean | Δ |
|---|---|---|---|---|---|
| dev-ecom-V1 | 5/5 | 0.7500 | 5/5 | 0.7500 | 0.0000 |
| dev-ecom-V2 | 4/5 | 0.6000 | 5/5 | 0.7250 | −0.1250 |
| dev-ecom-V3 | 5/5 | **0.6750** | 5/5 | 0.6000 | **+0.0750** |
| **all 15** | **14/15** | **0.6750** | **15/15** | **0.6917** | **−0.0167** |

K2 is equal on V1, better on V3 (+0.075), worse on V2 (−0.125, one invalid run). Mean over the 15
runs: 0.6750 vs 0.6917.

## 3. The decision rule — all three conditions

The rule was fixed in addendum 8 before the run:

| # | condition | numbers | result |
|---|---|---|---|
| 1 | K2's mean `smoke_fraction` (invalid = 0) **at least 0.05 higher** than A1's, on the 15 vs 15 e-commerce runs (trials 1-5) | K2 0.6750 vs A1 0.6917 → **−0.0167** (needed ≥ +0.05) | **FAIL** |
| 2 | K2's **valid count** at least A1's minus 1 | K2 14 vs A1 15 → 14 ≥ 14 | **PASS** |
| 3 | K2 **not lower** than A1 on the mean of the two new tasks by more than 0.05 | K2 0.8688 vs A1 0.9130 → **−0.0442** | **PASS** (by 0.006) |

**Condition 1 fails → A1 is chosen for the test phase.** K2 is not adopted.

## 4. P2 — the two new dev tasks (B, A1, K2 × 3 trials each)

Both tasks fell back exactly as designed: **zero keywords matched**, `site_type=other`,
`site_playbook=site-generic`, six playbooks (`site-generic, design-layout, design-typography,
design-responsive, design-colour, behaviour-state`). The previously untested fallback path is now
exercised by 18 runs.

| arm | dev-tasks-1 valid | mean | dev-lms-1 valid | mean | mean of the two |
|---|---|---|---|---|---|
| B | 3/3 | 0.6333 | 3/3 | 0.7460 | 0.6897 |
| A1 | 3/3 | 0.9000 | 3/3 | 0.9259 | **0.9130** |
| **K2** | 3/3 | **0.9333** | 3/3 | 0.8042 | 0.8688 |

**All 18 runs are valid** — the two new tasks were not hard on validity for any arm. The CRUD
checks discriminate clearly (10 checks on tasks, 8-9 on lms depending on `NOT_FOUND` exclusions):
K2 is best on `dev-tasks-1` (0.9333, one perfect 10/10 run) and **worst of the three on `dev-lms-1`**
(0.8042 vs A1's 0.9259). `NOT_FOUND` was excluded from the applicable count as specified; no run had
a `NOT_FOUND` in its final measurement.

## 5. P3 — the regression check (K2 on landing and portfolio, 3 trials each)

| task | K2 valid | K2 mean | A1 (reference) | Δ |
|---|---|---|---|---|
| dev-landing-1 | 3/3 | **0.8000** | 0.9333 | **−0.1333** |
| dev-portfolio-1 | 3/3 | 0.9333 | 0.9333 | 0.0000 |

K2 **regresses on landing** (−0.1333) and matches A1 on portfolio. This is outside the decision rule
(which only looks at e-commerce and the two new tasks) but it is the clearest single regression in
the stage and belongs in the record.

## 6. Which catalog signatures changed (K2 vs A1, 15 e-commerce runs each)

| signature | A1 | K2 | direction |
|---|---|---|---|
| smoke **S3** — 375 px horizontal overflow | **5** | **1** | **down sharply** |
| runtime **404 / failed resource** | **3** | **0** | **gone** |
| smoke **E-b** — remove-from-cart count | 3 | **6** | **up** |
| smoke **E-c** — price format | 2 | 1 | down |
| smoke **E-a** — add-to-cart count | 1 | 0 | down |
| smoke **S4** — interaction crash | 0 | 1 | up |
| check-result stage: **build** | 0 | **4 events (1 run)** | **new** |
| check-result stage: extract / runtime | 2 / 3 events | 0 | gone |
| `X is not defined`, `.toFixed()` crash | 0 / 0 | 0 / 0 | none in either arm |

Read plainly: **the K2 wording achieved exactly what it was written for on two fronts** — the
positive "emoji or initials as TEXT" rule removed every missing-resource 404 (3 → 0) and the merged
layout rule cut S3 from 5 to 1. **It made two things worse**: the cart's remove/count check (E-b 3 → 6,
i.e. the cart badge/a11y story is still the weak point) and it introduced the stage's only build
failure — a JSX syntax error (`Expected } but found )` at `src/App.jsx:72:134`) repeated across that
run's attempts.

## 7. Cost of the pack

| arm | runs (all Stage-15 cells) | mean tokens in | mean tokens out | mean calls | mean minutes |
|---|---|---|---|---|---|
| A1 | 27 | 3,150 | 2,342 | 1.22 | 4.26 |
| **K2** | 27 | **4,369** | 1,879 | **1.07** | **3.71** |

The pack costs **+1,219 input tokens per run** (the pack is ~1,339 tokens) and **saves** ~0.55 min
per run because K2 needed fewer retries (1.07 vs 1.22 calls). Output tokens are also lower
(1,879 vs 2,342).

## 8. A4 — best-of-n selection (**UPPER BOUND**)

Same rule as before (highest valid, then highest `smoke_fraction`, then fewest check errors, then
lowest trial), now over 5 trials on the e-commerce tasks and 3 on the others:

| arm | tasks | mean smoke_fraction | A4 mean | difference |
|---|---|---|---|---|
| **K2** | 7 | **0.7851** | **0.8484** | +0.0633 |
| A1 | 7 | 0.8239 | 0.8607 | +0.0368 |
| B | 7 | 0.5435 | 0.6224 | +0.0789 |

Per cell, K2's best-of-5 is 0.75 on every e-commerce task (V1 0.75, V2 0.75, V3 0.75) versus A1's
0.75/0.75/0.625; on the new tasks K2 reaches 1.0000 on tasks-1 and 0.8889 on lms-1. **This selects and
scores on the same metric, so it is an upper bound, not a result** — and it does not change the
decision above, which was fixed on the mean.

## 9. Per arm and site type (all Stage-15 cells, means with invalid = 0)

| arm | runs | valid | mean smoke_fraction | calls | tokens in | minutes |
|---|---|---|---|---|---|---|
| B (reference, only P2 cells are new) | 21 | 17 | 0.5435 | 1.48 | 1,271 | 2.96 |
| A1 | 27 | **27** | **0.7945** | 1.22 | 3,150 | 4.26 |
| K2 | 27 | 26 | 0.7607 | 1.07 | 4,369 | 3.71 |

| site type | runs | valid | mean |
|---|---|---|---|
| ecommerce | 62 | 56 | 0.6331 |
| landing | 13 | 13 | 0.8923 |
| other (the two new tasks) | 18 | 18 | 0.8238 |
| portfolio | 13 | 9 | 0.6615 |

**The only invalid run this stage produced is `K2 / dev-ecom-V2 / trial-3` (build).** Every other
invalid row in the tree belongs to earlier stages (B on portfolio, A2, the hosted conditions).

## 10. Artifacts

* `evaluation_agent/dev-sweep-results.csv` — 106 rows (every `set=dev` run, all stages).
* `evaluation_agent/dev-sweep-a4.csv` — the A4 table above.
* `logs/smoke-crud-fixtures.txt` — the checker's pre-run validation (8/8 cases as required).
* `logs/knowledge-pack-snippet-tests-k2.txt` — build + lint for every K2 snippet (exit 0 both).
* `logs/agent-system-stage15-{p1,p1-a1,p2,p3}.log`.
* EVIDENCE.md, REPRODUCE.md, run-manifest.json updated; gallery and evidence zip rebuilt.

## 11. Still open

* **`FROZEN.json` is deliberately not written.** The rule chose A1; freezing is a separate step.
* The pack's two remaining weak spots are named above (cart E-b; one JSX build failure) — fixing them
  would be a **third** tuning iteration, which the plan does not allow.
* No test task, no paid model, no hosted condition in this stage.
