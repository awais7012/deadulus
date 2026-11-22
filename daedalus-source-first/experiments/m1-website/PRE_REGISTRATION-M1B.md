# M1b — controller-surface fix after the M1 failure (frozen before inference)

M1 (arm m1a) failed and is reported separately: the model's two errors were `site.name`
(no such binding) and `showMobileMenu`/`setShowMobileMenu` (it cannot declare local state because it
authors JSX children only), and its repair output was byte-identical, so it never compiled.

M1b changes **only the controller-owned typed surface**, which directive #3 assigns to the
controller ("do not ask Qwen to invent ... API contracts or component prop types"). Nothing about the
user request, the model, the options, the required component bindings, the evaluation criteria or the
provenance rules changes.

## Frozen differences from M1 (exhaustive)

| # | change | reason |
|---|---|---|
| 1 | `RestaurantSite` gains `name: string` (value `"Ember & Oak"`) and the contract lists it | the model invented `site.name`; identity is controller-owned data |
| 2 | `RestaurantSite` gains `menuOpen: boolean` and `toggleMenu: () => void`, and the contract tells the model to use them instead of declaring its own state | the model authors JSX children only and cannot declare `useState` |
| 3 | `useState` is no longer advertised (the `react` import is removed) | it advertised a symbol the model had no way to use |

Nothing else: same request, same `qwen2.5-coder:7b` digest, same options, same required bindings
(`SushiConveyorMenu`, `ProductDetail`, `MagneticButton`), same 12-point acceptance, at most 2 repairs.

## Running it

```
cd foundation/api && node --env-file=../../.env scripts/gate-m1.mjs --arm m1b --output m1b-site
```

Evidence in `evidence/m1-website/m1b-site/`; report in `docs/M1-WEBSITE-REPORT.md`.
