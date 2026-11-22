# RE-MEASURE — dashboard generation run

This trace's `summary.json` records the run as **not accepted** (18/19). That verdict came from a
**defect in the verifier**, not from the generated app; this note records the correction without
altering the original record.

## What happened

All three model attempts compiled, built, mounted the verified component and passed 18 of 19 checks.
The only failing check was `honest_labels`, which flagged labels such as **“Subscribers”, “Churn rate”,
“Open tickets”, “Automation capacity”** — all of which are *unsupported* metrics rendered with an
explicit `—` / “not available in this source”. They are honest; the check was wrong.

The invariant was corrected to: *a revenue-like label (revenue/orders/visitors/subscribers) is allowed
only on a metric that is explicitly unsupported*. No model output, prompt or component source changed.

## Re-measurement (no new inference)

`artifacts/dashboard-attempt-01/authored.tsx` (sha256 `3d2d3c10…`) was re-materialised into
`src/components/generated/DashboardContent.tsx`, rebuilt, and evaluated with the corrected verifier:

- **19/19 requirements**, 3 screenshots (`artifacts/final-verification/`)
- fidelity vs the verified `/analytics` reference: app width equal, `.gd-surround` delta **0 px**,
  dock count equal, panel count equal, `.gd-app` class list equal, **no narrower ancestor**
- API requests observed: `/api/metrics`, `/api/products`, `/api/records`

So the **first attempt** passes once the measurement is correct; the two repairs were prompted by the
false positive.
