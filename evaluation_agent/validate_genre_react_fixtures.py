#!/usr/bin/env python3
"""Validate `smoke_genre` on **built React apps** through the real pipeline, then probe real outputs.

Two modes:

  --fixtures  (default)  for each of the twelve React fixtures: prepare a real Vite project, copy the
                         fixture's App.jsx/data.js/index.css in, run `npm run build`, `check_react`
                         (build + template gate + headless 404 rule) and `checks.run_smoke` — i.e.
                         exactly what a run does. Correct fixtures must pass all four genre checks in
                         *both* markup styles; broken fixtures must fail only their declared checks.

  --probe                 run the four genre check sets against six stored A1 outputs from adjacent
                         genres and tabulate PASS / FAIL / NOT_FOUND. The expectation for a
                         non-matching genre is NOT_FOUND (the feature is absent) and never FAIL (which
                         would claim the feature exists and misbehaves). Anything else is a checker
                         defect to fix in v1.1, not a fixture problem.

Proof is written to `logs/genre-react-fixtures.txt`.

  python evaluation_agent/validate_genre_react_fixtures.py
  python evaluation_agent/validate_genre_react_fixtures.py --probe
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

from daedalus_agent import checks as checks_mod      # noqa: E402
from daedalus_agent import config as cfg             # noqa: E402
from daedalus_agent.sandbox import ensure_node_modules_cache  # noqa: E402
import smoke_genre                                   # noqa: E402

FIXTURES = HERE / "smoke_fixtures" / "react"
SCRATCH = REPO / "logs" / ".genre-react"
OUT = REPO / "logs" / "genre-react-fixtures.txt"

GENRE_TASK = {"booking": "dev-booking-1", "dashboard": "dev-dashboard-1",
              "blog": "dev-blog-1", "quiz": "dev-quiz-1"}
GENRE_CHECKS = {"booking": smoke_genre.BOOKING, "dashboard": smoke_genre.DASHBOARD,
                "blog": smoke_genre.BLOG, "quiz": smoke_genre.QUIZ}

# (genre, fixture dir, expected failing genre checks or None for "all must pass")
FIXTURE_CASES = [
    ("booking", "semantic", None),
    ("booking", "div", None),
    ("booking", "bad-cancel", {"BK3"}),
    ("dashboard", "semantic", None),
    ("dashboard", "div", None),
    ("dashboard", "bad-sort", {"DB1"}),
    ("blog", "semantic", None),
    ("blog", "div", None),
    ("blog", "bad-empty", {"BL3"}),
    ("quiz", "semantic", None),
    ("quiz", "div", None),
    # In React the flaw is specifically "re-answering the same question scores again": the score still
    # rises by exactly one the first time, so QZ1 passes and QZ2 catches it (v1.1 clicks the answer
    # that actually scored). The static bad-double fixture increments on *any* click, which QZ1 also
    # catches — two different flaws, both declared.
    ("quiz", "bad-double", {"QZ2"}),
]

# Stored A1 outputs from adjacent genres (they exist and are valid, so they are realistic markup).
PROBE_RUNS = [
    ("dev-portfolio-1", 1), ("dev-portfolio-1", 2),
    ("dev-landing-1", 1), ("dev-tasks-1", 1),
    ("dev-lms-1", 1), ("dev-ecom-V2", 1),
]


def build_fixture(genre: str, case: str) -> tuple[Path, str]:
    """Create a real project from the pristine template and overlay the fixture sources."""
    src = FIXTURES / genre / case
    dest = SCRATCH / f"{genre}-{case}"
    if dest.exists():
        shutil.rmtree(dest)
    checks_mod.prepare_react_project(dest, checks_mod.DEFAULT_TEMPLATE)
    for name in ("App.jsx", "data.js", "index.css"):
        f = src / name
        if f.exists():
            shutil.copyfile(f, dest / "src" / name)
    if not (dest / "node_modules").exists():
        (dest / "node_modules").symlink_to(ensure_node_modules_cache())
    return dest


def run_fixture(genre: str, case: str) -> dict:
    dest = build_fixture(genre, case)
    task_id = GENRE_TASK[genre]
    task = cfg.load_task(task_id)
    oc = checks_mod.check_react(dest, "npm")
    result = {"genre": genre, "case": case, "build_ok": bool(oc.ok), "stage": oc.stage,
              "build_error": (oc.errors or [])[:1] if hasattr(oc, "errors") else None}
    if not oc.ok:
        result["error_text"] = (getattr(oc, "error_text", "") or "")[:300]
        return result
    smoke = checks_mod.run_smoke(dest / "dist", site_type=task["site_type"],
                                 check_ids=list(task["checks"]), task_id=task_id,
                                 timeout_ms=9000)
    result["smoke"] = smoke
    result["genre_checks"] = {c: v for c, v in smoke["checks"].items() if c in GENRE_CHECKS[genre]}
    result["s_checks"] = {c: v for c, v in smoke["checks"].items() if c.startswith("S")}
    return result


def fixtures_mode() -> int:
    if SCRATCH.exists():
        shutil.rmtree(SCRATCH)
    SCRATCH.mkdir(parents=True, exist_ok=True)

    lines = ["Genre checker on BUILT React apps — real pipeline (npm build + check_react + checks)",
             "smoke_genre " + smoke_genre.VERSION, ""]
    failures = 0
    for genre, case, expected in FIXTURE_CASES:
        res = run_fixture(genre, case)
        if not res["build_ok"]:
            print(f"[BAD] {genre}/{case}: build/gate failed at {res['stage']}")
            lines.append(f"[BAD] {genre}/{case}: build/gate failed at {res['stage']}: {res.get('error_text', '')[:200]}")
            failures += 1
            continue
        raw = res["smoke"].get("raw") or res["genre_checks"]
        failing = {c for c, v in raw.items() if v == "FAIL"}
        nf = {c for c, v in raw.items() if v == "NOT_FOUND"}
        # every genre check must actually run on a correct fixture: a NOT_FOUND would otherwise hide
        ok = failing == set(expected or set()) and not nf
        s_fail = {c: v for c, v in res["s_checks"].items() if v != "PASS"}
        mark = "OK " if ok else "BAD"
        print(f"[{mark}] {genre}/{case:11} build=ok genreFail={sorted(failing) or '-'} "
              f"nf={sorted(nf) or '-'} Sfail={sorted(s_fail) or '-'}")
        lines.append(f"[{mark}] {genre}/{case}: genre={res['genre_checks']} "
                     f"failing={sorted(failing) or '-'} nf={sorted(nf) or '-'} "
                     f"s_checks_failing={sorted(s_fail) or '-'}")
        for cid in res["genre_checks"]:
            lines.append(f"       {cid} detail: {json.dumps(res['smoke']['details'].get(cid))[:200]}")
        if s_fail:
            lines.append(f"       S detail: {json.dumps({k: res['smoke']['details'].get(k) for k in s_fail})[:300]}")
        if not ok:
            failures += 1

    lines.append("")
    lines.append(f"{len(FIXTURE_CASES) - failures}/{len(FIXTURE_CASES)} React fixture cases behaved as required")
    OUT.write_text("\n".join(lines) + "\n")
    print(f"\n{len(FIXTURE_CASES) - failures}/{len(FIXTURE_CASES)} cases behaved as required -> {OUT.relative_to(REPO)}")
    return 1 if failures else 0


def probe_mode() -> int:
    lines = ["", "PROBE — the four genre check sets against stored A1 outputs from adjacent genres",
             "Expectation: a feature that is absent must be NOT_FOUND, never FAIL.", ""]
    table = []
    for task_id, trial in PROBE_RUNS:
        dist = AGENT_SYSTEM / "runs" / "A1" / task_id / f"trial-{trial}" / "final" / "dist"
        if not (dist / "index.html").exists():
            print(f"[SKIP] A1 {task_id} trial {trial}: no dist")
            continue
        row = {"run": f"A1/{task_id}/t{trial}"}
        for genre, ids in GENRE_CHECKS.items():
            res = smoke_genre.run_smoke(dist, check_ids=list(ids), timeout_ms=9000,
                                        site_type="other")
            counts = {"PASS": 0, "FAIL": 0, "NOT_FOUND": 0}
            raw = res.get("raw") or res["checks"]
            for v in raw.values():
                counts[v] = counts.get(v, 0) + 1
            row[genre] = counts
            row[f"{genre}_detail"] = raw
        table.append(row)
        readable = "  ".join(f"{g}: P{row[g]['PASS']}/F{row[g]['FAIL']}/N{row[g]['NOT_FOUND']}"
                             for g in GENRE_CHECKS)
        print(f"  {row['run']:28} {readable}")
        lines.append(f"  {row['run']:28} {readable}")
        for genre in GENRE_CHECKS:
            fails = [c for c, v in row[f"{genre}_detail"].items() if v == "FAIL"]
            if fails:
                lines.append(f"       !! {genre} FAILED (not NF): {fails}")
    lines.append("")
    OUT.write_text((OUT.read_text() if OUT.exists() else "") + "\n".join(lines) + "\n")
    print(f"\nprobe appended -> {OUT.relative_to(REPO)}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--probe", action="store_true")
    args = ap.parse_args()
    return probe_mode() if args.probe else fixtures_mode()


if __name__ == "__main__":
    sys.exit(main())
