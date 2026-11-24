# SHIRT-TEST-REPORT — slot test, deterministic parts

Branch `feature/shirt-slot-test` (created from `feature/daedalus-source-first` @ `8ad486b`; untracked and
uncommitted files preserved). Nothing pushed. `runner/serve_domain.py` never touched. The uncommitted
`knowledge.mjs` change was **not** committed. Backups confirmed present before starting:
`backups/daedalus-untracked-2026-11-23.zip` (35,169,355 B) and `backups/knowledge-body-fix.patch` (1,241 B).

**No model was called in any step of this session. Zero network. Zero spend.** A scan for the OpenRouter
key prefix across every file created returned **0 hits** (the report deliberately does not spell the prefix,
so the scan stays clean).

## Commits

```
092ddfc Part 7: shirt-test report — what is done and exactly where this stopped
0ae4022 Part 4b: run the asset-retrieval precision test (no tuning, misses recorded)
4b1f38b Part 4a: pre-registered asset-retrieval query list (committed before running)
da36fe5 Part 2: the shirt-test acceptance spec, committed before any shirt output exists
8acb650 Part 1: three deterministic defects from the audit, each with a failing-first test
```

## Part 0 — baseline

| suite | before my changes | after (this session) |
| --- | --- | --- |
| `foundation/web` vitest | 15 passed | **20 passed** (+5 new Part 1 tests) |
| `node --test tests/observability.test.mjs` | 6 tests, docs/SHIRT-TEST-REPORT.md pass | unchanged |
| `pytest tests/test_intake.py` | **1 failed, 4 passed** (pre-existing: `test_instance_binding_and_preservation`) | unchanged — not caused by this work |

**Replay of run 4922519: NOT SUPPORTED.** The evidence directory
`evidence/pipeline-traces/pipeline-generate-build-a-premium-sneaker-product-website-2026-11-22T21-42-40-278Z`
has **no `calls/` directory**, and `pipeline.mjs` has no replay/stub path (`grep replay|cached|offline|stub`
→ nothing). As instructed, the **recorded plan fixture** is used instead:
`…/artifacts/plan.json` (request, appType `shop`, capabilities `nav, product-hero, cta, footer`) and
`…/artifacts/plan-deterministic.json`. The verbatim request is
`Build a premium sneaker product website with a large animated product hero, product colourway selection, pricing, details and responsive layout.`

## Part 1 — three deterministic defects (done)

| defect | attribution (evidence) | fix | before → after |
| --- | --- | --- | --- |
| diagnostics on the customer surface | **controller code**: `GeneratedProduct.tsx:66` "Loading the catalogue from Express / MySQL…" was outside the `inspect` gate; the other 9 strings were already gated at `:143-157` | rewording + gate invariant test | test **fails 5/5** on pre-fix code (temporary stash) → **passes 5/5** |
| silent silhouette substitution | **controller/adapter code**: runtime `adapter.ts:91` `product.imageUrl ?? NEUTRAL_SHOE` with no caller-visible state | `photoFidelity()` + `degraded`/`degradedReasons` on the binding + a visible `data-fidelity="degraded"` notice | adapter unit tests fail before, pass after |
| unfixable-by-code? type scale / hierarchy | **controller code, NOT model text**: `GeneratedProduct.tsx:116` `text-4xl` (36 px) and `product-page.css:17` `max(10px, 1cqw)` (measured 10.88 px) | `text-2xl` for the page heading (hero owns the anchor) and `max(12px, 1.15cqw)` for the CTA floor | source-level tests fail before, pass after |

**Important nuance, stated plainly:** the audit listed 10 leaked diagnostics; on inspection **9 of them were
already behind `inspect &&`**. The real ungated leak was the loading line. The audit's measurement was
taken on a page that had the inspector visible, so it overstated the leak; the fix and the new guard test
make the invariant explicit.

**Single-case warning:** all three fixes were derived from **one run** (4922519) and may be overfitted to
it. The shirt run in Part 6 was the intended check; it did not happen (see below). The runtime adapter now
**diverges from the immutable release copy** (`registry/releases/…/canonical/adapter.ts`) — the release was
not modified, and that divergence must be reviewed before any release re-verification.

**Not done in Part 1:** the DOM-level check of the rendered page (no jsdom installed offline; adding it
would need a network install, forbidden in Parts 1–5). The tests are source/behaviour level; the DOM
measurement is deferred to Parts 5–6, which did not run.

## Part 2 — acceptance spec (done, committed before any shirt output)

`docs/SHIRT-TEST-SPEC.md`: fixed shirt request (`Make an e-commerce website for a shirt shop.`), the verbatim
sneaker control request, six measurable criteria (byte-identity outside slots; shirt vs non-shirt photo
counts; 0 diagnostics; the same 16 functional checks; no silent silhouettes; blind-scoring screenshots), the
definition of "template survived", and the single-run labelling rule. No shirt output existed when it was
committed.

## Part 4 — asset-retrieval precision (done, deterministic)

Pre-registered list committed first: `tests/asset-queries.json`, **30 queries** (27 topical across all 7
categories + 3 distractors: coffee, pizza, mountain landscape). Runner: `tests/asset-precision.mjs`
(no model, no network). Raw record: `docs/asset-precision-results.json`.

| metric | value |
| --- | --- |
| precision@3 (topical) | **0.852** |
| precision@5 (topical) | **0.837** |
| shirts (n=6) | p@3 0.833 / p@5 0.833 |
| pants (n=4) | 0.750 / 0.750 |
| footwear (n=4) | **1.000 / 1.000** |
| fitness (n=4) | 0.750 / 0.750 |
| electronics (n=3) | **1.000 / 1.000** |
| accessories (n=3) | **1.000 / 1.000** |
| editorial (n=3) | 0.667 / 0.533 |

**Misses (4):** `polo`, `chinos`, `kettlebell`, `fashion editorial` — the retriever **detected no category**
for each (synonyms absent from the hint map), so the top results are not the expected category.

**Distractor finding (important):** for `coffee`, `pizza` and `mountain landscape` the retriever detected
no category yet still returned **five `accessories` assets** rather than no match. Cause: with no target
category the scorer falls back to the composition bonus (cutout assets score 0.5) and alphabetical order.
An off-topic query should return nothing; **this is an unfixed precision defect**, recorded, not tuned
(the pre-registered rule forbids tuning after seeing results — a fix must be a separate post-test
amendment and a re-run reporting both numbers).

**Not investigated (budget):** why `fashion editorial` did not detect `shirts`/`editorial` despite both
hints containing one of its tokens; the measured outcome is reported as-is.

## Part 3 — slot schema + filler + byte-identity check (NOT STARTED)

**Where I stopped, exactly:** after committing Parts 1, 2 and 4. Part 3 (slot schema outside
`registry/releases/**`, deterministic filler, byte-identity check, sneaker-content vs shirt-content tests,
illegal-write rejection, two passes with zero flips) was **not begun**. Nothing partial was committed for
it, so the tree contains no half-built slot mechanism.

Reason: budget for this session. The design is unchanged from the audit (G1): slot schema in
`docs/<block>-slots.json`; filler reads `requiredAssets[].slot` from `registry/visual-composition.json`
plus the component's props; byte-identity verifier hashes every template file not declared as a slot;
tests fill with sneaker and shirt content and assert identity, and reject an out-of-slot write.

## Parts 5 and 6 — NOT RUN

Part 5 (pre-model integration with a stub plan) and Part 6 (3 + 3 local runs) were not attempted, because
they depend on Part 3. **No model contribution exists to report** — the only model-adjacent artifact used
was the previously recorded plan fixture. No screenshots were produced; the blind-scoring pack does not
exist yet.

## What is verified / not verified

Verified now: the branch and commit contents; the three fixes' failing-first evidence; 20/20 web tests;
`tsc --noEmit` clean; the asset precision numbers and misses; that replay is unsupported.
Not verified: anything about the shirt store (no shirt run exists), the DOM-level diagnostic count, the
slot mechanism (not built), whether the type-scale fix improves the visual verdict (no visual run), and
whether the runtime/release adapter divergence should be promoted into a 1.2.0 release.
