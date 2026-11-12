#!/usr/bin/env python3
"""Validate `smoke_crud` on the hand-written fixtures BEFORE any model run (Stage 15).

For each task flavour there is a known-good app and a known-bad one (broken in a known way):
the good one must pass every CRUD check, and the broken one must fail the matching check and
pass the others. The proof is written to `logs/smoke-crud-fixtures.txt`.

  python evaluation_agent/validate_crud_fixtures.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import smoke_crud  # noqa: E402
import smoke_v2    # noqa: E402

FIXTURES = HERE / "smoke_fixtures"
CASES = [
    ("tasks", "dev-tasks-1", "good", None),
    ("tasks", "dev-tasks-1", "bad-remove", "C2"),
    ("lms", "dev-lms-1", "good", None),
    ("lms", "dev-lms-1", "bad-remove", "C2"),
]
CRUD_ONLY = list(smoke_crud.CHECKS)
VERSION = "v1"      # set on the command line below


def run_case(site_type: str, task_id: str, name: str, check_ids, version: str = "v1"):
    app = FIXTURES / site_type / name
    return smoke_v2.run_smoke(app, site_type=site_type, check_ids=list(check_ids),
                              timeout_ms=5000, task_id=task_id, crud_version=version)


def main() -> int:
    global VERSION
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", default="v1", choices=["v1", "v2"])
    args = ap.parse_args()
    VERSION = args.version
    lines = []
    print(f"crud checker version: {VERSION}")
    failures = 0
    for site_type, task_id, name, must_fail in CASES:
        for mode, ids in (("CRUD only", CRUD_ONLY),
                          ("full S1-S5 + C1-C5", ["S1", "S2", "S3", "S4", "S5"] + CRUD_ONLY)):
            res = run_case(site_type, task_id, name, ids, VERSION)
            checks = res["checks"]
            bad = [c for c, v in checks.items() if v == "FAIL"]
            nf = [c for c, v in checks.items() if v == "NOT_FOUND"]
            ok = True
            if must_fail is None:
                ok = not bad and not nf
            else:
                ok = (checks.get(must_fail) == "FAIL"
                      and all(v == "PASS" for c, v in checks.items()
                              if c in CRUD_ONLY and c != must_fail))
            failures += 0 if ok else 1
            lines.append(f"[{'OK ' if ok else 'BAD'}] {site_type}/{name} ({mode}) "
                         f"score={res['score']}/{res['applicable']} "
                         f"fail={bad or '-'} not_found={nf or '-'}")
            lines.append(f"      checks: {checks}")
            lines.append(f"      details: {_short(res['details'], CRUD_ONLY)}")
    print("\n".join(lines))
    return 0 if failures == 0 else 1


def _short(details: dict, ids) -> str:
    out = {}
    for c in ids:
        d = details.get(c)
        if d is not None:
            s = str(d)
            out[c] = s[:90]
    return str(out)


if __name__ == "__main__":
    sys.exit(main())
