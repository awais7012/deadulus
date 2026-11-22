# Glassy Dashboard

A complete analytics workspace rendered as a full-page, spatial glass surface. Four views share one
shell: **Command Center** (revenue, automation activity, capacity, approvals, recent activity),
**Trends** (revenue vs operating costs, reporting snapshot), **Metrics** (orders, visitors, refunds,
revenue by device) and **Premium Operations** (a four-lane work board with an inspector dialog).

## Visual identity (preserved from the original)

- Layered glass: rails, stage and panels use a translucent surface plus inset light/shade edges.
- A fixed photographic backdrop, washed and dimmed, with the dashboard floating above it.
- A pill toolbar with a workspace mark, a prompt strip and round icon buttons; a floating dock marks
  the active view with a sliding pill indicator.
- Charts: stacked bars with a hatched “review” series, a revenue line with a hover readout and
  crosshair, and a donut with a draw mask.
- One palette per theme (light/dark), driven entirely by `--gd-*` custom properties.

## Props

| prop | type | default | meaning |
|---|---|---|---|
| `backgroundImage` | `string` | `/media/hero-dining.svg` | backdrop image behind the glass |
| `backgroundCredit` | `{ label, href }` | `undefined` | optional credit line for the backdrop |
| `workspaceName` | `string` | `"ATLAS"` | name in the toolbar and search dialog |
| `panelFrost` | `number` | `12` | backdrop blur radius for the main stage, 0–36 px |
| `initialTheme` | `"light" \| "dark"` | `"light"` | starting palette; the toolbar toggles it |

Exports: `GlassyDashboard` (named) and the default export; type `GlassyDashboardProps`.

## Behaviour and accessibility

- Views switch through the side dock, the bottom dock, the in-panel buttons and the search dialog;
  the hash is kept in sync and the back/forward buttons restore the view.
- The prompt strip, panels, bars, line reveal, donut and meters animate with GSAP on each view.
- Only the active view’s series are focusable; charts expose `aria-label`s and `aria-pressed` states;
  the work board and dialogs are keyboard operable, with focus moved into dialogs.
- `prefers-reduced-motion: reduce` collapses every animation/transition, and the GSAP timeline
  renders final values instead of animating.

## Limitations

- Sample data is embedded; there is no data prop. See `integration.md` for the documented boundary.
- Self-contained palette; it does not inherit the foundation’s `--color-*` tokens.
- Designed as a 100svh full-page surface with a fixed backdrop.

## Attribution / licence

Recovered from the user-supplied continuation bundle for local research. Component hash
`e961ffbe…`, paste hash `b5470076…`, both recorded in `intake.json`. The original remote background
photo and its Unsplash credit were replaced with the repository’s local `hero-dining.svg`.
