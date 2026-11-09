#!/usr/bin/env python3
"""One CSV row per run, for analysis.

  python tools_cli/runs_to_csv.py <runs_root> [out.csv]
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent.trace import read_events  # noqa: E402

COLUMNS = ["arm", "task_id", "trial", "set", "status", "failure_stage", "valid", "rounds",
           "tokens_in", "tokens_out", "model_calls", "tool_actions", "wall_seconds",
           "smoke_fraction", "smoke_score", "smoke_applicable", "smoke_pass", "smoke_not_found",
           "mechanics_only", "path"]


def _smoke(trace_path: Path) -> tuple[int | None, int | None]:
    if not trace_path.exists():
        return None, None
    score = applicable = None
    for e in read_events(trace_path):
        if e["type"] == "smoke_result":
            score, applicable = e.get("score"), e.get("applicable")
    return score, applicable


def collect(runs_root: Path) -> list[dict]:
    rows = []
    for tj in sorted(runs_root.glob("*/*/trial-*/trial.json")):
        rec = json.loads(tj.read_text())
        score, applicable = _smoke(tj.parent / "trace.jsonl")
        rows.append({
            "arm": rec.get("arm"), "task_id": rec.get("task_id") or rec.get("prompt_id"),
            "trial": rec.get("trial"), "set": rec.get("set"),
            "status": rec.get("status"),
            "failure_stage": rec.get("failure_stage"),
            # Stage 9a: `valid` is uniform across arms; smoke_* come from trial.json when
            # present (Stage 9a+) and fall back to the last smoke_result in the trace.
            "valid": rec.get("valid", rec.get("passed")),
            "rounds": rec.get("repair_rounds", rec.get("attempts_used")),
            "tokens_in": (rec.get("tokens") or {}).get("in"),
            "tokens_out": (rec.get("tokens") or {}).get("out"),
            "model_calls": rec.get("model_calls"),
            "tool_actions": rec.get("tool_actions"),
            "wall_seconds": rec.get("wall_seconds"),
            "smoke_fraction": rec.get("smoke_fraction"),
            "smoke_score": rec.get("smoke_score", score),
            "smoke_applicable": rec.get("smoke_applicable", applicable),
            "smoke_pass": rec.get("smoke_pass"),
            "smoke_not_found": rec.get("smoke_not_found"),
            "mechanics_only": (rec.get("flags") or {}).get("mechanics_only"),
            "path": str(tj.parent),
        })
    return rows


def main(argv=None):
    argv = argv or sys.argv[1:]
    if not argv:
        print(__doc__)
        return 2
    runs_root = Path(argv[0])
    out = Path(argv[1]) if len(argv) > 1 else runs_root / "runs.csv"
    rows = collect(runs_root)
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=COLUMNS)
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(f"wrote {out} ({len(rows)} runs)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
