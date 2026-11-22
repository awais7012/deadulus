# Generated dashboard — end-to-end composition result

**Outcome: the connected pipeline independently retrieved, selected and mounted the verified
full-screen `block.glassy-dashboard 1.1.0`, bound real MySQL data, and passed functional + fidelity
verification (19/19, geometry delta 0).** Qwen authored only the permitted presentation module; it did
not recreate the dashboard.

## 1. Composition-role contract

The previous dashboard plan asked for `nav/hero/footer` — the exact defect called out. It is fixed
generically, not for Glassy:

- `registry/composition-roles.json` declares, for **every** active component:
  `application-shell | page-section | widget | feature`, plus `fillsViewport`.
- `foundation/api/scripts/composition-roles.mjs` validates the file and **fails if any active release
  has no role** (no silent defaults); `resolveChrome()` lets any selected `application-shell` satisfy
  page chrome.
- `pipeline.mjs` consumes the registry file. There is **no component id in pipeline code**.
- The dashboard domain now requires exactly `dashboard`; the run records
  `suppressedChrome: ["nav","hero","footer"]` because the shell supplies the frame.

## 2. The run

Request: *“Build an analytics dashboard for the studio records with real MySQL data, category
breakdowns and CSV export.”*

Trace: `evidence/pipeline-traces/pipeline-generate-build-an-analytics-dashboard-for-the-stu-2026-11-22T20-53-08-865Z/`
(`timeline.html`, `events.jsonl`, artifacts).

| stage | result |
|---|---|
| plan | `appType: dashboard`, capabilities `["dashboard"]`; the bounded Qwen plan call was schema-invalid again → deterministic baseline, labelled `sources: deterministic` |
| retrieval | `dashboard → block.glassy-dashboard` **47.81**, all other candidates rejected/absent |
| roles | `application-shell`, `fillsViewport: true`, chrome suppressed |
| packages | `block.glassy-dashboard@1.1.0`, **899 tokens**, exposes `data?: DashboardData` + `DashboardPeriod`/`DashboardMetric`; the example was omitted by the budget (recorded) |
| knowledge | consulted (three topics) and logged |
| inference | 4 model spans: 1 planner + 3 dashboard-authoring calls, **378 output tokens** total |

## 3. Who wrote what

**Controller (not model):** the page shell (`src/pages/GeneratedDashboard.tsx`), the route
`/generated-dashboard`, the data hook (`use-dashboard-source.ts`), the adapter
(`dashboard-data.ts`), loading/error/empty/retry, and the direct mount of the canonical component
(no width wrapper).

**Qwen (attempt-01, `3d2d3c10…`):** exactly the bounded presentation module —
`workspaceName: "Studio Records"`, eight panel titles (`Catalogue Value`, `Category Breakdowns`,
`Trend Analysis`, `Key Metrics`, `Device Usage`, `Activity Log`, `Work Items`, `Snapshot`) and one
screen-reader `<span>`. No charts, docks, layout, wrappers or imports. Static guards reject layout
elements, external URLs and untyped modules.

## 4. Real data, no fabrication

`$301` catalogue value (Σ six product prices), Products 6, Categories 3, records-by-category series
(Commissions/Research/Workshop = 1 each), three records in the activity table. Unsupported and shown
as such: orders, visitors, refunds, automation, subscribers, churn, tickets, device mix, revenue
history, automation capacity, work board. CSV exports the displayed series and was byte-checked
against `/api/metrics`.

## 5. Verification

- **19/19** requirements: render, live footer, API requests (`/api/metrics`, `/api/products`,
  `/api/records`), real values, explicit unsupported states, category chart, unavailable device panel,
  CSV equality, operations unavailable, 375/768/1280 with no overflow, reduced motion (`1e-05s`,
  views switch), loading, error+Retry, empty, no console errors.
- **Fidelity vs the verified reference `/analytics`:** app width equal, `.gd-surround` **delta 0 px**,
  dock count equal, panel count equal, `.gd-app` class list equal, no narrower ancestor.
- Screenshots: `artifacts/final-verification/live-generated-dashboard-{375,768,1280}.png`.
- Visual confirmations: full-screen glass shell with no marketing chrome; settled crop shows `$301`
  cleanly (full-page frames catch the count-up animation).

## 6. The one failure and its correction

The pipeline recorded `accepted: false` (18/19) because my verifier's `honest_labels` check flagged
labels of **unsupported** cards (“Subscribers”, “Churn rate”, …). The invariant was corrected
(revenue-like labels are allowed only on unsupported metrics) and the preserved **first attempt** was
re-measured with **no new inference** → 19/19. Details: `REMEASURE.md` in the trace directory. The
original `summary.json` is preserved unchanged.

## 7. Preview (your visual call)

```bash
bash scripts/preview-dashboard.sh          # builds the web app, serves on :4470
open http://127.0.0.1:4470/generated-dashboard
```

## 8. Limits

- The dashboard's view descriptions/prompts still come from the component’s sample copy; the model
  controls branding, panel titles and the screen-reader line only.
- The category series is plotted as categories (the schema has no time history).
- The planner’s Qwen call remains unreliable (schema-invalid JSON), so the deterministic plan is used.
- The run is not promoted into the registry; it is an application composition, not a new component.

No model change, no registry expansion, no backend rewrite, no push.

---

## Update (later commit): the catalogue grew by two test rows

`foundation/api/scripts/seed-footwear-test-data.mjs` added two clearly-marked footwear rows (#7, #8)
for the Sneaker Product Hero, so the council value and product count on this dashboard changed from
`$301` / 6 to `$816` / 8. The pottery rows are unchanged, and the live dashboard path was re-verified
against the new data: **19/19** (`evidence/intake-v7-glassy-live-regression/`). The numbers quoted
earlier in this document describe the data set at the time of commit `0fe43fd` and are kept as history.
