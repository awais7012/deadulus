# Stage 11 — Knowledge Pack v1 (tuning iteration 1 of 2), arm K1

**Complete: 15 of 15 K1 runs.** The batch did not need to pause. Pre-registered in
`evaluation_agent/dev-sweep-plan-addendum-5.md`
(sha256 `281b00c1abbf285f9a061e47759dd34a585137cbaefd27422f60b37a94ef6124`), committed before any
run. `--set dev --cooldown 20 --max-minutes 120`, version pin **0.40.15** held, no `STOP` file, no
write-once conflict, `MECHANICS_ONLY` 0, then the model unloaded. No tuning beyond this iteration,
no test task, no paid model, no `FROZEN.json`.

## What K1 is, and that it was actually applied

K1 = **A1** (same router, same playbook selection, same generic system prompt, same single-shot
baseline path, measurement-only smoke) **+ the six rule files** in `config/playbooks_k1/`, appended
to the system prompt and always on for every site type. The rule text was authored by **Claude
(Sonnet 5.5)** from `error-catalog.md` + `a2-diagnosis.md` and copied verbatim; only the two
placeholders were filled (`react, react-dom`; `// filepath: src/App.jsx`). Per-file sha256 are in
`logs/methodology-changes.md`; the directory is hashed into every run.

Verified in the traces, not just assumed:

| check | evidence |
|---|---|
| the pack reached the model | `playbook_inject` names `K1:R-assets … K1:R-format` in every K1 run |
| the treatment is reproducible | `run_start.config_hashes.playbooks_k1` holds all six sha256 |
| K1 ≠ A1 by exactly the pack | unit test: K1's system prompt is A1's, byte-for-byte, plus `k1_rulebook_block()` |
| A1/B/D/A2 untouched | unit test parametrised over all four: no K1 text in any of their prompts |
| prompt cost of the pack | system message 14,641 chars (K1) vs 9,225 (A1); **+7,563 chars ≈ +1,890 tokens** |

## K1 vs A1 — same 5 dev tasks × 3 trials, same harness, same build

A1's 15 runs were **not** re-run: they come from the same harness and build (Stage 10/10b).

### Per task

| task | A1 valid | A1 mean frac | K1 valid | K1 mean frac | K1 calls | K1 tokens in | K1 min |
|---|---|---|---|---|---|---|---|
| dev-ecom-V1 | 3/3 | 0.7500 | 3/3 | 0.7500 | 1.00 | 4,280 | 3.49 |
| dev-ecom-V2 | 3/3 | 0.7500 | **1/3** | **0.2500** | 2.67 | 15,959 | 9.76 |
| dev-ecom-V3 | 3/3 | 0.6250 | 3/3 | **0.7500** | 1.00 | 4,279 | 5.32 |
| dev-landing-1 | 3/3 | 0.9333 | 3/3 | **1.0000** | 1.00 | 3,996 | 9.20 |
| dev-portfolio-1 | 3/3 | 0.9333 | 3/3 | **1.0000** | 1.33 | 6,181 | 6.62 |

### Per arm

| arm | runs | valid | mean smoke_fraction | A4 best-of-3 (UPPER BOUND) | mean calls | mean tokens in | mean tokens out | mean min |
|---|---|---|---|---|---|---|---|---|
| A1 | 15 | **15** | **0.7983** | 0.8250 | 1.27 | 3,287 | 2,341 | 4.10 |
| K1 | 15 | 13 | 0.7500 | 0.8500 | 1.40 | **6,939** | 2,684 | **6.88** |
| A2 (for reference) | 7 | 4 | 0.3750 | 0.5625 | 3.14 | 12,064 | 4,614 | 9.01 |
| D (for reference) | 9 | 9 | 0.7778 | 0.8750 | 1.00 | 663 | 2,360 | 4.20 |
| B (for reference) | 15 | 11 | 0.4850 | 0.5600 | 1.67 | 1,677 | 1,865 | 3.28 |

### Per site type (K1 vs A1)

| site type | A1 mean frac | K1 mean frac | A1 valid | K1 valid |
|---|---|---|---|---|
| ecommerce | 0.7083 | 0.5833 | 9/9 | 7/9 |
| landing | 0.9333 | **1.0000** | 3/3 | 3/3 |
| portfolio | 0.9333 | **1.0000** | 3/3 | 3/3 |

**Reading, descriptively:** K1 is **higher on three of the five tasks** (V3 +0.125, landing +0.067,
portfolio +0.067 — landing and portfolio are now perfect 1.000 on all three trials), **equal on V1**,
and **lower on V2**, where it is 1/3 valid against A1's 3/3. The arm-level mean is slightly lower
(0.7500 vs 0.7983) and the arm-level A4 is slightly higher (0.8500 vs 0.8250); both differences are
the V2 cell plus small count changes, not a uniform shift. With n=3 per task on one model these are
counts, **not a tested difference**, and no winner is declared here.

## Failure stages of the invalid runs (all of them)

| arm | task | trial | failure_stage | what it was |
|---|---|---|---|---|
| K1 | dev-ecom-V2 | 1 | runtime | `[pageerror] selectedSize is not defined`, identical in **all 3 attempts** and in the final artifact |
| K1 | dev-ecom-V2 | 2 | runtime | 404 for the sneaker emoji used as a URL (`%F0%9F%91%9F` = 👟), all 3 attempts |

No K1 run failed at **build** or at **extract**. (For comparison, A1's 15 runs had 0 invalid runs;
its only non-clean attempts were intermediate runtime/extract failures that its repair loop fixed.)

## error-catalog signatures: what disappeared, what remained

Counted over the 15 runs of each arm (`check_result` attempts and `smoke_result` verdicts; an
attempt-level count, so one failing run with 3 attempts contributes 3).

| catalog signature | A1 | K1 | verdict |
|---|---|---|---|
| **S3 — 375 px horizontal overflow** | 4 | **0** | **disappeared** (R-R1…R-R4) |
| **extract: code blocks with no `// filepath:` label** | 1 | **0** | **disappeared** (R-F1/R-F2) |
| extract: no fenced block / truncated block | 0 | 0 | absent in both |
| build: unresolved import / missing export | 0 | 0 | absent in both (K1 kept it at zero) |
| build: invented npm package | 0 | 0 | absent in both |
| runtime: `.toFixed()` on undefined | 0 | 0 | absent in both |
| runtime: 404 for a missing resource | 2 | **5** | **rose** — incl. the emoji-as-URL case R-A1 names |
| runtime: undeclared identifier (`X is not defined`) | 0 | **3** | **new** — `selectedSize is not defined` |
| smoke **E-b** — remove-from-cart count | 1 | **4** | rose |
| smoke S1 / S4 / E-a / E-c | 0 | 1 each | new (all in the two failed V2 runs) |
| smoke S2 — repeated items | 1 | 1 | unchanged |

**So the pack did what two of its rule groups intended and did not do what two others intended.**
R-responsive removed the single most common defect in the catalog (S3 4 → 0, and no K1 run
overflowed at 375 px); R-format removed the extract failures (no missing filepath labels, no
truncated blocks). R-assets did **not** stop 404s — one K1 run used the 👟 emoji as a URL, the exact
`DON'T` in R-A1 — and R-state's cart rules did not hold: E-b rose from 1 to 4, and the two failures
are a broken cart screen (S1/S4/E-c) and an undeclared identifier, a class the pack never names.

## A structural effect that did take: R-I3

| arm | model-written files | `data.js` present |
|---|---|---|
| A1 | 4 files in 6 runs (landing, portfolio), 5 files in 9 runs | 9 of 15 runs |
| K1 | **5 files in all 15 runs** | **15 of 15 runs** |

R-I3 ("prefer exactly three files: `src/App.jsx`, `src/data.js`, `src/index.css`") made K1's layout
uniform: it wrote `data.js` even for the landing and portfolio tasks where A1 inlined its data. No
K1 run has an unresolved import or a missing export, which is what the rule was for.

## What the data says about the concerns logged before the run

* **R-F3's "6 items" did not cost anything.** All nine K1 e-commerce runs produced an **8**-item data
  array — the same as A1 — because the task prompt asks for 8. The rule's advice was simply not
  followed; S2 passed 8 of the 9 (the one FAIL is a run whose app crashed at mount).
* **R-A1 was violated exactly where it warned.** One K1 run put the 👟 emoji in `src`, the case the
  rule's `DON'T` line names, and got the 404 the rule predicts. Stating a failure mode in the pack
  did not prevent it.
* **R-I7's scope was too narrow.** `selectedSize is not defined` repeated across three attempts —
  a declared-vs-used variable error, the same family as "useState is not defined", which R-I7 covers
  only for hooks.
* **R-R1's `svg` reset caused no visible damage** in these 15 runs (no oversized-icon or layout
  complaint appears in the smoke results).

## Cost

The pack costs **+3,652 input tokens per e-commerce run** (A1 2,291 → K1 4,280 on V1; +2.11× over
the arm) and **+2.8 minutes** per run on average (4.10 → 6.88, ×1.68); output tokens barely move
(2,341 → 2,684). The V2 cell is the expensive one — the two failed runs spend 3 attempts each
(mean 15,959 input tokens, 9.76 min) and never recover.

## Deliverables

* `evaluation_agent/dev-sweep-results.csv` — now 61 rows (46 sweep + 15 K1); `dev_sweep_report.py`
  and `a4_best_of_3.py` now include K1 in their arm tables.
* `evaluation_agent/dev-sweep-a4.csv` — 22 arm × task cells.
* `agent-system/gallery/index.html` + `shots/` regenerated for all 61 runs.
* `logs/knowledge-pack-snippet-tests.txt` — build + lint proof for every snippet.
* EVIDENCE.md, REPRODUCE.md, run-manifest.json updated; evidence zip rebuilt.

## Still open

* **Tuning iteration 2 of 2 remains unused** (it may touch only playbook texts, the plan prompt, the
  repair prompt and smoke templates; `config/playbooks_k1/` is a new file set, so re-running K1 with
  an edited pack is a further iteration and would need its own pre-registered addendum).
* `agent-system/FROZEN.json` does not exist, so `set=test` runs stay refused in code.
* A3/A3m stay retired; `line_patch` stays unmaintained; "A5 localized patch repair" not started.
