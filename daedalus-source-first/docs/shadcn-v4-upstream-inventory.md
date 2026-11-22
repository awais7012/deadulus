# Upstream candidate inventory — shadcn/ui v4 registry

Source-first inspection of the official shadcn/ui repository as an additional upstream for
Daedalus. **Nothing here is installed or vendored** — this is a deduplicated candidate list,
produced without touching the frozen primitives or the active intake.

## Provenance

| field | value |
|---|---|
| repository | https://github.com/shadcn-ui/ui |
| commit (main, inspected) | `bfa64ff4d1cb7317d2403ecb176df6826d4caffc` |
| commit date | 2026-11-21T13:43:03Z |
| license | MIT (keep the copyright notice on any adaptation) |
| method | GitHub trees API (`apps/v4/registry/new-york-v4/**`), read-only |
| not done | no clone, no install, no overwrite of the 55 protected primitives |

## Registry layout (files, excluding `_registry.ts`)

| area | count | role |
|---|---|---|
| `ui/` | 61 | individual shadcn primitives |
| `blocks/` | 27 | complete application layouts |
| `charts/` | 70 | recharts chart examples |
| `examples/` | 239 | per-primitive demos |
| `hooks/` | 1 | `use-mobile` |

## A. `ui/` primitives — dedupe against the foundation

Our foundation already ships 55 primitives under `src/components/ui/**` (frozen, hash-protected).
The v4 set overlaps almost entirely. **Duplicates: skipped** (do not re-import).

Missing from ours (6): `attachment`, `bubble`, `combobox`, `marker`, `message`, `message-scroller`

> Adding any of these would change the frozen primitive inventory and must be an explicit decision,
> not a side effect of intake. Prefer composing them as blocks first.

## B. `blocks/` — complete layouts (high priority: dashboards, auth, sidebars)

- `dashboard-01` — analytics dashboard shell (cards, chart, table)
- `login-01` … `login-05` — authentication layouts (5 variants)
- `signup-01` … `signup-05` — registration layouts (5 variants)
- `sidebar-01` … `sidebar-16` — sidebar application shells (16 variants)

None of these layouts exist in our foundation today (no shell, sidebar frame or auth pages).

## C. `charts/` — data visualisation

70 chart examples. We already ship the `chart` primitive and two chart-bearing blocks
(`analytics-metrics`, plus the queued `analytics-bento`). The v4 examples depend on `recharts`,
which the foundation already pins to 2.15.4. Treat these as compositions to re-derive, not imports.

- `area`: 10 examples
- `bar`: 10 examples
- `line`: 10 examples
- `pie`: 11 examples
- `radar`: 14 examples
- `radial`: 6 examples

## D. `examples/` — feature areas not yet covered

- **breadcrumb** (6): breadcrumb-demo, breadcrumb-dropdown, breadcrumb-ellipsis, breadcrumb-link, breadcrumb-responsive, breadcrumb-separator
- **carousel** (6): carousel-api, carousel-demo, carousel-orientation, carousel-plugin, carousel-size, carousel-spacing
- **combobox** (4): combobox-demo, combobox-dropdown-menu, combobox-popover, combobox-responsive
- **command** (2): command-demo, command-dialog
- **dialog** (2): dialog-close-button, dialog-demo
- **drawer** (2): drawer-demo, drawer-dialog
- **empty** (7): empty-avatar-group, empty-avatar, empty-background, empty-demo, empty-icon, empty-input-group, empty-outline
- **field** (12): field-checkbox, field-choice-card, field-demo, field-fieldset, field-group, field-input, field-radio, field-responsive, …
- **form** (30): form-formisch-array, form-formisch-checkbox, form-formisch-complex, form-formisch-demo, form-formisch-input, form-formisch-radiogroup, form-formisch-select, form-formisch-switch, …
- **item** (10): item-avatar, item-demo, item-dropdown, item-group, item-header, item-icon, item-image, item-link, …
- **menubar** (1): menubar-demo
- **pagination** (1): pagination-demo
- **resizable** (4): resizable-demo-with-handle, resizable-demo, resizable-handle, resizable-vertical
- **sheet** (2): sheet-demo, sheet-side
- **sonner** (2): sonner-demo, sonner-types
- **table** (1): table-demo
- **tabs** (1): tabs-demo

Most `examples/` are thin demos of primitives we already have. The ones worth extracting are
advanced forms (`form-*`, `combobox-*`, `field-*`), card/empty/item composition (`empty-*`,
`item-*`) and complex navigation (`breadcrumb-responsive`, and the `navigation-menu` primitive).

## E. Recommended first candidates (deduplicated, prioritised)

1. `dashboard-01` — dashboard shell (compose from our cards + chart + table; no new primitive).
2. `sidebar-*` — pick 1–2 shells for a dashboard frame (uses our existing `sidebar` primitive).
3. `login-0x` / `signup-0x` — auth layouts (uses our `field`, `input`, `button`, `card`).
4. Advanced-form patterns (`form-*`, `combobox-*`, `field-*`) as recipe docs, not imports.
5. Only then reconsider the 6 missing primitives, as a deliberate freeze revision.

## Constraints recorded

- Do not overwrite or regenerate the 55 protected `ui/**` files (hash-checked).
- Do not bulk-import; each candidate enters through the normal intake pipeline and only becomes
  active after its checks pass.
- Preserve MIT attribution and the upstream commit above on any adapted file.
