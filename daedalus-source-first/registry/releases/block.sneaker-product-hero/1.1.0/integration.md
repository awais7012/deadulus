# Integration recipe — `block.sneaker-product-hero`

## 1. Install the canonical instance

Copy `canonical/` to `foundation/web/src/components/blocks/sneaker-product-hero/` (or let
`scripts/intake.py instance` do it into an isolated project). Dependencies: `react`, `gsap`
(`^3.15.1`, already in the foundation lock).

## 2. Mount it

```tsx
import SneakerProductHero from "@/components/blocks/sneaker-product-hero/sneaker-product-hero";
import { toSneakerHeroFromCatalogue } from "@/components/blocks/sneaker-product-hero/adapter";

const binding = toSneakerHeroFromCatalogue(products, { onAddToCart });
if (binding.compatible) <SneakerProductHero {...binding.props} />;
else renderIncompatibleNotice(binding.reason);
```

The section is `100svh` by default and positions its own layers absolutely; do not wrap it in a width
or padding container — give it the full block width, as the controller page does.

## 2b. Respect the domain gate

`toSneakerHero`/`toSneakerHeroFromCatalogue` return a discriminated union. When `compatible === false`
the reason names the offending row and category: mount nothing and show the notice. Do not render the
hero with a non-apparel row.

## 3. Bind real data

`toSneakerHero()` is the only supported way to feed catalogue rows into the component. It returns
`{ props, unsupported, notes }`; render `unsupported`/`notes` near the section so the page never
implies data the schema does not hold. Never pass the component's default `sizes`/rating on a live
route — those are documented sample values (`SNEAKER_FIXTURE` exists only for the test harness).

## 4. Theme

The block reads `--color-foreground`, `--color-background` and `--color-muted-foreground`, plus
per-colourway CSS variables it sets itself. It carries no font dependency.

## 5. Verify

`python3 scripts/verify_sneaker.py --base-url <origin> --evidence <dir>` runs Chromium at 375, 768 and
1280 in two modes:

- `fixture` (`/sneaker?mode=fixture`) — colourway swap, size re-pricing with count-up, sold-out size,
  low-stock warning, gallery viewer open/zoom/step/close, hold-to-loupe, like burst + pill, add-to-cart
  busy→done + toast, `onAddToCart` payload, `onLikeChange`, reduced motion, console.
- `live` (`/sneaker`) — the real catalogue row, the explicit unsupported line, the disabled
  add-to-cart, loading/error/empty states.

Screenshots are written as `<mode>-sneaker-product-hero-<width>.png`; the report records the
`canonicalFiles` hashes so `scripts/intake.py review` can promote the release.

## 6. Promotion

`python3 scripts/intake.py release sneaker-product-hero` then
`python3 scripts/intake.py review sneaker-product-hero --version 1.0.0 --report <evidence>/report.json --scope presentation`.
