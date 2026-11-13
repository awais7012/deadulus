#!/usr/bin/env python3
"""Stage 16 — the arm-T/T0 report tables (offline, no model calls).

Scoring basis fixed in addendum 10: **T/T0 are measured live with smoke_crud v2**, and A1's figures
are its stored runs — unchanged on the e-commerce / portfolio / landing cells (they contain no C*
checks) and re-measured with v2 on the two CRUD cells from
`evaluation_agent/smoke-crud-v2-rescore.csv`.

  python evaluation_agent/stage16_report.py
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
SITE = {"dev-ecom-V1": "ecommerce", "dev-ecom-V2": "ecommerce", "dev-ecom-V3": "ecommerce",
        "dev-portfolio-1": "portfolio", "dev-landing-1": "landing",
        "dev-tasks-1": "other(tasks)", "dev-lms-1": "other(lms)"}


def load(arm: str, task: str, trial: int) -> dict | None:
    p = RUNS / arm / task / f"trial-{trial}" / "trial.json"
    return json.loads(p.read_text()) if p.exists() else None


def a1_v2_fractions() -> dict:
    """A1's per-run smoke_fraction under v2, for the two CRUD cells (from the re-score CSV)."""
    out = {}
    csv_path = HERE / "smoke-crud-v2-rescore.csv"
    if not csv_path.exists():
        return out
    for row in csv.DictReader(csv_path.open()):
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


def valid(arm: str, task: str, trial: int) -> bool | None:
    rec = load(arm, task, trial)
    if not rec:
        return None
    if arm == "A1" and task in CRUD_TASKS:
        return True                      # the stored runs are all valid; only the score changed
    return bool(rec.get("valid"))


def truncations(arm: str) -> dict:
    tot = cap = 0
    for p in sorted((RUNS / arm).glob("*/trial-*/trace.jsonl")):
        for line in p.read_text(errors="replace").splitlines():
            try:
                e = json.loads(line)
            except Exception:
                continue
            if e["type"] == "model_call_end":
                tot += 1
                cap += 1 if e.get("done_reason") == "length" else 0
    return {"calls": tot, "capped": cap}


def main() -> int:
    a1v2 = a1_v2_fractions()
    print("# Stage 16 tables (scoring basis: v2 for every arm; A1 re-measured on the CRUD cells)\n")

    # per arm / task
    for arm in ("A1", "T", "T0"):
        if not (RUNS / arm).exists():
            continue
        print(f"\n## {arm}")
        print("| task | site type | runs | valid | mean | per trial |")
        print("|---|---|---|---|---|---|")
        for task in TASKS:
            vals, vs = [], []
            for t in (1, 2, 3):
                f = frac(arm, task, t, a1v2)
                if f is None:
                    continue
                vals.append(f)
                vs.append(valid(arm, task, t))
            if not vals:
                continue
            mean = sum(vals) / len(vals)
            print(f"| {task} | {SITE[task]} | {len(vals)} | {sum(1 for v in vs if v)}/{len(vals)} "
                  f"| {mean:.4f} | {vals} |")
        tot = [frac(arm, t, tr, a1v2) for t in TASKS for tr in (1, 2, 3)
               if frac(arm, t, tr, a1v2) is not None]
        if tot:
            print(f"\n**{arm} overall: {len(tot)} runs, mean {sum(tot) / len(tot):.4f}, "
                  f"valid {sum(1 for t in TASKS for tr in (1, 2, 3) if valid(arm, t, tr))}**")

    # the decision rule, on the cells that exist on BOTH sides
    print("\n## Decision rule (addendum 10 §5)\n")
    shared = [(t, tr) for t in TASKS for tr in (1, 2, 3)
              if frac("T", t, tr, a1v2) is not None and frac("A1", t, tr, a1v2) is not None]
    tvals = [frac("T", t, tr, a1v2) for t, tr in shared]
    avals = [frac("A1", t, tr, a1v2) for t, tr in shared]
    tvalid = sum(1 for t, tr in shared if valid("T", t, tr))
    avalid = sum(1 for t, tr in shared if valid("A1", t, tr))
    lms = [(t, tr) for t, tr in shared if t == "dev-lms-1"]
    tl = [frac("T", t, tr, a1v2) for t, tr in lms]
    al = [frac("A1", t, tr, a1v2) for t, tr in lms]
    print(f"cells available on both sides: {len(shared)} of 21 "
          f"(T: {sum(1 for t in TASKS for tr in (1,2,3) if frac('T', t, tr, a1v2) is not None)}; "
          f"A1: {sum(1 for t in TASKS for tr in (1,2,3) if frac('A1', t, tr, a1v2) is not None)})")
    if tvals:
        tm, am = sum(tvals) / len(tvals), sum(avals) / len(avals)
        print(f"1. mean smoke_fraction: T {tm:.4f} vs A1 {am:.4f} -> delta {tm - am:+.4f} "
              f"(need >= +0.05) -> {'PASS' if tm - am >= 0.05 else 'FAIL'}")
        print(f"2. valid runs: T {tvalid} vs A1 {avalid} (need T >= A1 - 1 = {avalid - 1}) "
              f"-> {'PASS' if tvalid >= avalid - 1 else 'FAIL'}")
    if tl:
        tlm, alm = sum(tl) / len(tl), sum(al) / len(al)
        print(f"3. dev-lms-1 (held out): T {tlm:.4f} vs A1 {alm:.4f} -> delta {tlm - alm:+.4f} "
              f"(need >= -0.05) -> {'PASS' if tlm - alm >= -0.05 else 'FAIL'}")
    else:
        print("3. dev-lms-1: NOT YET RUN on T -> undecidable")

    # truncation handicap
    print("\n## Token-cap truncations (all arms)\n")
    for arm in ("A1", "T", "T0"):
        if (RUNS / arm).exists():
            d = truncations(arm)
            if d["calls"]:
                print(f"- {arm}: {d['capped']} of {d['calls']} calls ended at the cap "
                      f"({100 * d['capped'] / d['calls']:.0f}%)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
