#!/usr/bin/env python3
"""Stage 17, step 4c — the NON-HARM sweep: the pipeline must never turn a passing run into a failing one.

It takes **every stored VALID run of arm A1** (the dev sweep, Stage 15 and Stage 16 cells) and

  1. copies the stored project into a scratch tree (stored runs are never touched),
  2. builds and checks the copy AS STORED and records the result,
  3. applies the fixer pipeline to that copy (exactly as A5 does), rebuilds and re-checks,
  4. reports how many changed at all, and how many went **pass -> fail**.

Any pass-to-fail case is a fixer bug: this script exits non-zero, names the fixer and the file, and
no A5 run may start until it is resolved.

  python evaluation_agent/check_fixer_harm.py [--limit N] [--arms A1]
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
AGENT_SYSTEM = REPO / "agent-system"
sys.path.insert(0, str(AGENT_SYSTEM))
sys.path.insert(0, str(HERE))

from daedalus_agent import checks as checks_mod          # noqa: E402
from daedalus_agent import config as cfg                 # noqa: E402
from daedalus_agent import fixers                        # noqa: E402
from daedalus_agent.fixers import Extraction             # noqa: E402

RUNS = AGENT_SYSTEM / "runs"
SCRATCH = REPO / "logs" / ".fixer-harm"
OUT = REPO / "logs" / "fixer-nonharm.json"


def valid_runs(arms: list[str]) -> list[tuple[str, Path, dict]]:
    out = []
    for arm in arms:
        for tj in sorted((RUNS / arm).glob("*/trial-*/trial.json")):
            rec = json.loads(tj.read_text())
            if rec.get("valid") is True and (tj.parent / "project" / "src").exists():
                out.append((arm, tj.parent, rec))
    return out


def outcome(project: Path, task: dict, smoke: bool) -> dict:
    oc = checks_mod.check_react(project, "npm")
    res = {"check_ok": bool(oc.ok), "stage": oc.stage}
    dist = project / "dist"
    if smoke and (dist / "index.html").exists():
        sm = checks_mod.run_smoke(dist, site_type=task.get("site_type", "other"),
                                  check_ids=list(task["checks"]), task_id=task["id"],
                                  timeout_ms=9000)
        res.update({"smoke_score": sm["score"], "smoke_applicable": sm["applicable"],
                    "smoke_fraction": round(sm["score"] / sm["applicable"], 4)
                    if sm["applicable"] else None, "smoke_fail": [c for c, v in sm["checks"].items()
                                                                  if v == "FAIL"]})
    return res


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--arms", default="A1")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--no-smoke", action="store_true")
    args = ap.parse_args()

    runs = valid_runs(args.arms.split(","))
    if args.limit:
        runs = runs[:args.limit]
    if SCRATCH.exists():
        shutil.rmtree(SCRATCH)
    SCRATCH.mkdir(parents=True, exist_ok=True)

    print(f"NON-HARM SWEEP — {len(runs)} stored VALID run(s) of {args.arms}")
    print("Every run is rebuilt twice (as stored, and with the fixer pipeline applied).")
    print("A single pass->fail is a fixer bug and stops the stage.\n")

    rows, harmed = [], []
    for arm, run, rec in runs:
        task = cfg.load_task(rec["task_id"])
        dest = SCRATCH / f"{arm}-{rec['task_id']}-t{rec['trial']}".replace("/", "-")
        fixers.copy_project(run / "project", dest)
        if not (dest / "node_modules").exists():
            try:
                from daedalus_agent.sandbox import ensure_node_modules_cache
                (dest / "node_modules").symlink_to(ensure_node_modules_cache())
            except Exception as exc:
                print(f"  ! node_modules for {dest.name}: {exc}")

        before = outcome(dest, task, smoke=not args.no_smoke)
        _, info = fixers.run_pipeline(dest, "", Extraction(ok=True, files_written=[]),
                                      run_dir=SCRATCH / "_runs", attempt=1)
        after = outcome(dest, task, smoke=not args.no_smoke)

        changed = info["changed_files"]
        regress = before["check_ok"] and not after["check_ok"]
        smoke_regress = (not args.no_smoke and before.get("smoke_fraction") is not None
                         and after.get("smoke_fraction") is not None
                         and after["smoke_fraction"] < before["smoke_fraction"])
        row = {"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
               "changed_files": changed, "fixers_fired": info["fired"],
               "before": before, "after": after,
               "pass_to_fail": bool(regress), "smoke_worse": bool(smoke_regress)}
        rows.append(row)
        if regress:
            harmed.append(row)
        mark = "REGRESSION" if regress else ("smoke-worse" if smoke_regress else
                                            ("changed" if changed else "no change"))
        print(f"  {arm}/{rec['task_id']}/t{rec['trial']:<2} {mark:<10} "
              f"changed={changed or '-'} before={before['check_ok']}/{before.get('smoke_fraction')} "
              f"after={after['check_ok']}/{after.get('smoke_fraction')}")

    changed_n = sum(1 for r in rows if r["changed_files"])
    fire_counts: dict[str, int] = {}
    for r in rows:
        for k, v in r["fixers_fired"].items():
            fire_counts[k] = fire_counts.get(k, 0) + int(v)
    smoke_better = sum(1 for r in rows
                       if r["after"].get("smoke_fraction") is not None
                       and r["before"].get("smoke_fraction") is not None
                       and r["after"]["smoke_fraction"] > r["before"]["smoke_fraction"])

    print(f"\nsummary: {len(rows)} runs | {changed_n} changed at all | "
          f"{len(harmed)} pass->fail | {sum(1 for r in rows if r['smoke_worse'])} smoke-worse | "
          f"{smoke_better} smoke-better")
    print(f"fixer fires: {fire_counts or 'none'}")
    OUT.write_text(json.dumps({"runs": rows, "changed": changed_n, "harm": harmed,
                               "fixer_fires": fire_counts}, indent=2) + "\n")
    print(f"wrote {OUT.relative_to(REPO)}")

    if harmed:
        print("\n*** FIXER BUG: a passing run became a failing one. STOP — do not run A5. ***")
        for r in harmed:
            print(f"    {r['arm']}/{r['task']}/t{r['trial']}: {r['before']['stage']} -> "
                  f"{r['after']['stage']} changed={r['changed_files']} fired={r['fixers_fired']}")
        return 2
    print("\nno pass -> fail. The pipeline is non-harmful on every stored valid A1 run.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
