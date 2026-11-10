# Dev sweep plan — addendum 4 (Stage 10b): the remaining A2 cells are cut

`dev-sweep-plan.md` (sha256 `8cc1d8710d406308eedd887e6a5dc1e33ee58ff988cb5c18796736d7a85190d3`),
addenda 1 (`ca9296c2…`), 2 (`7b3a28fe…`) and 3 (`e5d9f3a4…`) are **unchanged**. This addendum is
committed **before** the cells it removes are run.

## Reason

`evaluation_agent/a2-diagnosis.md` (read-only, from the 23 completed runs) found that A2 costs far
more than A1 and fails for a structural reason:

* **Cost:** A2's mean input is 12,546 tokens vs A1's 3,012 (×4.2) and its mean wall time is
  9.5 min vs 3.6 (×2.6), for one extra planner call plus a repair loop that re-sends the whole
  conversation (input grows 2.8k → 9.7k per round).
* **Failure mode:** both A2 build failures are **plan-induced multi-file contract** errors — a
  mis-pathed `../data` import and an invented `cartSlice.js` that never exports what is imported.
  A1's app has **one** import edge; A2's has **four to six**. A2 also loses the S3 375 px overflow
  check in every run that produced a measurable app, while A1 passed it in all six.
* A2 is 3/5 valid with `smoke_fraction` 0.375-0.625; A1 is 6/6 valid at 0.750 every time.

**Further A2 trials on e-commerce tasks would add cost, not information**: the mechanism is
identified, and more of the same task family would only re-measure a known failure mode at ~10
minutes and ~10k tokens per run.

## Change

| | remaining before this addendum | remaining after |
|---|---|---|
| B | 9 (dev-ecom-V3 t1-3, dev-portfolio-1 t1-3, dev-landing-1 t1-3) | **9 — unchanged** |
| D | 3 (dev-ecom-V3 t1-3) | **3 — unchanged** |
| A1 | 9 (dev-ecom-V3 t1-3, dev-portfolio-1 t1-3, dev-landing-1 t1-3) | **9 — unchanged** |
| A2 | 10 | **2 — dev-portfolio-1 trial 1 and dev-landing-1 trial 1 only** |
| **total** | 31 | **23** |

**A2 cells cut (8):** `dev-ecom-V2/trial-3`, `dev-ecom-V3/trials 1-3`,
`dev-portfolio-1/trials 2-3`, `dev-landing-1/trials 2-3`.

The two A2 cells that remain cover the **other two site types** — the only A2 evidence the sweep
does not already have (all five completed A2 runs are e-commerce) — at a cost of two runs.

Effect on the planned matrix: the sweep is now **46 runs** (54 − 8) instead of 54.

**This decision is made before seeing any result for the cut cells**: none of them has been run and
none will be. They are recorded as **CUT (by addendum 4)**, which is not the same as a failure, and
they will be reported as such.

## How it is run

`batch` takes one `--arms` / `--tasks` / `--trials` set, so the reduced matrix is executed as two
`--resume` invocations (no code change):

```bash
# 1) the two remaining A2 cells first, so the reduced A2 arm is complete
python -m daedalus_agent batch --arms A2 --tasks dev-portfolio-1,dev-landing-1 --trials 1 \
    --set dev --cooldown 20 --max-minutes 120 --resume
# 2) everything else (B, D, A1), interleaved by task and trial as before
python -m daedalus_agent batch --arms B,D,A1 \
    --tasks dev-ecom-V3,dev-portfolio-1,dev-landing-1 --trials 1,2,3 \
    --set dev --cooldown 20 --max-minutes 120 --resume
```

Everything else in addendum 3 still holds: `set=dev`, the 0.40.15 pin (the version guard stops a
run before its first call on a mismatch), `--cooldown 20`, `--max-minutes 120` with the graceful
`paused` event, the `agent-system/STOP` sentinel, write-once results, and the pre-sweep runs kept
as `trial-1.pre-sweep/`. Completed cells are skipped by `--resume`; nothing is overwritten.

**Analysis impact, stated up front:** A4 for A2 is computed from **7 A2 runs** (5 completed + these
2) instead of 15, and A2's per-arm means cover two site types only where B/A1/D cover three. A2's
numbers are therefore thinner than the other arms' and are reported with that footnote. A4 remains
an upper bound (it selects and scores on the same metric). No tuning, no test task, no paid model.
