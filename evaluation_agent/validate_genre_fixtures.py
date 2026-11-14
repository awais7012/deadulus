#!/usr/bin/env python3
"""Validate the genre checker on hand-written correct and deliberately broken fixtures.

This is the gate the amended addendum 12 requires: the new checks are proven to (a) pass a correct
implementation of the behaviour and (b) fail the matching check on a broken one, **before** any model
run. A failure here means the checker is wrong, not the model.

  python evaluation_agent/validate_genre_fixtures.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import smoke_genre  # noqa: E402

FIXTURES = HERE / "smoke_fixtures"

# (genre, task id, fixture, expected failing checks)
#   None  -> every genre check must pass
#   {...} -> exactly those checks must fail, and every other check must pass
CASES = [
    ("booking", "dev-booking-1", "good", None),
    ("booking", "dev-booking-1", "bad-cancel", {"BK3"}),
    ("dashboard", "dev-dashboard-1", "good", None),
    ("dashboard", "dev-dashboard-1", "bad-sort", {"DB1"}),
    ("blog", "dev-blog-1", "good", None),
    ("blog", "dev-blog-1", "bad-empty", {"BL3"}),
    ("quiz", "dev-quiz-1", "good", None),
    ("quiz", "dev-quiz-1", "bad-double", {"QZ1", "QZ2"}),
]


def main() -> int:
    lines = ["Genre checker fixtures (smoke_genre v1) — validated before any model run", ""]
    failures = 0

    for genre, task_id, name, expected in CASES:
        app = FIXTURES / genre / name
        ids = {"booking": smoke_genre.BOOKING, "dashboard": smoke_genre.DASHBOARD,
               "blog": smoke_genre.BLOG, "quiz": smoke_genre.QUIZ}[genre]
        if not (app / "index.html").exists():
            print(f"[SKIP] {genre}/{name}: fixture missing")
            failures += 1
            continue

        res = smoke_genre.run_smoke(app, check_ids=list(ids), timeout_ms=6000, task_id=task_id)
        checks = res["checks"]
        failing = {c for c, v in checks.items() if v == "FAIL"}
        nf = {c for c, v in checks.items() if v == "NOT_FOUND"}
        ok = (failing == set(expected or set())) and res["applicable"] == len(ids) and not nf

        mark = "OK " if ok else "BAD"
        print(f"[{mark}] {genre}/{name:12} score={res['score']}/{res['applicable']} "
              f"fail={sorted(failing) or '-'} nf={sorted(nf) or '-'} expected={sorted(expected or []) or '-'}")
        lines.append(f"[{mark}] {genre}/{name}: score={res['score']}/{res['applicable']} "
                     f"fail={sorted(failing) or '-'} nf={sorted(nf) or '-'}")
        for cid, verdict in checks.items():
            lines.append(f"      {cid}={verdict}  {res['details'].get(cid)}")
        if not ok:
            failures += 1

    lines.append("")
    lines.append(f"{len(CASES) - failures}/{len(CASES)} fixture cases behaved as required")
    out = HERE.parent / "logs" / "genre-fixtures.txt"
    out.parent.mkdir(exist_ok=True)
    out.write_text("\n".join(lines) + "\n")
    print(f"\n{len(CASES) - failures}/{len(CASES)} cases behaved as required -> {out.relative_to(HERE.parent)}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
