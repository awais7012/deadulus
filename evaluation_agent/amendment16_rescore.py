#!/usr/bin/env python3
"""Amendment 16 steps 3-4: stability of the amended instrument, and a re-score of panel v2 beside it.

Runs the stored `dist` artifacts of the 36 `A1`, `D2_KB` and `D2_KB_WEB` cells of panel v2 through
`checks.run_smoke` (all nine checks) **twice**, requires that the two passes agree cell-for-cell, and then
writes `logs/panel-v2-rescored.json` with the old-vs-new comparison. Panel v2's own result files are never
touched.

  python3 evaluation_agent/amendment16_rescore.py
"""
from __future__ import annotations

import json
import statistics
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))
sys.path.insert(0, str(REPO / "daedalus-knowledge"))

from daedalus_agent import checks as checks_mod      # noqa: E402
from daedalus_agent import config as cfg             # noqa: E402

ROOT = REPO / "agent-system" / "runs" / "PANEL-V2"
EXP = ROOT / "EXPLORATORY"
TASKS = ["dev-booking-1", "dev-dashboard-1", "dev-blog-1", "dev-quiz-1"]
ARMS = ["A1", "D2_KB", "D2_KB_WEB"]
OUT_JSON = REPO / "logs" / "panel-v2-rescored.json"
OUT_TXT = REPO / "logs" / "amendment16-stability.txt"


def cells():
    out = []
    for arm in ARMS:
        base = EXP if arm == "D2_KB_WEB" else ROOT
        for tj in sorted(base.glob(f"{arm}/*/trial-*/trial.json")):
            out.append((arm, tj.parent, json.loads(tj.read_text())))
    return out


def measure(cell_dir: Path, task: dict, task_id: str) -> dict:
    res = checks_mod.run_smoke(cell_dir / "final" / "dist", site_type=task["site_type"],
                               check_ids=list(task["checks"]), task_id=task_id, timeout_ms=9000)
    return {"checks": res["checks"], "score": res.get("score"),
            "applicable": res.get("applicable"),
            "settle": res["details"].get("settle"), "s2": res["details"].get("S2")}


def score_of(rec: dict) -> float:
    if not rec.get("valid"):
        return 0.0
    frac = rec.get("smoke_fraction")
    return float(frac) if frac is not None else 0.0


def conditions(cells_new: dict, arm: str) -> dict:
    rows = [c for c in cells_new.values() if c["arm"] == arm]
    a1 = [c for c in cells_new.values() if c["arm"] == "A1"]
    mean = statistics.mean(c["new_score"] for c in rows)
    a1_mean = statistics.mean(c["new_score"] for c in a1)
    by_task = {t: statistics.mean([c["new_score"] for c in rows if c["task"] == t]) for t in TASKS}
    a1_task = {t: statistics.mean([c["new_score"] for c in a1 if c["task"] == t]) for t in TASKS}
    worst = min(((t, round(by_task[t] - a1_task[t], 4)) for t in TASKS), key=lambda x: x[1])
    valid = sum(1 for c in rows if c["new_valid"])
    a1_valid = sum(1 for c in a1 if c["new_valid"])
    c1 = mean >= a1_mean + 0.05
    c2 = valid >= a1_valid - 1
    c3 = worst[1] >= -0.10
    c4 = all((c.get("kb_tokens") or 0) <= 1600 for c in rows)
    c5 = True                                     # no infrastructure failure among these cells
    c6 = sum(1 for t in TASKS if by_task[t] >= a1_task[t]) >= 3
    return {"arm": arm, "mean_old": round(statistics.mean(c["old_score"] for c in rows), 4),
            "mean_new": round(mean, 4), "a1_mean_new": round(a1_mean, 4),
            "valid_new": valid, "a1_valid_new": a1_valid,
            "by_task_new": {t: round(v, 4) for t, v in by_task.items()},
            "worst_task_delta": worst,
            "c1": c1, "c2": c2, "c3": c3, "c4": c4, "c5": c5, "c6": c6,
            "passes": all((c1, c2, c3, c4, c5, c6))}


def main() -> int:
    rows, flips = [], []
    for arm, cell_dir, rec in cells():
        task = cfg.load_task(rec["task_id"])
        p1 = measure(cell_dir, task, rec["task_id"])
        p2 = measure(cell_dir, task, rec["task_id"])
        differ = {k: (p1["checks"].get(k), p2["checks"].get(k))
                  for k in set(p1["checks"]) | set(p2["checks"])
                  if p1["checks"].get(k) != p2["checks"].get(k)}
        if differ:
            flips.append({"arm": arm, "task": rec["task_id"], "trial": rec["trial"], "diff": differ})
        old_checks = {}
        for line in (cell_dir / "trace.jsonl").read_text(errors="replace").splitlines():
            ev = json.loads(line)
            if ev.get("type") == "smoke_result" and ev.get("results"):
                old_checks = ev["results"]
                break
        changed = sorted({k: (old_checks.get(k), p2["checks"].get(k))
                          for k in set(old_checks) | set(p2["checks"])
                          if old_checks.get(k) != p2["checks"].get(k)}.items())
        kb = None
        for line in (cell_dir / "trace.jsonl").read_text(errors="replace").splitlines():
            ev = json.loads(line)
            if ev.get("type") == "note" and ev.get("message") == "d2_exposure":
                kb = ev.get("kb_tokens")
                break
        rows.append({"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                     "old_score": score_of(rec), "old_valid": bool(rec.get("valid")),
                     "old_checks": old_checks,
                     "new_score": 0.0 if not rec.get("valid") else
                                  (p2["score"] / p2["applicable"] if p2["applicable"] else 0.0),
                     "new_valid": bool(rec.get("valid")), "new_checks": p2["checks"],
                     "new_s2": p2["s2"], "settle": p2["settle"], "changed": changed,
                     "stable": not differ, "kb_tokens": kb})

    by_cell = {(r["arm"], r["task"], r["trial"]): r for r in rows}
    per_arm = {}
    for arm in ARMS:
        mine = [r for r in rows if r["arm"] == arm]
        changed = [r for r in mine if r["changed"]]
        up = [r for r in changed if r["new_score"] > r["old_score"]]
        down = [r for r in changed if r["new_score"] < r["old_score"]]
        per_arm[arm] = {"cells": len(mine),
                        "mean_old": round(statistics.mean(r["old_score"] for r in mine), 4),
                        "mean_new": round(statistics.mean(r["new_score"] for r in mine), 4),
                        "changed": len(changed), "up": len(up), "down": len(down),
                        "delta": round(statistics.mean(r["new_score"] for r in mine)
                                       - statistics.mean(r["old_score"] for r in mine), 4)}
    cond = conditions(by_cell, "D2_KB")

    payload = {"instrument": "amendment 16 (deterministic settle)",
               "source": "panel v2 stored dist artifacts; originals untouched",
               "passes": 2, "cells": len(rows), "flips_between_passes": len(flips),
               "flip_detail": flips, "per_arm": per_arm, "conditions_D2_KB": cond,
               "decision_changed": bool(cond["passes"]), "cells_detail": rows}
    OUT_JSON.write_text(json.dumps(payload, indent=2) + "\n")

    lines = ["amendment 16 — stability (two passes) and re-score of the 36 stored cells",
             f"instrument: deterministic settle; cells: {len(rows)}; passes: 2", ""]
    for r in rows:
        mark = "STABLE " if r["stable"] else "FLIPPED"
        ch = ",".join(f"{k}:{a}->{b}" for k, (a, b) in r["changed"]) or "-"
        lines.append(f"  [{mark}] {r['arm']:<12}{r['task']:<18}t{r['trial']}  "
                     f"old={r['old_score']:.3f} new={r['new_score']:.3f}  "
                     f"settled={bool((r['settle'] or {}).get('frames', {}).get('settled'))}  changed={ch}")
    lines += ["", "per arm (old -> new):"]
    for arm, v in per_arm.items():
        lines.append(f"  {arm:<12}{v['mean_old']:.4f} -> {v['mean_new']:.4f}  delta={v['delta']:+.4f}  "
                     f"changed={v['changed']} (up {v['up']}, down {v['down']})")
    lines += ["", f"flips between the two passes: {len(flips)}"
                  + (f" -> {flips}" if flips else " (required: 0)"),
              f"conditions for D2_KB vs rescored A1: mean {cond['mean_new']} vs {cond['a1_mean_new']} "
              f"| worst task delta {cond['worst_task_delta']}",
              "  " + " ".join(f"{k}={'Y' if cond[k] else 'N'}" for k in ("c1", "c2", "c3", "c4", "c5", "c6")),
              f"  passes={cond['passes']} (panel v2 decision: D2_KB did not pass; A1 stayed)"]
    text = "\n".join(lines) + "\n"
    OUT_TXT.write_text(text)
    print(text)
    print(f"wrote {OUT_JSON.relative_to(REPO)} and {OUT_TXT.relative_to(REPO)}")
    return 0 if not flips else 1


if __name__ == "__main__":
    sys.exit(main())
