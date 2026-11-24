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
