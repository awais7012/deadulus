# Sneaker Product Hero — intake audit and status

`block.sneaker-product-hero 1.0.0` — **verified and promoted** (scope `presentation`).
Original preserved verbatim; adapted canonical provably identical; live binding audited against the
real schema. Nothing pushed.

## Status table

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Original TSX preserved unchanged | **Completed** | `registry/releases/…/1.0.0/original/sneaker-product-hero.tsx`, sha `937b3df1…`, 1029 lines, 0 brace/paren drift, ends `export default` |
| 1 | Provenance + hashes + license record | **Completed** | `original/PASTE-PROVENANCE.md`, `original/original-intake.json`, `manifest.json`, `hashes.json`; license: none in the paste → `permittedUse: local-research` |
| 1 | Original demo + assets | **Missing (partial)** | `original/demo.tsx` is cut inside its first inline image: `CLOUD`/`COBALT`/`ONYX` WebP payloads and the demo body never arrived. The component itself is complete |
| 2 | Visual fidelity vs untouched original | **Completed** | geometry + computed styles + rendered copy + injected stylesheet identical at 375 and 1280 → **4/4 checks, 0 differences**, both style tags 27 893 chars (`evidence/intake-sneaker-original-vs-adapted/`) |
| 2 | Oversized type, floating imagery, options, animations preserved | **Completed** | adaptation diff is exactly 2 lines (`"use client"` removed, named export added); float/tilt/sheen/loupe exercised in fixture mode |
| 3 | Hardcoded content separated from the visual block | **Completed** | `adapter.ts` (`toSneakerHero`, `SNEAKER_FIXTURE`); the honours the component's own defaults for its demo content only |
| 3 | Typed props (product, images, price, variants, options, availability, theme, callbacks) | **Completed** | 18 props extracted by the TypeScript compiler; 9 declarations (`SneakerProductHeroProps`, `SneakerVariant`, `SneakerSize`, `SneakerView`, `StockBySize`, …); `events` `onAddToCart`/`onLikeChange` |
| 4 | Typed adapter over Express/MySQL | **Completed** | `toSneakerHero(Product)` → `{ props, unsupported, notes }`; live route `/sneaker` |
| 4 | DB audit: variants / galleries / sizes / inventory | **Completed (all absent)** | `products` = id, name, description, category, price_cents, currency, image_url (+ created_at). No variant/gallery/size/stock/rating/review columns; `image_url` NULL in all 6 rows |
| 4 | No fabricated data; cart not claimed as backend | **Completed** | unsupported list rendered on the page; `sizes: []` → CTA correctly disabled; add-to-cart described as local-only, no cart table |
| 5 | Registry metadata, contract, recipe, hashes | **Completed** | `releases/block.sneaker-product-hero/1.0.0/` (intake.json, manifest.json, contract.json, hashes.json, README.md, integration.md, example.tsx) |
| 5 | Knowledge-graph records | **Completed** | `K-SNEAKER-BIND`, `K-SNEAKER-CONTRACT`; 31 records / 53 edges, audit PASS |
| 6 | Browser verification at 375 / 768 / 1280 | **Completed** | fixture **17/17**, live **19/19**, 3 screenshots each; reduced motion, console clean, no overflow |
| 7 | Versioning | **Completed** | first release `1.0.0`; no existing canonical changed, so no version bump; original kept inside the release |
| 7 | Promotion | **Completed** | `registry/active/block.sneaker-product-hero.json` (releaseSha `805d4f5a…`, report + screenshot hashes) |
| 8 | Registry retrieval discovers it | **Completed** | `registry.mjs retrieve` → `block.sneaker-product-hero` **44.95** (next: product-detail 10.31) |
| 8 | Pipeline reaches it without Qwen redesign | **Completed (plan mode)** | request “premium sneaker product page … colourways, size selection, real prices, add to cart” → capability `product-hero` → selected `block.sneaker-product-hero` **44.96**, 755-token source package exposing all 18 props + declarations; no generation run |
| 8 | Pipeline index row | **Completed after fix** | `registry.mjs seed` crashed on string `events` (NOT NULL `component_events.event`); seeder now normalises string/object events and derives payloads from prop types → 11 components, 311 edges, audit PASS |
| — | Mount inside a scaffolded generated project (`intake.py instance/brief`) | **Unverified** | not run this turn; the controller mount at `/sneaker` is the mount proof used |

No items are in the **failed** state. Two limitations are recorded above as *missing* (demo images) and
*unverified* (scaffold binding).

## What was already done vs this turn

Earlier work on this component: none — no file, registry row, release or page existed. The two chat
pastes (session transcript messages 697 and 1218) carry the component **byte-identically**; the
previous assumption that the component itself was truncated was wrong: only the *demo* is cut, inside
its inline image data. This turn recovered, preserved, adapted, bound, verified, registered and
promoted it.

## Adaptation (canonical ⇄ original)

```
--- original/sneaker-product-hero.tsx
+++ canonical/sneaker-product-hero.tsx
@@ -1,2 +0,0 @@
-"use client"
-
+export { SneakerProductHero }   # appended, so the contract tool can read a named export
```

Everything else — markup, injected `<style>`, GSAP timelines, CSS custom properties — is byte-identical.

## Backend audit

| component expects | `products` column | verdict |
| --- | --- | --- |
| `title`, `description` | `name`, `description` | real |
| `price`, `currency` | `price_cents`, `currency` | real (`price_cents/100`) |
| `variants[].src` | `image_url` | column exists, **NULL for every row** → bundled neutral asset |
| `variants[]` (colourways) | — | unsupported |
| `variants[].gallery` | — | unsupported |
| `sizes`, per-size `price`, `stock`, `soldOut` | — | unsupported |
| `rating`, `reviews` | — | unsupported (live page passes 0) |
| `onAddToCart` persistence | — | unsupported (no cart table) |

## Verification evidence

| evidence dir | mode | result |
| --- | --- | --- |
| `evidence/intake-sneaker-fixture/` | fixture (component's documented sample) | 17/17 — colourway swap, size re-pricing (`$240`→`$250`), sold-out size disabled, “Only 3 left in size 37”, gallery open/step/zoom/close, hold-to-loupe, like burst + pill + callback, add-to-cart `busy`→`done` + toast, callback payload, idle float, reduced motion |
| `evidence/intake-sneaker-live/` | live (`/sneaker`) | 19/19 — real name/price/category from `/api/products`, bundled silhouette, unsupported list, CTA disabled, NULL-image note, local-only cart note, loading/error+retry/empty |
| `evidence/intake-sneaker-original-vs-adapted/` | comparison | 4/4, 0 differences, 4 screenshots (`original-*` vs `adapted-*`) |

Screenshots (full page, 375/768/1280): `fixture-sneaker-product-hero-*.png`, `live-sneaker-product-hero-*.png`.

## Preview

```bash
bash scripts/preview-dashboard.sh     # builds, serves on :4470
```

- live hero — <http://127.0.0.1:4470/sneaker>
- sample content (interactions) — <http://127.0.0.1:4470/sneaker?mode=fixture>
- untouched original was only mounted temporarily for the comparison; that harness is deleted
  (`evidence/intake-sneaker-original-vs-adapted/HARNESS.md`)

## Limits

- Live copy shows a shoe-domain hero with a ceramics catalogue row, because that is the only table we
  have; the neutral bundled silhouette is a shoe shape. Purely cosmetic.
- The component carries its own `<style>` and reads only `--color-foreground`, `--color-background`,
  `--color-muted-foreground`.
- `variants` is required and models one shoe; it is not a listing component.

No model switch, no registry expansion beyond this one component, no backend rewrite, no push.
