# Integration recipe — Glassy Dashboard

Full-page surface; mount it at a route rather than inside a narrow content column.

```tsx
import { GlassyDashboard } from "@/components/blocks/glassy-dashboard/glassy-dashboard";

<Route path="/analytics" element={<GlassyDashboard workspaceName="ATLAS" panelFrost={12} initialTheme="light" />} />
```

In this repository it is mounted full-bleed at `/glassy` (`src/App.tsx`).

## Placement

- Give it a full-width, `min-height: 100svh` region. The block sets its own `min-block-size`, but the
  parent must not cap its width (a `max-w-*` column shrinks the dashboard and triggers its narrower
  layouts).
- Its backdrop is `position: fixed` inside `.gd-app` (which has `isolation: isolate`), so it stays
  contained; do not put the block inside another transformed/`contain: paint` ancestor.
- One instance per page: view state and the hash belong to the block.

## Data boundary (documented, not a slot)

The block ships sample data as module constants: `analytics` (per period), `automationActivity`,
`initialWork` and `recentActivity`. To bind real data you must edit those constants in a
project-specific instance (the controller copies this block into the target project first). There is no
`data` prop; do not pretend otherwise. If live data is required, use the copy as the instance and keep
the canonical release untouched.

## Backend

No API calls. If you wire the sample constants to Express/MySQL, keep the shapes identical
(`revenue/orders/visitors/refunds/automation/subscribers`, `axis/collected/costs/desktop/devices`,
work items with `id/name/description/tool/owner/status/timestamp`) so the charts and board keep
working.

CSV export writes a Blob locally (`saveCsv`), naming the active period; it is not a server export.

## Theme

- The block owns its palette (`--gd-*` for light and `[data-theme="dark"]`); pass `initialTheme` and
  let its toolbar toggle it. It does not read `--color-*`.
- `panelFrost` (0–36) controls the stage blur.
- `backgroundImage` accepts any image URL; the canonical release defaults to the local
  `/media/hero-dining.svg` so no external asset is required. Pass `backgroundCredit` if you supply
  your own image and need attribution.

## Reduced motion

- With `prefers-reduced-motion: reduce` all CSS animations/transitions collapse and the GSAP timeline
  sets final values; the dock indicator and charts still appear in their end states.
