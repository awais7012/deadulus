#!/usr/bin/env python3
"""Build a blind screenshot pack from finished runs — 375 px and 1280 px per run.

Raters see only `shot-<id>-375.png` / `shot-<id>-1280.png`: the ids are a seeded permutation, so the
folder order says nothing about the arm or the task. `KEY.json` maps id -> (arm, task, trial) and is
kept private (the pack directory is gitignored); a blank `RATINGS.csv` is included with one row per
shot so scoring is mechanical.

This is an **evidence artefact, not a decision input**: the addendum says so explicitly. It is built
from runs that already exist — it never generates anything.

  python evaluation_agent/blind_pack.py --arm A1 --tasks dev-ecom-V1,dev-portfolio-1 --trials 1,2
  python evaluation_agent/blind_pack.py --glob 'agent-system/runs/A1/*/trial-*/final/dist'
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
AGENT_SYSTEM = REPO / "agent-system"
sys.path.insert(0, str(AGENT_SYSTEM))
sys.path.insert(0, str(HERE))

import smoke_v2  # noqa: E402  (serve only)

VIEWPORTS = [("375", 375, 900), ("1280", 1280, 900)]
DEFAULT_ROOT = REPO / "logs" / "blind-packs"


def discover(glob: str | None, arm: str | None, tasks: list[str], trials: list[int]) -> list[Path]:
    if glob:
        return sorted(REPO.glob(glob))
    out = []
    for t in tasks:
        for tr in trials:
            for arm_name in ([arm] if arm else []):
                p = AGENT_SYSTEM / "runs" / arm_name / t / f"trial-{tr}" / "final" / "dist"
                if p.exists():
                    out.append(p)
    return out


def identity(dist: Path) -> dict:
    """Recover (arm, task, trial) from a dist path: runs/<arm>/<task>/trial-N/final/dist."""
    parts = dist.parts
    try:
        i = parts.index("runs")
        arm, task, trial = parts[i + 1], parts[i + 2], parts[i + 3]
        return {"arm": arm, "task": task, "trial": int(str(trial).split("-")[1])}
    except Exception:
        return {"arm": "?", "task": str(dist.parent.parent.name), "trial": 0}


def run_key(seed: int, records: list[dict]) -> list[dict]:
    """A seeded permutation: ids carry no information about arm/task/trial."""
    rng = random.Random(seed)
    n = len(records)
    ids = [f"shot-{i:03d}" for i in range(1, n + 1)]
    order = list(range(n))
    rng.shuffle(order)
    for position, index in enumerate(order):
        records[index]["blind_id"] = ids[position]
    return sorted(records, key=lambda r: r["blind_id"])


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--glob", default=None)
    ap.add_argument("--arm", default=None)
    ap.add_argument("--tasks", default="")
    ap.add_argument("--trials", default="1")
    ap.add_argument("--out", default=None)
    ap.add_argument("--seed", type=int, default=None)
    ap.add_argument("--timeout", type=int, default=9000)
    args = ap.parse_args()

    dists = discover(args.glob, args.arm, [t for t in args.tasks.split(",") if t],
                     [int(x) for x in args.trials.split(",") if x])
    if not dists:
        print("no built runs matched")
        return 2

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    seed = args.seed if args.seed is not None else int(hashlib.sha256(stamp.encode()).hexdigest()[:8], 16)
    out = Path(args.out) if args.out else DEFAULT_ROOT / stamp
    shots = out / "shots"
    shots.mkdir(parents=True, exist_ok=True)

    records = []
    for dist in dists:
        rec = identity(dist)
        rec["dist"] = str(dist.relative_to(REPO))
        records.append(rec)
    records = run_key(seed, records)

    from playwright.sync_api import sync_playwright
    written = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for rec in records:
            dist = REPO / rec["dist"]
            for label, width, height in VIEWPORTS:
                page = browser.new_page(viewport={"width": width, "height": height})
                try:
                    with smoke_v2.serve(dist) as url:
                        page.goto(url, wait_until="load")
                        page.wait_for_timeout(500)
                        path = shots / f"{rec['blind_id']}-{label}.png"
                        page.screenshot(path=str(path), full_page=True)
                        written += 1
                        rec.setdefault("files", []).append(str(path.relative_to(out)))
                finally:
                    page.close()
        browser.close()

    (out / "KEY.json").write_text(json.dumps(
        {"built_at": stamp, "seed": seed, "viewports": [v[0] for v in VIEWPORTS],
         "note": "private key - do not include in any shared bundle",
         "entries": records}, indent=2) + "\n")

    with (out / "RATINGS.csv").open("w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["blind_id", "score_375", "score_1280", "score_typography", "score_layout",
                    "score_colour", "score_responsive", "notes"])
        for rec in records:
            w.writerow([rec["blind_id"], "", "", "", "", "", "", ""])

    print(f"blind pack: {out.relative_to(REPO)}")
    print(f"  {len(records)} runs -> {written} screenshots (375 and 1280 px), ids shuffled with seed {seed}")
    print(f"  private key: {(out / 'KEY.json').relative_to(REPO)}   ratings sheet: {(out / 'RATINGS.csv').relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
