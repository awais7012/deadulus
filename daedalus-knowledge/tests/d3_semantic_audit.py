#!/usr/bin/env python3
"""D3 — semantic relevance audit of the cross-genre retrieval results (single reviewer).

Scope: the **corrected** engine with the `dev_tuned` entries allowed (`D2_KB_WEB`, the exploratory
configuration). That is the only configuration in which the four genre entries can be retrieved at all;
under the primary configuration they are excluded by the leakage predicate, so there is nothing
cross-genre to audit there by construction.

For every retrieved entry whose genre differs from the query's genre, this records the query, the entry,
the principle it offers, which of its instructions are genre-specific, a classification
(**relevant** / **transferable** / **irrelevant** — never on genre mismatch alone), one line of reasoning,
and whether it displaced an entry the query expected. Displacement is derived, not asserted: the entry
that would take the slot is the next one by BM25 score, and the expected entries' ranks are printed.

One reviewer (the engineer). The advisor adjudicates; no second reviewer was used, per the amendment.

  python3 tests/d3_semantic_audit.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
KB = HERE.parent
sys.path.insert(0, str(KB))

import retrieve as R  # noqa: E402

QUERIES = HERE / "retrieval_queries_genre.jsonl"
OUT_JSON = HERE / "d3-semantic-audit.json"
OUT_TXT = KB.parent / "logs" / "d3-semantic-audit.txt"
TOP_K = 5
WINDOW = 12            # ranks considered when judging displacement

GENRE_OF = {"PB-WEB-001": "booking", "PB-WEB-002": "dashboard",
            "PB-WEB-003": "blog", "PB-WEB-004": "quiz"}
QUERY_GENRE = {"GQ1": "booking", "GQ2": "dashboard", "GQ3": "blog", "GQ4": "quiz",
               "GQ5": None, "GQ6": None}

# The reviewer's judgements. Keyed on (query id, retrieved entry id).
CLASSIFICATION = {
    ("GQ1", "PB-WEB-003"): (
        "transferable",
        "Its filter-control clause applies to the booking search box and its tally clause to "
        "'Bookings: N'; the index-to-reading round trip does not apply."),
    ("GQ2", "PB-WEB-003"): (
        "transferable",
        "Below the k=5 boundary (rank 6): the same filter/tally overlap as GQ1, no dashboard table here."),
    ("GQ3", "PB-WEB-002"): (
        "transferable",
        "'Every control must change the data' applies to the blog's category and search controls; its "
        "stats, chart and table instructions do not apply to a blog index."),
    ("GQ3", "PB-WEB-001"): (
        "transferable",
        "Below the k=5 boundary (rank 6): the form-to-list-to-count contract maps onto a filter panel "
        "with a derived tally; the booking form and cancel parts do not apply."),
    ("GQ4", "PB-WEB-003"): (
        "irrelevant",
        "Its actionable instructions are a category filter and an index-to-detail round trip, neither of "
        "which exists in a quiz; the one overlap (a derived tally) is already stated by PB-WEB-004."),
    ("GQ6", "PB-WEB-002"): (
        "transferable",
        "Weak: 'one array behind everything' overlaps PB-APP-001, which ranks above it and states it "
        "better; the dashboard-specific clauses do not apply to a chess board."),
    ("GQ1", "PB-WEB-002"): (
        "irrelevant",
        "Below the k=5 boundary (rank 12): a booking page has no stat cards, chart or product table; "
        "nothing in the entry applies."),
    ("GQ4", "PB-WEB-001"): (
        "irrelevant",
        "Below the k=5 boundary (rank 9): a quiz has no data-entry form and no record list to submit."),
    ("GQ4", "PB-WEB-002"): (
        "irrelevant",
        "Below the k=5 boundary (rank 11): a quiz has no table, chart or metric cards."),
    ("GQ6", "PB-WEB-001"): (
        "irrelevant",
        "Below the k=5 boundary (rank 7): a booking form and its record list have no counterpart in a "
        "chess app with a move history and a scoreboard."),
}

# The principle each genre entry offers, for the audit table.
PRINCIPLE = {}
for line in (KB / "entries" / "website_patterns.jsonl").read_text().splitlines():
    if line.strip():
        e = json.loads(line)
        PRINCIPLE[e["id"]] = e["principle"]

# Which instructions of each genre entry are genre-specific (reviewer's reading of the entry text).
GENRE_SPECIFIC = {
    "PB-WEB-001": "the booking form fields (name, date, time slot, service), Book and Cancel controls",
    "PB-WEB-002": "stat cards, the bar chart and the sortable product table",
    "PB-WEB-003": "category choices, the post index and the reading view",
    "PB-WEB-004": "answer buttons A-D, the question header and the restart control",
}


def load_queries() -> list[dict]:
    return [json.loads(l) for l in QUERIES.read_text().splitlines()
            if l.strip() and not l.startswith("//")]


def main() -> int:
    rows, findings = [], []
    for q in load_queries():
        res = R.retrieve(q["query"], error_text=q.get("error"), site_type=q.get("site_type"),
                         limit=WINDOW, log=False, allow_dev_tuned=True)
        ranked = res.ids
        gold = set(q.get("relevant", []))
        q_genre = QUERY_GENRE[q["id"]]
        expected_ranks = {i: (ranked.index(i) + 1 if i in ranked else None) for i in sorted(gold)}
        for rank, entry_id in enumerate(ranked, 1):
            genre = GENRE_OF.get(entry_id)
            cross = bool(genre) and genre != q_genre
            if not cross:
                continue
            nxt = ranked[rank] if rank < len(ranked) else None      # the entry that would take the slot
            label, reason = CLASSIFICATION.get((q["id"], entry_id), ("unclassified", ""))
            rows.append({
                "query_id": q["id"],
                "query_kind": q["kind"],
                "task_description": (q.get("query") or q.get("error", ""))[:160],
                "query_genre": q_genre,
                "retrieved_id": entry_id,
                "retrieved_genre": genre,
                "title": _title(entry_id),
                "principle": PRINCIPLE[entry_id],
                "genre_specific_instructions": GENRE_SPECIFIC[entry_id],
                "relevance": label,
                "reason": reason,
                "rank": rank,
                "in_top_k": rank <= TOP_K,
                "bm25_score": round(res.items[rank - 1].score, 3),
                "displaces_expected": bool(nxt in gold),
                "slot_taken_by_would_be": nxt,
                "expected_ids": sorted(gold),
                "expected_ranks": expected_ranks,
            })
        findings.append({"query_id": q["id"], "returned": ranked[:TOP_K], "expected": sorted(gold),
                         "expected_ranks": expected_ranks})
    # ---- report -------------------------------------------------------------------------------
    lines = ["D3 semantic relevance audit — cross-genre retrieval results",
             "engine: D1-corrected, dev_tuned allowed (exploratory D2_KB_WEB configuration)",
             "reviewer: single (engineer); the advisor adjudicates. Genre mismatch alone is never the reason.",
             ""]
    header = f"{'query':<6}{'retrieved':<13}{'genre':<11}{'rank':>5}{'score':>9}  {'class':<14}{'displaces?':<11}reason"
    lines.append(header)
    lines.append("-" * len(header))
    for r in rows:
        lines.append(f"{r['query_id']:<6}{r['retrieved_id']:<13}{r['retrieved_genre']:<11}"
                     f"{r['rank']:>5}{r['bm25_score']:>9.3f}  {r['relevance']:<14}"
                     f"{str(r['displaces_expected']):<11}{r['reason'][:78]}")
    lines.append("")
    for r in rows:
        lines.append(f"{r['query_id']} / {r['retrieved_id']}  ({r['relevance']}, rank {r['rank']}"
                     f"{', in context' if r['in_top_k'] else ', below the k=5 boundary'})")
        lines.append(f"    principle: {r['principle'][:150]}")
        lines.append(f"    genre-specific: {r['genre_specific_instructions']}")
        lines.append(f"    reason: {r['reason']}")
        lines.append(f"    displacement: {'yes' if r['displaces_expected'] else 'no'} — the slot would go to "
                     f"{r['slot_taken_by_would_be']}; expected entries {r['expected_ids']} rank "
                     f"{r['expected_ranks']}")
    counts = {}
    for r in rows:
        counts[r["relevance"]] = counts.get(r["relevance"], 0) + 1
    in_k = [r for r in rows if r["in_top_k"]]
    displaced = [r for r in rows if r["displaces_expected"]]
    lines += ["", f"cross-genre results: {len(rows)} (in the top 5: {len(in_k)})",
              f"classification: {counts}",
              f"displacement of an expected entry: {len(displaced)} of {len(rows)}",
              "",
              "GQ6 (chess) investigation — the mechanism, not a judgement:",
              *_gq6_mechanism()]
    text = "\n".join(lines) + "\n"
    OUT_TXT.parent.mkdir(exist_ok=True)
    OUT_TXT.write_text(text)
    OUT_JSON.write_text(json.dumps({"rows": rows, "findings": findings, "counts": counts}, indent=2) + "\n")
    print(text)
    print(f"wrote {OUT_TXT.relative_to(KB.parent)} and {OUT_JSON.relative_to(KB.parent)}")
    return 0


def _title(entry_id: str) -> str:
    for line in (KB / "entries" / "website_patterns.jsonl").read_text().splitlines():
        if line.strip():
            e = json.loads(line)
            if e["id"] == entry_id:
                return e["title"]
    return ""


def _gq6_mechanism() -> list[str]:
    q = "build a chess game with a move history list and a scoreboard"
    terms = R._terms(q)
    expanded, fired = R._expand(terms)
    e = json.loads(next(l for l in (KB / "entries" / "website_patterns.jsonl").read_text().splitlines()
                        if l.strip() and json.loads(l)["id"] == "PB-WEB-002"))
    title = e["title"].lower()
    title_hits = [t for t in expanded if t in title]
    kw = [k.lower() for k in e["trigger_keywords"]]
    kw_hits = sorted({t for t in expanded if t in kw})
    res = R.retrieve(q, site_type="other", limit=12, log=False, allow_dev_tuned=True)
    lines = [f"    query terms: {terms}",
             f"    concepts fired: {fired}",
             f"    PB-WEB-002 title: {e['title']}",
             f"    terms that are a substring of that title: {title_hits}",
             f"    terms matching its keywords: {kw_hits}",
             f"    strong() gate: title rule {'True' if title_hits else 'False'}, keyword rule "
             f"{len(kw_hits) >= 2} -> accepted",
             f"    its bm25 score: "
             f"{next(round(i.score, 3) for i in res.items if i.id == 'PB-WEB-002')}",
             f"    ranked order: {[(n, i.id) for n, i in enumerate(res.items, 1)][:8]}",
             "    reading: the entries that genuinely help a chess board (a single source of truth, "
             "stable keys for the move list, immutable updates, derived state) rank 1, 2, 4 and 5 — "
             "above or beside it — so it displaces none of them; removing it promotes PB-A11Y-003. "
             "The mechanism accepts it because one shared noun ('array') appears in its title, which is "
             "vocabulary matching on substance that is only weakly transferable."]
    return lines


if __name__ == "__main__":
    raise SystemExit(main())
