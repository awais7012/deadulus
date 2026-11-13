#!/usr/bin/env python3
"""Stage 17, step 5 — OFFLINE REPLAY (post hoc, descriptive only).

Applies the fixer pipeline to the final files of every **INVALID** run already on disk (the local dev
sweep arms, K1, K2, T, T0, and the hosted DeepSeek/Kimi runs where files exist), rebuilds through the
real gates and smoke, and reports per arm how many would have become valid, their smoke_fraction, and
which fixer did it.

This is **descriptive evidence, never a decision input** (addendum 11 §5). Stored run folders are
never touched: every replay builds in a fresh tree under `logs/.fixer-replay/`.

  python evaluation_agent/replay_fixers.py [--arms A1,B,D,K1,K2,T,T0,A2,A3,A3m] [--include-hosted]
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

from daedalus_agent import checks as checks_mod        # noqa: E402
from daedalus_agent import config as cfg               # noqa: E402
from daedalus_agent import fixers                      # noqa: E402
from daedalus_agent.fixers import Extraction           # noqa: E402

RUNS = AGENT_SYSTEM / "runs"
SCRATCH = REPO / "logs" / ".fixer-replay"
OUT = REPO / "logs" / "fixer-replay.json"


def invalid_runs(arms: list[str], include_hosted: bool):
    out = []
    for arm in arms:
        if not (RUNS / arm).exists():
            continue
        for tj in sorted((RUNS / arm).glob("*/trial-*/trial.json")):
            rec = json.loads(tj.read_text())
            if rec.get("valid") is not False:
                continue
            if rec.get("backend", "ollama") != "ollama" and not include_hosted:
                continue
            run = tj.parent
            if not (run / "project").exists() and not list((run / "calls").glob("*-response.txt")):
                continue
            out.append((arm, run, rec))
    return out


def last_answer(run: Path) -> str | None:
    files = sorted((run / "calls").glob("*-response.txt"))
    return files[-1].read_text(errors="replace") if files else None


def outcome(project: Path, task: dict) -> dict:
    oc = checks_mod.check_react(project, "npm")
    res = {"check_ok": bool(oc.ok), "stage": oc.stage}
    dist = project / "dist"
    if dist.exists() and (dist / "index.html").exists():
        try:
            sm = checks_mod.run_smoke(dist, site_type=task.get("site_type", "other"),
                                      check_ids=list(task["checks"]), task_id=task["id"],
                                      timeout_ms=9000)
            res.update({"smoke_score": sm["score"], "smoke_applicable": sm["applicable"],
                        "smoke_fraction": round(sm["score"] / sm["applicable"], 4)
                        if sm["applicable"] else None})
        except Exception as exc:
            res["smoke_error"] = f"{type(exc).__name__}: {exc}"
    return res


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--arms", default="A1,A2,A3,A3m,B,D,K1,K2,T,T0,deepseek,kimi")
    ap.add_argument("--include-hosted", action="store_true", default=True)
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()

    runs = invalid_runs(args.arms.split(","), args.include_hosted)
    if args.limit:
        runs = runs[:args.limit]
    if SCRATCH.exists():
        shutil.rmtree(SCRATCH)
    SCRATCH.mkdir(parents=True, exist_ok=True)

    print("OFFLINE REPLAY — post hoc and descriptive only; never a decision input.")
    print(f"{len(runs)} stored INVALID run(s) with files on disk, rebuilt with the fixer pipeline.\n")

    rows = []
    for arm, run, rec in runs:
        task = cfg.load_task(rec["task_id"])
        dest = SCRATCH / f"{arm}-{rec['task_id']}-t{rec['trial']}".replace("/", "-")
        entry = {"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                 "stored_stage": rec.get("failure_stage"), "stored_valid": False,
                 "backend": rec.get("backend", "ollama"),
                 "stored_smoke_fraction": rec.get("smoke_fraction")}
        try:
            if (run / "project" / "src").exists():
                fixers.copy_project(run / "project", dest)
            else:
                checks_mod.prepare_react_project(dest, checks_mod.DEFAULT_TEMPLATE)
            if not (dest / "node_modules").exists():
                from daedalus_agent.sandbox import ensure_node_modules_cache
                (dest / "node_modules").symlink_to(ensure_node_modules_cache())

            extraction = Extraction(ok=True, files_written=[])
            content = ""
            if (rec.get("failure_stage") == "extract") or not (dest / "src").exists():
                content = last_answer(run) or ""
                strict = checks_mod.extract_text(content, dest, "react")
                extraction = strict
            extraction, info = fixers.run_pipeline(dest, content, extraction,
                                                   run_dir=SCRATCH / "_runs",
                                                   attempt=1)
            entry["fixers"] = {"fired": info["fired"], "changed": info["changed_files"]}
            entry["after"] = {"extract_ok": bool(getattr(extraction, "ok", False))}
            entry["after"].update(outcome(dest, task))
            entry["would_be_valid"] = bool(entry["after"].get("check_ok"))
        except Exception as exc:
            entry["error"] = f"{type(exc).__name__}: {exc}"
            entry["would_be_valid"] = False
        rows.append(entry)
        fired = ",".join((entry.get("fixers") or {}).get("fired", {}).keys()) or "-"
        print(f"  {arm}/{rec['task_id']}/t{rec['trial']:<2} stored={rec.get('failure_stage'):<9} "
              f"fixers={fired:<48} after_ok={entry.get('after', {}).get('check_ok')} "
              f"smoke={entry.get('after', {}).get('smoke_fraction')}")

    print("\nper arm:")
    for arm in sorted({r["arm"] for r in rows}):
        rs = [r for r in rows if r["arm"] == arm]
        became = [r for r in rs if r.get("would_be_valid")]
        fracs = [r["after"]["smoke_fraction"] for r in became
                 if r.get("after", {}).get("smoke_fraction") is not None]
        print(f"  {arm:<10} {len(rs):>3} invalid runs drawn from -> {len(became)} would become valid"
              f"{f' (mean smoke_fraction {sum(fracs)/len(fracs):.4f})' if fracs else ''}")
    OUT.write_text(json.dumps(rows, indent=2) + "\n")
    print(f"\nwrote {OUT.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
