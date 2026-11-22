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

## Data contract (v1.1.0)

`GlassyDashboard` accepts an optional `data?: DashboardData`. Without it the original sample
workspace renders unchanged. With it, every displayed value comes from the payload.

```ts
type DashboardMetric = { value: number; label?: string; format?: "number"|"usd"|"compact"|"percent";
                         delta?: string; detail?: string; supported?: boolean };
type DashboardPoint = { label: string; value: number };
type DashboardPeriod = {
  label: string; seriesLabel?: string;
  metrics: Partial<Record<"revenue"|"orders"|"visitors"|"refunds"|"automation"|"subscribers"|"churn"|"openTickets", DashboardMetric>>;
  series?: DashboardPoint[]; comparison?: DashboardPoint[]; desktop?: number[]; devices?: number[];
  streams?: { label: string; value: number }[];
  automation?: { label: string; complete: number; review: number }[];
  activity?: { id: string; event: string; source: string; status: string; time: string }[];
};
type DashboardData = { periods: DashboardPeriod[]; defaultPeriod?: string; work?: WorkItem[];
  operations?: { revenueAtWork?: DashboardMetric; capacity?: { used: number; limit: number } };
  titles?: Partial<Record<"balance"|"automationPanel"|"trendPanel"|"metricsPanel"|"devicePanel"|"activityPanel"|"workPanel"|"snapshot", string>>;
  unsupported?: string[] };
```

Explicit unavailable states: a metric with `supported: false` (or absent) renders `—` and
“not available in this source”; a series with fewer than two points, a missing comparison series, a
missing device mix or an empty work board each render their own message. CSV exports the values on
screen (no scaling) in data mode; the sample workspace keeps its historical `$k` scaling.

Reference mapping (`/analytics`, controller-owned): `/api/metrics` + `/api/products` + `/api/records`
→ “Catalogue value”, “Products”, “Categories”, records-by-category series and a recent-records table.
Orders, visitors, refunds, automation, subscribers, churn, tickets, device mix, revenue history,
automation capacity and the work board are declared **unsupported** — the schema has no such data.
