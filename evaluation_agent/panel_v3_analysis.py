#!/usr/bin/env python3
"""Panel v3 analysis: the two template arms against the **re-scored** A1, same six conditions.

`A1` is not re-run. Its baseline is the re-scored panel-v2 measurement taken with the same deterministic
instrument (`logs/panel-v2-rescored.json`), so the two sides of the comparison were measured by the same
instrument even though they come from different windows.

Also classifies every failing cell (alias / missing import / build / other) for the report.

  python3 evaluation_agent/panel_v3_analysis.py
"""
from __future__ import annotations

import json
import statistics
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))

from daedalus_agent import config as cfg      # noqa: E402

ROOT = REPO / "agent-system" / "runs" / "PANEL-V3"
RESCORED = REPO / "logs" / "panel-v2-rescored.json"
OUT = REPO / "logs" / "panel-v3-analysis.json"
ARMS = ["D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE"]
TASKS = ["dev-booking-1", "dev-dashboard-1", "dev-blog-1", "dev-quiz-1"]


def cells() -> dict:
    out = {}
    for arm in ARMS:
        for tj in sorted(ROOT.glob(f"{arm}/*/trial-*/trial.json")):
            rec = json.loads(tj.read_text())
            trace = tj.parent / "trace.jsonl"
            first_err, exposure, discipline = "", None, None
            for line in trace.read_text(errors="replace").splitlines():
                ev = json.loads(line)
                if ev.get("type") == "check_result" and ev.get("first_errors") and not first_err:
                    first_err = str(ev["first_errors"][0])
                if ev.get("type") == "note" and ev.get("message") == "d2_exposure":
                    exposure = ev
                if ev.get("type") == "note" and ev.get("message") == "template_discipline":
                    discipline = ev
            valid = bool(rec.get("valid"))
            frac = rec.get("smoke_fraction")
            score = 0.0 if not valid else (float(frac) if frac is not None else 0.0)
            key = (rec["arm"], rec["task_id"], int(rec["trial"]))
            out[key] = {"arm": rec["arm"], "task": rec["task_id"], "trial": key[2],
                        "status": rec.get("status"), "valid": valid,
                        "score": round(score, 4), "smoke_score": rec.get("smoke_score"),
                        "smoke_applicable": rec.get("smoke_applicable"),
                        "failure_stage": rec.get("failure_stage"),
                        "first_error": first_err[:300] if first_err else "",
                        "kb_tokens": (exposure or {}).get("kb_tokens"),
                        "components_shown": (exposure or {}).get("components_shown"),
                        "tamper": (discipline or {}).get("tamper") or []}
    return out


def classify(c: dict) -> str:
    if c["valid"]:
        return "valid"
    err = c["first_error"]
    if "forbidden import '@/" in err:
        return "alias"
    if "is not defined" in err or "is not a function" in err:
        return "missing import"
    if c["failure_stage"] in ("build", "install"):
        return "build"
    if c["failure_stage"] == "template_default":
        return "gate (starter page unchanged)"
    if "[console.error]" in err or "[pageerror]" in err:
        return "other runtime"
    return f"other ({c['failure_stage']})"


def main() -> int:
    got = cells()
    resc = json.loads(RESCORED.read_text())
    a1 = [c for c in resc["cells_detail"] if c["arm"] == "A1"]
    a1_score = {t: (statistics.mean([c["new_score"] for c in a1 if c["task"] == t])
                     if any(c["task"] == t for c in a1) else None) for t in TASKS}
    a1_all = [c["new_score"] for c in a1]
    a1_mean, a1_valid = statistics.mean(a1_all), sum(1 for c in a1 if c["new_valid"])

    arms, conds = {}, {}
    for arm in ARMS:
        rows = [c for c in got.values() if c["arm"] == arm]
        scores = [c["score"] for c in rows]
        def _mean(vals):
            return statistics.mean(vals) if vals else None
        by_task = {t: _mean([c["score"] for c in rows if c["task"] == t]) for t in TASKS}
        arms[arm] = {"cells": len(rows), "valid": sum(1 for c in rows if c["valid"]),
                     "mean": round(statistics.mean(scores), 4) if scores else None,
                     "by_task": {t: round(v, 4) for t, v in by_task.items()},
                     "mean_kb_tokens": (round(statistics.mean([c["kb_tokens"] for c in rows
                                                               if c["kb_tokens"]]), 1)
                                        if any(c["kb_tokens"] for c in rows) else None),
                     "tamper_events": sum(len(c["tamper"]) for c in rows),
                     "taxonomy": {k: sum(1 for c in rows if classify(c) == k)
                                  for k in sorted({classify(c) for c in rows})},
                     "failures": [{"task": c["task"], "trial": c["trial"],
                                   "stage": c["failure_stage"], "class": classify(c),
                                   "error": c["first_error"][:160]}
                                  for c in rows if not c["valid"]]}
        worst = min(((t, round(by_task[t] - a1_score[t], 4)) for t in TASKS
                     if by_task[t] is not None and a1_score[t] is not None), key=lambda x: x[1])
        c1 = arms[arm]["mean"] >= a1_mean + 0.05
        c2 = arms[arm]["valid"] >= a1_valid - 1
        c3 = worst[1] >= -0.10
        c4 = arms[arm]["tamper_events"] == 0
        c5 = True
        c6 = sum(1 for t in TASKS if by_task[t] is not None and a1_score[t] is not None
                 and by_task[t] >= a1_score[t]) >= 3
        conds[arm] = {"mean": arms[arm]["mean"], "a1_mean": round(a1_mean, 4),
                      "valid": arms[arm]["valid"], "a1_valid": a1_valid,
                      "worst_task_delta": worst, "tamper_events": arms[arm]["tamper_events"],
                      "c1": c1, "c2": c2, "c3": c3, "c4": c4, "c5": c5, "c6": c6,
                      "passes": all((c1, c2, c3, c4, c5, c6))}

    payload = {"instrument": "amendment 16 (deterministic settle)",
               "a1_source": "logs/panel-v2-rescored.json (panel v2 cells, re-scored)",
               "a1": {"mean": round(a1_mean, 4), "valid": a1_valid, "by_task": a1_score},
               "arms": arms, "conditions": conds, "cells": list(got.values())}
    OUT.write_text(json.dumps(payload, indent=2) + "\n")

    print(f"cells: {len(got)}/24 | A1 baseline (rescored): mean {a1_mean:.4f}, valid {a1_valid}/12")
    print(f"\n{'arm':<24}{'n':>3}{'valid':>7}{'mean':>8}  by task")
    for arm in ARMS:
        a = arms[arm]
        bt = " ".join(f"{t.split('-')[1][:4]}={v:.2f}" if v is not None else f"{t.split('-')[1][:4]}=-"
                      for t, v in a["by_task"].items())
        print(f"{arm:<24}{a['cells']:>3}{a['valid']:>7}{a['mean']:>8.3f}  {bt}")
    print(f"\n{'arm':<24}{'c1':>4}{'c2':>4}{'c3':>4}{'c4':>4}{'c5':>4}{'c6':>4}  passes  worst delta")
    for arm, c in conds.items():
        flags = "".join("  Y " if c[k] else "  N " for k in ("c1", "c2", "c3", "c4", "c5", "c6"))
        print(f"{arm:<24}{flags}  {str(c['passes']):<6}  {c['worst_task_delta']}")
    print("\nfailure taxonomy:")
    for arm in ARMS:
        print(f"  {arm:<24}{arms[arm]['taxonomy']}")
    print(f"\nwrote {OUT.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
