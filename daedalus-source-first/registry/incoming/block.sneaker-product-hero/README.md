# Sneaker Product Hero (`block.sneaker-product-hero` 1.0.0)

An oversized single-product hero for one shoe in several colourways: copy on the left, the shoe
floating and tilting over a glossy reflection in the middle, and a buy column on the right with
sizes, rating, price, colour swatches, add-to-cart and a like button.

**Provenance.** Supplied by the workspace owner as a chat paste of 21st.dev's *Sneaker Product Hero*.
The component source arrived byte-identical in two independent pastes (sha256
`937b3df1884289815a39c1f93f6e00788121cd1432c25164cfca726a6f95edd8`, 1029 lines) and is preserved
verbatim under `original/`. No license text was included in the paste, so `permittedUse` is
`local-research`. The supplied demo was **incomplete** — it is cut inside its first inline WebP
image, so the `CLOUD`/`COBALT`/`ONYX` photographs and the rest of the demo never arrived.

## Adaptation (canonical)

Exactly two lines differ from the supplied source:

1. the Next.js directive `"use client"` (and its following blank line) is removed;
2. `export { SneakerProductHero }` is appended so the intake contract tool can read a named export.

Everything else — the markup, the injected `<style>`, the GSAP timelines, the CSS custom properties —
is untouched. The 55 frozen `components/ui` primitives are not involved.

## Contract

`SneakerProductHero` (default export, also named):

| prop | type | notes |
| --- | --- | --- |
| `variants` | `SneakerVariant[]` | **required**; at least one. `{ name, swatch, tint?, src, gallery?, soldOut?, stock? }` |
| `defaultVariant` | `number` | index shown first |
| `eyebrow` / `title` / `description` | `string` | copy |
| `sizes` | `SneakerSize[]` | `{ label, soldOut?, price?, rating?, reviews?, stock? }` |
| `price`, `rating`, `reviews` | `number` | fallbacks used when a size omits them |
| `currency` | `string` | prefixed to the price |
| `lowStock` | `number` | at or below this, the stock line warns "Only N left" |
| `toast` | `string` | toast headline |
| `likeColor` | `string` | liked heart and burst colour |
| `onAddToCart` | `(info: { variant, size, price }) => void` | callback only |
| `onLikeChange` | `(liked: boolean) => void` | callback |
| `height` | `number \| string` | section height, default `100svh` |

Exported helpers and types: `StockBySize`, `SneakerView`, `SneakerVariant`, `SneakerSize`,
`SneakerProductHeroProps`, `focusPosition`, `sizeStats`, `availability`.

## Data binding

`adapter.ts` owns the translation from the real Express/MySQL catalogue:

- `toSneakerHero(product, options)` — one real row → one colourway (name from the row's category,
  `src` from `image_url` or a bundled neutral silhouette), real `title`/`description`/`price`/`currency`,
  an empty `sizes` list and zeroed rating/reviews.
- `SNEAKER_FIXTURE` — the component's own documented sample content, used **only** by the labelled
  verification harness.
- `SNEAKER_UNSUPPORTED` — `colourways`, `image-gallery`, `sizes`, `per-size-price`, `per-size-stock`,
  `inventory`, `ratings`, `reviews`, `cart-persistence`.

## Limits

`products` (id, name, description, category, price_cents, currency, image_url) has no variant,
gallery, size, stock, rating or review columns, and `image_url` is NULL for every seeded row. The live
page therefore shows one real colourway with a bundled silhouette, no sizes (the add-to-cart button
stays disabled), and zeroed rating/reviews; the page states all of this beneath the hero. `onAddToCart`
is a callback with no table behind it — nothing is persisted.
