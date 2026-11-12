# Dev sweep plan — addendum 8 (Stage 15): the K2 rulebook, two new dev tasks, `smoke_crud`

**Tuning iteration 2 of 2 — the last one.** There is no further iteration after this stage: the arm
for the test phase is chosen by the decision rule below, and nothing else is tuned.

`dev-sweep-plan.md` and addenda 1-7 are **unchanged**. Everything this addendum governs is written,
hashed and (where the brief requires) validated **before any run**; no run has happened yet.

## 1. What K2 is

**K2 = A1 + five rule files**, always on for every site type:

`config/playbooks_k2/` — `R-assets.md`, `R-imports.md`, `R-state.md`, `R-safety.md`,
`R-layout-format.md`.

Same router, same playbook selection, same generic system prompt, same single-shot baseline path and
measurement-only smoke as A1. **K1, A1, B, D and A2 are untouched**: their configs, prompts and
playbooks are not edited, and none of them is re-run.

### Why K2 differs from K1 (from `agent-system/STAGE11-RESULTS.md`)

| | K1 | K2 |
|---|---|---|
| framing | rules + `WHY` + `DON'T` lines that showed broken code | **positive phrasing only** — the forbidden code is not shown |
| declarations | hooks only (`import every hook`) | **"Declare every variable you use"** is its own rule (R-I4), with a read-your-code check |
| cart | a pattern to assemble | **one worked example** including the size-keyed cart (R-T1) |
| layout/format | two separate files (R-responsive, R-format) | merged into **R-layout-format** |
| pack size | **7,563 chars** (~1,891 tokens), 6 files, 7,435 raw bytes | **5,356 chars** (~1,339 tokens), 5 files, 5,239 raw bytes — **−2,207 chars (−29%)** |

K1's own failures in Stage 11 were a 404 from an emoji used as a surrogate-image source, and
`selectedSize is not defined` in three attempts. R-A1's `DON'T` line had *named* the emoji case and
the model did it anyway, and R-I7 covered hooks but not ordinary identifiers — which is why K2 stops
showing the broken form and states the declaration rule outright.

## 2. The two new dev tasks (written, hashed, and NOT final)

| task | file | set | site_type (metadata) | routed to | playbooks received |
|---|---|---|---|---|---|
| `dev-tasks-1` | `tasks/dev-tasks-1.json` | dev | tasks | **other** | site-generic, design-layout, design-typography, design-responsive, design-colour, behaviour-state |
| `dev-lms-1` | `tasks/dev-lms-1.json` | dev | lms | **other** | same six |

**The router is not changed.** Both task texts match **zero** keywords, so they take the fallback
(`site_type=other`, `site-generic`) — the fallback path that no task had exercised before. The
declared `site_type` on the task file is metadata only; the router's verdict is the one that runs.
A test asserts that no keyword `task`, `tasks`, `course`, `courses`, `lms` or `portal` exists in
`config/site_types.json`, so this stays true.

Each prompt is the brief's section C text **verbatim as one paragraph**, followed by the **same
output-format paragraph every existing dev task carries** (byte-identical: "Assume a fresh Vite +
React project already exists … for example // filepath: src/App.jsx …"). That paragraph is not part
of the task's meaning; it is the harness's required answer format, and without it the frozen
extractor would fail every run of P2 (A1 and B would have no format instruction at all). No word of
the section C text itself was changed.

## 3. The new smoke template `smoke_crud`

`evaluation_agent/smoke_crud.py` — C1 add, C2 remove/undo, C3 visible state change, C4 filter/search,
C5 no NaN/undefined/raw error text after the interactions. Applicable **in addition to S1-S5** for
the two new tasks, per their `checks` list. A check that cannot find its element reports
`NOT_FOUND`, which is not a pass and is **excluded from the applicable count** (implemented in
`smoke_v2.run_smoke`; the generic S*/E-* checks are unchanged).

**Validated on hand-written fixtures before any model run** — a known-good and a known-bad app per
task (`evaluation_agent/smoke_fixtures/`), each run twice: CRUD checks only, and the full S1-S5 +
C1-C5 set (which also proves the CRUD block survives the page S4 leaves behind). Result: **8 of 8
cases as required** — the good app passes every check (10/10), the broken one fails **only** C2
(remove does nothing) and passes the rest. Proof: `logs/smoke-crud-fixtures.txt`. **The checker is
not changed after the first model run.**

## 4. The only harness change

`smoke_v2.run_smoke` gained `task_id`, runs the CRUD block when a C* check applies, and drops CRUD
`NOT_FOUND`s from the denominator. `arms._finalize` now passes the task's **declared `checks`** and
its id. For every existing task the declared list equals the site-type default
(`dev-ecom-V1` = S1-S5 + E-a..E-c, `dev-portfolio-1`/`dev-landing-1` = S1-S5), so **no existing smoke
number changes**; the declared list only matters for the two new tasks. Logged in
`logs/methodology-changes.md`.

## 5. The runs — 45, in three phases

All `--set dev`, `--cooldown 20 --max-minutes 120`, seeds = trial number, local Ollama **0.40.15**,
version guard on, `agent-system/STOP` honoured, results write-once. Phases are resumed with
`--resume`.

| phase | arms | tasks | trials | runs |
|---|---|---|---|---|
| **P1** | K2 | dev-ecom-V1, V2, V3 | 1-5 | 15 |
| | A1 | dev-ecom-V1, V2, V3 | **4-5** (1-3 already exist) | 6 |
| **P2** | B, A1, K2 | dev-tasks-1, dev-lms-1 | 1-3 | 18 |
| **P3** | K2 | dev-landing-1, dev-portfolio-1 | 1-3 | 6 |

Commands:

```bash
cd agent-system
# P1
../.venv/bin/python -m daedalus_agent batch --arms K2 --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3 \
    --trials 1,2,3,4,5 --set dev --cooldown 20 --max-minutes 120
../.venv/bin/python -m daedalus_agent batch --arms A1 --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3 \
    --trials 4,5 --set dev --cooldown 20 --max-minutes 120 --resume
# P2
../.venv/bin/python -m daedalus_agent batch --arms B,A1,K2 --tasks dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120 --resume
# P3
../.venv/bin/python -m daedalus_agent batch --arms K2 --tasks dev-landing-1,dev-portfolio-1 \
    --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120 --resume
```

**K1 and the older arms are not re-run**; their stored numbers are reference only.

## 6. Metrics and reporting

Per run: `valid`, `smoke_fraction` (applicable checks only; **invalid = 0 in every mean**), failure
stage, the `error-catalog.md` signature, calls, tokens in/out, minutes. **Descriptive only — no
helpful/harmful labels.**

Report (`agent-system/STAGE15-RESULTS.md`): per arm, task and site type; **K2 vs A1 on P1 (15 vs
15)**; the three conditions of the decision rule with their numbers; the two new tasks; the P3
regression check; which catalog signatures vanished or remained for K2 vs A1; the cost of the pack
(tokens, minutes); rows in `dev-sweep-results.csv`; **A4 best-of-5 as an upper bound**; and updates to
EVIDENCE.md, REPRODUCE.md, run-manifest.json, the gallery and the evidence zip.

## 7. Decision rule for the freeze — FIXED NOW

> **K2 is chosen for the test phase only if, on the 15 e-commerce runs of P1 against the 15 A1
> e-commerce runs (trials 1-5):**
> 1. **K2's mean `smoke_fraction` (invalid = 0) is at least 0.05 higher than A1's**, **AND**
> 2. **K2's number of valid runs is at least A1's minus 1**, **AND**
> 3. **K2 is not lower than A1 on the mean of the two new tasks by more than 0.05.**
>
> **Otherwise A1 is chosen.**

The decision is **only computed and reported** in this stage. **`FROZEN.json` is NOT written here.**
No test tasks, no paid model, no other model, and no further tuning iteration.

## 8. Hashes (the treatment and the new checks — recorded before any run)

```
config/playbooks_k2/R-assets.md            77f01cf82f51ef4d9ec6f728d477007aa8c534614b32d6c8a4b932e9961adaa0
config/playbooks_k2/R-imports.md           dc6fdfd4883230190d7bd09d2785d123d4a9459f429593498d9b5dc501dda84d
config/playbooks_k2/R-state.md             97dbfe84a5d5bae07eeb9c7f8408178aa09c94104518924e5d16baf2ebb979c0
config/playbooks_k2/R-safety.md            00da93dd4737cb39b8ba64c85f963c99c511f1b0b33e82840dd39ce7b4323492
config/playbooks_k2/R-layout-format.md     23a98a895c55dcbf621d75f2031c4a416c9dd0912d5f14dc548017f4ca130dd9
tasks/dev-tasks-1.json                     cce612363938d52b2e01cdfbe2d3e9b18ed70dca6aec90846a4c118d7d870a43
tasks/dev-lms-1.json                       bbaa656f80f47741268d1b21da692160072259c6960cdf897876624564227c52
evaluation_agent/smoke_crud.py             92fa4cf1b171c97ff6eb820b89153d94a6a9fe504728fd4b5507953b7e310d2d
evaluation_agent/smoke_v2.py               c72946631d0d380ecf0e4a88e7ce2b307783f161777f4dfc8d3696bea6cd7531
evaluation_agent/validate_crud_fixtures.py 4d59fbfc8b71df49ad11c72db0998aff7835785c92f268fd67f0888b3d84bb63
smoke_fixtures/tasks/good/index.html       18fd2f457e1f1e670cc568732c22f8ad08116704c27317f9a7a9dfe5e3b76161
smoke_fixtures/tasks/bad-remove/index.html 3a377f3847f642594e86e63386e48b28b8772b0c778b3360136917b333d22f30
smoke_fixtures/lms/good/index.html         cd7ece69d2808380a3dffa361b2fb48426cf444582f1973850432e3bc8d3a707
smoke_fixtures/lms/bad-remove/index.html   5141ad1aa1a53f6fe2323ee06c19466d3e140ad61f045b198117dde6be80ab31
```

The composed packs: K2 **5,356 chars** (`sha256` of the block `7343231b…`), K1 7,563 chars
(`ee7ee2b8…`, unchanged by this stage). Both are hashed into every run's
`run_start.config_hashes.playbooks_k1` / `.playbooks_k2`.
