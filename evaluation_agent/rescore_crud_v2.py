#!/usr/bin/env python3
"""Stage 16 — re-score the stored Stage-15 runs with smoke_crud **v2** (offline, no model calls).

v1 and v2 agree on the Stage-15 fixtures, but v1 could not score a kit-built app. So that arm T can
be compared with A1 on the same instrument, every stored run on `dev-tasks-1` / `dev-lms-1` is
re-measured from its own `final/dist` with v2 — the run trees are never touched.

Writes `evaluation_agent/smoke-crud-v2-rescore.csv`.

  python evaluation_agent/rescore_crud_v2.py [--arms A1,B,K2] [--tasks dev-tasks-1,dev-lms-1]
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import smoke_v2  # noqa: E402

AGENT_SYSTEM = HERE.parent / "agent-system"
sys.path.insert(0, str(AGENT_SYSTEM))
from daedalus_agent import config as cfg  # noqa: E402


def rescore(runs_root: Path, arm: str, task_id: str, trial: int, version: str) -> dict | None:
    run_dir = runs_root / arm / task_id / f"trial-{trial}"
    dist = run_dir / "final" / "dist"
    if not (dist / "index.html").exists():
        return None
    task = cfg.load_task(task_id)
    res = smoke_v2.run_smoke(dist, site_type="other", check_ids=list(task["checks"]),
                             timeout_ms=9000, task_id=task_id, crud_version=version)
    stored = {}
    tj = run_dir / "trial.json"
    if tj.exists():
        stored = json.loads(tj.read_text())
    return {
        "arm": arm, "task": task_id, "trial": trial, "crud_version": version,
        "score": res["score"], "applicable": res["applicable"],
        "smoke_fraction": round(res["score"] / res["applicable"], 4) if res["applicable"] else None,
        "checks": ";".join(f"{c}={v}" for c, v in res["checks"].items()),
        "stored_fraction_v1": stored.get("smoke_fraction"),
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--arms", default="A1,B,K2")
    ap.add_argument("--tasks", default="dev-tasks-1,dev-lms-1")
    ap.add_argument("--trials", default="1,2,3")
    ap.add_argument("--out", default=str(HERE / "smoke-crud-v2-rescore.csv"))
    args = ap.parse_args()

    runs_root = Path(cfg.load_config().runs_root) if "runs_root" in cfg.load_config() \
        else cfg.AGENT_DIR / "runs"
    rows = []
    for arm in args.arms.split(","):
        for task in args.tasks.split(","):
            for t in args.trials.split(","):
                for version in ("v1", "v2"):
                    r = rescore(runs_root, arm, task, int(t), version)
                    if r:
                        rows.append(r)
    rows.sort(key=lambda r: (r["task"], r["arm"], r["trial"], r["crud_version"]))
    with open(args.out, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {args.out} ({len(rows)} rows)")

    # summary: v1 vs v2 per arm and task
    for task in args.tasks.split(","):
        print(f"\n=== {task}")
        for arm in args.arms.split(","):
            for v in ("v1", "v2"):
                rs = [r for r in rows if r["arm"] == arm and r["task"] == task and r["crud_version"] == v]
                if not rs:
                    continue
                mean = sum(r["smoke_fraction"] or 0 for r in rs) / len(rs)
                print(f"  {arm} {v}: {len(rs)} runs, mean {mean:.4f}, "
                      f"per trial {[r['smoke_fraction'] for r in rs]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
