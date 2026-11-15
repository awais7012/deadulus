"""D1: keyword results must be ordered by BM25 relevance before top-k truncation.

These tests use a **synthetic** database built in a temporary directory, so they assert the ordering
contract itself rather than whatever the current 62-entry corpus happens to rank. The synthetic entries
differ only in which query terms they contain, which is exactly what BM25 sorts on.

Covered, as required by the remediation brief: different scores, ascending BM25 order, a deterministic
tie-break, top-k choosing the highest-ranked, metadata filters, signature retrieval, the `strong()` gate,
deduplication and the category diversity cap, and the `dev_tuned` leakage predicate.
"""

from __future__ import annotations

import json
import sqlite3
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
KB = REPO / "daedalus-knowledge"
for _p in (KB, REPO / "agent-system"):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

import build_db          # noqa: E402
import retrieve as R     # noqa: E402


def _entry(id_, title, principle, body, *, category="debugging", subcategory="state_bugs",
           keywords=(), signatures=(), website_types=("all",), dev_tuned=False, framework="react"):
    return {
        "id": id_, "title": title, "category": category, "subcategory": subcategory,
        "principle": principle, "rationale": "r" * 60, "when_to_apply": ["a", "b"],
        "implementation": ["do the first thing properly", "do the second thing properly"],
        "anti_patterns": ["x", "y"], "verification": ["check it works as described"],
        "framework": framework, "severity": "medium", "evidence_status": "convention",
        "evidence": None, "source_urls": [], "website_types": list(website_types),
        "trigger_keywords": list(keywords) or ["alpha"], "error_signatures": list(signatures),
        "dev_tuned": dev_tuned, "version": 1,
        "examples": [], "_body": body,
    }


def _build(entries, tmp_path) -> Path:
    """A real knowledge.db-shaped database with synthetic entries (no entry files involved)."""
    db = tmp_path / "synthetic.db"
    con = sqlite3.connect(db)
    con.executescript(build_db.SCHEMA)
    con.executescript(build_db.FTS)
    for e in entries:
        con.execute(
            "INSERT INTO playbooks (id,title,category,subcategory,principle,rationale,when_to_apply,"
            "implementation,anti_patterns,verification,framework,severity,evidence_status,evidence,"
            "source_urls,version,dev_tuned) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (e["id"], e["title"], e["category"], e["subcategory"], e["principle"], e["rationale"],
             json.dumps(e["when_to_apply"]), json.dumps(e["implementation"]),
             json.dumps(e["anti_patterns"]), json.dumps(e["verification"]), e["framework"],
             e["severity"], e["evidence_status"], e["evidence"], json.dumps(e["source_urls"]),
             e["version"], 1 if e["dev_tuned"] else 0))
        for kw in e["trigger_keywords"]:
            con.execute("INSERT OR IGNORE INTO playbook_tags VALUES (?,?,?)", (e["id"], "keyword", kw.lower()))
        for wt in e["website_types"]:
            con.execute("INSERT OR IGNORE INTO playbook_tags VALUES (?,?,?)", (e["id"], "website_type", wt))
        for sig in e["error_signatures"]:
            con.execute("INSERT OR IGNORE INTO playbook_error_signatures VALUES (?,?)",
                        (e["id"], sig.strip().lower()))
        con.execute(
            "INSERT INTO playbooks_fts (id,title,principle,rationale,body,keywords,signatures) "
            "VALUES (?,?,?,?,?,?,?)",
            (e["id"], e["title"], e["principle"], e["rationale"], e["_body"],
             " ".join(e["trigger_keywords"]), " ".join(e["error_signatures"])))
    con.commit()
    con.close()
    return db


def test_higher_bm25_score_ranks_first(tmp_path):
    """The entry that actually matches the query outranks one that matches it once in the body."""
    strong = _entry("PB-TST-001", "widget sort order", "Sort the widgets by name.",
                    "widget sort order widget sort order widget", keywords=["widget", "sort", "order"])
    weak = _entry("PB-TST-002", "unrelated note", "A note about something else entirely.",
                  "widget appears once here", keywords=["widget"])
    db = _build([weak, strong], tmp_path)          # inserted worst-first: insertion order must not decide
    got = R.retrieve("widget sort order", db=db, limit=2, log=False).ids
    assert got[0] == "PB-TST-001", f"expected the higher BM25 score first, got {got}"


def test_ordering_is_ascending_bm25_and_before_truncation(tmp_path):
    """Scores ascend (FTS5 bm25 is negative, smaller is better) and top-k takes from the ordered head."""
    a = _entry("PB-TST-001", "alpha beta", "alpha beta", "alpha beta", keywords=["alpha", "beta"])
    b = _entry("PB-TST-002", "alpha", "alpha", "alpha", keywords=["alpha"])
    c = _entry("PB-TST-003", "alpha beta gamma", "alpha beta gamma", "alpha beta gamma",
               keywords=["alpha", "beta", "gamma"])
    db = _build([a, b, c], tmp_path)
    res = R.retrieve("alpha beta", db=db, limit=3, log=False)
    scores = [i.score for i in res.items]
    assert scores == sorted(scores), f"bm25 scores must ascend, got {scores}"
    # truncation happens after ordering: the best-scoring entry survives limit=1
    best = R.retrieve("alpha beta", db=db, limit=1, log=False).ids[0]
    assert best == res.ids[0] == "PB-TST-001"


def test_tie_break_is_deterministic_by_id(tmp_path):
    """Identical entries have identical scores, so the id breaks the tie and the order is stable."""
    same = [("PB-TST-00%d" % n, ) for n in (3, 1, 2)]
    entries = [_entry(i, "identical title here", "identical principle here", "identical body here",
                      keywords=["identical", "title", "here"]) for (i, ) in same]
    db = _build(entries, tmp_path)
    first = R.retrieve("identical title", db=db, limit=3, log=False).ids
    again = R.retrieve("identical title", db=db, limit=3, log=False).ids
    assert first == again == ["PB-TST-001", "PB-TST-002", "PB-TST-003"]


def test_metadata_filters_still_apply(tmp_path):
    """Category exclusion and the website-type predicate remain predicates, not preferences."""
    keep = _entry("PB-TST-001", "alpha beta", "alpha beta", "alpha beta", keywords=["alpha", "beta"])
    drop = _entry("PB-TST-002", "alpha beta", "alpha beta", "alpha beta", category="security",
                  subcategory="xss", keywords=["alpha", "beta"])
    other_site = _entry("PB-TST-003", "alpha beta", "alpha beta", "alpha beta",
                        website_types=("lms",), keywords=["alpha", "beta"])
    db = _build([keep, drop, other_site], tmp_path)
    # no category filter: all three are eligible, and ordering is what separates them
    assert set(R.retrieve("alpha beta", db=db, limit=5, log=False).ids) == {
        "PB-TST-001", "PB-TST-002", "PB-TST-003"}
    # category exclusion removes the security entry, not merely demotes it
    assert "PB-TST-002" not in R.retrieve("alpha beta", db=db, limit=5, log=False,
                                          exclude_categories=["security"]).ids
    # the site-type predicate keeps only the entry tagged for it (or tagged 'all')
    dashboard = R.retrieve("alpha beta", db=db, limit=5, log=False, site_type="dashboard").ids
    assert "PB-TST-003" not in dashboard and {"PB-TST-001", "PB-TST-002"} <= set(dashboard)
    assert "PB-TST-003" in R.retrieve("alpha beta", db=db, limit=5, log=False, site_type="lms").ids


def test_signature_retrieval_still_prepends(tmp_path):
    """An exact error signature outranks any lexical score and is reported as its own method."""
    selfx = _entry("PB-TST-001", "first", "p", "b", keywords=["first", "second"],
                   signatures=["could not resolve \"../data\" in src/app.jsx"])
    other = _entry("PB-TST-002", "second", "p", "b", keywords=["first", "second"])
    db = _build([selfx, other], tmp_path)
    res = R.retrieve("", error_text='could not resolve "../data" in src/App.jsx', db=db, limit=2, log=False)
    assert res.ids[0] == "PB-TST-001"
    assert res.items[0].method == "signature"
    assert res.method.startswith("signature")


def test_strong_gate_still_rejects_unrelated_queries(tmp_path):
    """A query no entry is actually about returns nothing rather than weak filler."""
    e = _entry("PB-TST-001", "alpha beta", "p", "b", keywords=["alpha", "beta"])
    db = _build([e], tmp_path)
    assert R.retrieve("photosynthesis chlorophyll", db=db, limit=5, log=False).ids == []


def test_dedup_and_category_diversity_cap_still_apply(tmp_path):
    """One row per entry, and no category takes more than max(3, limit//2) slots."""
    entries = []
    for n in range(1, 6):                     # five debugging entries, all matching
        entries.append(_entry(f"PB-TST-00{n}", "alpha beta", "alpha beta", "alpha beta",
                              keywords=["alpha", "beta"]))
    entries.append(_entry("PB-SEC-001", "alpha beta", "alpha beta", "alpha beta", category="security",
                          subcategory="xss", keywords=["alpha", "beta"]))
    db = _build(entries, tmp_path)
    got = R.retrieve("alpha beta", db=db, limit=5, log=False)
    assert len(got.ids) == len(set(got.ids))                       # deduplicated
    cats = [i.category for i in got.items]
    assert cats.count("debugging") <= 3, f"diversity cap breached: {cats}"
    assert "PB-SEC-001" in got.ids                                 # a second category still appears


def test_dev_tuned_entries_are_excluded_by_default(tmp_path):
    """The leakage predicate: a primary arm can never retrieve a dev_tuned entry."""
    tuned = _entry("PB-TST-001", "alpha beta gamma", "alpha beta gamma", "alpha beta gamma",
                   keywords=["alpha", "beta", "gamma"], dev_tuned=True)
    plain = _entry("PB-TST-002", "alpha", "alpha", "alpha", keywords=["alpha"])
    db = _build([tuned, plain], tmp_path)
    assert R.retrieve("alpha beta gamma", db=db, limit=5, log=False).ids == ["PB-TST-002"]
    assert R.retrieve("alpha beta gamma", db=db, limit=5, log=False,
                      allow_dev_tuned=True).ids[0] == "PB-TST-001"


def test_dev_tuned_entry_cannot_enter_through_signatures(tmp_path):
    """The signature path must not smuggle a dev_tuned entry past the predicate."""
    tuned = _entry("PB-TST-001", "first", "p", "b", keywords=["first"],
                   signatures=["exact marker text of failure"], dev_tuned=True)
    plain = _entry("PB-TST-002", "first", "p", "b", keywords=["first"])
    db = _build([tuned, plain], tmp_path)
    res = R.retrieve("first", error_text="exact marker text of failure", db=db, limit=5, log=False)
    assert "PB-TST-001" not in res.ids
    assert "PB-TST-001" in R.retrieve("first", error_text="exact marker text of failure", db=db,
                                      limit=5, log=False, allow_dev_tuned=True).ids


def test_real_corpus_orders_by_bm25_and_flags_dev_tuned(tmp_path):
    """On the real database: ordered by score, and every dev_tuned entry stays out of a primary call."""
    res = R.retrieve("build a small booking page where a form adds an appointment",
                     site_type="other", limit=5, log=False)
    scores = [i.score for i in res.items]
    assert scores == sorted(scores), f"real corpus must be ordered by bm25, got {scores}"
    assert all(not R.entry_is_dev_tuned(i.id) for i in res.items)
    tuned = R.retrieve("build a small booking page where a form adds an appointment",
                       site_type="other", limit=5, log=False, allow_dev_tuned=True)
    assert any(R.entry_is_dev_tuned(i.id) for i in tuned.items)


def test_engine_source_has_the_ordering_clause():
    """A guard against someone removing the ORDER BY: the engine must contain it."""
    assert "ORDER BY bm25(playbooks_fts" in (KB / "retrieve.py").read_text()
