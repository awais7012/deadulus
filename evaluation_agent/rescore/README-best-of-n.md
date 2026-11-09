# Best-of-n analysis of the stored baseline rescore (Stage 9c) — REFERENCE ONLY

`best-of-n.csv` is computed from `rescore.csv` (the stored sys-domain B/D builds re-scored with
`smoke_v2`). Regenerate with:

```
python evaluation_agent/rescore/best_of_n.py
```

**This is an upper bound, not a result.** Selecting the best of n trials and then scoring on the
same metric inflates the number: the maximum of n noisy draws is biased upward, and nothing here
selects "best" the way a real system would (a real selector must pick without seeing the smoke
score, or must pay for the selection). **Human scores are needed** before any of this can be read as
quality; the smoke suite is a hard-coded mechanical screen, not a judgement.

`mean_fraction` is over the three trials with an invalid/missing trial counted as **0**.
`best_of_3` is the maximum over the available trials (0 if none). `difference = best_of_3 − mean`.

## Cells (variant/condition)

| variant/condition | valid n | mean (3 trials) | best-of-3 | difference |
|---|---|---|---|---|
| V1/B | 3 | 0.625 | 0.625 | 0.000 |
| V1/D | 3 | 0.833 | 1.000 | 0.167 |
| V2/B | 2 | 0.458 | 0.750 | 0.292 |
| V2/D | 3 | 0.750 | 0.875 | 0.125 |
| V3/B | 3 | 0.542 | 0.625 | 0.083 |
| V3/D | 3 | 0.750 | 0.750 | 0.000 |
| V4/B | 2 | 0.500 | 0.875 | 0.375 |
| V4/D | 3 | 0.917 | 1.000 | 0.083 |
| V5/B | 2 | 0.458 | 0.750 | 0.292 |
| V5/D | 3 | 0.750 | 0.750 | 0.000 |

## Totals

| scope | valid n | mean | best-of-3 | difference |
|---|---|---|---|---|
| **condition B** | 12 | 0.517 | 0.725 | 0.208 |
| **condition D** | 15 | 0.800 | 0.875 | 0.075 |
| **set V1-V3 (Ollama 0.40.8)** | 17 | 0.660 | 0.771 | 0.111 |
| **set V4-V5 (Ollama 0.40.11)** | 10 | 0.656 | 0.844 | 0.188 |

## Caveats

* The three invalid cells (`V2/B/trial-3`, `V4/B/trial-3`, `V5/B/trial-3`) count as 0 in the mean,
  which lowers condition B's mean; they are simply absent from `best_of_3`.
* The sources run on **two different Ollama builds** (V1-V3 on 0.40.8, V4-V5 on 0.40.11) while the
  agent-system runs use 0.40.15 — the sets are not comparable to each other or to agent-system runs.
* The gap between mean and best-of-3 is largest where runs are noisiest (V2/B, V4/B, V5/B), i.e.
  where a "pick the best" rule would gain the most from luck. That is exactly the inflation this
  README warns about.
