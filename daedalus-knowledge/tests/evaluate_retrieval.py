#!/usr/bin/env python3
"""Evaluate retrieval against the labelled query set, at several limits.

Reports, per limit k:
  * top-1 accuracy on exact-error queries (the repair loop's job)
  * mean precision@k and recall@k against the gold sets
  * exclusion rate (labelled `must_exclude` ids never returned)
  * negative-control behaviour (what a nonsense or off-domain query returns)
  * mean context size in tokens and mean latency

This is the evidence behind the Phase 3 decision: **if lexical + metadata recall is adequate, no
embedding model is added** (agreed with the researcher). The output is written to
`tests/retrieval-eval.json` so the numbers can be quoted rather than remembered.

  python3 tests/evaluate_retrieval.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from retrieve import retrieve  # noqa: E402

QUERIES = Path(__file__).resolve().parent / "retrieval_queries.jsonl"
OUT = Path(__file__).resolve().parent / "retrieval-eval.json"
LIMITS = [3, 5, 8, 12]


def load() -> list[dict]:
    out = []
    for line in QUERIES.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("//"):
            out.append(json.loads(line))
    return out


def evaluate(limit: int) -> dict:
    rows = []
    for q in load():
        res = retrieve(
            q.get("query", ""), error_text=q.get("error"), site_type=q.get("site_type"),
            stage=q.get("stage"), error_class=q.get("error_class"), limit=limit, log=False,
        )
        got = res.ids
        relevant = set(q.get("relevant", []))
        excluded = [i for i in q.get("must_exclude", []) if i in got]
        hit = relevant & set(got)
        rows.append({
            "id": q["id"], "kind": q["kind"], "limit": limit, "returned": got,
            "relevant": sorted(relevant), "hits": sorted(hit),
            "precision": (len(hit) / len(got)) if got else 0.0,
            "recall": (len(hit) / len(relevant)) if relevant else None,
            "top1_ok": (got[0] == q["top1"]) if q.get("top1") and got else None,
            "excluded_ok": not excluded,
            "excluded_violations": excluded,
            "context_tokens": res.context_tokens,
            "latency_ms": res.latency_ms,
            "method": res.method,
            "why": q.get("why"),
        })

    def mean(values):
        values = [v for v in values if v is not None]
        return sum(values) / len(values) if values else 0.0

    scored = [r for r in rows if r["recall"] is not None]
    exact = [r for r in rows if r["kind"] == "error"]
    negatives = [r for r in rows if r["kind"] == "negative"]
    return {
        "limit": limit,
        "top1_accuracy": mean([r["top1_ok"] for r in exact]),
        "exact_error_n": len(exact),
        "precision_at_k": mean([r["precision"] for r in scored]),
        "recall_at_k": mean([r["recall"] for r in scored]),
        "scored_queries": len(scored),
        "exclusion_ok": all(r["excluded_ok"] for r in rows),
        "exclusion_violations": [r["id"] for r in rows if not r["excluded_ok"]],
        "negative_returned": {r["id"]: r["returned"] for r in negatives},
        "mean_context_tokens": mean([r["context_tokens"] for r in rows]),
        "max_context_tokens": max((r["context_tokens"] for r in rows), default=0),
        "mean_latency_ms": mean([r["latency_ms"] for r in rows]),
        "rows": rows,
    }


def main() -> int:
    results = [evaluate(k) for k in LIMITS]

    print("Daedalus 2.0 — retrieval evaluation (BM25 + metadata filters + concept expansion)\n")
    header = f"{'limit':>5} {'top-1(err)':>11} {'P@k':>7} {'R@k':>7} {'ctx tok':>8} {'max tok':>8} {'latency':>8} {'excluded':>9}"
    print(header)
    print("-" * len(header))
    for r in results:
        print(f"{r['limit']:>5} {r['top1_accuracy']:>10.3f} {r['precision_at_k']:>7.3f} "
              f"{r['recall_at_k']:>7.3f} {r['mean_context_tokens']:>8.0f} {r['max_context_tokens']:>8} "
              f"{r['mean_latency_ms']:>7.1f}ms {str(r['exclusion_ok']):>9}")

    print(f"\nexact-error queries: {results[0]['exact_error_n']} | scored queries: {results[0]['scored_queries']}")
    for r in results:
        if r["exclusion_violations"]:
            print(f"  exclusion violations at k={r['limit']}: {r['exclusion_violations']}")
    print("\nnegative controls (must return little or nothing relevant):")
    for r in results[:1]:
        for qid, returned in r["negative_returned"].items():
            print(f"  {qid}: {returned if returned else '[] (nothing)'}")

    print("\nper-query detail at k=5 (the provisional default):")
    for row in results[1]["rows"]:
        if row["kind"] == "negative":
            continue
        mark = "ok " if (row["excluded_ok"] and (row["recall"] or 0) > 0) else "!! "
        r = f"{row['recall']:.2f}" if row["recall"] is not None else " n/a"
        print(f"  {mark}{row['id']} {row['kind']:<6} R={r} P={row['precision']:.2f} "
              f"top1={row['top1_ok']} ctx={row['context_tokens']:>4}tok  {','.join(row['returned'][:4])}")

    OUT.write_text(json.dumps(results, indent=2) + "\n")
    print(f"\nwrote {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
