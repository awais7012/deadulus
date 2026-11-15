# Amendment 15 — the project alias in the forbidden-import rule (pre-registered before any v3 cell)

**Status: PRE-REGISTERED.** Written before a single panel-v3 cell ran, and before any model call in this
amendment's execution. Panel v2's results (`STAGE18-PANEL-RESULTS.md`) are preserved and are not edited;
panel v2's manifest and checksum are preserved byte-for-byte (`evaluation_agent/frozen-panel-v2/`) and
marked superseded when v3 is frozen.

Date: 2026-11-15. Branch `feature/daedalus-2-architecture`.

---

## 1. The defect this amends

Panel v2 left hypotheses H2 and H3 **untestable**. That was an **environment defect found after the
panel**, not a model result: `daedalus_agent/checks.py::forbidden_imports` allowed only `react` and
`react-dom` as bare specifiers, so the project's own `@` alias — the published import path of the
component library the usage sheet instructs the model to use — was treated as an external package. Two
consequences, both measured in panel v2:

1. the template overlay's own `src/main.jsx` imports through the alias, so 13 of the 24 template-arm cells
   were invalidated by the environment itself;
2. any `src/App.jsx` that followed the sheet (`import … from '@/components/ui'`) would be flagged by the
   same rule, so **no** template-arm cell could have been valid.

Panel v2's two template arms therefore read 0/12 for a reason that says nothing about the sheet. This
amendment changes that one rule so the registered intervention can be measured, and nothing else.

## 2. The change (exactly one rule, exactly this semantics)

In `daedalus_agent/checks.py::forbidden_imports`:

* a specifier beginning `@/` is **allowed only if it resolves to an existing file or directory under the
  project's `src/`** (probed with the same extension set the extractor uses: no extension, `.js`, `.jsx`,
  `.mjs`, `.cjs`, `.css`, `.json`, `/index.js`, `/index.jsx`, `/index.mjs`);
* it may not escape `src/` (`@/../x` and any path that resolves outside `src/` are rejected);
* **`@/missing/x` is still rejected**, with the message `forbidden import '@/missing/x' (no such file
  under src/)`;
* every other bare specifier is rejected exactly as before (only `react`, `react-dom`,
  `react-dom/client`, `react/jsx-runtime`, `react/jsx-dev-runtime` are allowed).

No other check, task, seed, KB entry, sheet text, threshold or decision rule is touched.

## 3. The overlay entry (removes the environment's own dependence on the alias)

`src/main.jsx` in the template overlay now imports the library by **relative** path
(`./components/shared/hooks.jsx`, `./components/ui/feedback.jsx`). The overlay was rebuilt; its combined
sha256 changed from `fa92bed48069af3ed1fe0af6c1b2a3b2e3aae0dc73fca50b87ee416aab51c5f0` to
**`d7401f0676bbb061493fa56d33c8b3e3ed33c5a3358b560c7086d1a2df47890e`**, and it is reproducible
(`make_d2_template_overlay.py --check` returns True). Both template arms receive the identical overlay;
`A1`, `D2_KB` and `D2_KB_WEB` prepare from `runner/.cache/vite-react` exactly as before.

## 4. Harmless-proof (no model calls)

Before any v3 cell: for **every stored A1, D2_KB and D2_KB_WEB cell of panel v2** (36 cells; D2_KB_WEB
from `runs/PANEL-V2/EXPLORATORY`), a copy of the cell's `project/` is re-built and re-checked with the
amended rule (`checks.check_project` + `checks.run_smoke`) and compared with the stored record — `valid`
against the check outcome, failure stage against the stored stage, and the smoke score. **Any difference
is a blocker** and stops this amendment. Results are appended to §7.

## 5. The new mandatory pre-run test (no model calls)

`evaluation_agent/arm_pipeline_fixtures.py` is rewritten so each arm's four fixtures go through the
**full finalisation path** used by real runs — `checks.check_project` (build → gate → forbidden imports →
runtime) — not only `runner.check_react`. Required: **20/20 cells pass**, plus

* an app importing a non-existent `@/…` file **fails** (the amended rule must still reject it);
* an app importing an external package **fails**;
* the overlay's **own** `src/main.jsx` **passes** the rule;
* a protected-file edit is **tamper ⇒ invalid, score 0**;
* an unchanged starter `App` **fails** the template gate.

Output: `logs/arm-pipeline-fixtures-v3.txt`. In addition, **one end-to-end dry run per template arm**
with the model call stubbed by a fixture response, driven through `arms.run_arm` (the real arm path:
project preparation → extractor → restore → build → gate → smoke → record), confirming the cell is
**valid**. The stub is a test double in the dry-run harness; no model is invoked.

## 6. Freeze v3 and the run scope

* **PANEL-FREEZE v3**: new manifest and checksum, `supersedes` = v2 `ff518ccb…`, v2 preserved
  byte-for-byte in `evaluation_agent/frozen-panel-v2/` and marked superseded. All freeze gates are
  re-run, plus a gate for the amended rule and the new fixture log.
* **Scope: `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE` only — 2 arms × 4 dev tasks × 3 trials = 24
  cells**, seed = trial, into **`agent-system/runs/PANEL-V3`**, with the same watchdog (`--cooldown 20
  --max-minutes 120 --resume`) and no mid-run fixes.
* **`A1` and `D2_KB` are not re-run.** The comparison uses the **stored panel-v2 A1 cells** and the
  **unchanged six conditions** (addendum 12 §5): mean ≥ A1 + 0.05; valid ≥ A1 − 1; no task below A1 by
  more than 0.10; declared discipline (tamper = 0); no unexplained infrastructure failure; and ≥ A1 on at
  least 3 of the 4 tasks. `D2_KB_WEB` is not re-run and stays exploratory.
* **Reporting**: `STAGE18-PANEL-V3-RESULTS.md` must state plainly that these 24 cells ran in a **second
  window after a checker amendment**, that **A1 comes from panel v2**, and must give the failure taxonomy
  (alias, missing import, build, other).

## 7. Results (appended when the steps above have run)

* Harmless-proof — see `logs/amendment15-harmless.txt` (36 cells; must be 36/36 identical).
* Pre-run fixture test — see `logs/arm-pipeline-fixtures-v3.txt` (20/20 plus the five extra properties).
* Stubbed end-to-end dry runs — see `logs/amendment15-dryrun.txt` (one per template arm, both valid).

## 8. What is deliberately unchanged

The sheet text, the KB (62 entries, 4 `dev_tuned`), retrieval ordering and limits, the renderer, the nine
checks per task, the task definitions and their `prompt_sha256`, the seeds (trial number), the trial
counts, the thresholds and the six decision conditions. Panel v2's evidence is preserved and is not
edited. `runner/serve_domain.py` stays untouched, nothing is pushed, and no credential is written
anywhere.
