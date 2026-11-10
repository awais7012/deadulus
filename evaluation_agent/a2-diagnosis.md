# A2 diagnosis — why the planner → one-shot arm scored below A1

Read-only diagnosis of the Stage 10 dev sweep (no model calls, no re-runs, no code change).
Scope: **every invalid A2 run** and two valid A2 runs, against the A1 baseline on the same tasks.

**Note on the count.** The brief asked for "the 3 invalid A2 runs". There are **two** invalid A2
runs (`dev-ecom-V1/trial-3`, `dev-ecom-V2/trial-1`); the third invalid run in the sweep is
`B/dev-ecom-V2/trial-3` (arm B, no planner at all) and is included below as the control that shows
what a failure without a plan looks like. Valid A2 runs read: `dev-ecom-V1/trial-1`,
`dev-ecom-V2/trial-2`.

## The numbers being explained

| run | status | valid | smoke_fraction | calls | tokens in | tokens out | min | attempts used |
|---|---|---|---|---|---|---|---|---|
| A1/dev-ecom-V1/t1 | PASS | ✔ | **0.750** | 1 | 2,291 | 1,542 | 2.7 | 1 |
| A1/dev-ecom-V1/t2 | PASS | ✔ | **0.750** | 1 | 2,291 | 1,636 | 2.6 | 1 |
| A1/dev-ecom-V1/t3 | PASS | ✔ | **0.750** | 1 | 2,291 | 1,598 | 3.1 | 1 |
| A1/dev-ecom-V2/t1 | PASS | ✔ | **0.750** | 1 | 2,296 | 2,998 | 5.6 | 1 |
| A1/dev-ecom-V2/t2 | PASS | ✔ | **0.750** | 2 | 6,608 | 2,668 | 4.5 | 2 |
| A1/dev-ecom-V2/t3 | PASS | ✔ | **0.750** | 1 | 2,296 | 1,740 | 3.1 | 1 |
| A2/dev-ecom-V1/t1 | PASS | ✔ | 0.375 | 2 | 4,347 | 3,042 | 5.5 | 1 |
| A2/dev-ecom-V1/t2 | PASS | ✔ | 0.625 | 3 | 10,811 | 3,197 | 6.5 | 2 |
| A2/dev-ecom-V1/t3 | **FAIL** | ✘ | (0.625\*) | 4 | 16,016 | 6,424 | 14.6 | 3 |
| A2/dev-ecom-V2/t1 | **FAIL** | ✘ | (—) | 4 | 21,269 | 5,281 | 10.5 | 3 |
| A2/dev-ecom-V2/t2 | PASS | ✔ | 0.625 | 3 | 10,288 | 5,838 | 10.3 | 2 |

A1: 6/6 valid, **0.750 every single time**. A2: 3/5 valid, and even the valid ones top out at
0.625. \* `smoke_fraction` on an invalid run is measured from the last build that produced a
`dist` (an earlier attempt), not from the final broken tree; it counts as **0** in every mean.

## Per-run findings

### A2 / dev-ecom-V1 / trial-3 — FAIL (build, 3 attempts, 14.6 min)
* **Planner output:** valid JSON, schema-clean, 6 planned files
  (`App.jsx`, `index.css`, `data.js`, `ProductGrid.jsx`, `CartPanel.jsx`, `RoastLevelFilter.jsx`)
  and 3 components with those same paths; `must_have` = product grid / add to cart / cart panel /
  roast level filter / running total. **The coder wrote every planned file** (all 6 are in
  `final/src`), so the plan was followed.
* **Tokens per call:** plan 1,483 in / 569 out (55 s) → attempt 1 2,834 / 2,490 (306 s) →
  attempt 2 5,423 / 782 (91 s) → attempt 3 6,276 / 2,583 (413 s).
* **Errors per attempt:**
  1. **runtime** — `[console.error] … 404 … http://127.0.0.1:63431/%E2%98%95%EF%B8%8F`, i.e. the
     app tried to load the coffee emoji **☕️ as a URL** (a broken `src`/path).
  2. **extract** — "No usable file path labels were found. None of the code blocks started with a
     filepath comment as required" → the answer was not in the required format, so nothing could
     be applied.
  3. **build** — `[UNRESOLVED_IMPORT] Could not resolve '../data' in src/ProductGrid.jsx`
     (`src/ProductGrid.jsx:2:26`).
* **Where the errors come from:** all three are in code the model wrote. The plan named both
  `src/data.js` and `src/ProductGrid.jsx` and the file list was respected — the coder simply wrote
  `from '../data'` in a file that sits **next to** `data.js` (the same build also has a correct
  `from './data'` elsewhere). Neither the plan nor the playbooks ask for an emoji URL or for a
  missing filepath comment. **Coder-only**, on a plan-induced edge (the plan is what created a
  `ProductGrid.jsx` that has to import `data.js` at all).

### A2 / dev-ecom-V2 / trial-1 — FAIL (build, 3 attempts, 10.5 min)
* **Planner output:** valid JSON, 6 planned files
  (`App.jsx`, `index.css`, `data.js`, `ProductCard.jsx`, `CartItem.jsx`, `CartPanel.jsx`),
  components = ProductCard / CartItem / CartPanel, `must_have` adds size selection and quantity
  adjustment. Every planned file exists in `final/src` — **and one that was never planned does
  too: `src/cartSlice.js`**.
* **Tokens per call:** plan 1,488 / 543 (57 s) → attempt 1 2,817 / 2,852 (311 s) →
  attempt 2 7,296 / 1,234 (169 s) → attempt 3 9,668 / 652 (85 s).
* **Errors per attempt:** the **same error three times**:
  `[MISSING_EXPORT] "cartSlice" is not exported by "src/cartSlice.js"` at `src/App.jsx:4:10`
  (attempt 1 reports 2 errors, attempts 2-3 report 1 — the same one).
* **Where the error comes from:** the coder **invented a Redux-style module** (`cartSlice.js`) that
  the plan never asked for, imported it from both `App.jsx` and `CartPanel.jsx`
  (`from './cartSlice'` ×2), and then failed to export the name it imports. The plan's `state`
  field asks for state ("cartItems") but never says how, and the plan's file list has no state
  module — so this is coder improvisation **invited** by the plan's silence. Predominantly
  **coder-only**; the structural cause (a component split with an unspecified state layer) is
  plan-induced.

### A2 / dev-ecom-V1 / trial-1 — PASS, but only 0.375 (the lowest valid app in the sweep)
* Valid JSON plan, 7 planned files, 4 components — all present in `final/src`.
* Tokens: plan 1,483 / 599 (64 s) → attempt 1 2,864 / 2,443 (254 s). One attempt; the build passed.
* Smoke `S1 PASS, S2 PASS, S3 FAIL, S4 FAIL, S5 PASS, E-a NOT_FOUND, E-b NOT_FOUND, E-c FAIL`, i.e.
  the **375 px overflow (S3)**, an **interaction crash (S4)** and **price formatting (E-c)** all
  fail, while the same task under A1 passes all five core checks (`A1/dev-ecom-V1/t1`: 6/8, only
  E-a/E-b `NOT_FOUND`).

### A2 / dev-ecom-V2 / trial-2 — PASS at 0.625
* Valid JSON plan (same plan as trial 1, minus the invented module — the coder wrote 4 relative
  imports instead of 6). Tokens: plan 1,488 / 556 (46 s) → attempt 1 2,830 / 2,614 (281 s) →
  attempt 2 5,970 / 2,668 (273 s).
* Attempt 1 failed at **runtime** (three 404s for missing resources) and attempt 2 fixed it — this
  is the one A2 run where the repair loop earned its keep. Smoke 5/8: only **S3 (375 px overflow)**
  fails.
* `trial.json` reports `failure_stage: runtime` on this **PASS/valid** run — the field is carried
  from the intermediate attempt, a labelling artefact (same class as the one noted in Stage 9c),
  not a failure of the final artifact.

### Control — B / dev-ecom-V2 / trial-3 — FAIL (runtime, 3 attempts)
No planner, no plan, no playbook-triggered structure: the coder referenced a `placeholder.jpg` that
does not exist, and every attempt produced a 404 for it
(`/placeholder.jpg` → `/src/assets/placeholder.jpg` → `/assets/placeholder.jpg`) — the model moved
the path around and never removed the reference. Tokens 4,485 in / 3,521 out (6.9 min).
**So the model fails without a plan too**; the plan is not a prerequisite for failure, it is an
amplifier (see below).

## Did the coder follow the plan?

| run | planned files | written | planned components | present | unplanned files |
|---|---|---|---|---|---|
| A2/V1/t1 | 7 | 7/7 | 4 | 4/4 | — |
| A2/V1/t3 | 6 | 6/6 | 3 | 3/3 | — |
| A2/V2/t1 | 6 | 6/6 | 3 | 3/3 | `src/cartSlice.js` |
| A2/V2/t2 | 6 | 6/6 | 3 | 3/3 | — |

**Yes — the plan is followed, every time.** No planned file is missing and no planned component is
skipped. Deviations are **additions**, not omissions.

## The structural cost of the plan: files and edges

| build | authored files in `final/src` | relative imports |
|---|---|---|
| A1/dev-ecom-V1/t1 | 5 | **2** (`./App.jsx`, `./data`) |
| A1/dev-ecom-V2/t1 | 5 | **2** |
| A2/dev-ecom-V1/t1 | 9 | **6** |
| A2/dev-ecom-V1/t3 | 8 | **6** (one of them the wrong `../data`) |
| A2/dev-ecom-V2/t1 | 9 | **6** (two of them `./cartSlice`) |
| A2/dev-ecom-V2/t2 | 8 | **4** |

A1's app is `App.jsx` + `data.js` + `index.css` with **one real import edge**; A2's is a 4-component
split with **4-6**. Each edge is an independent chance for a 7B model to write an import/export
contract wrong — and that is exactly what the two failures are (a mis-pathed `../data`, a missing
`cartSlice` export). A1 has no such edges to get wrong.

## Answer: why did A2 score lower than A1?

**Chiefly the plan's architecture, not the planner's correctness, and not the extra context. The
repair attempts are a cost with no benefit.**

1. **The planner is doing its job — the plans are fine.** All five plans are valid JSON, pass the
   schema, and chain coherently to code: every planned file and component appears in the build.
   Nothing in a plan is factually wrong or contradictory. The one systematic deviation is the
   playbook list (each plan drops `behaviour-states`; see `routing-audit.md`), which is a routing
   nit, not the cause of a single build error.
   *But* the plan takes a one-file app and specifies a 4-component architecture. That architecture
   is what fails: **both A2 build failures are broken cross-file contracts** (an unresolved relative
   import; an invented module missing an export). A1, writing one component with one import, never
   hits this class of error — 0 failures in 6 runs.
2. **Extra context: real but secondary (a cost, not a cause).** The plan costs one extra call
   (~1,485 in / ~560 out / ~50-65 s) and adds ~540 tokens to every code call (2,830 vs A1's 2,291,
   **+23%**) — essentially the plan JSON itself, which A2 injects into the system prompt. Across the
   sweep A2's mean input is 12,546 tokens vs A1's 3,012 (×4.2) and mean wall time 9.5 min vs 3.6
   (×2.6). None of that *breaks* anything; it is the price of the plan plus (mostly) the repair loop
   re-sending the conversation.
3. **Repair attempts: net negative here.** A2's failures burn all three attempts. Each repair call
   re-sends the whole conversation — input grows 2,817 → 7,296 → 9,668 (V2/t1), 2,834 → 5,423 →
   6,276 (V1/t3) — while the model's output *shrinks* (2,852 → 1,234 → 652; 2,490 → 782 → 2,583) and
   the error does not change (V2/t1 returns the identical `MISSING_EXPORT` three times). So the
   attempts consume roughly 50-60% of those runs' tokens and 5-10 minutes and change nothing. The
   one place repair helped was V2/t2 (attempt 1 runtime 404 → attempt 2 clean), i.e. a *simple*
   error. Repair cannot fix a cross-file contract failure in this model.
4. **Even A2's passing runs are worse (0.375-0.625 vs A1's 0.750).** So the effect is not only
   "A2 sometimes crashes": the plan-derived layout also loses the **S3 375 px overflow** check that
   A1 passes in all six runs (A2 fails S3 in every run where it produced a measurable app), plus S4
   and E-c in two of them.

**Ranking, on the evidence:** (1) plan-induced multi-file architecture — the direct cause of both
build failures and of the S3 losses; (2) extra context and the extra planner call — a genuine but
secondary cost that changes no outcome; (3) repair attempts — strictly overhead in the failing
runs, helpful in exactly one run.

**Practical reading:** for this model on these tasks, "plan then build" replaces one shallow
single-file generation with a shallow multi-file generation whose extra edges it cannot keep
consistent. A smaller plan (cap the component count, or plan CSS/layout constraints explicitly
rather than a component tree) is the obvious lever — and that would be a *tuning* change, which
this stage does not make.

## Artefacts relied on

`runs/<arm>/<task>/trial-<n>/calls/0001-plan-response.txt` (the plan JSON), `…/calls/000*-*-request.json`
and `-response.txt` (per-call content), `trace.jsonl` (`model_call_end` with
`prompt_eval_count`/`eval_count`, `check_result` with `stage_failed`/`first_errors`, `smoke_result`
with per-check `results`), and `trial.json` (status/valid/failure_stage/tokens).
