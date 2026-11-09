# Dev sweep plan — addendum 1 (Stage 9b)

`dev-sweep-plan.md` (sha256 `8cc1d8710d406308eedd887e6a5dc1e33ee58ff988cb5c18796736d7a85190d3`)
is **unchanged**. This addendum records a harness bug fix made before iteration 0.

## Why

The Stage 9a repair diagnostics (`STAGE9-RESULTS.md`, `tools_cli/repair_diag.py`) showed that the
A3/A3m controller repair loop was not working as intended on `dev-ecom-V1`:

* **Wrong files sent.** For a smoke problem the controller always sent `src/App.jsx` and
  `src/index.css`. The S4 crash (`Cannot read properties of undefined (reading 'toFixed')`) is
  thrown by `src/CartPanel.jsx` and `src/ProductCard.jsx`, which were **never sent**. No sent file
  contained a `toFixed` line before or after any round.
* **Byte-identical answers.** The three A3 repair responses were **byte-identical**
  (`sha256 12261b7832d08470…`, 4859 bytes). The model re-emitted exactly the code it was shown, so
  every round was a no-op and the smoke stayed at 3/8. A3m changed `index.css` once but the smoke
  was unchanged. The same seed was used for every round, which is a plausible contributor.

## What this is

* This is a **harness bug fix**: file selection by evidence, specific problem reports, and a
  distinct seed per repair round. It changes *which files the controller sends*, *what the report
  says*, and *the seed*; it does **not** change the model, the tasks, the tools, the guards or the
  budgets.
* It is **NOT a tuning iteration**. It does not consume one of the two tuning iterations allowed
  after the sweep (plan section 5), and it does not touch the playbook texts, the plan prompt, the
  repair prompt wording or the smoke problem-report *content policy* (the smoke **checks** are
  unchanged; `smoke_v2` only reports richer, exact details for S3/S5).
* It is applied **before iteration 0** (the sweep), so the sweep measures the fixed harness.

## Effect on the plan

None of the plan's numbers change: same arms, tasks, trials, run count (52), interleaving,
metrics, descriptive reporting rule, tuning rule and freeze step. The sweep is simply run on the
corrected harness.

Verified in Stage 9b with a mechanics smoke (`set=smoke`, excluded from analysis): arms A3 and A3m
on `dev-ecom-V1`, trial 1, 20 s cooldown, `ollama stop` at the end.
