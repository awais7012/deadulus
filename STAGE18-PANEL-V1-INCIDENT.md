# Stage 18 panel v1 — incident record (superseded by the v2 results)

> **Superseded.** Panel v1 was aborted at cell 6; panel v2 ran the full 60 cells. The results
> are in `STAGE18-PANEL-RESULTS.md`; this file is kept as the incident record of what ran and
> why it stopped.

**The panel did not complete and no result is claimed.** It was started under the researcher's
authorization (amendment 2, all freeze gates passed) and **stopped after 6 cells** by a configuration
defect in the two template arms. This document records exactly what ran, what it shows, why it was
stopped, and what must happen before it can restart. The full account is
`docs/EXPERIMENT_FREEZE_AUDIT.md` §8.

## 1. Outcome in one line

**NO RESULT.** The frozen design remains valid; the execution of two of the four primary arms is
blocked because the project those arms are handed does not contain the component library their
instruction sheet tells them to import. One environment fix plus a re-freeze is required.

## 2. What ran (6 cells of 60)

| arm | task | trial | status | passed | smoke | failure stage |
|---|---|---|---|---|---|---|
| `A1` | `dev-booking-1` | 1 | PASS | True | 6/8 | — |
| `A1` | `dev-booking-1` | 2 | PASS | True | 5/8 | — |
| `A1` | `dev-booking-1` | 3 | PASS | True | 6/8 | — |
| `D2_KB` | `dev-booking-1` | 1 | PASS | True | 6/8 | — |
| `D2_TEMPLATE_LITE` | `dev-booking-1` | 1 | FAIL | False | 3/5 | **build** |
| `D2_KB_TEMPLATE_LITE` | `dev-booking-1` | 1 | FAIL | False | 3/5 | **build** |

Preserved, excluded from any analysis:

* `*.config-invalid-1` (2 cells) — completed runs whose failure is a configuration artefact (§3).
* `*.crashed-infra-1` (9 cells) — crashed on `unknown trace event type 'd2_exposure'` before the fix
  (§4); preserved, not counted.
* `D2_KB/dev-booking-1/trial-2.interrupted-1` — in flight when the panel was stopped.

The four PASS cells are valid runs but were produced under the pre-fix manifest; they must be re-run with
the rest after the fix so that every cell of the panel records one identical configuration.

## 3. The blocker (root cause, with evidence)

The component sheet handed to `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE` opens with:

> COMPONENT LIBRARY — 12 components are available for this task. Import them from `@/components/ui`. Use
> the documented props and variants; the library is protected (do not edit it). Build anything else you
> need under `src/components/generated/`.

But `_single_shot` prepares **every** arm's project from the same baseline template:

| evidence | value |
|---|---|
| template used | `runner/.cache/vite-react` |
| its `src/` | `App.css`, `App.jsx`, `assets/`, `index.css`, `main.jsx` |
| `src/components/` | **absent** |
| `@` alias in its `vite.config.js` | **absent** |
| the library that would satisfy the sheet | `daedalus-starter/` (63 components, 10 protected files, `ui/`, `shared/`, `generated/`) — not given to any arm |
| prompt check | `@/components/ui` appears 0× in `A1`'s and `D2_KB`'s requests, **1×** in `D2_TEMPLATE_LITE`'s |

An arm told to import a library that does not exist cannot build, so both FAILs carry **no information
about the component sheet**. `A1` and `D2_KB` do not reference the library and are unaffected.

## 4. Why the panel was stopped instead of patched

The registered treatment for the template arms is *A1 + the improved protected component library* (with
the limited sheet), and `D2_KB_TEMPLATE_LITE` is defined as the sheet **plus** that same environment. The
fix — preparing those arms' project from the starter — changes **what those arms receive**, i.e. the
intervention, and the authorization forbids changing arms, checkers, KB or prompts once the panel is
running. It also changes a variable a reviewer must see in the frozen manifest. So the panel stops and
the decision goes back to the researcher.

## 5. Documented infrastructure failure (fixed in place)

Nine of the first cells crashed with `ValueError: unknown trace event type 'd2_exposure'`. The trace
schema's event enum is frozen **and is part of each run's config hash**, so adding the type would have
put the D2 runs under a different config hash from A1's completed runs. It was fixed by emitting the
exposure as an existing `note` event (`message="d2_exposure"`) — no schema change, no config-hash
divergence — and one cell was re-run to verify (PASS). This is the one change made after the freeze was
committed, and it is recorded here and in the audit. `arms.py` therefore differs from the `arms_py_sha256` recorded in
`PANEL-FREEZE.json`:

* manifest (arms.py as frozen): `a8b7bb502968270a7b0027d0aa8c8b32f33a76ffae795f640b0f0406fe776274`
* current (arms.py with the `note` fix): `4ec5f8074d5793d1953ce83644209ea34cc33b0a7bf1024e70d3171b236dc789`

The manifest itself and its checksum (`8335fad4…`) are unchanged, and the divergence is recorded rather
than hidden; the re-freeze in §6 will capture the fixed file.

## 6. What must happen before a restart

1. **Approval** of the environment fix (prepare the project from `daedalus-starter` for
   `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE` only; `A1`, `D2_KB`, `D2_KB_WEB` keep
   `runner/.cache/vite-react`), *or* an approved alternative: rewrite the sheet as a specification to
   build rather than an import list. Both change the intervention and need the researcher's decision.
2. **Re-freeze**: `PANEL-FREEZE.json` gains the project-template variable and its hashes; the checksum
   changes; the gate checks re-run.
3. **Re-run all 60 cells** under that single manifest, including the four cells already completed, so no
   cell is mixed across configurations. The preserved `*.config-invalid-1`, `*.crashed-infra-1` and
   `*.interrupted-1` directories stay as evidence and are never counted.
4. No other change: the KB, retrieval, renderer, prompts, checkers, tasks, seeds, thresholds and the
   registered decision rule stay exactly as frozen.
