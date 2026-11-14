#!/usr/bin/env python3
"""Pilot report: measure the four A1 pilot artifacts with the current checker, capture screenshots.

The four pilot runs live under `runs/PILOT/A1/<task>/` (never under `runs/A1/`, so no reporting tool
can pick them up). They are evidence about the *instrument*, not about an arm. This script:

  * re-measures each preserved artifact with the current `smoke_genre` (the pre-fix instrument could
    not record a result at all),
  * captures 375 px and 1280 px screenshots into `logs/pilot-shots/`,
  * prints every verdict with its detail, so a verdict can be checked against the page by hand.

  python evaluation_agent/pilot_report.py [--glob 'agent-system/runs/PILOT/A1/*/trial-*/final/dist']
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))

from daedalus_agent import checks as checks_mod      # noqa: E402
from daedalus_agent import config as cfg             # noqa: E402

SHOTS = REPO / "logs" / "pilot-shots"
OUT = REPO / "logs" / "pilot-report.txt"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--glob", default=None,
                    help="dist glob; default = every preserved pilot artifact")
    args = ap.parse_args()

    if args.glob:
        dists = sorted(REPO.glob(args.glob))
    else:
        dists = []
        for p in sorted((REPO / "agent-system" / "runs" / "PILOT" / "A1").glob("*/trial-*")):
            if p.name.endswith(".invalid-smoke"):
                d = p / "final" / "dist"
            else:
                d = p / "final" / "dist"
            if (d / "index.html").exists():
                dists.append(d)
    if not dists:
        print("no pilot artifacts found")
        return 2

    SHOTS.mkdir(parents=True, exist_ok=True)
    lines = ["A1 checker pilot — verdicts measured with smoke_genre " +
             __import__("smoke_genre").VERSION,
             "Pilot runs are excluded from every decision and every mean.", ""]
    from playwright.sync_api import sync_playwright
    import smoke_v2

    # Phase 1: screenshots. Playwright's sync API cannot be nested, so this session is fully closed
    # before the checker opens its own (measured: "Sync API inside the asyncio loop").
    shots_by_dist: dict[Path, list[Path]] = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for dist in dists:
            rel = dist.relative_to(REPO).as_posix()
            task_id = dist.parts[-5] if "PILOT" in dist.parts else "?"
            parts = dist.parts
            # runs/PILOT/A1/<task>/trial-N/final/dist
            try:
                i = parts.index("PILOT")
                task_id, trial = parts[i + 2], parts[i + 3]
            except Exception:
                task_id, trial = "?", "?"
            task = cfg.load_task(task_id) if task_id != "?" else None
            header = f"=== {task_id} {trial}  ({rel})"
            print(header)
            lines.append(header)

            shots = []
            page = browser.new_page(viewport={"width": 1280, "height": 900})
            try:
                for label, width, height in (("375", 375, 900), ("1280", 1280, 900)):
                    page.set_viewport_size({"width": width, "height": height})
                    with smoke_v2.serve(dist) as url:
                        page.goto(url, wait_until="load")
                        page.wait_for_timeout(500)
                        path = SHOTS / f"{task_id}-{trial}-{label}.png"
                        page.screenshot(path=str(path), full_page=True)
                        shots.append(path)
            finally:
                page.close()
            shots_by_dist[dist] = shots
            print(header)
            lines.append(header)
            for s in shots:
                print(f"  screenshot: {s.relative_to(REPO)}")
                lines.append(f"  screenshot: {s.relative_to(REPO)}")
        browser.close()

    # Phase 2: measurements, each with its own Playwright session.
    for dist in dists:
        try:
            i = dist.parts.index("PILOT")
            task_id, trial = dist.parts[i + 2], dist.parts[i + 3]
        except Exception:
            task_id, trial = "?", "?"
        task = cfg.load_task(task_id) if task_id != "?" else None
        if task is None:
            continue
        res = checks_mod.run_smoke(dist, site_type=task["site_type"],
                                   check_ids=list(task["checks"]), task_id=task_id,
                                   timeout_ms=9000)
        print(f"  score {res['score']}/{res['applicable']}  nf={res['not_found']}  "
              f"genre={res.get('genre')}")
        lines.append(f"  score {res['score']}/{res['applicable']} nf={res['not_found']} "
                     f"genre={res.get('genre')}")
        for cid, verdict in res["checks"].items():
            print(f"    {cid:4} {verdict:9} {json.dumps(res['details'].get(cid))[:160]}")
            lines.append(f"    {cid:4} {verdict:9} {json.dumps(res['details'].get(cid))[:200]}")
        lines.append("")

    OUT.write_text("\n".join(lines) + "\n")
    print(f"\nwrote {OUT.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
