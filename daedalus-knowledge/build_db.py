#!/usr/bin/env python3
"""Build the knowledge database: SQLite + FTS5. No dependencies beyond the standard library.

Why SQLite (audit §8): there is no database anywhere in this repository, the corpus is small
(hundreds of entries), retrieval must work offline on a 16 GB M1, and FTS5 gives BM25 ranking with
zero install. A vector store would add a dependency and a second index to keep consistent before
anyone has shown the lexical baseline is insufficient.

Tables
------
  playbooks                  one row per entry, with every prose field
  playbook_examples          the wrong/right code pairs
  playbook_tags              trigger keywords and website types (one row per tag)
  playbook_dependencies      the `related` graph
  playbook_error_signatures  literal error text -> entry (keyword retrieval for repair)
  component_registry         the protected library, read from the starter's manifest
  template_registry          the project templates and starters this system can target
  retrieval_logs             empty until Phase 3 writes to it
  repair_history             empty until Phase 5 writes to it
  playbooks_fts              FTS5 index over the searchable text, BM25-ranked

  python3 build_db.py [--db knowledge.db] [--check]
"""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
DEFAULT_DB = ROOT / "knowledge.db"
STARTER_MANIFEST = REPO / "daedalus-starter" / "COMPONENT-MANIFEST.json"

SCHEMA = """
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS playbooks (
  id                TEXT PRIMARY KEY,
  title             TEXT NOT NULL,
  category          TEXT NOT NULL,
  subcategory       TEXT NOT NULL,
  principle         TEXT NOT NULL,
  rationale         TEXT NOT NULL,
  when_to_apply     TEXT NOT NULL,      -- JSON array
  implementation    TEXT NOT NULL,      -- JSON array
  anti_patterns     TEXT NOT NULL,      -- JSON array
  verification      TEXT NOT NULL,      -- JSON array
  framework         TEXT NOT NULL,
  severity          TEXT,
  evidence_status   TEXT NOT NULL,
  evidence          TEXT,
  source_urls       TEXT NOT NULL,      -- JSON array
  version           INTEGER NOT NULL,
  dev_tuned         INTEGER NOT NULL DEFAULT 0   -- 1 = must not reach a primary arm (amendment 14)
);

CREATE TABLE IF NOT EXISTS playbook_examples (
  playbook_id TEXT NOT NULL REFERENCES playbooks(id),
  ordinal     INTEGER NOT NULL,
  caption     TEXT NOT NULL,
  language    TEXT NOT NULL,
  wrong       TEXT NOT NULL,
  right       TEXT NOT NULL,
  note        TEXT,
  PRIMARY KEY (playbook_id, ordinal)
);

CREATE TABLE IF NOT EXISTS playbook_tags (
  playbook_id TEXT NOT NULL REFERENCES playbooks(id),
  kind        TEXT NOT NULL,            -- 'keyword' | 'website_type'
  tag         TEXT NOT NULL,
  PRIMARY KEY (playbook_id, kind, tag)
);

CREATE TABLE IF NOT EXISTS playbook_dependencies (
  playbook_id TEXT NOT NULL REFERENCES playbooks(id),
  related_id  TEXT NOT NULL,
  PRIMARY KEY (playbook_id, related_id)
);

CREATE TABLE IF NOT EXISTS playbook_error_signatures (
  playbook_id TEXT NOT NULL REFERENCES playbooks(id),
  signature   TEXT NOT NULL,            -- stored lower-cased for matching
  PRIMARY KEY (playbook_id, signature)
);

CREATE TABLE IF NOT EXISTS component_registry (
  name           TEXT PRIMARY KEY,
  path           TEXT NOT NULL,
  category       TEXT NOT NULL,
  description    TEXT,
  props          TEXT,                  -- JSON object
  variants       TEXT,                  -- JSON array
  sizes          TEXT,                  -- JSON array
  protected      INTEGER NOT NULL DEFAULT 1,
  source_sha256  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS template_registry (
  name        TEXT PRIMARY KEY,
  kind        TEXT NOT NULL,            -- 'starter' | 'template' | 'kit'
  path        TEXT NOT NULL,
  components  INTEGER,
  notes       TEXT
);

CREATE TABLE IF NOT EXISTS retrieval_logs (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  ts             TEXT NOT NULL,
  query          TEXT NOT NULL,
  method         TEXT NOT NULL,          -- 'metadata' | 'keyword' | 'concept' | 'hybrid'
  stage          TEXT,
  site_type      TEXT,
  error_class    TEXT,
  returned_ids   TEXT NOT NULL,          -- JSON array
  scores         TEXT NOT NULL,          -- JSON array
  limit_used     INTEGER NOT NULL,
  context_tokens INTEGER,
  latency_ms     REAL,
  used_ids       TEXT                    -- filled in later if we learn which were used
);

CREATE TABLE IF NOT EXISTS repair_history (
  error_id       TEXT PRIMARY KEY,
  classification TEXT NOT NULL,
  attempt        INTEGER NOT NULL,
  files_changed  TEXT NOT NULL,          -- JSON array
  patch_summary  TEXT,
  result         TEXT NOT NULL,          -- 'fixed' | 'failed' | 'partial'
  failure_reason TEXT,
  created_at     TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_playbooks_category ON playbooks(category, subcategory);
CREATE INDEX IF NOT EXISTS idx_tags_kind_tag ON playbook_tags(kind, tag);
CREATE INDEX IF NOT EXISTS idx_signatures ON playbook_error_signatures(signature);
CREATE INDEX IF NOT EXISTS idx_components_category ON component_registry(category);
CREATE INDEX IF NOT EXISTS idx_playbooks_dev_tuned ON playbooks(dev_tuned);
"""

FTS = """
CREATE VIRTUAL TABLE IF NOT EXISTS playbooks_fts USING fts5(
  id UNINDEXED,
  title,
  principle,
  rationale,
  body,
  keywords,
  signatures,
  tokenize = 'porter unicode61'
);
"""


def entries() -> list[dict]:
    out = []
    for path in sorted((ROOT / "entries").glob("*.jsonl")):
        for line in path.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("//"):
                out.append(json.loads(line))
    return out


def fts_body(entry: dict) -> str:
    """The text FTS5 indexes: everything a query could reasonably match, prose and steps."""
    parts = [
        " ".join(entry.get("when_to_apply", [])),
        " ".join(entry.get("implementation", [])),
        " ".join(entry.get("anti_patterns", [])),
        " ".join(entry.get("verification", [])),
        " ".join(entry.get("trigger_keywords", [])),
    ]
    for ex in entry.get("examples", []):
        parts.append(ex.get("caption", ""))
        parts.append(ex.get("wrong", ""))
        parts.append(ex.get("right", ""))
    return "\n".join(parts)


def build(db_path: Path) -> dict:
    items = entries()
    if db_path.exists():
        db_path.unlink()
    con = sqlite3.connect(db_path)
    con.executescript(SCHEMA)
    con.executescript(FTS)

    for e in items:
        con.execute(
            "INSERT INTO playbooks (id,title,category,subcategory,principle,rationale,when_to_apply,"
            "implementation,anti_patterns,verification,framework,severity,evidence_status,evidence,"
            "source_urls,version,dev_tuned) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (e["id"], e["title"], e["category"], e["subcategory"], e["principle"], e["rationale"],
             json.dumps(e["when_to_apply"]), json.dumps(e["implementation"]),
             json.dumps(e["anti_patterns"]), json.dumps(e["verification"]), e["framework"],
             e.get("severity"), e["evidence_status"], e.get("evidence"),
             json.dumps(e.get("source_urls", [])), e.get("version", 1),
             1 if e.get("dev_tuned") else 0),
        )
        for i, ex in enumerate(e.get("examples", [])):
            con.execute("INSERT INTO playbook_examples VALUES (?,?,?,?,?,?,?)",
                        (e["id"], i, ex["caption"], ex["language"], ex["wrong"], ex["right"],
                         ex.get("note")))
        for kw in e.get("trigger_keywords", []):
            con.execute("INSERT OR IGNORE INTO playbook_tags VALUES (?,?,?)", (e["id"], "keyword", kw.lower()))
        for wt in e.get("website_types", []):
            con.execute("INSERT OR IGNORE INTO playbook_tags VALUES (?,?,?)", (e["id"], "website_type", wt))
        for rel in e.get("related", []):
            con.execute("INSERT OR IGNORE INTO playbook_dependencies VALUES (?,?)", (e["id"], rel))
        for sig in e.get("error_signatures", []):
            con.execute("INSERT OR IGNORE INTO playbook_error_signatures VALUES (?,?)",
                        (e["id"], sig.strip().lower()))
        con.execute(
            "INSERT INTO playbooks_fts (id,title,principle,rationale,body,keywords,signatures) "
            "VALUES (?,?,?,?,?,?,?)",
            (e["id"], e["title"], e["principle"], e["rationale"], fts_body(e),
             " ".join(e.get("trigger_keywords", [])),
             " ".join(e.get("error_signatures", []))),
        )

    components = 0
    if STARTER_MANIFEST.exists():
        manifest = json.loads(STARTER_MANIFEST.read_text())
        for c in manifest["components"]:
            con.execute("INSERT OR REPLACE INTO component_registry VALUES (?,?,?,?,?,?,?,?,?)",
                        (c["name"], c["path"], c["category"], c.get("description", ""),
                         json.dumps(c.get("props", {})), json.dumps(c.get("variants", [])),
                         json.dumps(c.get("sizes", [])), 1, c.get("source_sha256", "")))
            components += 1

    templates = [
        ("daedalus-starter", "starter", "daedalus-starter", components,
         "React 19 + Vite 8, 63 protected components, tokens and three themes (Phase 1)"),
        ("daedalus-kit", "kit", "agent-system/templates/daedalus-kit", 33,
         "Stage 16 frozen kit (Claude-authored); reference only, never modified"),
        ("vite-react", "template", "runner/.cache/vite-react", 0,
         "The frozen baseline template the harness builds"),
    ]
    for row in templates:
        con.execute("INSERT OR REPLACE INTO template_registry VALUES (?,?,?,?,?)", row)

    con.commit()
    stats = {
        "entries": con.execute("SELECT COUNT(*) FROM playbooks").fetchone()[0],
        "examples": con.execute("SELECT COUNT(*) FROM playbook_examples").fetchone()[0],
        "tags": con.execute("SELECT COUNT(*) FROM playbook_tags").fetchone()[0],
        "signatures": con.execute("SELECT COUNT(*) FROM playbook_error_signatures").fetchone()[0],
        "components": con.execute("SELECT COUNT(*) FROM component_registry").fetchone()[0],
        "templates": con.execute("SELECT COUNT(*) FROM template_registry").fetchone()[0],
        "fts_rows": con.execute("SELECT COUNT(*) FROM playbooks_fts").fetchone()[0],
        "dev_tuned": con.execute("SELECT COUNT(*) FROM playbooks WHERE dev_tuned=1").fetchone()[0],
        "categories": dict(con.execute(
            "SELECT category, COUNT(*) FROM playbooks GROUP BY category ORDER BY 2 DESC").fetchall()),
    }
    con.close()
    return stats


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default=str(DEFAULT_DB))
    ap.add_argument("--check", action="store_true", help="build into memory and report only")
    args = ap.parse_args()

    db_path = Path(args.db)
    stats = build(db_path if not args.check else Path(":memory:") if False else ROOT / ".check.db")
    if args.check:
        (ROOT / ".check.db").unlink(missing_ok=True)

    print(f"knowledge.db: {stats['entries']} entries ({stats['dev_tuned']} dev_tuned), "
          f"{stats['examples']} examples, "
          f"{stats['signatures']} error signatures, {stats['components']} components, "
          f"{stats['templates']} templates")
    print(f"categories: {stats['categories']}")

    # A first, real query — proves the index works rather than assuming it does.
    con = sqlite3.connect(db_path if not args.check else ROOT / ".check.db")
    try:
        rows = con.execute(
            "SELECT p.id, p.title, round(bm25(playbooks_fts), 3) AS score "
            "FROM playbooks_fts JOIN playbooks p ON p.id = playbooks_fts.id "
            "WHERE playbooks_fts MATCH ? ORDER BY score LIMIT 3",
            ("\"could not resolve\" OR import OR export",),
        ).fetchall()
        print("smoke query 'could not resolve / import / export' ->")
        for r in rows:
            print(f"  {r[0]}  {r[1]}  (bm25 {r[2]})")
        sig = con.execute(
            "SELECT playbook_id, signature FROM playbook_error_signatures "
            "WHERE signature LIKE '%could not resolve%' LIMIT 3").fetchall()
        print(f"exact signature lookup 'could not resolve' -> {sig}")
    finally:
        con.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
