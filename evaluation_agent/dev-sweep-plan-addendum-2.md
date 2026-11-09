# Dev sweep plan — addendum 2 (Stage 9c)

`dev-sweep-plan.md` (sha256 `8cc1d8710d406308eedd887e6a5dc1e33ee58ff988cb5c18796736d7a85190d3`)
is **unchanged**. Addendum 1 (`ca9296c27f7e3bacbdd59548937d33d5348bef91cedb43133220038a29deacd7`) stays
in force. This addendum records one last, time-boxed repair attempt and the decision rule that
resolves it. It is written **before** the code that it governs.

## Why

The Stage 9b verification run showed, with the fixed harness:

* the controller sent the **right** files (`CartPanel.jsx`, `ProductCard.jsx`, `App.jsx`), and
* the model returned **its input unchanged** in every round — the Stage 9c copy-through check
  (`tools_cli/copy_through.py`) confirms `returned == sent` (content, ignoring the final newline)
  for all three files in all three rounds of **both** A3 and A3m, byte-identical across rounds.

So asking the model to rewrite whole files cannot work with this model: it echoes what it is shown.
The last attempt gives it a much smaller job.

## The last attempt: line-level patching (`repair_mode = "line_patch"`)

Localization stays **in code**; only the replacement text comes from the model:

1. the controller localizes the exact code (the `toFixed` statement; the CSS rule of the overflowing
   class; the price-formatting lines), showing line numbers and 3 lines of context either side;
2. **one small model call per problem** (max 3 per round) asking for *only* the replacement of lines
   N-M, in one fenced block, same indentation;
3. the replacement is substituted through the same guards as `write_file` (esbuild syntax check, size
   limits, protected files) and is rejected if identical to the original, >3x longer, or syntactically
   broken;
4. `check()` and `smoke_v2` re-run; the same budgets, snapshots, rollback and best-snapshot rule apply.

`repair_mode` defaults to `file_rewrite`, so nothing else in the harness changes.

## Decision rule (fixed now, before the run)

One single verification run: **arm A3, `dev-ecom-V1`, trial 1, `repair_mode=line_patch`**,
`set=smoke` (excluded from analysis).

* **IF** line_patch **raises the smoke fraction above 3/8** (the Stage 9b level) **OR** removes at
  least one of the three reported defects — *the 375 px overflow (S3)*, *the `toFixed` crash (S4)*,
  *the price formatting (E-c)* —
  **THEN** repair stays in the ladder, using `line_patch`.
* **OTHERWISE** **A3 and A3m are RETIRED from the sweep.** The sweep plan is then reduced by a
  further addendum to arms **B, D, A1, A2**, with **A4** (best-of-n selection among trials) computed
  from the outputs that already exist. (The best-of-n upper bound is already computed in
  `evaluation_agent/rescore/best-of-n.csv`; it is an upper bound, not a result.)

This is a **mechanics gate from one run, not a claim** about the approach in general: one task, one
trial, seed 1. It decides only whether the repair rung stays in *this* ladder.

## Effect on the plan

Nothing else changes: same arms, tasks, trials, metric definitions, descriptive reporting rule and
freeze step. If the decision rule retires A3/A3m, the sweep shrinks — that reduction, and the exact
new arm/task matrix, will be written in a further addendum *before* the sweep runs.
