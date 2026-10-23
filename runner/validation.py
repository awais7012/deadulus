#!/usr/bin/env python3
"""Test validation (Gate 1c): run the P1/P2 todo feature checks against the 12
existing P1 artifacts and diff them against the human CRUD verdicts.

Writes logs/validation-p1.md and prints the same table. It NEVER writes into
results/ -- existing artifacts and human verdicts are left untouched.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tests"))

import check as checkmod  # noqa: E402
import featcheck  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / "results"
LOGS = ROOT / "logs"
PROMPT_DIR = "p1-todo-vanilla"

CHECK_TO_CRUD = {
    "create: add a new todo": "create",
    "read: added items visible": "read",
    "update: edit a todo's text": "update",
    "delete: remove a todo": "delete",
}


def main() -> int:
    from playwright.sync_api import sync_playwright

    rows = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for slug_dir in sorted(RESULTS.iterdir()):
                if not slug_dir.is_dir():
                    continue
                for tdir in sorted((slug_dir / PROMPT_DIR).glob("trial-*"),
                                   key=lambda p: int(p.name.split("-")[1])):
                    tjson = tdir / "trial.json"
                    if not tjson.exists():
                        continue
                    rec = json.loads(tjson.read_text())
                    attempt = rec["attempts_used"]
                    adir = tdir / f"attempt-{attempt}"
                    index = adir / "index.html"
                    verdict_path = tdir / "verdict.json"
                    verdict = json.loads(verdict_path.read_text()) if verdict_path.exists() else {}

                    if not index.exists():
                        rows.append({"slug": rec["slug"], "trial": rec["trial"],
                                     "note": "no index.html", "checks": [], "verdict": verdict})
                        continue
                    with checkmod.serve(adir) as url:
                        checks = featcheck.run_checks("p1", url, browser)
                    rows.append({"slug": rec["slug"], "trial": rec["trial"], "note": "",
                                 "checks": checks, "verdict": verdict})
        finally:
            browser.close()

    lines = ["# Test validation -- P1/P2 todo checks vs human CRUD verdicts", "",
             f"_Generated {datetime.now(timezone.utc).isoformat(timespec='seconds')}. "
             f"Test logic may be changed during this step only; every change is logged._", "",
             "| model | trial | feature check | test result | human verdict | agree? |",
             "|---|---|---|---|---|---|"]
    disagreements = []
    for row in rows:
        verdict = row["verdict"]
        crud = (verdict or {}).get("crud", {}) or {}
        for chk in row["checks"]:
            key = CHECK_TO_CRUD.get(chk["name"])
            if key is None:
                continue
            human = crud.get(key)
            if human is None:
                agree = "n/a (no verdict)"
            elif human == "n/a":
                agree = "n/a (not a CRUD prompt)"
            elif chk["status"] == "INCONCLUSIVE":
                agree = "INCONCLUSIVE (not counted)"
            elif chk["status"] == "PASS" and human in ("yes", "y", True):
                agree = "yes"
            elif chk["status"] == "FAIL" and human in ("no", "n", False):
                agree = "yes"
            else:
                agree = "**NO**"
                disagreements.append((row["slug"], row["trial"], chk["name"],
                                      chk["status"], human))
            lines.append(f"| {row['slug']} | {row['trial']} | {chk['name']} | "
                         f"{chk['status']} | {human} | {agree} |")
        for chk in row["checks"]:
            if CHECK_TO_CRUD.get(chk["name"]) is None:
                lines.append(f"| {row['slug']} | {row['trial']} | {chk['name']} | "
                             f"{chk['status']} | - | - |")

    lines += ["", "## Disagreements", ""]
    if disagreements:
        for d in disagreements:
            lines.append(f"- {d[0]} trial {d[1]}: `{d[2]}` test={d[3]} human={d[4]}")
    else:
        lines.append("- none")

    LOGS.mkdir(parents=True, exist_ok=True)
    out = LOGS / "validation-p1.md"
    out.write_text("\n".join(lines) + "\n")
    print("\n".join(lines))
    print(f"\nwrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
