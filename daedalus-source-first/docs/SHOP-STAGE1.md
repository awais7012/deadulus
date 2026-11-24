# SHOP STAGE 1 — the cart primitive and a wired ADD TO CART

Date 2026-11-24 · no model call, no network.

## What exists now

- `foundation/web/src/lib/cart-core.ts` — pure cart logic (add, merge same product+size, remove, setQuantity,
  clear, count/total), namespaced **versioned** key `daedalus.shirt-shop.cart.v1`, tolerant of corrupt or
  denied localStorage.
- `foundation/web/src/lib/cart.tsx` — `CartProvider` + `useCart()` (throws a clear error outside the
  provider) + `createCartApi()` for tests; provider mounted once in `src/main.tsx`.
- `foundation/web/src/pages/GeneratedProduct.tsx` — the hero's `onAddToCart` now calls `cart.add(...)`;
  footer copy changed to "Demo cart: items are kept in this browser only. No payment is processed."
- `foundation/web/src/components/generated/product-page.css` — the CTA is **no longer hidden or relabelled**
  (the "UNAVAILABLE" rule is gone); the unsupported stock line stays hidden; a ≥12px CTA floor is kept.
- `registry/slots/block.sneaker-product-hero.json` — `sizes` is a **content slot**; the filler maps supplied
  sizes to `props.sizes` and passes none when absent (no claim).
- Tests: `src/lib/cart.test.ts` (7) + slot test 10 (sizes) + the existing page-surface tests.

## Not added to the 55-primitive manifest

The cart lives under `src/lib/` with its hash recorded here, **not** in `components/ui/`, because adding it to
`PROTECTED-FILES.json` would edit a frozen guard. Hash of `cart-core.ts` is recorded in `docs/SHOP-REPORT.md`.

## Deviation stated

Vitest runs in the Node environment here: **jsdom is not installed** and installing it needs the npm registry,
which is outside the allowed network. The cart tests therefore exercise the store and the API over a mock
`Storage` (including a simulated reload and thrown storage), not a rendered React tree. The provider itself is
covered only by `tsc` and by the source-level page test.

---

## PART A — proof (2026-11-24, later)

### Rendered tests (jsdom + testing-library)

Installed **dev-only** from the npm registry: `jsdom@^29.1.1`, `@testing-library/react@^16.3.3`,
`@testing-library/dom@^10.4.2` (49 packages, 21 s). No other host was contacted.

`src/lib/cart-provider.test.tsx` renders `CartProvider`/`useCart` in jsdom: add from a click, remove from a
click, persistence across an unmount/remount, and the error when the hook is used outside the provider.
**4/4 pass; full web suite 31/31.** Two of these initially failed because React Testing Library does not
auto-clean when vitest globals are off (duplicate buttons); fixed with `afterEach(cleanup)`.

### Failing-first proofs (each shown failing, then restored)

| break | test that failed |
| --- | --- |
| `saveCart` made a no-op | `cart.test.ts › persists across a simulated reload` and `cart-provider › persists across a remount` |
| `addItem` merge dropped (`const index = -1`) | `cart.test.ts › merges the same product and size…` |
| filler's `sizes` mapping reverted to `[]` | `slot-fill.test.mjs › 10. sizes are a slot…` |

Each was restored and the suite returned green (slot tests 10/10, web 31/31, `tsc` exit 0).

### Browser proof — **FAILED, with the cause identified**

`tests/shop-cart-browser.py` builds one fixture product page, serves it locally and clicks the CTA. It
failed: **`no ADD TO CART button on the rendered page`** — cart stayed `[]`, nothing persisted.

Diagnosis (rendered DOM, no model): the page shows the hero and its buttons are
`… 'SOLD OUT\nADDED', 'Save to favourites'`. With `sizes: []` and no stock field in the data, the frozen
component derives an unavailable state and labels its CTA **SOLD OUT**. "ADD TO CART" therefore cannot
appear, and the click cannot be tested end-to-end until the page supplies `sizes` **and** stock data.

That is a data-contract consequence of the honesty rule (we must not claim stock the catalogue does not
have), not a cart defect — the cart is proven by the rendered tests. Supplying demo sizes+stock is a **fixture**
decision that belongs with Stage 2/3, and the filler currently maps sizes to `{label}` only.

**Part A therefore: unit-level PASS; end-to-end click proof BLOCKED on missing sizes/stock data.**
