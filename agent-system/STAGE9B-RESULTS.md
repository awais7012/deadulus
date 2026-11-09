# Stage 9b — repair-path fix and verification

Harness bug fix, not a tuning iteration. Addendum committed first:
`evaluation_agent/dev-sweep-plan-addendum-1.md` (sha256
`ca9296c27f7e3bacbdd59548937d33d5348bef91cedb43133220038a29deacd7`); `dev-sweep-plan.md` unchanged.
No sweep, no test-set runs, no paid models.

## What was fixed

1. **File selection by evidence** (`repair.select_repair_files`): runtime identifiers from the S1/S4
   messages, S3 offending-element classes/ids + `index.css`, price-formatting token weight for
   S5/E-c, files named in a check error, else App.jsx's imports by size. ≤3 files / ≤400 lines.
   Logged as `repair_files_selected` with a reason per file.
2. **Specific reports**: S3 names the element with px numbers, S5 quotes the offending text,
   S1/S4 quote the full message, E-c shows the numbers seen; `smoke_v2` returns the S3 offenders and
   the S5 text snippets; `checks.build_error_excerpt` surfaces the real build error, not the vite
   banner.
3. **Distinct seed per repair round**: `seed = trial + 1000*round` (recorded per call).
4. **No repeated answers**: an unchanged src tree hash logs `repair_no_change` and the next round's
   message **begins** with "Your previous answer changed nothing, so the problem is still there."

## Verification smoke (`set=smoke`, excluded from analysis)

Arms A3 and A3m on `dev-ecom-V1`, trial 1, 20 s cooldown, `ollama stop` at the end. Both stayed
**FAIL / smoke**, 5 calls, 3 repair rounds, smoke **3/8**.

| arm | round | files sent (and why) | files returned | lines changed | smoke before → after | pointed-at code changed? |
|---|---|---|---|---|---|---|
| A3 | 1 | `CartPanel.jsx` (`toFixed` ×2), `ProductCard.jsx` (`toFixed` ×1), `App.jsx` (S3 `header` 433 px @375) | App.jsx, CartPanel.jsx, ProductCard.jsx | +0/−0 · +0/−0 · +0/−0 | 3/8 → 3/8 | **no** |
| A3 | 2 | same three (same reasons) | same three | +0/−0 each | 3/8 → 3/8 | **no** |
| A3 | 3 | same three | same three | +0/−0 each | 3/8 → 3/8 | **no** |
| A3m | 1 | same three (same reasons) | same three | +0/−0 each | 3/8 → 3/8 | **no** |
| A3m | 2 | same three | same three | +0/−0 each | 3/8 → 3/8 | **no** |
| A3m | 3 | same three | same three | +0/−0 each | 3/8 → 3/8 | **no** |

Per-round detail (from `tools_cli/repair_diag.py`; full text in the run traces):

* **A3 round 1** — the controller sent `src/CartPanel.jsx` (2 `toFixed` matches), `src/ProductCard.jsx`
  (1 match) and `src/App.jsx` (the `header` element that is 433 px wide at a 375 px viewport); the
  model returned those same three files **byte-identical**, so the pointed-at code did not change and
  the smoke stayed 3/8 (`repair_no_change`).
* **A3 round 2** — same files; the message began with the "changed nothing" line and used seed 2001,
  yet the model returned the identical bytes again; no change, smoke 3/8.
* **A3 round 3** — same files, seed 3001; identical bytes again; no change, smoke 3/8.
* **A3m rounds 1–3** — identical to A3 (same selection, same byte-identical answers, smoke 3/8); the
  repair ran in a fresh `ctx-debug` each round and still produced the same output.

Round seeds recorded per call: generation 1 (trial), repairs **1001 / 2001 / 3001** (A3) and
**1001 / 2001 / 3001** (A3m). The three repair responses are byte-identical
(`sha256 8a073fc52cafd7d4…`) even though round 1's prompt differed from rounds 2–3.

## What this shows

* **The harness bug is fixed.** The controller now sends the files that actually contain the failing
  code (both files with `toFixed`, previously zero), the report names the offending element with
  numbers, every repair round uses a distinct seed, and `repair_no_change` fires 3/3 in both arms —
  the no-op is detected and reported instead of being silent.
* **The model does not act on the feedback.** With the right files, the specific numbers and a new
  seed each round, the model returned byte-identical whole-file answers, so the smoke fraction never
  moved (3/8 before and after every round). That is a model-capability observation, and it is now
  provable separately from the harness.
* Comparisons remain valid only among the fixed-harness runs; the Stage-8 A3/A3m runs are preserved
  as `trial-1.stage8` and are not pooled with these.

## Tests

**161 passed**, trace-completeness green (now including `repair_files_selected` and
`repair_no_change`). New `tests/test_stage9b.py` covers the selection rules on a fixture project
where the defect is in `CartPanel.jsx`/`ProductCard.jsx` (not `App.jsx`), the cap/truncation, the
specific templates, `build_error_excerpt`, the per-round seed, and the no-change handling.

## STOP

No sweep, no test tasks, no paid models. Stage 9b is complete.
