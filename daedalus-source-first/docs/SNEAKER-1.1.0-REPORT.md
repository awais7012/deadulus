# Sneaker Product Hero 1.1.0 — domain gate, honest data, and what still blocks a real generation run

Follow-up to `block.sneaker-product-hero 1.0.0` (commit `0a2da64`). The component source is
**byte-identical** to 1.0.0 (`a04878c1ae0f…`); 1.0.0's release directory is untouched. Only the
controller-owned adapter, registry metadata, verifier and test data changed.

## 1 — Domain/data compatibility (fixed)

The live route bound `products[0]`, a pottery mug, and rendered it as a shoe. Now:

- `isSneakerCompatible()` accepts a row whose category matches `/footwear|shoe|sneaker|trainer|apparel|garment/i`.
- `toSneakerHero()` / `toSneakerHeroFromCatalogue()` return a discriminated union; an incompatible row
  produces a **rejection** with a reason, and the hero is **not mounted** (`/sneaker?product=1` →
  `data-state="incompatible"`, reason names row #1 *Stoneware mug*, category *Tableware*).
- Clearly-marked **test data** supplies a real footwear row:
  `foundation/api/scripts/seed-footwear-test-data.mjs` (idempotent; marker `footwear-test-data` in
  `setup`; `--refresh` re-asserts the intended values) inserts
  **#7 `Kestrel Vapor Pace 3`** (250.00 USD) and **#8 `Terracotta`** (265.00 USD) with the locally
  authored assets `/media/sneaker-silhouette-{a,b}.svg`.
  The pottery rows #1–#6 are untouched (28.00–119.00 USD, all `image_url` NULL) and no stock, rating,
  review or order is invented. The second row is named as the **colourway**, which is what the hero
  renders as the word behind the shoe.

## 2 — Missing database features stay explicit

`SNEAKER_UNSUPPORTED` = colourways, image-gallery, sizes, per-size-price, per-size-stock, inventory,
ratings, reviews, cart-persistence. On the page: no size buttons exist (the schema has no size column),
so the CTA stays disabled at `SOLD OUT`; rating/reviews pass 0; the note block states that colourways are
a row-to-swatch convention rather than a variant contract, and that `onAddToCart` is a callback with no
cart table behind it. Nothing in the UI claims those features work.

## 3 — Registry metadata separates visuals from domain assumptions

`registry/releases/block.sneaker-product-hero/1.1.0/` now carries, alongside `capabilities`/`design`:

| field | content |
| --- | --- |
| `capabilities` (reusable) | 15 visual/interaction capabilities (oversized type, floating stage, colourway swap, per-option repricing, gallery, loupe, pointer tilt, idle float, like burst, busy→done CTA, toast, reduced motion, typed callbacks) |
| `domainAssumptions` | one product line in colourways; size labels are apparel sizes; the word behind the shoe is a colourway; single-product copy |
| `dataCompatibility` | gate `isSneakerCompatible`; accepts the footwear pattern; **rejects** everything else; `requiresSeparatelyVerifiedAdaptation: [pottery/tableware rows, any non-apparel catalogue]` |
| `unsuitableFor` | + “non-footwear catalogue rows (e.g. tableware) unless a separately verified adaptation is made” |
| `limitations` | the seven honest limits incl. test-data provenance |

## 4 — Remaining blockers for exercising the independent Qwen pipeline (no run performed)

The previous plan-mode result is retrieval/contract exposure only. To get a **generation** result:

1. **Generate branch.** `pipeline.mjs` generation supports `appType` `shop` and `dashboard` only. A
   sneaker request plans `appType: shop` with caps `[nav, product-hero, cta, footer, detail, gallery]`,
   and the shop branch composes catalogue/detail/CTA widgets — there is no `product-hero` handling.
2. **Composition slot.** `compose()`/`slotContract()` have no `product-hero` mount or slot name, so the
   controller cannot place the verified component as a section mount (the dashboard mount is the model
   to copy).
3. **Prompt/contract wiring.** The controller must hand Qwen the 18-prop contract (already in the
   755-token package) and forbid design recreation; the slot contract needs the hero’s copy-only
   surface (title/description/eyebrow/labels) so Qwen cannot invent colourways, sizes or stock.
4. **Data binding in a generated project.** The generated app needs the gate plus a data source: the
   controller-owned test rows (via the API) or a project-local fixture; `intake.py instance`/`brief`
   into an isolated `generated-projects/*` scaffold is still **unproven**.
5. **Generated-page verification.** No verifier exists for a generated product page — an equivalent of
   `verify_generated_dashboard.py` (component fidelity + real data + states + 3 widths) must be written.

Already in place: capability `product-hero` in the planner policy, retrieval at **31.24** (index
reseeded: 11 components, 314 edges, audit PASS), role `page-section`, knowledge `K-SNEAKER-BIND`,
`K-SNEAKER-CONTRACT`, `K-SNEAKER-GATE` (32 records / 56 edges, audit PASS).

## 5 — Verification evidence

| evidence | mode | result |
| --- | --- | --- |
| `evidence/intake-sneaker-1.1.0-fixture/` | fixture (component’s sample content) | **17/17** — colourway swap, size repricing, sold-out size, low stock, gallery, loupe, like, busy→done + toast, callbacks, idle float, reduced motion |
| `evidence/intake-sneaker-1.1.0-live/` | live (footwear test rows) | **22/22** — footwear row binds, real price/category, second row supplies the swapped colourway, test data labelled, row ids named, unsupported list, CTA disabled, **pottery row rejected**, loading/error+retry/empty, 3 widths |
| `evidence/intake-v7-glassy-live-regression/` | Glassy dashboard live, re-run after the data set grew | **19/19** — the added test rows do not break it |

Promotion: `registry/active/block.sneaker-product-hero.json` → **1.1.0**, scope `presentation`,
release `0812638e…` (previous pointer `ed96fda9…` supplied to `review --previous`).

Appearance is unchanged and provably so: `canonical/sneaker-product-hero.tsx` hash equal between 1.0.0
and 1.1.0, and the 1.0.0 comparison against the untouched supplied file was 4/4 with 0 differences.

## Companion task — Glassy Dashboard end-to-end generation

**Completed, not skipped.** Commit `0fe43fd` ran `pipeline.mjs --mode generate` end-to-end for the
dashboard request: plan → retrieval (47.81) → 899-token v1.1.0 package → Qwen-authored presentation
module → controller mount of the canonical dashboard → live MySQL data → 19/19 Chromium checks with a
zero-pixel fidelity delta versus the reference. One caveat is recorded in the trace’s `REMEASURE.md`:
the pipeline’s own `accepted` flag was a *false negative* caused by a verifier bug, corrected and
re-measured with no new inference. Per instruction, nothing was re-executed for it this turn.

## Preview

```bash
bash scripts/preview-dashboard.sh          # serves on :4470
```

- fixture (approval target) — <http://127.0.0.1:4470/sneaker?mode=fixture>
- live footwear binding — <http://127.0.0.1:4470/sneaker>
- rejection demo — <http://127.0.0.1:4470/sneaker?product=1>

Screenshots: `evidence/intake-sneaker-1.1.0-fixture/fixture-sneaker-product-hero-{375,768,1280}.png`,
`evidence/intake-sneaker-1.1.0-live/live-sneaker-product-hero-{375,768,1280}.png`.

## Infra fixed along the way

`components.summary` was `VARCHAR(500)` and rejected the longer 1.1.0 summary (`ER_DATA_TOO_LONG`);
widened to `TEXT` in `registry/schema.sql` plus an idempotent `ALTER` in `registry.mjs migrate()` — the
same defect class as the earlier `attribution` widening. The seeder now also normalises string/object
`events` (a bare callback name takes its payload from the matching prop’s TypeScript type).
