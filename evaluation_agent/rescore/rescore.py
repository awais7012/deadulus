#!/usr/bin/env python3
"""Rescore the stored baseline B/D artifacts with smoke_v2 (Stage 9a, reference only).

Reads results-sys-domain/<V>/<B|D>/trial-N/ READ-ONLY and applies the generic smoke
suite to the stored `final/dist` build. Writes only into evaluation_agent/rescore/.

The stored builds were produced on two different Ollama versions (0.40.8 before the
2026-10-26 pin amendment, 0.40.11 after), so these numbers are NOT comparable to any
agent-system run; they are reference numbers only.

  python evaluation_agent/rescore/rescore.py
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
SOURCES = REPO / "results-sys-domain"
sys.path.insert(0, str(REPO))

from evaluation_agent import smoke_v2  # noqa: E402

CHECKS = ["S1", "S2", "S3", "S4", "S5", "E-a", "E-b", "E-c"]
COLUMNS = (["variant", "condition", "trial", "ollama_version", "valid", "score", "applicable",
            "fraction", "not_found"] + CHECKS + ["smoke_status", "source"])


def _valid(rec: dict) -> bool:
    return bool(rec.get("passed"))


def main(argv=None) -> int:
    rows = []
    skipped = []
    for tdir in sorted(SOURCES.glob("*/*/trial-*")):
        tj = tdir / "trial.json"
        if not tj.exists():
            continue
        rec = json.loads(tj.read_text())
        variant = tdir.parent.parent.name
        condition = tdir.parent.name
        trial = int(tdir.name.split("-")[1])
        dist = tdir / "final" / "dist"
        ollama = rec.get("ollama_version") or next(
            (a.get("ollama_version") for a in rec.get("attempts", []) if a.get("ollama_version")),
            None)
        if not _valid(rec):
            skipped.append((variant, condition, trial, "not valid (passed=false)"))
            continue
        if not (dist / "index.html").exists():
            skipped.append((variant, condition, trial, "no final/dist"))
            continue
        res = smoke_v2.run_smoke(dist, site_type="ecommerce", check_ids=None)
        row = {"variant": variant, "condition": condition, "trial": trial,
               "ollama_version": ollama, "valid": True,
               "score": res["score"], "applicable": res["applicable"],
               "fraction": round(res["score"] / res["applicable"], 4) if res["applicable"] else None,
               "not_found": res["not_found"], "smoke_status": "measurement",
               "source": str(tdir.relative_to(REPO))}
        for c in CHECKS:
            row[c] = res["checks"].get(c)
        rows.append(row)
        print(f"  {variant}/{condition}/trial-{trial} ollama={ollama} "
              f"{res['score']}/{res['applicable']} {res['checks']}")

    out = HERE / "rescore.csv"
    with out.open("w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=COLUMNS)
        w.writeheader()
        for r in rows:
            w.writerow(r)
    print(f"\nwrote {out} ({len(rows)} rows; {len(skipped)} skipped)")
    for s in skipped:
        print(f"  skipped {s[0]}/{s[1]}/trial-{s[2]}: {s[3]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
