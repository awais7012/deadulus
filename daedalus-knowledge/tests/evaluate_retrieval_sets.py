#!/usr/bin/env python3
"""Evaluate retrieval for an arbitrary labelled query set against an arbitrary database.

Why this exists next to `tests/evaluate_retrieval.py`: the original 20-query evaluation and its output
`tests/retrieval-eval.json` are evidence from Phase 3 and must not be overwritten. This script takes
`--queries`, `--db` and `--out`, so the same metrics can be produced for the original set and for the
genre set, and for the database before and after the genre enrichment, without touching either original
file.

Reports per limit k: top-1 accuracy on exact-error queries, mean P@k and R@k, `must_exclude`
violations, negative-control behaviour, mean/max context tokens, mean latency, and - for the genre set -
whether the genre entry for that query reached the model-facing context at k=5.

  python3 tests/evaluate_retrieval_sets.py --queries tests/retrieval_queries_genre.jsonl \
      --out tests/retrieval-eval-genre-after.json --label "genre, shipped engine"
  python3 tests/evaluate_retrieval_sets.py --queries tests/retrieval_queries_genre.jsonl --impl ranked \
      --out tests/retrieval-eval-genre-ranked.json --label "genre, ranked (proposed)"

A "before" measurement against a different corpus (e.g. the 58 entries at commit 644361b) is taken with
`--db <that corpus's knowledge.db>`; the database is rebuilt from the tracked entries, never committed.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from retrieve import retrieve  # noqa: E402
from shadow_ranking import (ranked_module, shipped_module, PATCH_DESCRIPTION,  # noqa: E402
                            LEGACY_DESCRIPTION, is_ordered)

LIMITS = [3, 5, 8, 12]


def load(path: Path) -> list[dict]:
    out = []
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("//"):
            out.append(json.loads(line))
    return out


def mean(values):
    values = [v for v in values if v is not None]
    return sum(values) / len(values) if values else 0.0


def evaluate(queries: list[dict], db: Path, limit: int, impl=retrieve,
             allow_dev_tuned: bool = False) -> dict:
    rows = []
    for q in queries:
        res = impl(q.get("query", ""), error_text=q.get("error"), site_type=q.get("site_type"),
                   stage=q.get("stage"), error_class=q.get("error_class"), limit=limit,
                   log=False, db=db, allow_dev_tuned=allow_dev_tuned)
        got = res.ids
        relevant = set(q.get("relevant", []))
        excluded = [i for i in q.get("must_exclude", []) if i in got]
        hit = relevant & set(got)
        # the genre entry for this query: its first `relevant` id that is a genre entry, if any
        genre = [i for i in q.get("relevant", []) if i.startswith("PB-WEB-")]
        rows.append({
            "id": q["id"], "kind": q["kind"], "limit": limit, "returned": got,
            "relevant": sorted(relevant), "hits": sorted(hit),
            "precision": (len(hit) / len(got)) if got else 0.0,
            "recall": (len(hit) / len(relevant)) if relevant else None,
            "top1_ok": (got[0] == q["top1"]) if q.get("top1") and got else None,
            "excluded_ok": not excluded, "excluded_violations": excluded,
            "genre_in_context": (bool(set(genre) & set(got)) if genre else None),
            "context_tokens": res.context_tokens, "latency_ms": res.latency_ms, "method": res.method,
            "why": q.get("why"),
        })
    scored = [r for r in rows if r["recall"] is not None]
    exact = [r for r in rows if r["kind"] == "error"]
    negatives = [r for r in rows if r["kind"] == "negative"]
    genre_rows = [r for r in rows if r["genre_in_context"] is not None]
    return {
        "limit": limit,
        "top1_accuracy": mean([r["top1_ok"] for r in exact]) if exact else None,
        "exact_error_n": len(exact),
        "precision_at_k": mean([r["precision"] for r in scored]),
        "recall_at_k": mean([r["recall"] for r in scored]),
        "scored_queries": len(scored),
        "exclusion_ok": all(r["excluded_ok"] for r in rows),
        "exclusion_violations": [r["id"] for r in rows if not r["excluded_ok"]],
        "negative_returned": {r["id"]: r["returned"] for r in negatives},
        "negative_empty": all(not r["returned"] for r in negatives),
        "genre_in_context_rate": (mean([r["genre_in_context"] for r in genre_rows])
                                 if genre_rows else None),
        "genre_in_context_n": len(genre_rows),
        "mean_context_tokens": mean([r["context_tokens"] for r in rows]),
        "max_context_tokens": max((r["context_tokens"] for r in rows), default=0),
        "mean_latency_ms": mean([r["latency_ms"] for r in rows]),
        "rows": rows,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--queries", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--db", default=str(ROOT / "knowledge.db"))
    ap.add_argument("--label", default="")
    ap.add_argument("--impl", default="engine", choices=["engine", "ranked", "shipped"],
                    help="engine = the shipped (D1-corrected) engine; 'ranked' is kept as an alias for "
                         "historical reproductions; 'shipped' rebuilds the pre-D1 behaviour (no ORDER BY)")
    ap.add_argument("--dev-tuned", default="exclude", choices=["exclude", "allow"],
                    help="exclude (primary arms) or allow (exploratory D2_KB_WEB) dev_tuned entries")
    args = ap.parse_args()

    queries, db, out = load(Path(args.queries)), Path(args.db), Path(args.out)
    if args.impl == "shipped":
        impl, impl_note = shipped_module().retrieve, LEGACY_DESCRIPTION
    else:
        impl, impl_note = ranked_module().retrieve, PATCH_DESCRIPTION
    allow_dev_tuned = args.dev_tuned == "allow"
    results = [evaluate(queries, db, k, impl, allow_dev_tuned) for k in LIMITS]
    payload = {"label": args.label, "queries": str(args.queries), "db": str(db),
               "impl": args.impl, "ordering": impl_note,
               "dev_tuned": args.dev_tuned, "dev_tuned_allowed": allow_dev_tuned,
               "engine_has_ordering": is_ordered(),
               "query_count": len(queries), "results": results}
    out.write_text(json.dumps(payload, indent=2) + "\n")

    print(f"retrieval evaluation — {args.label} | {len(queries)} queries | db={db.name} | impl={args.impl}"
          f" | dev_tuned={args.dev_tuned}")
    print(f"  ordering: {impl_note}")
    print()
    header = (f"{'limit':>5} {'P@k':>7} {'R@k':>7} {'genre ctx':>10} {'neg empty':>10} "
              f"{'excluded':>9} {'ctx tok':>8} {'max tok':>8} {'latency':>8}")
    print(header)
    print("-" * len(header))
    for r in results:
        g = "n/a" if r["genre_in_context_rate"] is None else f"{r['genre_in_context_rate']:.3f}"
        print(f"{r['limit']:>5} {r['precision_at_k']:>7.3f} {r['recall_at_k']:>7.3f} {g:>10} "
              f"{str(r['negative_empty']):>10} {str(r['exclusion_ok']):>9} "
              f"{r['mean_context_tokens']:>8.0f} {r['max_context_tokens']:>8} "
              f"{r['mean_latency_ms']:>7.1f}ms")
    print("\nper-query at k=5:")
    for row in results[1]["rows"]:
        r = " n/a" if row["recall"] is None else f"{row['recall']:.2f}"
        print(f"  {row['id']:4} {row['kind']:<9} R={r} P={row['precision']:.2f} "
              f"genre={'yes' if row['genre_in_context'] else ('no' if row['genre_in_context'] is False else '-')} "
              f"excl_ok={row['excluded_ok']} ctx={row['context_tokens']:>4}tok  {','.join(row['returned']) or '[]'}")
    print(f"\nwrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
