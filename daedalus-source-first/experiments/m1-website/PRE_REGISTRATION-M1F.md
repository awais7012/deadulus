# M1f — text-legibility rule (frozen before inference)

M1e (design rules + static checks) reached **13/14** requirements on attempt-02: the palette, footer,
mobile navigation and hero were all fixed, and `tsc` + the production build passed. Probing the DOM
showed the one remaining defect is exact and model-authored:

- the NAV brand was rendered as an **`<h1>` with `text-primary-foreground`** (near-white) on the
  light nav background → the restaurant name was **invisible** (contrast 1.03), and the page had two
  `<h1>`s. The hero itself (white on `bg-primary`) was fine.

M1f adds one legibility rule and its static check. Nothing else changes.

## Frozen differences from M1e (exhaustive)

| # | change | reason |
|---|---|---|
| 1 | Contract rule 7: text must be legible on its own surface; `text-primary-foreground` only inside a `bg-primary` element | the invisible nav brand |
| 2 | Contract rule 8: the nav brand is a `<span>`/`<div>` with `text-foreground`; exactly one `<h1>` on the page, in the hero | two `<h1>`s, brand mis-semantics |
| 3 | `designViolationsF()`: rejects `text-primary-foreground` in a slot without `bg-primary`, and `<h1>` in NAV | make the rule enforceable before compiling |
| 4 | `verify_site.py`: the hero-contrast check is scoped to `section[data-slot=hero] h1` (it had measured the nav `<h1>`), and a new **navContrast** requirement checks every text-bearing header element (ratio ≥ 3.0) | measure the right element and catch invisible header text |

Unchanged: user request, model (`qwen2.5-coder:7b`, digest `dae161e2…`), options (attempt 1
`temperature 0, seed 1`; repairs `temperature 0.4, seed 1+call`), `num_ctx 6144`, `num_predict 4096`,
the five labelled slots and structural mounts, ≤2 repairs, the provenance rules.

## Running it

```
cd foundation/api && node --env-file=../../.env scripts/gate-m1c.mjs --output m1f-site --port 4407
```

Evidence in `evidence/m1-website/m1f-site/`; report in `docs/M1-WEBSITE-REPORT.md`.
