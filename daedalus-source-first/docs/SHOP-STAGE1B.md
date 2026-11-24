# SHOP STAGE 1B — why the CTA read SOLD OUT, and the honest fix

Date 2026-11-24 · no model call, no network.

## The frozen hero's availability rule (read, not guessed)

`foundation/web/src/components/blocks/sneaker-product-hero/sneaker-product-hero.tsx`:

```ts
// :137-145
export function availability(size, variant) {
  if (!size) return { soldOut: true, stock: 0 }          // ← no size at all ⇒ SOLD OUT
  const stock = variant?.stock?.[size.label] ?? size.stock
  const soldOut = !!size.soldOut || !!variant?.soldOut?.includes(size.label) || stock === 0
  return { soldOut, stock: soldOut ? 0 : stock }
}
```

and the label it drives:

```tsx
// :919
<span className="snp-cta-idle">{here.soldOut ? "SOLD OUT" : "ADD TO CART"}</span>
```

**Consequences, both important:**

1. `sizes: []` ⇒ the active size is `undefined` ⇒ `soldOut: true` ⇒ the CTA reads **SOLD OUT**. That is exactly
   what the fixture page showed; it was never a cart defect.
2. `stock === undefined` is **not** `stock === 0`, so providing sizes with **no** stock yields
   `soldOut: false` ⇒ **ADD TO CART**, and the component has no stock number to claim. No invented stock is
   needed, and none was added in copy.

## What was changed (deterministic only)

- runtime adapter: `sizes` now come from the bound row when present (`primary.sizes ?? []`), so data can reach
  the component; the frozen component is untouched.
- filler: size slots accept either a string or a size object and pass objects through unchanged (so optional
  `price`/`rating`/`reviews`/`stock` survive), instead of collapsing everything to `{ label }`.
- slot schema: declares the allowed size fields.
- fixture rows in the browser proof: `S, M, L, XL` with **no stock**, labelled fixture data.
- test 11 fails on the old filler (which dropped object fields) and passes now.

Stock remains unclaimed: the page's stock line is hidden by the controller stylesheet, and `availability`
receives no stock value.
