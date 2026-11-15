#!/usr/bin/env python3
"""Panel v2 analysis: per-arm means, the six registered conditions, and a descriptive bootstrap CI.

Scoring is the registered one: a cell is **invalid = 0**; a valid cell scores its `smoke_fraction`.
The six conditions in addendum 12 §5 are evaluated exactly as written; the bootstrap interval and the
per-cell table are reported and are **not** decision inputs.

The exploratory arm (`D2_KB_WEB`, runs from `runs/PANEL-V2/EXPLORATORY`) is analysed separately and is
never compared as a fifth confirmatory arm.

  python3 evaluation_agent/panel_analysis.py
"""
from __future__ import annotations

import json
import random
import statistics
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
ROOT = REPO / "agent-system" / "runs" / "PANEL-V2"
EXP = ROOT / "EXPLORATORY"
TASKS = ["dev-booking-1", "dev-dashboard-1", "dev-blog-1", "dev-quiz-1"]
PRIMARY = ["A1", "D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE"]
EXPLORATORY = ["D2_KB_WEB"]
OUT_JSON = REPO / "logs" / "panel-analysis.json"
BOOTSTRAP_N = 10000
BOOTSTRAP_SEED = 20261115


def read_cells(root: Path, arms: list[str]) -> dict:
    cells = {}
    for tj in sorted(root.glob("*/*/trial-*/trial.json")):
        rec = json.loads(tj.read_text())
        arm = rec.get("arm")
        if arm not in arms:
            continue
        key = (arm, rec.get("task_id"), int(rec.get("trial")))
        trace = tj.parent / "trace.jsonl"
        exposure = discipline = None
        if trace.exists():
            for line in trace.read_text(errors="replace").splitlines():
                try:
                    ev = json.loads(line)
                except Exception:
                    continue
                if ev.get("type") == "note" and ev.get("message") == "d2_exposure":
                    exposure = ev
                if ev.get("type") == "note" and ev.get("message") == "template_discipline":
                    discipline = ev
        valid = bool(rec.get("valid"))
        frac = rec.get("smoke_fraction")
        score = 0.0 if not valid else (float(frac) if frac is not None else 0.0)
        cells[key] = {"arm": arm, "task": rec.get("task_id"), "trial": key[2],
                      "status": rec.get("status"), "valid": valid,
                      "smoke_score": rec.get("smoke_score"),
                      "smoke_applicable": rec.get("smoke_applicable"),
                      "smoke_fraction": frac, "score": round(score, 4),
                      "failure_stage": rec.get("failure_stage"),
                      "smoke_error": rec.get("smoke_error"),
                      "kb_tokens": (exposure or {}).get("kb_tokens"),
                      "components_shown": (exposure or {}).get("components_shown"),
                      "tamper": (discipline or {}).get("tamper") or []}
    return cells


def arm_stats(cells: dict, arm: str) -> dict:
    rows = [c for c in cells.values() if c["arm"] == arm]
    scores = [c["score"] for c in rows]
    by_task = {}
    for t in TASKS:
        vals = [c["score"] for c in rows if c["task"] == t]
        by_task[t] = round(statistics.mean(vals), 4) if vals else None
    return {"arm": arm, "n": len(rows), "valid": sum(1 for c in rows if c["valid"]),
            "mean": round(statistics.mean(scores), 4) if scores else None,
            "median": round(statistics.median(scores), 4) if scores else None,
            "min": min(scores) if scores else None, "max": max(scores) if scores else None,
            "by_task": by_task,
            "mean_kb_tokens": round(statistics.mean([c["kb_tokens"] for c in rows if c["kb_tokens"]]), 1)
            if any(c["kb_tokens"] for c in rows) else None,
            "tamper_events": sum(len(c["tamper"]) for c in rows),
            "infra_failures": [f"{c['task']}/t{c['trial']}" for c in rows if c["smoke_error"]]}


def bootstrap_ci(scores: list[float], n=BOOTSTRAP_N, seed=BOOTSTRAP_SEED) -> tuple[float, float]:
    rng = random.Random(seed)
    means = []
    for _ in range(n):
        means.append(statistics.mean(rng.choices(scores, k=len(scores))))
    means.sort()
    return round(means[int(0.025 * n)], 4), round(means[int(0.975 * n) - 1], 4)


def conditions(cells: dict, arm: str, a1: dict) -> dict:
    rows = [c for c in cells.values() if c["arm"] == arm]
    scores = [c["score"] for c in rows]
    mean = statistics.mean(scores)
    by_task = {t: statistics.mean([c["score"] for c in rows if c["task"] == t]) for t in TASKS}
    a1_task = a1["by_task"]
    worst = min(((t, round(by_task[t] - a1_task[t], 4)) for t in TASKS), key=lambda x: x[1])
    c1 = mean >= a1["mean"] + 0.05
    c2 = a1["valid"] - 1 <= sum(1 for c in rows if c["valid"])
    c3 = worst[1] >= -0.10
    if arm in ("D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE"):
        c4 = sum(len(c["tamper"]) for c in rows) == 0
        c4_detail = f"tamper events {sum(len(c['tamper']) for c in rows)}"
    else:
        over = [c["kb_tokens"] for c in rows if c["kb_tokens"] and c["kb_tokens"] > 1600]
        c4 = not over
        c4_detail = f"max kb_tokens {max([c['kb_tokens'] or 0 for c in rows])}"
    c5 = all(not c["smoke_error"] for c in rows)
    c6 = sum(1 for t in TASKS if by_task[t] >= a1_task[t]) >= 3
    return {"arm": arm, "mean": round(mean, 4), "valid": sum(1 for c in rows if c["valid"]),
            "by_task": {t: round(v, 4) for t, v in by_task.items()},
            "worst_task_delta": worst,
            "c1_mean_ge_a1_plus_005": c1, "c2_valid_ge_a1_minus_1": c2,
            "c3_no_task_below_a1_by_010": c3, "c4_discipline": c4, "c4_detail": c4_detail,
            "c5_no_unexplained_infra": c5, "c6_ge_a1_on_3_of_4_tasks": c6,
            "passes": all((c1, c2, c3, c4, c5, c6))}


def main() -> int:
    cells = read_cells(ROOT, PRIMARY)
    exp_cells = read_cells(EXP, EXPLORATORY)
    if len(cells) != 48:
        print(f"!! expected 48 primary cells, found {len(cells)} — analysis will be incomplete")
    stats = {arm: arm_stats(cells, arm) for arm in PRIMARY}
    a1 = stats["A1"]
    result = {"cells_primary": len(cells), "cells_exploratory": len(exp_cells),
              "scoring": "invalid = 0; valid cell scores its smoke_fraction",
              "arms": stats, "conditions": {}, "bootstrap": {}}
    for arm in PRIMARY[1:]:
        result["conditions"][arm] = conditions(cells, arm, a1)
        scores = [c["score"] for c in cells.values() if c["arm"] == arm]
        result["bootstrap"][arm] = bootstrap_ci(scores)
    scores_a1 = [c["score"] for c in cells.values() if c["arm"] == "A1"]
    result["bootstrap"]["A1"] = bootstrap_ci(scores_a1)
    if exp_cells:
        result["exploratory"] = arm_stats(exp_cells, "D2_KB_WEB")
        result["bootstrap"]["D2_KB_WEB"] = bootstrap_ci(
            [c["score"] for c in exp_cells.values()])
    OUT_JSON.write_text(json.dumps(result, indent=2) + "\n")

    print(f"primary cells: {len(cells)} | exploratory cells: {len(exp_cells)}")
    print(f"\n{'arm':<24}{'n':>3}{'valid':>7}{'mean':>8}{'min':>7}{'max':>7}  by task")
    for arm in PRIMARY:
        s = stats[arm]
        bt = " ".join(f"{t.split('-')[1][:4]}={v:.2f}" for t, v in s["by_task"].items())
        print(f"{arm:<24}{s['n']:>3}{s['valid']:>7}{s['mean']:>8.3f}{s['min']:>7.2f}{s['max']:>7.2f}  {bt}")
    if exp_cells:
        s = result["exploratory"]
        bt = " ".join(f"{t.split('-')[1][:4]}={v:.2f}" for t, v in s["by_task"].items())
        print(f"{'D2_KB_WEB (exploratory)':<24}{s['n']:>3}{s['valid']:>7}{s['mean']:>8.3f}"
              f"{s['min']:>7.2f}{s['max']:>7.2f}  {bt}")
    print(f"\n{'arm':<24}{'c1':>4}{'c2':>4}{'c3':>4}{'c4':>4}{'c5':>4}{'c6':>4}  passes  worst task delta")
    for arm, c in result["conditions"].items():
        flags = "".join("  Y " if c[k] else "  N "
                        for k in ("c1_mean_ge_a1_plus_005", "c2_valid_ge_a1_minus_1",
                                  "c3_no_task_below_a1_by_010", "c4_discipline",
                                  "c5_no_unexplained_infra", "c6_ge_a1_on_3_of_4_tasks"))
        print(f"{arm:<24}{flags}  {str(c['passes']):<6}  {c['worst_task_delta']}  ({c['c4_detail']})")
    print("\nbootstrap 95% CI (descriptive only):")
    for arm, ci in result["bootstrap"].items():
        print(f"   {arm:<24}{ci}")
    print(f"\nwrote {OUT_JSON.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
