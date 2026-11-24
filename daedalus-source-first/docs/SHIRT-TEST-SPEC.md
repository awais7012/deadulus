# SHIRT-TEST-SPEC — acceptance spec, written BEFORE any shirt output exists

Written 2026-11-24 on branch `feature/shirt-slot-test` (from `feature/daedalus-source-first` @ `8ad486b`).
No shirt output existed anywhere in the tree when this file was committed. No model call, no network.

## Requests (fixed, do not restate)

- **Shirt request:** `Make an e-commerce website for a shirt shop.`
- **Sneaker control (verbatim from run 4922519's recorded plan):** `Build a premium sneaker product website with a large animated product hero, product colourway selection, pricing, details and responsive layout.`

The control uses the recorded plan fixture
`evidence/pipeline-traces/pipeline-generate-build-a-premium-sneaker-product-website-2026-11-22T21-42-40-278Z/artifacts/plan.json`,
because replaying that run from stored call files is **not supported** (the run has no `calls/`
directory and `pipeline.mjs` has no replay/stub path) — see PART 0 of the report.

## Pass criteria (each measurable)

| # | criterion | how it is measured | pass |
| --- | --- | --- | --- |
| a | template source byte-identical outside the declared slots | sha256 of every template file not listed as a slot, before vs after filling | all equal |
| b | shirt photos on the page, and non-shirt photos | count `<img>` sources that resolve into `assets/library/shirts/**` vs any other library category | non-shirt = **0**, shirt ≥ 1 per slot declared |
| c | diagnostics strings | the 10 literals from the audit (`block.sneaker`, `component source`, `express`, `mysql`, `inventory is unknown`, `not available in this source`, `pottery`, `scoped controller stylesheet`, `seed-footwear`, `test data`) searched in the rendered DOM text | **0** |
| d | functional checks | the same 16 checks as the sneaker run (`evidence/visual-review/functional-report.json`) | **16/16** |
| e | no silent silhouettes | if any row lacks a photograph, the page shows `data-fidelity="degraded"` with a reason; otherwise 0 silhouettes | no silent case |
| f | screenshots for blind scoring | 375 px and 1280 px saved per run | files exist |

**The visual verdict belongs to the student.** This spec does not score visual quality; automated checks
(including (d)) never override the student's blind score, and the screenshots are saved under shuffled
names so the request is not visible in the file name.

## What counts as "template survived"

(a) holds **and** the rendered page still shows the template's own section structure (the section
sequence emitted by the template, not a page assembled in its place). A page that keeps the hero's bytes
but replaces the surrounding sections does **not** count as survived.

## Single-run discipline

Every result from Parts 5–6 is labelled **single-run** (or n = 3 for the exploratory loop in Part 6).
No pass/fail verdict about the architecture is declared from one run; the spec exists so the shirt run
can be judged against criteria fixed in advance.
