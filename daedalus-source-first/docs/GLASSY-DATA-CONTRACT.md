# Glassy Dashboard — data-driven reusability (v1.1.0)

`block.glassy-dashboard 1.0.0` is untouched. `1.1.0` adds a typed data contract; the default render
(no data prop) is unchanged, and the live mapping uses only real Express/MySQL data.

## 1. Data-source audit (before the change)

| value | source in v1.0.0 | kind |
|---|---|---|
| `analytics` (3 periods: revenue/orders/visitors/refunds/automation/subscribers, change strings, `axis/collected/costs/desktop/devices`) | module constant | simulated |
| `automationActivity` (7 days × complete/review) | module constant | simulated |
| `initialWork` (8 work items), `recentActivity` (5 rows) | module constants | simulated |
| capacity `1284 / 2200`, churn `4.2` / `+0.6%`, open tickets `12` / `9 resolved today`, “Revenue at work” `126100`, deltas `+9.6%`, `+124`, streams “Subscriptions/Services/Add-ons” | literals in view code | simulated |
| panel titles, KPI labels, work-lane names, view descriptions/prompts | literals | design copy |
| `backgroundImage/backgroundCredit/workspaceName/panelFrost/initialTheme` | props | genuine |
| any API-backed value | **none** | — |

Backend reality: `records` (title/description/category/revision/created_at/updated_at),
`products` (price_cents/category), `messages`, and `/api/metrics` (records, categories, products,
category series). **No revenue, orders, visitors, refunds, subscribers, churn, tickets, devices,
automation runs or monetary history exist.**

## 2. The contract (v1.1.0)

```ts
type DashboardMetric = { value: number; label?: string; format?: "number"|"usd"|"compact"|"percent";
                         delta?: string; detail?: string; supported?: boolean };
type DashboardPoint = { label: string; value: number };
type DashboardPeriod = { label: string; seriesLabel?: string;
  metrics: Partial<Record<"revenue"|"orders"|"visitors"|"refunds"|"automation"|"subscribers"|"churn"|"openTickets", DashboardMetric>>;
  series?: DashboardPoint[]; comparison?: DashboardPoint[]; desktop?: number[]; devices?: number[];
  streams?; automation?; activity? };
type DashboardData = { periods: DashboardPeriod[]; defaultPeriod?; work?; operations?; titles?; unsupported?: string[] };
```

`GlassyDashboard({ data })` → `const source = data ?? SAMPLE_DATA`; the sample is expressed *as data*,
so the original rendering path is identical. Metrics that are absent or `supported: false` render
`—` with “not available in this source”. Fewer than two series points, a missing comparison series, a
missing device mix or an empty work board each render an explicit empty state. CSV in data mode exports
exactly the displayed values (no scaling); the sample keeps its historical `$k` scaling.

## 3. Live connection (/analytics)

Controller-owned: `src/lib/dashboard-data.ts` (typed adapter, no `any`) + `src/pages/Analytics.tsx`
(loading / empty / error / retry). Sources: `/api/metrics`, `/api/products`, `/api/records`.

| card | value | status |
|---|---|---|
| Catalogue value (balance) | Σ `price_cents` of 6 products = `$301` | **real** |
| Products | 6 | **real** |
| Categories | 3 | **real** |
| Records by category (series) | Commissions 1, Research 1, Workshop 1 | **real** |
| Recent records (table) | 3 records with title/category/time | **real** |
| Refunds, orders, visitors, automation, subscribers, churn, open tickets, device mix, revenue history, automation capacity, work board | — | **declared unsupported** |

Loading is an explicit skeleton view; error shows an alert + Retry that recovers; an empty records
table shows its own state. No fabricated numbers anywhere.

## 4. Verification

- **Sample path (fidelity):** 11/11 Chromium requirements before and after the change;
  `evidence/intake-v7-glassy-1.1-sample2/live-glassy-dashboard-{375,768,1280}.png`.
- **Live path:** 17/17 — real catalogue value, real product/category counts, four explicit `—` cards,
  records-by-category line chart, snapshot, device panel unavailable message, operations board
  unavailable message, CSV byte-checked against the API series, no overflow at 375/768/1280, reduced
  motion (`1e-05s`, views switch), loading/error+retry/empty, no console errors.
  `evidence/intake-v7-glassy-live/live-glassy-data-{375,768,1280}.png` +
  `live-glassy-data-report.json`.
- One full-page frame caught the count-up animation mid-flight; a settled capture
  (`evidence/intake-v7-glassy-live/balance-settled.png`) shows `$301` cleanly.

## 5. Registry state

- `registry/active/block.glassy-dashboard.json` → **1.1.0** (scope `presentation`); `1.0.0` remains on
  disk unchanged and verifies independently.
- Contract now exposes `data?: DashboardData` and the nested declarations (11 → see `contract.json`).
- Retrieval index re-seeded: **10 components / 276 edges, audit PASS**. Knowledge: **29 records / 47
  edges** (`K-DASH-DATA`, `K-SOURCE-ARTIFACT`).

## 6. Pipeline test (no generation)

```
node --env-file=../../.env scripts/pipeline.mjs --mode plan --out glassy-data-plan3 \
  --request "Build an analytics dashboard for the studio records with real MySQL data, category breakdowns and CSV export."
```

Trace `evidence/pipeline-traces/pipeline-plan-build-an-analytics-dashboard-for-the-stu-2026-11-22T20-46-10-930Z/`
(timeline.html + events.jsonl):

- classifier: `appType: dashboard`; capabilities `nav, hero, dashboard, footer`;
- retrieval: `dashboard → block.glassy-dashboard` score **47.81**, nav/hero/footer `NO_MATCH`;
- source package: **899 tokens**, exposing `data?: DashboardData`, the `DashboardPeriod` body, the
  `DashboardMetricKey` union, `series`/`comparison`/`supported` — the example was omitted by the
  budget and recorded as such.

This proves the connected pipeline retrieves the dashboard and hands its real data contract to Qwen;
it is **not** a website-generation success claim.

## 7. Remaining limits

- View descriptions/prompts are still sample copy (titles and metric labels are configurable).
- The category series is plotted on the line chart (counts, not a time axis); there is no historical
  time series in the schema, so it is presented as categories, not dates.
- Device mix, automation, capacity and the work board remain unsupported until the schema grows.

No website experiment was run; no model change; the 55 frozen primitives are untouched; nothing pushed.
