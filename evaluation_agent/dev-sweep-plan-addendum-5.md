# Dev sweep plan — addendum 5 (Stage 11): Knowledge Pack v1, arm K1

`dev-sweep-plan.md` (sha256 `8cc1d8710d406308eedd887e6a5dc1e33ee58ff988cb5c18796736d7a85190d3`) and
addenda 1-4 are **unchanged**. This addendum is committed **before** any K1 run.

## What K1 is

**K1 = A1 + a written rulebook.** Same router, same playbook selection, same generic system prompt,
same baseline harness path (one shot, frozen extractor, verbatim-error repair loop, `num_predict`
8192), same smoke treatment (measurement only). The only difference is that six rule files are
appended to the system prompt, **always on, for every site type**:

`config/playbooks_k1/` — `R-assets.md`, `R-imports.md`, `R-safety.md`, `R-state.md`,
`R-responsive.md`, `R-format.md`.

A1's own config and `config/playbooks/*` are **untouched**; the pack lives in a new directory and is
read only by the K1 arm, so A1/B/D/A2 runs are byte-for-byte unaffected.

## Provenance of the rulebook text (important)

The rulebook was **authored by Claude (Sonnet 5.5)**, from
`evaluation_agent/error-catalog.md` (33 normalised error signatures, 411 occurrences) and
`evaluation_agent/a2-diagnosis.md`. It was **not** written by the harness model.

The harness model's only permitted edit is filling the two placeholders, and it must copy everything
else **verbatim** — no rewrite, paraphrase, shortening, reordering or "improvement". If the harness
model disagrees with a rule, it records the concern in `logs/challenges.md` and leaves the text
alone (see that log for the two concerns actually raised).

| placeholder | file | filled with | source |
|---|---|---|---|
| `[[INSTALLED_PACKAGES]]` | `R-imports.md` | `react, react-dom` | `runner/.cache/vite-react/package.json` → `dependencies` (names only) |
| `[[FILEPATH_LABEL_EXAMPLE]]` | `R-format.md` | `// filepath: src/App.jsx` | the exact convention the task prompt already states ("each in its own fenced code block whose first line is a comment with the path, for example `// filepath: src/App.jsx`") and that the frozen extractor accepts |

The sha256 of each of the six files is recorded in `logs/methodology-changes.md`, and the whole
directory is hashed into every run's `run_start` (`config_hashes.playbooks_k1`).

## Why this pack

`error-catalog.md` shows the failures are dominated by a handful of mechanical mistakes: a referenced
asset that does not exist (127 occurrences), an answer with no fenced block (77), an invented npm
package, a missing named export, a wrong relative path, `../data` across a sibling, a React hook used
without its import, a cart badge that never moves, `.toFixed()` on a missing price, fixed-width
layout that scrolls at 375 px, and CSS the minifier rejects. The pack states one rule per failure
family, in the imperative, with a one-line `WHY` and where useful a `DON'T` / `CHECK`.

`a2-diagnosis.md` contributes the structure rules: A2's two failures were **plan-induced multi-file
contract errors**, and A1's app has one import edge while A2's has four to six — hence R-I3 (prefer
exactly three files), R-I4 (`./`, never `../`) and R-I5 (every import needs a matching export).

## Comparison and reporting

K1 vs A1 on the **same 5 dev tasks × 3 trials** (seeds 1, 2, 3) = **15 runs**, `--set dev`, version
pin **0.40.15**. A1's 15 runs already exist from Stage 10/10b and were produced by the same harness
and the same build, so they are the comparison arm as they stand; they are **not** re-run.

Reported, **descriptively only — no helpful/harmful labels**:

* per task and per site type: runs, valid, mean `smoke_fraction` (invalid = 0), mean calls, mean
  tokens in/out, mean minutes, for K1 against A1;
* the failure stage of every invalid run;
* which `error-catalog.md` signatures **disappeared** and which **remained** in the K1 runs;
* the per-run CSV, the gallery and the evidence bundle.

Declaring a winner is **not** part of this report: with n=3 per task on one model, the numbers are
counts, not a tested difference.

## Budget and boundaries

* **Tuning iteration 1 of 2** (the plan allows at most two; the second, if used, may touch only
  playbook texts, the plan prompt, the repair prompt and smoke templates).
* The run: `--arms K1 --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,dev-portfolio-1,dev-landing-1
  --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120`. It pauses itself at the budget (finish
  the current run, unload the model, `paused` event, exit 0) and is resumed with `--resume`.
* Version guard on (0.40.15); the `agent-system/STOP` file is honoured; results are write-once.
* **No test tasks, no paid models, no `FROZEN.json`, no prompt or playbook edit outside
  `config/playbooks_k1/`.**
