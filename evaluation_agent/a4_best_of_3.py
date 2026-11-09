#!/usr/bin/env python3
"""A4 — best-of-3 selection over the sweep's existing runs (Stage 10, addendum 3).

No extra generation. For each arm and task, pick one of the three trials by the rule fixed in
addendum 3, in order:

  1. highest `valid`
  2. then highest `smoke_fraction` (invalid counts as 0)
  3. then fewest check errors (the error count of the run's final `check_result`, 0 when the
     build and gate passed)
  4. then the lowest trial number

and report the selected trial's smoke_fraction. **This is an upper bound**: A4 selects and scores
on the same metric, so the number is inflated by construction (the same caveat as
`rescore/README-best-of-n.md`). It is a reference figure, not a capability claim.

  python evaluation_agent/a4_best_of_3.py            # prints the tables
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
CSV_PATH = HERE / "dev-sweep-a4.csv"


def selection_key(r: dict):
    """Sort with the best candidate first (Python sorts ascending)."""
    return (
        0 if r["valid"] else 1,                       # 1. valid first
        -float(r["smoke_fraction"] or 0.0) if r["valid"] else 0.0,   # 2. highest fraction
        int(r["check_errors"] or 0),                  # 3. fewest check errors
        int(r["trial"]),                              # 4. lowest trial number
    )


def _mean(xs) -> float:
    xs = list(xs)
    return round(sum(xs) / len(xs), 4) if xs else 0.0


def compute_a4(rows: list[dict]) -> tuple[list[dict], list[dict]]:
    """Return (per arm x task, per arm) A4 selections."""
    per_task: list[dict] = []
    for arm in sorted({r["arm"] for r in rows}):
        for task in sorted({r["task_id"] for r in rows if r["arm"] == arm}):
            grp = sorted([r for r in rows if r["arm"] == arm and r["task_id"] == task],
                         key=selection_key)
            pick = grp[0]
            fracs = [float(r["smoke_fraction"] or 0.0) if r["valid"] else 0.0 for r in grp]
            per_task.append({
                "arm": arm, "task": task, "trials": len(grp),
                "selected_trial": pick["trial"], "selected_valid": pick["valid"],
                "a4_fraction": round(float(pick["smoke_fraction"] or 0.0)
                                     if pick["valid"] else 0.0, 4),
                "mean_fraction": _mean(fracs),
                "difference": round((float(pick["smoke_fraction"] or 0.0)
                                     if pick["valid"] else 0.0) - _mean(fracs), 4),
                "note": "upper bound: selects and scores on the same metric",
            })
    per_arm: list[dict] = []
    for arm in sorted({r["arm"] for r in rows}):
        cells = [c for c in per_task if c["arm"] == arm]
        per_arm.append({
            "arm": arm, "tasks": len(cells),
            "mean_fraction": _mean(c["mean_fraction"] for c in cells),
            "a4_fraction": _mean(c["a4_fraction"] for c in cells),
            "difference": round(_mean(c["a4_fraction"] for c in cells)
                                - _mean(c["mean_fraction"] for c in cells), 4),
        })
    return per_task, per_arm


def main(argv=None) -> int:
    from dev_sweep_report import COLUMNS  # noqa: F401  (keeps the two scripts in step)
    from dev_sweep_report import load_runs

    rows = load_runs()
    if not rows:
        print("no set=dev runs found")
        return 1
    per_task, per_arm = compute_a4(rows)
    with CSV_PATH.open("w", newline="") as fh:
        cols = ["arm", "task", "trials", "selected_trial", "selected_valid", "a4_fraction",
                "mean_fraction", "difference", "note"]
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        for r in per_task:
            w.writerow(r)
    print(f"wrote {CSV_PATH} ({len(per_task)} arm x task cells)\n")
    print("| arm | task | trials | selected trial | selected valid | A4 smoke_fraction | "
          "mean | difference |")
    print("|---|---|---|---|---|---|---|---|")
    for r in per_task:
        print(f"| {r['arm']} | {r['task']} | {r['trials']} | {r['selected_trial']} | "
              f"{r['selected_valid']} | {r['a4_fraction']:.4f} | {r['mean_fraction']:.4f} | "
              f"{r['difference']:.4f} |")
    print()
    print("| arm | tasks | mean smoke_fraction | A4 mean smoke_fraction | difference |")
    print("|---|---|---|---|---|")
    for r in per_arm:
        print(f"| {r['arm']} | {r['tasks']} | {r['mean_fraction']:.4f} | "
              f"{r['a4_fraction']:.4f} | {r['difference']:.4f} |")
    return 0


if __name__ == "__main__":
    sys.exit(main())
