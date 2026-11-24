# SHOP STAGE 2B — the dark warm surface now renders

Date 2026-11-24 · no model call, no network.

## Why `.shop-surface` did not win

Measured in Chromium on the rendered page (1280 and 375):

- the wrapper carried `className="shop-surface"` and **both** stylesheet rules matched
  (`.shop-surface { --color-background: … }` and the framed-image rule were present in
  `shopSurfaceRules`), yet the surface's computed background was the app's light value
  `rgb(235, 222, 216)`;
- so the CSS block was loaded and matched, but the **background did not win against the app's own
  background/utility painting**, and the component reads `var(--color-background)` from the nearest
  ancestor, which was still resolving to the light theme.

No `!important` was used. The deterministic fix is **inline custom properties and a gradient on the
wrapper itself** — highest precedence for that element, and inherited by the frozen component, which
still reads only `var(--color-*)`:

```
style={ "--color-background": "#2b211b", "--color-foreground": "#f3e9df",
         "--color-muted-foreground": "#d8c6b6",
         "--color-border": "color-mix(…)", 
         background: "radial-gradient(120% 90% at 50% 0%, #3d2c24 0%, #2b211b 60%, #241a14 100%)",
         color: "#f3e9df" }
```

**Colours are APPROXIMATIONS taken by eye from the 21st.dev preview**: edge `#2b211b`, lighter centre
glow `#3d2c24`. No dark template render was available to sample.

## Measured verification (single render)

| measure | 1280 | 375 |
| --- | --- | --- |
| surface `background-color` | `rgba(0, 0, 0, 0)` (transparent) | `rgba(0, 0, 0, 0)` |
| surface `background-image` | radial-gradient present | radial-gradient present |
| text colour | `rgb(243, 233, 223)` | `rgb(243, 233, 223)` |
| images / broken / failed | 6 / 0 / 0 | 6 / 0 / 0 |

**Contrast, measured properly against the gradient stops** (text `#f3e9df`):
edge `#2b211b` → **13.12:1**; glow `#3d2c24` → **11.07:1**. Both exceed 4.5:1 for body text and price
(the component paints both with `--color-foreground`).

Caveat on the first pass: the in-page script computed contrast against `rgba(0,0,0,0)` (the element's
background *colour* is transparent because the gradient paints it), which reported 17.53:1. The figures
above are the honest ones.

## What still differs from the template

1. **Cut-out**: ours is a framed photograph (labelled); the template's floating cut-out is impossible — the
   library has no transparent asset and none was faked.
2. **Reflection / colourway word**: component-internal; the word renders, the floor reflection belongs to the
   cut-out treatment.
3. **Background**: warm dark now renders, but the gradient is an approximation, not a sampled colour.
4. **Size chips / stock**: chips present from fixture sizes; the stock line stays hidden (no stock claimed).
5. **CTA**: ADD TO CART, wired to the demo cart (id `700` ≠ name).
