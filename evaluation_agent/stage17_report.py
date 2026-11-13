#!/usr/bin/env python3
"""Stage 17 — arm A5 (A1 + deterministic fixers) report tables. Offline, no model calls.

Scoring basis is Stage 16's: A5 is measured live, A1's stored runs are the baseline with only their
two CRUD cells re-measured under smoke_crud v2 (`smoke-crud-v2-rescore.csv`); A1's other cells carry
no C* checks so v1 and v2 agree there.

  python evaluation_agent/stage17_report.py
"""
from __future__ import annotations

import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
AGENT_SYSTEM = HERE.parent / "agent-system"
sys.path.insert(0, str(AGENT_SYSTEM))
from daedalus_agent import config as cfg  # noqa: E402

RUNS = AGENT_SYSTEM / "runs"
TASKS = ["dev-ecom-V1", "dev-ecom-V2", "dev-ecom-V3", "dev-portfolio-1",
         "dev-landing-1", "dev-tasks-1", "dev-lms-1"]
CRUD_TASKS = {"dev-tasks-1", "dev-lms-1"}
POOLED = ["dev-tasks-1", "dev-lms-1"]


def load(arm: str, task: str, trial: int) -> dict | None:
    p = RUNS / arm / task / f"trial-{trial}" / "trial.json"
    return json.loads(p.read_text()) if p.exists() else None


def a1_v2() -> dict:
    out = {}
    p = HERE / "smoke-crud-v2-rescore.csv"
    if p.exists():
        for row in csv.DictReader(p.open()):
            if row["arm"] == "A1" and row["crud_version"] == "v2":
                out[(row["task"], int(row["trial"]))] = float(row["smoke_fraction"])
    return out


def frac(arm: str, task: str, trial: int, a1v2: dict) -> float | None:
    if arm == "A1" and task in CRUD_TASKS:
        return a1v2.get((task, trial))
    rec = load(arm, task, trial)
    if not rec:
        return None
    return rec.get("smoke_fraction") if rec.get("valid") else 0.0


def try_event_types(path: Path):
    if not path.exists():
        return
    for line in path.read_text(errors="replace").splitlines():
        try:
            yield json.loads(line)
        except Exception:
            continue


def arm_stats(arm: str, a1v2: dict) -> dict:
    per_task, fires, harm, detections = {}, defaultdict(int), [], defaultdict(int)
    tokens_in = tokens_out = calls = 0
    minutes = 0.0
    failed = defaultdict(int)
    capped = 0
    for task in TASKS:
        vals, vs = [], []
        for t in (1, 2, 3):
            f = frac(arm, task, t, a1v2)
            if f is None:
                continue
            vals.append(f)
            rec = load(arm, task, t)
            if rec is None:
                vs.append(True)                       # A1's re-scored CRUD cells
            else:
                vs.append(bool(rec.get("valid")))
                tk = rec.get("tokens") or {}
                tokens_in += tk.get("in") or rec.get("tokens_in") or 0
                tokens_out += tk.get("out") or rec.get("tokens_out") or 0
                calls += rec.get("model_calls") or 0
                minutes += (rec.get("wall_seconds") or 0) / 60.0
                if not rec.get("valid"):
                    failed[rec.get("failure_stage") or "?"] += 1
                for a in rec.get("attempts") or []:
                    fx = a.get("fixers") or {}
                    for k, n in (fx.get("fired") or {}).items():
                        fires[k] += int(n)
                    for d in fx.get("detections") or []:
                        detections[d.get("kind")] += 1
                    pre = fx.get("pre_check") or {}
                    if pre.get("ok") and not a.get("check_ok"):
                        harm.append({"task": task, "trial": t, "attempt": a.get("attempt")})
                    if a.get("done_reason") == "length":
                        capped += 1
        if vals:
            per_task[task] = {"runs": len(vals), "valid": sum(1 for v in vs if v),
                              "mean": sum(vals) / len(vals), "fr": vals}
    allvals = [frac(arm, t, tr, a1v2) for t in TASKS for tr in (1, 2, 3)
               if frac(arm, t, tr, a1v2) is not None]
    valid_n = sum(1 for t in TASKS for tr in (1, 2, 3)
                  if frac(arm, t, tr, a1v2) is not None and
                  ((load(arm, t, tr) or {}).get("valid", True) is True))
    return {"per_task": per_task, "mean": sum(allvals) / len(allvals) if allvals else None,
            "runs": len(allvals), "valid": valid_n, "fires": dict(fires),
            "detections": dict(detections), "harm": harm,
            "tokens_in": tokens_in, "tokens_out": tokens_out, "calls": calls,
            "minutes": minutes, "failed": dict(failed), "capped": capped}


def a4_best_of_3(arm: str, a1v2: dict) -> float | None:
    vals = []
    for task in TASKS:
        rs = [frac(arm, task, t, a1v2) for t in (1, 2, 3)]
        rs = [r for r in rs if r is not None]
        if rs:
            vals.append(max(rs))
    return sum(vals) / len(vals) if vals else None


def main() -> int:
    a1v2 = a1_v2()
    a5 = arm_stats("A5", a1v2)
    a1 = arm_stats("A1", a1v2)

    print("# Stage 17 tables — A5 = A1 + deterministic fixers\n")
    print("| task | A1 valid | A1 mean | A5 valid | A5 mean | delta |")
    print("|---|---|---|---|---|---|")
    for task in TASKS:
        t1 = a1["per_task"].get(task, {})
        t5 = a5["per_task"].get(task, {})
        if not t5:
            print(f"| {task} | {t1.get('valid')}/{t1.get('runs')} | {t1.get('mean'):.4f} | — | — | — |")
            continue
        print(f"| {task} | {t1.get('valid')}/{t1.get('runs')} | {t1.get('mean'):.4f} | "
              f"{t5.get('valid')}/{t5.get('runs')} | {t5.get('mean'):.4f} | "
              f"{t5.get('mean') - t1.get('mean'):+.4f} |")
    print(f"| **all** | **{a1['valid']}/{a1['runs']}** | **{a1['mean']:.4f}** | "
          f"**{a5['valid']}/{a5['runs']}** | **{a5['mean']:.4f}** | "
          f"**{a5['mean'] - a1['mean']:+.4f}** |")

    print("\n## The five conditions (addendum 11 §4)\n")
    c1 = a5["mean"] - a1["mean"]
    print(f"1. mean delta {c1:+.4f} (need >= +0.03): {'PASS' if c1 >= 0.03 else 'FAIL'}")
    print(f"2. A5 valid {a5['valid']} (need >= 20): {'PASS' if a5['valid'] >= 20 else 'FAIL'}")
    p5 = [frac("A5", t, tr, a1v2) for t in POOLED for tr in (1, 2, 3) if frac("A5", t, tr, a1v2) is not None]
    p1 = [frac("A1", t, tr, a1v2) for t in POOLED for tr in (1, 2, 3) if frac("A1", t, tr, a1v2) is not None]
    m5, m1 = (sum(p5) / len(p5) if p5 else 0), (sum(p1) / len(p1) if p1 else 0)
    print(f"3. dev-tasks-1 + dev-lms-1 pooled: A5 {m5:.4f} vs A1 {m1:.4f} "
          f"({m5 - m1:+.4f}, need >= -0.05): {'PASS' if m5 - m1 >= -0.05 else 'FAIL'}")
    worst = []
    for task in TASKS:
        t1 = a1["per_task"].get(task, {}).get("mean")
        t5 = a5["per_task"].get(task, {}).get("mean")
        if t1 is not None and t5 is not None:
            worst.append((t5 - t1, task, t1, t5))
    if worst:
        d, task, t1m, t5m = min(worst)
        print(f"4. worst task cell: {task} A5 {t5m:.4f} vs A1 {t1m:.4f} ({d:+.4f}, "
              f"need >= -0.10): {'PASS' if d >= -0.10 else 'FAIL'}")
    print(f"5. fixer_harm = {len(a5['harm'])} (need 0): {'PASS' if not a5['harm'] else 'FAIL'}")
    for h in a5["harm"]:
        print(f"     harm: {h}")

    print("\n## Fixer firing (A5)\n")
    if a5["fires"]:
        for k, v in sorted(a5["fires"].items(), key=lambda kv: -kv[1]):
            print(f"- {k}: {v}")
    else:
        print("- no fixer event recorded yet")
    per_run = [load("A5", t, tr) for t in TASKS for tr in (1, 2, 3)]
    fired_runs = sum(1 for r in per_run if r and any((a.get("fixers") or {}).get("fired")
                                                     for a in r.get("attempts") or []))
    print(f"- runs with at least one fixer firing: {fired_runs}")
    print(f"- logged-only detections: {a5['detections'] or 'none'}")

    print("\n## Cost and outcome\n")
    print(f"- A5: {a5['calls']} model calls, {a5['tokens_in']} tokens in, {a5['tokens_out']} out, "
          f"{a5['minutes']:.1f} minutes, {a5['capped']} calls at the token cap")
    print(f"- A1 (same cells, stored): {a1['calls']} model calls, {a1['tokens_in']} in, "
          f"{a1['tokens_out']} out, {a1['minutes']:.1f} minutes")
    print(f"- A5 failure stages: {a5['failed'] or 'none'}")
    print(f"- A4 best-of-3: A5 {a4_best_of_3('A5', a1v2):.4f} vs A1 {a4_best_of_3('A1', a1v2):.4f}"
          if a5["runs"] else "- A4: no runs yet")
    return 0


if __name__ == "__main__":
    sys.exit(main())
