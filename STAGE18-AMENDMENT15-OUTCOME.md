# Amendment 15 — outcome: not run, and why

**Nothing was executed in panel v3. No model call was made.** Amendment 15's rule change and overlay
change are implemented and fully validated, but the amendment's own harmless-proof failed its literal
requirement, so steps 5–6 (re-freeze v3, the 24 template cells) were **not** taken.

Full detail in `evaluation_agent/dev-sweep-plan-amendment-15.md` §7. Evidence:
`logs/amendment15-harmless.txt`, `logs/arm-pipeline-fixtures-v3.txt`.

---

## 1. What was done

1. **The rule changed exactly as specified.** `daedalus_agent/checks.py::forbidden_imports` now allows a
   specifier beginning `@/` **only if it resolves to an existing file or directory under the project's
   `src/`**; it may not escape `src/`; `@/missing/thing` is still rejected (with `no such file under
   src/`); every other bare specifier is rejected exactly as before. No other check, task, seed, KB entry,
   sheet text, threshold or decision rule was touched.
2. **The overlay entry no longer depends on the alias.** `src/main.jsx` imports the library by relative
   path; the overlay was rebuilt and its combined sha256 is now
   **`d7401f0676bbb061493fa56d33c8b3e3ed33c5a3358b560c7086d1a2df47890e`** (was `fa92bed4…`), reproducible
   via `--check`. Both template arms receive the identical overlay; `A1`, `D2_KB` and `D2_KB_WEB` prepare
   byte-identically to before.
3. **The pre-run test (step 4) passes in full** — and it is now the test that would have caught the panel
   v2 defect: every cell goes through `checks.check_project`, not only `runner.check_react`.

| check | result |
|---|---|
| 4 fixtures × 5 arms through `checks.check_project` + the nine task checks | **20/20 cells**, 9/9 each |
| `@/missing/thing` | **rejected** (`no such file under src/`) |
| external package (`lodash`) | **rejected** |
| the overlay's own `main.jsx` and placeholder page | **pass** the rule |
| a resolving `@/components/ui` import | **passes** |
| protected-file edit | tamper, restored byte-for-byte, **invalid / score 0** |
| unchanged starter page | **fails** the gate (`template_app=True`) |
| prompt import paths (per arm) | all resolve; plain arms reference none |
| plain-arm preparation | unchanged (stored files match the pristine template) |
| **end-to-end `arms.run_arm` per template arm, model stubbed by a fixture** | `D2_TEMPLATE_LITE`/blog **PASS, valid, 9/9**; `D2_KB_TEMPLATE_LITE`/dashboard **PASS, valid, 9/9** |

## 2. Why the run did not start

Step 3 required that re-measuring the finished `A1`, `D2_KB` and `D2_KB_WEB` cells reproduce **every
verdict and score**. It does not: **12 of 36 cells** move by one check, and the check is **always S2**
(landmarks), flipping in **both directions** (5/8→6/8 on `A1/dev-booking-1/t2`; 7/9→**6/9** on
`D2_KB_WEB/dev-dashboard-1/t1`).

*The rule is not the cause*, and that is proven rather than argued: on all **36** stored projects the old
and the new rule return **identical violations — zero everywhere** (those arms contain no `@/`
specifier), so the amendment cannot change any verdict for them.

The cause is a **pre-existing checker defect**: `smoke_v2._SECTIONS_JS` counts landmarks whose *rendered*
box is `>10×10 px` (with a body-children fallback), measured 600 ms after `load`. Under panel load the
layout is not settled at that moment, so the count — and S2 — depends on timing. The stored app for
`A1/dev-booking-1/t1` contains `header`, `main` and `footer` in both its source and its built bundle, and
its stored `dist` re-measures S2=PASS three times out of three, while the run recorded FAIL with count 2.

Consequence: a second-window comparison of 24 template cells against panel v2's stored `A1` cells would
inherit ±1 check (up to 1/9 ≈ 0.111 of a cell) exactly where the arms are compared. That is why the run
does not start.

## 3. Effect on the panel v2 results

Panel v2's numbers stand as *measurements taken together in one window by one instrument* — the
comparison between its arms is internally consistent. But S2 is now known to be timing dependent (it
flips both ways at a rate observed as ≥ 12/36 ≈ 33 % of cells on re-measurement), so **every** cell's
score carries up to one check of noise, and the panel's means should be read with that in mind. The
qualitative conclusions do not depend on it: A1 − `D2_KB` is 0.227, more than two whole checks per cell
apart, and the template arms' 0/12 was a rule artefact, not an S2 artefact.

## 4. Freeze status

* `PANEL-FREEZE.json` **v2** (`ff518ccb…`) remains the current manifest and is **unchanged**.
* It is **stale for execution**: `checks.py` (this amendment) and the overlay digest (`d7401f06…`) differ
  from what v2 records. **No run may start under v2.**
* **No v3 manifest was created**, because the gates did not all pass.

## 5. Minimum next action

1. **Amendment 16 (pre-registered): make S2 deterministic** — wait for `#root` to have children and for
   fonts/styles to settle before counting, and drop or bound the body-children fallback. This is a checker
   change and needs its own registration.
2. Re-validate the 20 fixtures (the v3 harness already does this) **and** re-measure the 36 stored cells
   twice, requiring identical verdicts, to show S2 is now stable.
3. Re-freeze as **v3** (new sha; v2 preserved byte-for-byte and marked superseded), re-run the gates.
4. Then run the **24 template cells** into `runs/PANEL-V3`, compare against panel v2's stored A1 cells with
   the unchanged six conditions, and report as `STAGE18-PANEL-V3-RESULTS.md`.

Everything else stays as it is: the sheet, the KB (62 entries, 4 `dev_tuned`), retrieval, the renderer,
the nine checks per task, tasks, seeds, trials, thresholds and the six decision conditions;
`runner/serve_domain.py` untouched; nothing pushed; no credential anywhere.
