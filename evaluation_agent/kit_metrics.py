#!/usr/bin/env python3
"""Stage 16 — the kit metrics for arm T / T0, computed uniformly after the fact.

Read per run (offline, no model calls, run trees untouched):

  * which example was injected, and its similarity to the model's final src/App.jsx
    (fraction of non-blank lines that appear verbatim in the injected example);
  * kit-tamper attempts (`kit_tamper` events) and non-kit extra files (`kit_extra_file`);
  * the names the model imported from './kit.jsx', split into names the kit actually exports
    and invented ones.

The `kit_overlay` / `kit_tamper` / `kit_extra_file` events are in each run's trace; the final
source is `project/src/App.jsx`. Writes `evaluation_agent/kit-metrics.csv`.

  python evaluation_agent/kit_metrics.py [--arms T,T0] [--runs-root agent-system/runs]
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
AGENT_SYSTEM = HERE.parent / "agent-system"
sys.path.insert(0, str(AGENT_SYSTEM))

from daedalus_agent import arm_kit  # noqa: E402


def events(path: Path):
    if not path.exists():
        return
    for line in path.read_text(errors="replace").splitlines():
        try:
            yield json.loads(line)
        except Exception:
            continue


def metrics_for(run_dir: Path) -> dict:
    evs = list(events(run_dir / "trace.jsonl"))
    overlay = [e for e in evs if e["type"] == "kit_overlay"]
    tamper = [e for e in evs if e["type"] == "kit_tamper"]
    extras = [e for e in evs if e["type"] == "kit_extra_file"]
    example = overlay[-1]["example"] if overlay else None
    app = run_dir / "project" / "src" / "App.jsx"
    text = app.read_text(errors="replace") if app.exists() else ""
    names = arm_kit.kit_imported_names(text)
    return {
        "example": example,
        "example_similarity": arm_kit.example_similarity(text, example) if example else None,
        "kit_tamper_events": len(tamper),
        "kit_tamper_files": ";".join(sorted({e["file"] for e in tamper})),
        "extra_files": len(extras),
        "kit_imported_known": len(names["known"]),
        "kit_imported_invented": ";".join(names["invented"]),
        "app_lines": len([ln for ln in text.splitlines() if ln.strip()]),
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--arms", default="T,T0")
    ap.add_argument("--runs-root", default=str(AGENT_SYSTEM / "runs"))
    ap.add_argument("--out", default=str(HERE / "kit-metrics.csv"))
    args = ap.parse_args()
    root = Path(args.runs_root)

    rows = []
    for arm in args.arms.split(","):
        for trial_json in sorted((root / arm).glob("*/trial-*/trial.json")):
            rec = json.loads(trial_json.read_text())
            row = {"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                   "status": rec.get("status"), "valid": rec.get("valid"),
                   "smoke_fraction": rec.get("smoke_fraction"),
                   "calls": rec.get("model_calls"),
                   "kit_tamper_events_from_record": len((rec.get("kit") or {}).get("kit_tamper_counts") or {})}
            row.update(metrics_for(trial_json.parent))
            rows.append(row)
    if not rows:
        print("no runs found")
        return 1
    with open(args.out, "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {args.out} ({len(rows)} rows)")

    for arm in args.arms.split(","):
        rs = [r for r in rows if r["arm"] == arm]
        if not rs:
            continue
        sims = [r["example_similarity"] for r in rs if r["example_similarity"] is not None]
        tampers = sum(r["kit_tamper_events"] for r in rs)
        invented = sorted({n for r in rs for n in (r["kit_imported_invented"] or "").split(";") if n})
        print(f"\n=== {arm}: {len(rs)} runs")
        print(f"  valid {sum(1 for r in rs if r['valid'])} | mean smoke_fraction "
              f"{sum((r['smoke_fraction'] or 0) for r in rs) / len(rs):.4f}")
        print(f"  example similarity: mean {sum(sims) / len(sims):.4f}" if sims else "  no example")
        print(f"  kit_tamper events: {tampers} | extra files: {sum(r['extra_files'] for r in rs)}")
        print(f"  invented kit names: {invented or 'none'}")
        print(f"  examples injected: {sorted({r['example'] for r in rs if r['example']})}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
