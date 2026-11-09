# Dev sweep plan — addendum 3 (Stage 10): the reduced sweep, and A4

`dev-sweep-plan.md` (sha256 `8cc1d8710d406308eedd887e6a5dc1e33ee58ff988cb5c18796736d7a85190d3`),
addendum 1 (`ca9296c27f7e3bacbdd59548937d33d5348bef91cedb43133220038a29deacd7`) and
addendum 2 (`7b3a28febe8aa2d482410b616a4951b86f13afd5db5ad4a990db92b4ec37b9fd`) are **unchanged**.
This addendum records the retirement decision, the near-miss findings and the reduced matrix, and it
is committed **before** anything runs.

## (a) A3 and A3m are retired from the sweep

Addendum 2 fixed the rule before the run: line_patch keeps repair in the ladder **iff** the single
verification run raised the smoke fraction above 3/8 **or** removed at least one of the three
reported defects (S3 overflow, S4 `toFixed` crash, E-c prices); otherwise A3 and A3m are retired.

The single run (arm A3, `dev-ecom-V1`, trial 1, seed 1, `repair_mode=line_patch`, `set=smoke`) gave:

* smoke fraction **3/8** — never above 3/8 in any round that produced a smoke result;
* final smoke results **S3 FAIL, S4 FAIL, E-c FAIL** — **no defect removed** in the final artifact.

Both conditions of the "keep" branch fail, so the **else** branch applies: **A3 and A3m are retired
from the sweep.** They are not run, not tuned, and no further work is done on them in this stage.

## (b) Near-miss findings (recorded, not acted on)

1. **The model proposed a correct `toFixed` fix.** Round 1's accepted patch on `src/CartPanel.jsx:11`
   was `item.price.toFixed(2)` → `item.price ? item.price.toFixed(2) : '0.00'` — the fix the report
   asked for.
2. **It echoed the line-number gutter into every replacement.** The localized span was shown with
   line numbers (`>   11: …`), and the model copied those numbers into its answer
   (`11:`, `   32:`), corrupting the code it was patching.
3. **esbuild's CSS loader accepted what lightningcss rejected at build.** The gutter-prefixed CSS
   passed the `apply_patch` syntax guard (esbuild with `--loader=jsx` also parses `11: …` as a
   numeric label in JSX), but `vite build`'s lightningcss minifier failed with
   `Invalid empty selector`. The guard therefore did not catch the corruption; the build did.
4. The best-snapshot rule then discarded both patches, including the correct `toFixed` fix.

**Decision:** the `line_patch` code **stays in the harness, unmaintained**, exactly as `tool_loop`
was kept after Stage 8. A follow-up arm **"A5 localized patch repair"** may be considered **after the
main results are in**, and would be clearly labelled **post-hoc**; it is **never run before the test
phase** and is not part of this sweep.

## (c) The reduced sweep: 54 runs

Arms **B, D, A1, A2** over tasks **dev-ecom-V1, dev-ecom-V2, dev-ecom-V3, dev-portfolio-1,
dev-landing-1**, with **3 trials (seeds 1, 2, 3)** because A4 best-of-3 needs three.

| arm | tasks | trials | runs |
|---|---|---|---|
| B — baseline, no system prompt | all 5 | 1, 2, 3 | **15** |
| D — baseline, stored `sys-domain` prompt, **e-commerce tasks only** | dev-ecom-V1, V2, V3 | 1, 2, 3 | **9** |
| A1 — one-shot baseline format | all 5 | 1, 2, 3 | **15** |
| A2 — planner → one-shot | all 5 | 1, 2, 3 | **15** |
| | | **total** | **54** |

D is refused by the harness on a non-e-commerce task (`RefuseToRun`, skipped, not counted); its
`sys-domain` prompt is e-commerce-specific. **B is run on all five tasks** — that is what makes the
15 — so the harness guard that refused B on non-e-commerce site types is removed in this stage
(previously `ECOMMERCE_ONLY_ARMS = ["B", "D"]`, now `["D"]`). Logged in `logs/challenges.md` and
`logs/methodology-changes.md`.

Ordering: cells are interleaved **by task and trial** (task → trial → arm) so that a pause leaves
balanced data — a prefix of the schedule contains whole (task, trial) blocks across arms. Previously
the order was arm → task → trial, which would have left an unbalanced prefix (all of B, then all of
D, …). Logged.

Pre-existing trial-1 runs from earlier stages (`A1/dev-ecom-V1/trial-1`, `A2/dev-ecom-V1/trial-1`,
`A2/dev-landing-1/trial-1`) have no `smoke_fraction`/`valid` fields and predate the sweep pin. They
are **preserved by renaming** to `trial-1.pre-sweep` (never deleted, never overwritten) and are
excluded from the sweep analysis; the sweep writes fresh `trial-1` directories.

Run command (interleaved, self-pausing):

```
python -m daedalus_agent batch --arms B,D,A1,A2 \
  --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,dev-portfolio-1,dev-landing-1 \
  --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120
# resume with the same command plus --resume
```

`--max-minutes 120` makes the batch finish the current run, unload the model, write a `paused` event
and exit 0. An `agent-system/STOP` file is honoured the same way. Never overwrite: a completed
`trial.json` is skipped; a half-written directory is renamed `.incomplete-<stamp>` and only under
`--resume`.

**Version guard stays on.** The Ollama pin is **0.40.15**; if the running build differs the run
refuses to start (`VersionDriftError`, exit 3) and it is logged. Harness bugs are fixed in new files
and logged; if a bug affects results, only the affected runs are re-run, and the old ones are kept
with a label.

Excluded from analysis, as always: any `MECHANICS_ONLY` run, and any run whose `set` is not `dev`.

## (d) A4 — best-of-3 selection, computed after the sweep, with no extra generation

A4 is **not** a new generation arm. For each **arm and task** it selects one of the three existing
trials. The rule, fixed now:

1. highest `valid` (valid first);
2. then highest `smoke_fraction` (`invalid` counts as 0);
3. then fewest check errors — the error count of the run's **final `check_result`** (0 when the
   build and gate passed);
4. then the lowest trial number.

A4's reported value is the selected trial's `smoke_fraction`. **It is reported for every arm as an
upper bound**: it selects and scores on the same metric (smoke), so it is inflated by construction —
the same caveat as `evaluation_agent/rescore/README-best-of-n.md`. It is a reference figure, not a
capability claim.

## (e) Metrics per run, and reporting

Per run: `valid`; `smoke_fraction` (over applicable checks only — `NOT_FOUND` never counts as a
pass; **invalid runs count as 0 in every mean**); model calls; tokens in and out; minutes
(`wall_seconds / 60`).

Reporting is **descriptive only**: runs, valid, mean `smoke_fraction`, A4 best-of-3
`smoke_fraction`, mean tokens in/out, mean minutes — per arm and task, and per site type — plus the
failure stage of every invalid run. **No helpful/harmful labels** are attached to any arm.

The rescored historical B/D numbers (`evaluation_agent/rescore/`) are quoted **for reference only**
and labelled: they ran on **different Ollama builds** (V1-V3 on 0.40.8, V4-V5 on 0.40.11) from this
sweep's 0.40.15, and they are not comparable.

Deliverable: a per-run CSV at `evaluation_agent/dev-sweep-results.csv`, plus the summary tables in
the stage results document and updates to `EVIDENCE.md`, `REPRODUCE.md` and `run-manifest.json`.
