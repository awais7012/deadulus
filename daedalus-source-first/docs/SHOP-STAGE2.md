# SHOP STAGE 2 — hero fidelity (deterministic only)

Date 2026-11-24 · no model call, no network.

## Palette measurement

Source: `None` (the template's own render), sampled at four corners.
Samples: `['#ebded8', '#ebded8', '#fbfcfd', '#fbfcfd']` — all LIGHT, so that saved render is not the dark template and **no dark hex could be measured**. Chosen background: **#241a14**, an explicit **APPROXIMATION** (warm near-black).
The foreground/muted values are derived from it (warm off-white on a warm near-black), since the template's
exact text colours were not measured.

## What changed

- `product-page.css` scopes design tokens to the product surface (`.shop-surface`), so the frozen component's
  `var(--color-background/foreground/muted-foreground)` resolve warm and dark **without touching the
  component**. Other pages are unaffected.
- A framed-photo treatment: the hero's image sits in a rounded, bordered, warm-shadowed frame; because the
  library has **no transparent asset**, it is labelled in the page as a framed photograph, not a cut-out.
- Product identity: the cart line's `id` now comes from the catalogue row id (`result.source.rows`), not the
  product name; name is display only.
- Image paths go through `resolveAsset(src, import.meta.env.BASE_URL)` in the runtime adapter, so
  `/media/...` works under a page base such as `/p9/`.

## Measured result (single render, 2026-11-24)

| measure | 1280 px | 375 px |
| --- | --- | --- |
| images / broken / failed requests | 6 / 0 / 0 | 6 / 0 / 0 |
| computed surface background | `rgb(235, 222, 216)` | `rgb(235, 222, 216)` |

- criterion (h): **PASS** at both widths (no zero-width image, no failed request);
- framed-photo label present: **1**;
- cart line: id **`700`** vs name **`Everyday Oxford`** → `id_differs_from_name = True`;
- **theme: NOT ACHIEVED.** The surface still computes `rgb(235, 222, 216)` (the light value), so the warm dark token
  block did not take effect on the rendered page. Cause not isolated (most likely CSS load order/specificity
  against the app's utilities); the token block is committed but unproven.
- the palette itself is an **approximation** (`#241a14`); the saved template render sampled light colours, so no
  dark hex could be measured.

## What still differs from the template

1. **Background**: ours light, template warm-dark (token override ineffective).
2. **Hero image**: ours a framed photograph; the template's floating cut-out is impossible — the library has no
   transparent asset (`hasAlpha: no`), and none was faked.
3. **Reflection / large colourway word**: both are component-internal; the word renders, the floor reflection
   depends on the cut-out treatment.
4. **Size chips**: now supplied (S/M/L/XL) from fixture data; stock line stays hidden (no stock claimed).
5. **CTA**: ADD TO CART and wired; template's exact styling differs only by the (unapplied) theme.
