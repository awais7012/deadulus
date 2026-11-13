# Stage 16 — arm T (fixed template / kit): results

**Status: P1 (arm T) complete — 21 of 21 runs. P2 (arm T0 ablation) 10 of 12 runs, stopped on an
infrastructure stall (see §5).** Decision: **A1 is chosen** — all three conditions fail.
Pre-registered in `dev-sweep-plan-addendum-9.md` (stopped pre-run) and `dev-sweep-plan-addendum-10.md`
(the v2 checker that unblocked it). Local Ollama **0.40.15**, `--set dev`, seeds = trial number,
write-once, `--max-minutes 120`, resumed with `--resume`. No API, no paid model, no `FROZEN.json`.

## 0. What had to be fixed before this stage could run

Addendum 9 stopped before any run: `smoke_crud` **v1** could not score a kit-built app (rows looked
up among `li,tr,article`; the kit renders every row as a `div`, so C3 could never pass). Addendum 10
introduced **`smoke_crud` v2** — the same C1-C5 assertions with DOM-generic element location —
validated before any run on **both** fixture sets: 8/8 on the Stage-15 fixtures (exactly as v1) and
**5/5 on the five kit examples** (tasks 10/10, lms 10/10, where v1 gave tasks 8/10 and lms 6/6 with
C3+C4 `NOT_FOUND`). `logs/kit-fixtures.txt`, `logs/smoke-crud-v2-validation`-style proof inside it.

The stored Stage-15 runs were re-scored offline with v2 (`smoke-crud-v2-rescore.csv`): dev-tasks-1
A1 0.9000 → **1.0000**, B 0.6333 → 0.7333, K2 0.9333 → 0.9333; dev-lms-1 A1 0.9259 → **0.9667**,
B 0.7460 → 0.8333, K2 0.8042 → 0.8857. Part of what Stage 15 measured on the two new tasks was a
**checker artefact**; its decision (A1 over K2) is unchanged.

**Scoring basis, fixed in addendum 10: v2 for every arm.** T is measured live with v2; A1's e-commerce
/ portfolio / landing cells contain no C\* checks so they are identical under v1 and v2, and its two
CRUD cells are the v2 re-measurement above. Every comparison below is v2-for-v2.

## 1. P1 — arm T vs A1, same 21 cells

| task | site type | A1 valid | A1 mean | T valid | T mean | Δ |
|---|---|---|---|---|---|---|
| dev-ecom-V1 | ecommerce | 3/3 | 0.7500 | 2/3 | 0.6667 | −0.0833 |
| dev-ecom-V2 | ecommerce | 3/3 | 0.7500 | 3/3 | **0.9167** | **+0.1667** |
| dev-ecom-V3 | ecommerce | 3/3 | 0.6250 | 2/3 | 0.5000 | −0.1250 |
| dev-portfolio-1 | portfolio | 3/3 | 0.9333 | 2/3 | 0.6667 | −0.2666 |
| dev-landing-1 | landing | 3/3 | 0.9333 | 3/3 | **1.0000** | **+0.0667** |
| dev-tasks-1 | other (tasks) | 3/3 | 1.0000 | 3/3 | **1.0000** | 0.0000 |
| **dev-lms-1 (held out)** | other (lms) | 3/3 | **0.9667** | **1/3** | **0.2667** | **−0.7000** |
| **all 21** | | **21/21** | **0.8512** | **16/21** | **0.7167** | **−0.1345** |

Per-run detail (invalid = 0 in the means):

* T e-com V1 `[1.0, 1.0, 0.0]`; V2 `[1.0, 0.75, 1.0]`; V3 `[0.0, 0.5, 1.0]`
* T portfolio `[1.0, 0.0, 1.0]`; landing `[1.0, 1.0, 1.0]`; tasks-1 `[1.0, 1.0, 1.0]`
* T lms `[0.8, 0.0, 0.0]` — the last two failed at **runtime**
* A1's five invalid-free cells are the v2 basis recorded above.

**Where T is perfect, it is better than A1** (landing 1.000 vs 0.933; tasks-1 equal at 1.000; V2
0.917 vs 0.750). **Where it fails, it fails hard**: 5 of 21 runs are invalid (3 of them at
**runtime**, one at **build**, one at **extract**), and the held-out genre collapses.

## 2. The token-cap handicap (why T loses validity)

| arm | calls | calls that ended at the cap (`done=length`) |
|---|---|---|
| A1 | 34 | **0 (0%)** |
| T | 34 | **5 (15%)** |

T's prompt carries the kit sheet plus a worked example, and this 7B then degenerates into a **CSS
repetition loop** (`label[for="query"]::before { content: "Search: "; }` repeated until the cap),
producing a truncated file and a `lightningcss` syntax error. One such call took **14 minutes**
(8,392 tokens at ~10 tok/s) against ~4 min for a normal A1 run, so T also costs ~3-4× the wall clock
(P1 needed two 120-minute windows for 21 runs). **This is measured, not inferred** — the evidence is
in each run's trace (`done_reason`) and in `calls/0001-code-attempt-1-response.txt`.

## 3. Kit metrics (computed offline for every run, `kit-metrics.csv`)

| metric | value (21 T runs) |
|---|---|
| example injected | ecommerce / portfolio / landing / tasks (never lms — verified) |
| **example similarity** (share of the model's non-blank App.jsx lines copied verbatim) | **mean 0.6000** |
| `kit_tamper` events (the answer wrote a kit-owned file; restored byte-for-byte) | **9** |
| non-kit extra files | 3 |
| kit names imported that the kit does **not** export | **`useSort`** (1) |

The 60% verbatim copying is the disclosure from addendum 9 made concrete: at this rung the model is
largely **reproducing the injected example** rather than composing from the kit — which is exactly
why the held-out genre (lms, whose example is deliberately withheld) is where the approach breaks.

## 4. The decision rule — all three conditions fail → **A1 is chosen**

| # | condition | numbers | result |
|---|---|---|---|
| 1 | T's mean at least 0.05 higher than A1's, 21 vs 21 | T 0.7167 vs A1 0.8512 → **−0.1345** | **FAIL** |
| 2 | T's valid count at least A1's minus 1 | T 16 vs A1 21 → 16 < 20 | **FAIL** |
| 3 | T not lower by more than 0.05 on the held-out genre | T 0.2667 vs A1 0.9667 → **−0.7000** | **FAIL** |

**A1 is chosen for the test phase.** `FROZEN.json` is **not** written in this stage.

## 5. P2 — arm T0 (kit + usage sheet, NO example): 10 of 12 runs

| task | site type | T0 valid | T0 mean | T (same cell) | A1 |
|---|---|---|---|---|---|
| dev-ecom-V2 | ecommerce | 1/3 | 0.1250 | 0.9167 | 0.7500 |
| dev-portfolio-1 | portfolio | **0/3** | 0.0000 | 0.6667 | 0.9333 |
| dev-tasks-1 | other (tasks) | 1/3 | 0.2857 | 1.0000 | 1.0000 |
| dev-lms-1 | other (lms) | **0/1** | 0.0000 | 0.2667 | 0.9667 |
| **all** | | **2/10** | **0.1232** | (0.7167) | (0.8512) |

**The ablation answers the question the stage was built to ask.** Removing only the worked example —
keeping the kit, the usage sheet, the router, the prompt and the checks — takes the arm from 16/21
valid to **2/10** and from 0.7167 to **0.1232**. Where T0 fails it fails at **runtime** (7 of its 8
invalid runs): the model cannot wire the kit from the usage sheet alone. So at this rung what works is
**example reproduction**, not composing from the kit — which is exactly what the 0.60 example-similarity
of T already suggested, and why both arms collapse on the held-out genre.

**Why 10 of 12, not 12:** `dev-lms-1/trial-2` **stalled inside a single generation for 8 hours**
(llama-server alive at ~90 % CPU, HTTP request never returned — an infrastructure stall, not a model
verdict). The batch's `--max-minutes` pause only fires between runs, so it could not rescue it. I
stopped the batch, preserved the partial run as `runs/T0/dev-lms-1/trial-2.interrupted` (never
deleted), and left `dev-lms-1/trial-3` unstarted rather than risk another multi-hour stall on a cell
whose conclusion (T0 fails lms: its one completed lms run was a runtime failure at 0.667) is already
established. T0 is an ablation and is never eligible for selection, so this does not affect the
decision.

## 6. Failure stages and error signatures (T)

| signature | A1 (21 runs) | T (21 runs) |
|---|---|---|
| invalid runs | 0 | 5 |
| build | 0 | 1 |
| extract (no filepath labels) | 0 | 1 |
| **runtime** | 0 | **3** |
| token-cap truncation | 0/34 calls | 5/34 calls (T0: 0/28) |
| invented kit names | — | `useSort` |
| kit writes by the model | — | 9 |

## 7. What this means (descriptive)

* The **fixed-template rung buys a lot where the genre matches the example** — three perfect runs on
  landing and three on tasks-1, better than or equal to A1 — and it is the only arm so far to score
  **1.0000** on an e-commerce task (V2).
* It **loses badly where the genre does not match**: with the lms example deliberately withheld, T is
  0.2667 against A1's 0.9667.
* Its longer prompt costs validity (5/21) and roughly 3-4× the wall clock, because the model falls into
  CSS repetition loops that hit the 8192-token cap.
* The high example-similarity (0.60) and the single invented name (`useSort`) show the arm is closer to
  **example reproduction** than to composing from the kit.
* The **ablation is the sharpest result of the stage**: the kit contributes little on its own
  (T0 0.1232, 2/10 valid, 11 kit-file write attempts) and the example does the work (T 0.7167, 16/21) —
  which makes T's 0.60 verbatim-copying figure a *mechanism*, not a footnote.
* Per the rule fixed before the run, **A1 remains the arm for the test phase**.

## 8. A4 best-of-3 (UPPER BOUND — selects and scores on the same metric)

| arm | mean | A4 (best of 3) | difference |
|---|---|---|---|
| **T** | 0.7167 | **0.9714** | **+0.2547** |
| T0 | 0.1027 | 0.3080 | +0.2053 |
| A1 | 0.8239 | 0.8607 | +0.0368 |
| K2 | 0.7851 | 0.8484 | +0.0633 |
| B | 0.5435 | 0.6224 | +0.0789 |

T has the **highest ceiling of any arm measured so far** (0.9714 — four of its seven cells reach a
perfect run) and the **largest gap between its mean and its best-of-3** (+0.2547), because what limits
T is not quality when it works but how often it works at all. That is the same story as the validity
count and the token cap, expressed as an upper bound.

## 9. Artifacts

`evaluation_agent/smoke_crud_v2.py`, `rescore_crud_v2.py`, `kit_metrics.py`, `stage16_report.py`,
`validate_kit_fixtures.py`, `evaluation_agent/kit-metrics.csv`, `smoke-crud-v2-rescore.csv`,
`logs/kit-fixtures.txt`, `logs/agent-system-stage16-{p1,p1b,p2}.log`, `agent-system/STAGE16-RESULTS.md`.
Run trees: `runs/T/…` (21) and `runs/T0/…` (10 complete + `trial-2.interrupted`). The kit is byte-for-byte from `daedalus-kit.zip`
(hashes in addendum 9 / MANIFEST); `runner/` was never edited; v1 of the checker is untouched.
