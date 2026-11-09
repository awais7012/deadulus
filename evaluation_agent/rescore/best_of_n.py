#!/usr/bin/env python3
"""Free best-of-n analysis (Stage 9c, no model run).

Reads rescore/rescore.csv and computes, per variant (V1-V5) and condition (B/D):
  * valid apps (n)
  * mean smoke_fraction over the 3 trials (an invalid/missing trial counts as 0)
  * best-of-3 smoke_fraction (max over the trials, invalid = 0)
  * their difference
plus totals per condition and per Ollama set (V1-V3 on 0.40.8, V4-V5 on 0.40.11).

Writes rescore/best-of-n.csv. This is an UPPER BOUND: selecting and scoring on the same
metric inflates the number.

  python evaluation_agent/rescore/best_of_n.py
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
TRIALS = (1, 2, 3)
SETS = {"0.40.8": ("V1", "V2", "V3"), "0.40.11": ("V4", "V5")}
COLUMNS = ["level", "scope", "variant", "condition", "n_valid", "n_trials",
           "mean_fraction", "best_of_3", "difference", "note"]


def load_fractions() -> dict[tuple[str, str, int], float]:
    """(variant, condition, trial) -> smoke fraction; missing rows are absent."""
    out = {}
    with (HERE / "rescore.csv").open() as fh:
        for r in csv.DictReader(fh):
            out[(r["variant"], r["condition"], int(r["trial"]))] = float(r["fraction"])
    return out


def cell_stats(fr: dict, variant: str, condition: str) -> dict:
    vals = [fr.get((variant, condition, t), 0.0) for t in TRIALS]
    n_valid = sum(1 for t in TRIALS if (variant, condition, t) in fr)
    return {"n_valid": n_valid, "mean": sum(vals) / len(TRIALS), "best": max(vals)}


def group_stats(fr: dict, variants, conditions) -> dict:
    means, bests, n = [], [], 0
    for v in variants:
        for c in conditions:
            s = cell_stats(fr, v, c)
            means.append(s["mean"])
            bests.append(s["best"])
            n += s["n_valid"]
    mean = sum(means) / len(means) if means else 0.0
    mean_best = sum(bests) / len(bests) if bests else 0.0
    return {"n_valid": n, "mean": mean, "best": mean_best, "difference": mean_best - mean}


def main(argv=None) -> int:
    fr = load_fractions()
    variants = ["V1", "V2", "V3", "V4", "V5"]
    conditions = ["B", "D"]
    rows = []
    for v in variants:
        for c in conditions:
            s = cell_stats(fr, v, c)
            rows.append({"level": "cell", "scope": f"{v}/{c}", "variant": v, "condition": c,
                         "n_valid": s["n_valid"], "n_trials": len(TRIALS),
                         "mean_fraction": round(s["mean"], 4),
                         "best_of_3": round(s["best"], 4),
                         "difference": round(s["best"] - s["mean"], 4),
                         "note": "selecting and scoring on this metric inflates it"})
    for c in conditions:
        g = group_stats(fr, variants, [c])
        rows.append({"level": "condition", "scope": c, "variant": "", "condition": c,
                     "n_valid": g["n_valid"], "n_trials": 3,
                     "mean_fraction": round(g["mean"], 4), "best_of_3": round(g["best"], 4),
                     "difference": round(g["difference"], 4),
                     "note": "mean over the 5 variants of the per-variant mean / best-of-3"})
    for name, vs in SETS.items():
        g = group_stats(fr, vs, conditions)
        rows.append({"level": "set", "scope": name, "variant": "", "condition": "B+D",
                     "n_valid": g["n_valid"], "n_trials": 3,
                     "mean_fraction": round(g["mean"], 4), "best_of_3": round(g["best"], 4),
                     "difference": round(g["difference"], 4),
                     "note": f"variants {'/'.join(vs)} on this Ollama build"})

    out = HERE / "best-of-n.csv"
    with out.open("w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=COLUMNS)
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(f"wrote {out} ({len(rows)} rows)")
    for r in rows:
        print(f"  {r['level']:<9} {r['scope']:<9} n={r['n_valid']:>2} "
              f"mean={r['mean_fraction']} best3={r['best_of_3']} diff={r['difference']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
