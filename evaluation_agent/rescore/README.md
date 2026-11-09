# Rescore of the stored baseline B/D artifacts (Stage 9a) — REFERENCE ONLY

`rescore.csv` re-scores the **stored** sys-domain baseline artifacts with the generic smoke
suite (`evaluation_agent/smoke_v2.py`). Nothing under `results-sys-domain/` was written to; the
script only reads `trial.json` and `final/dist`, and writes here.

```
python evaluation_agent/rescore/rescore.py     # regenerates rescore.csv
```

## Why these numbers are NOT comparable to agent-system runs

The stored B/D cells were generated on **two different Ollama builds**:

| build | cells | note |
|---|---|---|
| **0.40.8** | V1, V2, V3 (both conditions) | before the 2026-10-26 pin amendment |
| **0.40.11** | V4, V5 (both conditions) | after Ollama auto-updated during the thermal pause |

The agent-system runs use **0.40.15**. A model upgrade can change generation, so a smoke score
here and a smoke score from an agent-system run are **not** the same measurement. These numbers
are recorded for reference only; a valid comparison needs the baseline arms re-run on 0.40.15.

The `ollama_version` column carries the per-cell build. The two "V4/V5 on 0.40.11" rows are not
comparable with the "V1-V3 on 0.40.8" rows either.

## Scope

* Source: `results-sys-domain/<V>/<B|D>/trial-1..3` (5 variants × 2 conditions × 3 trials = 30).
* **Valid apps only**: a cell is included when the stored `trial.json` has `passed = true` and a
  `final/dist/index.html` exists. 3 cells were skipped (`V2/B/trial-3`, `V4/B/trial-3`,
  `V5/B/trial-3`: `passed = false`). 27 of 30 rows.
* Smoke: `smoke_v2.run_smoke(dist, site_type="ecommerce")` — 5 core checks (S1-S5) + 3
  e-commerce checks (E-a, E-b, E-c). `NOT_FOUND` never counts as a pass. `fraction = score / applicable`.

## Results

| variant/condition | n | mean fraction | min | max | build | E-a/E-b/E-c passes |
|---|---|---|---|---|---|---|
| V1/B | 3 | 0.625 | 0.62 | 0.62 | 0.40.8 | 0/0/3 |
| V1/D | 3 | 0.833 | 0.75 | 1.00 | 0.40.8 | 1/1/3 |
| V2/B | 2 | 0.688 | 0.62 | 0.75 | 0.40.8 | 1/1/2 |
| V2/D | 3 | 0.750 | 0.62 | 0.88 | 0.40.8 | 1/0/3 |
| V3/B | 3 | 0.542 | 0.50 | 0.62 | 0.40.8 | 0/0/3 |
| V3/D | 3 | 0.750 | 0.75 | 0.75 | 0.40.8 | 0/0/3 |
| V4/B | 2 | 0.750 | 0.62 | 0.88 | 0.40.11 | 1/0/2 |
| V4/D | 3 | 0.917 | 0.75 | 1.00 | 0.40.11 | 2/2/3 |
| V5/B | 2 | 0.688 | 0.62 | 0.75 | 0.40.11 | 0/0/2 |
| V5/D | 3 | 0.750 | 0.75 | 0.75 | 0.40.11 | 0/0/3 |
| **overall B** | 12 | **0.646** | | | | |
| **overall D** | 15 | **0.800** | | | | |

S1 (mounts / no console errors) and S5 (no NaN/undefined) pass in every valid cell; the losses
are concentrated in S2 (repeated items / sections), S3 (375 px overflow) and the e-commerce
interaction checks. On this stored sample the `sys-domain` system prompt (D) scores higher than
no system prompt (B); with the build split and n=12-15 these are descriptive counts, not a
tested difference.
