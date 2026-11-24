# SHOP STAGE 0 — evidence before any change

Date 2026-11-24 · branch `feature/shirt-slot-test` · **no model call, no network, no code change**.
Subject: `/p1` (a Part 6 page served at localhost:4100) versus the 21st.dev sneaker template it mounts.

## 1. Visible differences and their causes

| # | difference (template → ours) | cause | evidence | status |
| --- | --- | --- | --- | --- |
| 1 | dark warm background → flat light grey | the component paints with theme tokens it does not own: `var(--color-background)` / `var(--color-foreground)` at `sneaker-product-hero.tsx:602,609,622`; the app maps those to its light theme at `foundation/web/src/styles.css:12` (`--color-background: var(--background)`) and `:39` (`:root`) | file:line above | **VERIFIED** (mechanism) · the template's exact warm hex is **HYPOTHESIS** (taken from the student's description, not measured) |
| 2 | white cut-out shoe with reflection → rectangular opaque photo | the library has **no transparent asset**: all 12 shirt assets are JPEG-derived WebP with `hasAlpha: no` (`sips -g hasAlpha` on `shirts-01/05`), `format: jpeg`; `registry/visual-composition.json` requires `transparentBackground: true` for `variants[].src`, and the adapter passes the card WebP straight through (`adapter.ts:131` variants ← `variantOf`) | `assets/library/index.json`; sips output; visual-composition | **VERIFIED** — the `composition: "cutout"` label in the library means *framing*, not alpha (all 12 shirts carry it), so the label is misleading for this purpose |
| 3 | size chips 36–39 → no chips | the component renders chips from its `sizes` prop; the adapter passes `sizes: []` | `adapter.ts:135` | **VERIFIED** |
| 4 | "In stock" line → hidden | the controller hides `.snp-stock` because inventory is unknown | `foundation/web/src/components/generated/product-page.css:7-8`; `inventory` declared unsupported in `registry/releases/…/canonical/adapter.ts:13-23` | **VERIFIED** |
| 5 | ADD TO CART → "UNAVAILABLE" | the controller hides the idle CTA and injects the word with a scoped stylesheet; no cart exists, and `cart-persistence` is declared unsupported | `product-page.css:10-11,13-15`; `canonical/adapter.ts:22`; `grep -rn "useCart\|CartProvider\|localStorage" foundation/web/src` → **0 hits** | **VERIFIED** |
| 6 | eyebrow label → "apparel" | the adapter sets `eyebrow: primary.category`; the serving harness labels every stub row `category: "apparel"` | `adapter.ts:134`; `scripts/part6-serve.py:38,121` (also `scripts/part6-content-runs.py:138`) | **VERIFIED** |
| 7 | footer (none/shop copy) → "Online purchase isn't available yet." plus withheld notes | controller copy, deliberately honest | `foundation/web/src/pages/GeneratedProduct.tsx:145,147-149` | **VERIFIED** |
| 8 | reviews present → "REVIEWS (0)" | the adapter passes zeros | `adapter.ts:138-139` | **VERIFIED** |
| 9 | one landing page → ours is also one page | the mount path renders a single route (`/generated-product`); there are no shop/grid/cart routes in this app | mount recipe (`composition-mounts.json`, `page/route` fields); `foundation/web/src/App.tsx` routes | **VERIFIED** |

### What this means for the task

The gap is **not** the template and **not** the model: it is (a) the theme tokens the page supplies, (b) the
absence of any transparent-background shirt asset, (c) the adapter withholding fields the catalogue does not
have (`sizes`, stock, reviews), and (d) the absence of a cart primitive, which is why the CTA must be
relabelled rather than wired. Stages 1–3 address exactly these four.

## 2. One run, stage by stage (log locations)

Run `evidence/pipeline-traces/pipeline-generate-build-a-premium-sneaker-product-website-2026-11-22T21-42-40-278Z/`
(`events.jsonl` 14 lines, `timeline.html`, `artifacts/`).

| stage (pipeline.mjs:line) | input | output | model or code | log |
| --- | --- | --- | --- | --- |
| `request.ingest` :706 | request string | request + sha256 | code | `summary.json`, `events.jsonl` |
| `plan.deterministic` :708 | request | plan skeleton | code | `artifacts/plan-deterministic.json` |
| **`plan.model` :713** | bounded JSON plan prompt | model plan (normalised, ≤2 attempts) | **MODEL** | `artifacts/plan-model-raw.txt` |
| `plan.merge` :743 | deterministic + validated model plan | plan | code | `artifacts/plan.json` |
| `retrieval.capabilities` :763 | plan capabilities | registry retrieval (MySQL) | code (DB) | `artifacts/retrieval.json` |
| `composition.roles` :774 | active registry | role decision | code | `artifacts/composition-roles.json` |
| `source.packages` :785 | retrieval | token-budgeted source packages | code | `artifacts/source-packages.json` |
| `knowledge.retrieve` :792 | topics | KG records | code (DB) | `artifacts/knowledge.json` |
| `composition.plan` :801 | plan + retrieval | deterministic source-preserving composition | code | `artifacts/composition.json` |
| `composition.mounts` :807 | composition | mount recipes (component/adapter/page/content) | code | `artifacts/composition-mounts.json` |
| `visual.readiness` :813 | mounts + visual contracts | ok/degraded/incompatible + reasons | code | `artifacts/visual-readiness.json` |
| `serve.eval` / `browser.evaluate` :659,:666 | built dist | browser report | code | `artifacts/product-attempt-01/report.json` |
| `visual.acceptance` :687 | served URL | visual verdict | code | `evidence/visual-review/visual-acceptance.json` |

**Only `plan.model` calls a model** in this pipeline; the content module in the current Part 6 pages is
model-written but that is a *separate* step (Part 6), not one of these stages.

## 3. Assets: is there a cut-out shirt?

No. Twelve shirt assets, all `format: jpeg`, all `hasAlpha: no`, `composition` label "cutout" for all 12
(framing, not alpha). Stage 2 cannot produce the template's floating cut-out without new transparent
artwork, and must not fake one.
