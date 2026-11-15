# Amendment 16 — make the browser measurement deterministic (pre-registered before any measurement changes)

**Status: PRE-REGISTERED.** Written before the instrument was touched and before any measurement, re-score
or cell was run. No model call is made in steps 1–5.

Date: 2026-11-15. Branch `feature/daedalus-2-architecture`.

---

## 1. The defect this amends

Amendment 15 re-measured the 36 stored `A1`, `D2_KB` and `D2_KB_WEB` cells of panel v2 and found that
**S2 (landmarks) is not deterministic**: 12 of 36 cells moved by exactly one check, in **both** directions
(`A1/dev-booking-1/t2` recorded FAIL, its own stored `dist` re-measures PASS; `D2_KB_WEB/dev-dashboard-1/t1`
recorded PASS, re-measures FAIL). The stored app for `A1/dev-booking-1/t1` contains `header`, `main` and
`footer` in its source and its built bundle, so the recorded count of 2 was a measurement error, not a
property of the app.

Root cause: `smoke_v2.run_smoke` navigates with `wait_until="load"` and then waits a **fixed 600 ms**
before any check measures the page. S2 counts landmarks whose *rendered* box is `>10×10 px` (with a
body-children fallback), so the count depends on whether layout has settled at that instant. This is a
**measurement-instrument defect found by re-measuring**; it is independent of which arm it favours, and it
applies to every check that inspects the rendered page, not only S2.

Panel v2's result files are **never edited**. This amendment adds a re-score beside them.

## 2. The change: deterministic settling, with every check's question unchanged

For **all nine checks** (`S1–S5` and the four genre checks), the fixed delay is replaced by a settle that
runs the same way for every arm and every task:

1. wait until `#root` has at least one child (bounded, so a genuinely empty app does not stall);
2. wait for `document.fonts.ready`;
3. wait for network idle (bounded);
4. wait two animation frames, **extended to two consecutive frames whose landmark count is unchanged**
   (bounded), so an app that renders its landmarks from a timer is measured after they exist.

The fourth step is the only extension beyond "two animation frames", and it is there for a reason stated
in advance: one of the S2 fixtures renders its landmarks from a timer, and that fixture must PASS. The
settle is implemented once in `smoke_v2` and used by `smoke_genre` too, so both halves of the merged score
measure the same settled page.

**S2's fallback, bounded as little as possible.** S2 counts real landmarks; when fewer than three exist it
falls back to counting top-level blocks under `body` with height `>40 px`. That fallback is bounded to
exclude non-rendering elements (`script`, `style`, `link`, `template`, `noscript`) and empty wrappers
(no text). Justification from the fixtures, not from which stored cells flip: across the 20 fixtures the
fallback only ever sees one root child (or one empty wrapper), so this bound changes no fixture verdict;
it removes the only way the fallback could count layout artefacts as landmarks, which is what made the
count timing dependent.

**Not touched:** the thresholds (`3` landmarks; `6` repeated items for e-commerce), the task files, the
KB, the sheet, the renderer, the decision rule, the six conditions.

## 3. Validation (step 2)

* All **20 existing fixtures** must still score **9/9** on **every** arm through the full finalisation path
  (`checks.check_project` + the nine checks), exactly as in amendment 15's harness.
* Three **new S2 fixtures**, each a real build:
  * **late landmarks** — `header`/`main`/`footer` rendered from a timer ⇒ **must PASS**;
  * **absent landmarks** — only `main` ⇒ **must FAIL**;
  * **zero-box landmark** — three landmarks, one with a `0×0` box ⇒ **must FAIL** (count 2).

## 4. Stability (step 3)

The 36 stored `A1`, `D2_KB`, `D2_KB_WEB` `dist` artifacts are measured **twice** with the new instrument,
all nine checks. **Zero differences between the two passes is required.** If any cell still flips, stop and
report which check and why.

## 5. Re-score (step 4)

The same 36 cells are re-scored under the new instrument into a **new** file
`logs/panel-v2-rescored.json`; the originals are untouched. Reported per arm: old mean vs new mean, how
many cells changed and in which direction, and whether any change favours one arm. The six conditions are
then recomputed for `D2_KB` against the **rescored** A1, and the decision is stated (changed / unchanged).

## 6. Amendment 15 step 3, correctly defined

Amendment 15's step 3 conflated two claims. They are now separated:

* **the rule is inert** — proven directly, and already done: the pre-amendment and amended
  `forbidden_imports` return identical violations (**zero**) on all 36 stored projects, so the alias change
  cannot alter any verdict for those arms;
* **the smoke re-measurement is stable** — that is §4 above, and it is what actually failed.

## 7. Freeze v3 and the 24-cell run (steps 5–6)

* **PANEL-FREEZE v3**: new manifest and checksum; `supersedes` = v2 `ff518ccb…`; v2 preserved byte-for-byte
  in `evaluation_agent/frozen-panel-v2/` and marked superseded; all freeze gates re-run, including
  `arm-pipeline-fixtures-v3` and a new gate on the instrument hash.
* **Only if every gate, the stability test (0 flips) and the fixtures pass:** run
  `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE` × 4 dev tasks × 3 trials = **24 cells**, seed = trial, into
  **`agent-system/runs/PANEL-V3`**, with the same watchdog (`--cooldown 20 --max-minutes 120 --resume`) and
  **no mid-run fixes**. Compared against the **rescored A1** from §5, with the unchanged six conditions.
* **This is the last harness amendment.** Whatever the result, it is reported in
  `STAGE18-PANEL-V3-RESULTS.md` — including A1 being rescored under the amended instrument, that the 24 cells
  ran in a later window, the failure taxonomy (alias, missing import, build, other), and the old-vs-new S2
  numbers. No further re-run is proposed.

## 8. What is deliberately unchanged

Panel v2's result files and all 60 of its cells; the sheet, the KB (62 entries, 4 `dev_tuned`), retrieval,
the renderer, the nine checks' questions, tasks and their hashes, seeds (trial number), trial counts,
thresholds and the six decision conditions; `runner/serve_domain.py` (untouched); nothing pushed; no
credential written anywhere.
