# sys-domain experiment — B (no system prompt) vs D (sys-domain)

`qwen2.5-coder:7b` only. 5 variants x 2 conditions x 3 trials = 30 generations, interleaved, 20 s apart. Valid = extracted, builds, passes the TEMPLATE_DEFAULT gate, loads with no console/page error and no failed resource. Smoke = 0-5 variant-agnostic checks; NOT_FOUND never counts as a pass.

## Per variant and condition

| variant | condition | Ollama build | valid apps | attempt-1 passes | smoke mean | avg output tok | avg wall s |
|---|---|---|---|---|---|---|---|
| V1 | B | 0.40.8 | 3/3 | 3/3 | 3.33/5 | 1392.3 | 121.2 |
| V1 | D | 0.40.8 | 3/3 | 3/3 | 3.67/5 | 2382.7 | 237.4 |
| V2 | B | 0.40.8 | 2/3 | 1/3 | 2.0/5 | 1403.5 | 144.2 |
| V2 | D | 0.40.8 | 3/3 | 3/3 | 2.67/5 | 2480.7 | 298.7 |
| V3 | B | 0.40.8 | 3/3 | 3/3 | 2.0/5 | 1115.0 | 133.7 |
| V3 | D | 0.40.8 | 3/3 | 3/3 | 3.0/5 | 2216.3 | 280.8 |
| V4 | B | 0.40.11 | 2/3 | 2/3 | 3.0/5 | 1574.5 | 137.0 |
| V4 | D | 0.40.11 | 3/3 | 3/3 | 4.33/5 | 2592.7 | 237.6 |
| V5 | B | 0.40.11 | 2/3 | 0/3 | 2.5/5 | 2148.5 | 194.5 |
| V5 | D | 0.40.11 | 3/3 | 3/3 | 3.0/5 | 2358.3 | 240.4 |

## Totals: in-domain (V1-V3) vs held-out (V4-V5)

| set | condition | valid apps | attempt-1 passes | smoke mean | avg output tok | avg wall s |
|---|---|---|---|---|---|---|
| in-domain V1-V3 | B | 8/9 | 7/9 | 2.67/5 | 1303.6 | 133.0 |
| in-domain V1-V3 | D | 9/9 | 9/9 | 3.0/5 | 2359.9 | 272.3 |
| held-out V4-V5 | B | 4/6 | 2/6 | 2.0/5 | 1861.5 | 165.8 |
| held-out V4-V5 | D | 6/6 | 6/6 | 3.0/5 | 2475.5 | 239.0 |

## Invalid runs (failure stage)

| variant | condition | trial | outcome | failure stage |
|---|---|---|---|---|
| V2 | B | 3 | UNRESOLVED at cap | runtime |
| V4 | B | 3 | UNRESOLVED at cap | runtime |
| V5 | B | 3 | UNRESOLVED at cap | runtime |

## Smoke-check coverage (NOT_FOUND disclosure)

`NOT_FOUND` means the check could not be evaluated, not that the app failed; it never counts as a pass. Counts are of cells, per set and condition.

| set | condition | cells | check 3 add-to-cart NOT_FOUND | check 5 remove NOT_FOUND |
|---|---|---|---|---|
| in-domain V1-V3 | B | 9 | 9 | 8 |
| in-domain V1-V3 | D | 9 | 8 | 8 |
| held-out V4-V5 | B | 6 | 6 | 6 |
| held-out V4-V5 | D | 6 | 4 | 4 |

## Pre-registered decision rule — mechanical part

Held-out set only (V4-V5). Recorded before the run in `evaluation/sys-domain-plan.md`.

- valid apps, D vs B: 6 vs 4 → D not lower: **yes**
- smoke mean, D vs B: 3.0 vs 2.0 → D not lower: **yes**
- human UI median, D vs B: **pending** (no human sheet yet)
- HARMFUL mechanical trigger (valid lower by >= 2 of 6): **no**

**Verdict: PENDING human scores.** The rule needs the median human UI from the blind pack, which is not collected yet. The mechanical preconditions are recorded above; no label (HELPFUL / HARMFUL / NO CLEAR EFFECT) is assigned until the human sheet exists.

**n = 3 per cell: descriptive only. Ceilings may hide effects** — B may already be near the maximum, which compresses any difference between the conditions.

Human scores are **pending**; nothing about them is computed or interpreted here.
