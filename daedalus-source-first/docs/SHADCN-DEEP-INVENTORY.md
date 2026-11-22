# shadcn/ui v4 registry — deep inventory (read-only)

Upstream inspected: `https://github.com/shadcn-ui/ui` at `bfa64ff4d1cb7317d2403ecb176df6826d4caffc`
(2026-11-21T13:43:03Z), MIT. Read via the GitHub trees/contents API and
`apps/v4/registry/new-york-v4/blocks/_registry.ts`; nothing installed, nothing vendored, the 55 frozen
primitives untouched. The earlier dedupe pass is `docs/shadcn-v4-upstream-inventory.md`; this is the
deeper pass requested.

## 1. Actual registry contents (files excluding `_registry.ts`)

| area | count | notes |
|---|---|---|
| `ui/` | 61 | primitives; Daedalus ships 55 of them |
| `blocks/` | 27 | **multi-file page-level compositions** |
| `charts/` | 70 | area 10, bar 10, line 10, pie 11, radar 14, radial 6 (+ tooltip demos) |
| `examples/` | 239 | per-primitive demos |
| `hooks/` | 1 | `use-mobile` |

## 2. Blocks — real structure (from `_registry.ts`)

| block | description | files | npm deps | registry deps | categories |
|---|---|---|---|---|---|
| `dashboard-01` | dashboard with sidebar, charts, data table | **11** (page, data.json, app-sidebar, chart-area-interactive, data-table, nav-documents, nav-main, nav-secondary, nav-user, section-cards, site-header) | `@dnd-kit/core`, `@dnd-kit/modifiers`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `@tabler/icons-react`, `@tanstack/react-table`, `zod` | 18 (`sidebar`, `breadcrumb`, `separator`, `label`, `chart`, `card`, `select`, `tabs`, `table`, `toggle-group`, `badge`, `button`, `checkbox`, `dropdown-menu`, `drawer`, `input`, `avatar`, `sheet`, `sonner`) | dashboard |
| `sidebar-01` | sidebar grouped by section | 4 | — | 5 | sidebar, dashboard |
| `sidebar-02` | collapsible sections | 4 | — | 5 | sidebar, dashboard |
| `sidebar-03` | submenus | 2 | — | 2 | sidebar, dashboard |
| `sidebar-04` | floating sidebar with submenus | 2 | — | 3 | sidebar, dashboard |
| `sidebar-05` | collapsible submenus | 3 | — | 5 | sidebar, dashboard |
| `sidebar-06` | submenus as dropdowns | 4 | — | 5 | sidebar, dashboard |
| `sidebar-07` | collapses to icons | 6 | — | 6 | sidebar, dashboard |
| `sidebar-08` | inset with secondary nav | 6 | — | 6 | sidebar, dashboard |
| `sidebar-09` | collapsible nested | 3 | — | 8 | sidebar, dashboard |
| `sidebar-10` | sidebar in a popover | 8 | — | 6 | sidebar, dashboard |
| `sidebar-11` | collapsible file tree | 2 | — | 4 | sidebar, dashboard |
| `sidebar-12` | with a calendar | 5 | — | 7 | sidebar, dashboard |
| `sidebar-13` | sidebar in a dialog | 2 | — | 4 | sidebar, dashboard |
| `sidebar-14` | sidebar on the right | 2 | — | 2 | sidebar, dashboard |
| `sidebar-15` | left and right sidebar | 11 | — | 8 | sidebar, dashboard |
| `sidebar-16` | sticky site header | 8 | — | 8 | sidebar, dashboard |
| `login-01` | simple login form | 2 | — | 5 | authentication, login |
| `login-02` | two-column login with cover image | 2 | — | 4 | authentication, login |
| `login-03` | login with muted background | 2 | — | 5 | authentication, login |
| `login-04` | login with form and image | 2 | — | 5 | authentication, login |
| `login-05` | email-only login | 2 | — | 4 | authentication, login |
| `signup-01` | simple signup | 2 | — | 4 | authentication, signup |
| `signup-02` | two-column signup with cover image | 2 | — | 5 | authentication, signup |
| `signup-03` | signup with muted background | 2 | — | 5 | authentication, signup |
| `signup-04` | signup with form and image | 2 | — | 5 | authentication, signup |
| `signup-05` | signup with social providers | 2 | — | 3 | authentication, signup |

## 3. Deduplication

- **16 sidebars** are variants of six archetypes: simple grouped (01), collapsible (02/05), submenu
  dropdowns (03/06), collapsible-to-icons (07/08/09/16), floating/right/dual (04/10/14/15),
  dialog/popover (13/10), calendar/file-tree (12/11). Registering all 16 would be noise; **3
  archetypes** cover the composition space: `sidebar-07` (collapse-to-icons), `sidebar-14` (right),
  `sidebar-10` (popover).
- **5 login + 5 signup** collapse to three archetypes each: simple card (`login-01`/`signup-01`),
  two-column with cover image (`login-02`/`signup-02`), muted/social (`login-05`/`signup-05`).
- `dashboard-01` is the only dashboard and is genuinely distinct (sidebar + chart + data table +
  drag-and-drop rows).
- Charts (70) are single-file demo compositions over `recharts` (already pinned at 2.15.4 in
  Daedalus); they are not 70 capabilities — they are 6 chart families × options.

## 4. Daedalus vs upstream — what we have, what we ignore

**We have (as primitives):** all of the upstream `ui/` set except `attachment`, `bubble`, `combobox`,
`marker`, `message`, `message-scroller`; including `sidebar`, `chart`, `table`, `field`,
`input-group`, `empty`, `item`, `navigation-menu`, `pagination`. So the *atoms* for sidebars,
dashboards, auth pages and tables are already installed and frozen.

**We ignore (as compositions):** every one of the 27 blocks. Concretely:

| available capability | current state | why it matters |
|---|---|---|
| `dashboard-01` app shell (sidebar + charts + table) | absent | we re-invented a nav in the model's TSX; upstream has a coherent shell |
| sidebar archetypes (`sidebar-07`, `-10`, `-14`) | absent | no application frame |
| `login-02` / `signup-02` two-column auth with cover image | absent (we have a bare login page) | premium auth layouts |
| data-table block (tanstack table, sorting, drag) | absent | admin/data surfaces |
| chart compositions (area/bar/line/pie/radar/radial) | absent as sections; `analytics-metrics` widget only | dashboards need these |
| `field`-based form patterns (`form-*`, `field-*` examples) | absent as sections | advanced forms |

**Why this is not a call to bulk-import:** every upstream block is a `registry:block` with
`registryDependencies` that would install upstream copies of primitives we deliberately froze
(`sidebar`, `chart`, `button`, …). Importing a block verbatim would either overwrite protected files or
fork the primitive layer. The correct path is the Phase 3 section pipeline: adapt a block's layout into
`src/sections/<slug>/` using **our** primitives and tokens, preserving proportions/hierarchy, with
provenance recorded. Recommended first adaptations (4, not 27): `dashboard-01`, `sidebar-07`,
`login-02`, `signup-02`.

## 5. Source availability

Blocks are published as `registry:block` with an explicit `files[]` list (page + components + data),
`dependencies[]`, `registryDependencies[]` and `categories[]` — i.e. enough metadata to resolve and
install them deterministically. Licence MIT; keep the notice on adaptation. No source was fetched into
the repository in this audit.
