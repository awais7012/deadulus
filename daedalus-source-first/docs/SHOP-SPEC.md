# SHOP SPEC — pre-registered acceptance (Stage 3a)

Written and committed **before** the pages exist and before any check is run. No model call, no network.

## Fixture (committed with this spec)

`foundation/web/src/lib/shop/fixture.ts` — 12 demonstration shirts, **labelled FIXTURE in the module**:
unique `id` separate from `name`, a category, price, one-line copy, sizes `S/M/L/XL` and **no stock field**.
Images were chosen by `scripts/lib/asset-search.mjs` (shirts category, 12 candidates, no repeats) and are
`shirts-01 … shirts-12`.

## Checks (Playwright, 1280 and 375 px)

| # | check | how | broken variant that must make it fail |
| --- | --- | --- | --- |
| 1 | navigation Home ↔ Shop ↔ Product | click each link, assert the URL and an `<h1>` change | remove one link from the navbar |
| 2 | add from the grid | click a card's ADD, assert cart count +1 and the line's id is the product id | card ADD calls a no-op handler |
| 3 | add from the product page | click the hero CTA, assert the cart line | hero callback not wired |
| 4 | badge updates | navbar count equals the sum of line quantities after both adds | badge reads a static 0 |
| 5 | category filter changes the grid | select a category, assert the card count drops and every visible card matches | filter ignored |
| 6 | search changes the grid | type a name fragment, assert the count drops, clear, assert it restores | search ignored |
| 7 | (h) every image loads on every page | for Home/Shop/Product: every `<img>` `naturalWidth > 0`, no failed request | remove the media copy |
| 8 | no console errors | collect console errors on each page | introduce a thrown error |
| 9 | no horizontal overflow | `scrollWidth <= innerWidth + 2` at 375 and 1280 on every page | fixed-width grid |

**Reporting rule:** each check is reported as pass / fail / **not measured**. A check whose broken variant has
not been shown to fail is reported as unproven, not as passing. No system-level claim from one run.

## Not in this stage

Cart page, `/admin/cart`, theme experiments beyond Stage 2B, and any model run. Routes must work under a page
base (served at `/pN/`): no root-absolute links, and a router base derived from the runtime base.
