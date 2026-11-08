"""A4 selector -- STUB ONLY (no orchestration in this build).

Rank candidates by: valid first, then smoke score, then fewest check errors.
"""

from __future__ import annotations


def _rank_key(c: dict) -> tuple:
    return (
        0 if c.get("valid") else 1,                 # valid first
        -(c.get("smoke_score") or 0),               # higher smoke score first
        c.get("check_errors", 10 ** 9),             # fewer check errors first
        c.get("index", 0),                          # stable tie-break
    )


def select_best(candidates: list[dict]) -> dict | None:
    """Return the best candidate dict (see _rank_key for the ordering), or None."""
    if not candidates:
        return None
    return sorted(candidates, key=_rank_key)[0]


def rank(candidates: list[dict]) -> list[dict]:
    return sorted(candidates, key=_rank_key)
