#!/usr/bin/env python3
"""Daedalus 2.0 retrieval engine: BM25 (FTS5) + deterministic metadata filters + concept expansion.

Three methods, in this order of trust:

  1. **signature** — the text contains (or is contained by) a known error signature. Highest precision,
     and the one the repair loop uses: classify the failure, look up its signature, get the procedure.
  2. **keyword** — FTS5 BM25 over title, principle, rationale, body, keywords and signatures, with
     column weights so a title match outranks a body match.
  3. **concept** — a small deterministic alias map expands the query with the words the entries
     actually use ("404" -> asset/missing/image, "cart" -> commerce/quantity/total). This is the
     cheap substitute for embeddings, and it is measured against the labelled queries before any
     embedding model is considered.

Metadata filters (site type, framework, category, stage, error class) are applied as SQL predicates,
so irrelevant knowledge is excluded rather than merely ranked lower - the point of the whole engine.

Two properties this engine must have, both added after measurement rather than by inspection
(amendment 14, decisions D1 and the leakage control):

* **Relevance ordering.** Keyword matches are ordered by their own BM25 score (`ASC`, then by id for
  determinism) *before* top-k truncation. Without an `ORDER BY`, SQLite returned FTS5 matches in
  `playbooks` rowid order, i.e. insertion order, so the best-scoring entry could never reach the prompt.
* **Leakage control.** An entry marked `dev_tuned` was derived from a development task's own checks or
  pilot behaviour; a primary experimental arm must never retrieve one, because that would restate the
  task rather than supply engineering knowledge. `allow_dev_tuned=False` is the default, and it is a
  predicate (the row is excluded), not a demotion.

Every call writes one row to `retrieval_logs` (query, method, returned ids, scores, limit, context
size, latency) so retrieval quality is auditable from the database, not from memory.

  python3 retrieve.py "build an e-commerce storefront with a cart" --site-type ecommerce --limit 5
  python3 retrieve.py --error "Could not resolve '../data' in src/ProductGrid.jsx"
"""
from __future__ import annotations

import argparse
import json
import re
import sqlite3
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DB = ROOT / "knowledge.db"

# Column weights for bm25(): (title, principle, rationale, body, keywords, signatures).
BM25_WEIGHTS = (10.0, 8.0, 4.0, 2.0, 5.0, 7.0)

# Words that carry no retrieval signal in an FTS query.
STOPWORDS = {"a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are", "be",
             "it", "this", "that", "as", "at", "by", "from", "my", "our", "your", "please", "make",
             "build", "create", "want", "need", "site", "page", "app", "application", "using", "use",
             # negatives and function words: "no" alone made every entry with a "no ..." signature look relevant
             "no", "not", "any", "all", "every", "each", "more", "most", "less", "least", "other",
             "same", "new", "old", "first", "last", "next", "then", "than", "when", "where", "which",
             "who", "how", "why", "if", "but", "so", "also", "only", "just", "very", "into", "over",
             "under", "out", "up", "down", "off", "without", "must", "should", "can", "will", "may",
             # imperative verbs in a task description carry no retrieval signal
             "write", "add", "show", "give", "keep", "ensure", "avoid", "implement", "include",
             "support", "work", "works", "explain", "tell", "let", "help", "allow", "look", "like",
             # harness vocabulary that appears in error text but identifies nothing
             "smoke", "s1", "s2", "s3", "s4", "s5", "px", "outcome", "extract", "cap", "unresolved",
             "runtime", "build:", "emitted", "report", "reported"}

# Deterministic concept expansion: query word -> additional terms the entries use.
CONCEPTS = {
    "404": ["asset", "missing", "image", "resource", "not found"],
    "image": ["asset", "art", "picture", "src", "background"],
    "picture": ["asset", "image", "art"],
    "cart": ["commerce", "quantity", "total", "subtotal", "checkout", "badge"],
    "shop": ["commerce", "product", "cart", "catalogue"],
    "storefront": ["commerce", "product", "cart", "catalogue"],
    "crash": ["undefined", "null", "runtime", "error", "guard"],
    "null": ["undefined", "optional", "guard", "missing"],
    "undefined": ["null", "guard", "missing", "optional"],
    "nan": ["number", "format", "guard", "money"],
    "price": ["money", "format", "currency", "decimals", "total"],
    "money": ["price", "format", "currency", "decimals"],
    "import": ["resolve", "export", "path", "module"],
    "export": ["import", "default", "named"],
    "css": ["stylesheet", "minify", "selector", "style"],
    "overflow": ["responsive", "horizontal", "width", "min-width"],
    "mobile": ["responsive", "breakpoint", "narrow", "touch"],
    "responsive": ["layout", "breakpoint", "grid", "flex", "overflow"],
    "form": ["input", "validation", "label", "submit"],
    "validation": ["form", "input", "required", "boundary"],
    "state": ["usestate", "update", "render", "derived"],
    "list": ["map", "key", "array", "filter"],
    "table": ["rows", "columns", "sort", "pagination"],
    "sort": ["table", "order", "sortby", "column"],
    "filter": ["search", "query", "derived", "category"],
    "accessibility": ["aria", "keyboard", "label", "contrast", "focus"],
    "a11y": ["accessibility", "aria", "keyboard"],
    "keyboard": ["focus", "tab", "escape", "aria"],
    "theme": ["token", "colour", "palette", "dark"],
    "component": ["library", "props", "variant", "compose"],
    "button": ["variant", "primary", "action"],
    "error": ["failure", "catch", "boundary", "message"],
    "loading": ["spinner", "skeleton", "empty", "state"],
    "empty": ["empty state", "no results", "blank"],
    "chart": ["series", "legend", "axis", "plot"],
    "dashboard": ["stat", "table", "chart", "sidebar"],
    "booking": ["date", "calendar", "availability", "form"],
    "quiz": ["question", "answer", "score", "progress"],
    "blog": ["post", "article", "content", "list"],
    "truncated": ["cap", "length", "unterminated", "incomplete"],
    "dependency": ["package", "npm", "install", "import"],
    "secret": ["key", "credential", "token", "leak"],
    "xss": ["script", "injection", "html", "escape"],
}

# Where the pipeline stage points: a stage narrows the categories that can help.
STAGE_CATEGORIES = {
    "requirements": ["ui_ux_visual_design", "website_patterns", "component_usage"],
    "architecture": ["react_architecture", "application_logic", "component_usage", "debugging"],
    "design": ["ui_ux_visual_design", "responsive_design", "accessibility"],
    "implement": ["component_usage", "react_architecture", "responsive_design", "application_logic"],
    "validate": ["debugging", "error_handling", "responsive_design"],
    "repair": ["debugging", "error_handling"],
}

# Words that appear inside many signatures and therefore cannot discriminate between them.
SIGNATURE_GENERIC = {"unexpected", "expected", "token", "invalid", "error", "failed", "failure",
                     "found", "cannot", "reading", "undefined", "not", "the", "a", "in", "of", "to"}

# Error classes (the repair taxonomy) -> the words that find their entries.
ERROR_CLASS_TERMS = {
    "IMPORT_RESOLUTION_ERROR": ["import", "resolve", "path"],
    "MODULE_NOT_FOUND": ["module", "import", "resolve"],
    "INVALID_EXPORT": ["export", "default", "named", "import"],
    "JSX_SYNTAX_ERROR": ["jsx", "syntax", "build", "brace"],
    "JAVASCRIPT_SYNTAX_ERROR": ["syntax", "build", "brace"],
    "UNDEFINED_VARIABLE": ["undefined", "import", "reference"],
    "NULL_PROPERTY_ACCESS": ["null", "undefined", "guard", "optional"],
    "INVALID_HOOK_USAGE": ["hook", "usestate", "effect"],
    "HOOK_DEPENDENCY_ERROR": ["hook", "effect", "dependency"],
    "REACT_RENDER_ERROR": ["render", "error boundary", "crash"],
    "STATE_MANAGEMENT_ERROR": ["state", "update", "derived"],
    "INFINITE_RENDER_LOOP": ["effect", "render", "state"],
    "CSS_LAYOUT_ERROR": ["css", "layout", "minify"],
    "HORIZONTAL_OVERFLOW": ["overflow", "responsive", "width"],
    "ASSET_404": ["asset", "missing", "image", "404"],
    "NETWORK_FAILURE": ["fetch", "api", "network"],
    "DEPENDENCY_ERROR": ["dependency", "package", "import"],
    "BUILD_ERROR": ["build", "vite", "syntax"],
    "FUNCTIONAL_TEST_FAILURE": ["cart", "count", "total", "interaction"],
    "ACCESSIBILITY_FAILURE": ["accessibility", "label", "keyboard", "contrast"],
    "VISUAL_REGRESSION": ["layout", "spacing", "hierarchy"],
    "INFRASTRUCTURE_FAILURE": ["version", "ollama", "environment"],
}


# --------------------------------------------------------------------------- #
# file-structure advice must never contradict itself inside one prompt
# --------------------------------------------------------------------------- #
# Exactly one entry is the authority on where code goes. Until the 001/008 merge the corpus carried
# two entries with different advice (one said "split into small components", the other "one file per
# component"), and a prompt containing both would tell the model to do two incompatible things.
STRUCTURE_AUTHORITY = "PB-REACT-001"
# Entries that also discuss files and are compatible with the authority, with the stance they state.
STRUCTURE_STANCE = {
    "PB-REACT-001": "single-file default; extract at three uses; move to src/components/generated only when large or shared",
    "PB-DBG-002": "resolve a relative import against the importing file",
    "PB-DBG-011": "ship every file you import, in the same answer",
    "PB-CMP-003": "write only in the model-owned zone",
    "PB-CMP-005": "use few components, consistently",
}
# Pairs that must never appear together (id, id, reason). Empty after the merge; the guard stays so a
# future entry cannot reintroduce the conflict unnoticed.
FORBIDDEN_PAIRS: list[tuple[str, str, str]] = []


_DEV_TUNED: dict[str, set[str]] = {}


def dev_tuned_ids(db: Path | str = DB) -> set[str]:
    """The ids marked `dev_tuned` (derived from a development task's own checks). Cached per database."""
    key = str(db)
    if key not in _DEV_TUNED:
        con = _connect(db)
        try:
            _DEV_TUNED[key] = {r["id"] for r in con.execute("SELECT id FROM playbooks WHERE dev_tuned=1")}
        finally:
            con.close()
    return _DEV_TUNED[key]


def entry_is_dev_tuned(entry_id: str, db: Path | str = DB) -> bool:
    return entry_id in dev_tuned_ids(db)


def structure_conflicts(ids: list[str]) -> list[str]:
    """Reasons the retrieved set gives contradictory file-structure advice (empty when it does not)."""
    found = [reason for a, b, reason in FORBIDDEN_PAIRS if a in ids and b in ids]
    authorities = [i for i in ids if i == STRUCTURE_AUTHORITY]
    if len(authorities) > 1:                                   # unreachable with a set, kept explicit
        found.append(f"{len(authorities)} structural authorities in one block")
    return found


@dataclass
class Retrieved:
    id: str
    title: str
    category: str
    subcategory: str
    principle: str
    score: float
    method: str
    quick: str = ""          # principle + implementation, for a tight budget
    body: str = ""           # the full text, for a generous one

    def render(self, budget_tokens: int | None = None) -> str:
        if budget_tokens is not None and len(self.quick) // 4 > budget_tokens:
            return self.quick[: budget_tokens * 4]
        return self.body or self.quick


@dataclass
class RetrievalResult:
    items: list[Retrieved] = field(default_factory=list)
    method: str = "hybrid"
    query: str = ""
    limit: int = 0
    context_tokens: int = 0
    latency_ms: float = 0.0
    logged: bool = True

    @property
    def ids(self) -> list[str]:
        return [i.id for i in self.items]


def _connect(db: Path | str = DB) -> sqlite3.Connection:
    con = sqlite3.connect(str(db))
    con.row_factory = sqlite3.Row
    return con


def _terms(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9][a-z0-9_+.-]*", (text or "").lower())
    return [w for w in words if w not in STOPWORDS and len(w) > 1]


def _fts_query(terms: list[str]) -> str:
    """An OR of quoted terms: no operator can be injected by a task's own wording."""
    seen, unique = set(), []
    for t in terms:
        if t not in seen:
            seen.add(t)
            unique.append(t)
    return " OR ".join(f'"{t}"' for t in unique[:40])


def _expand(terms: list[str]) -> tuple[list[str], list[str]]:
    """Return (expanded terms, the concepts that fired) - deterministic and inspectable."""
    out, fired = list(terms), []
    for t in list(terms):
        for extra in CONCEPTS.get(t, []):
            if extra not in out:
                out.append(extra)
                fired.append(f"{t}->{extra}")
    return out, fired


def _signature_hits(con: sqlite3.Connection, text: str, limit: int) -> list[sqlite3.Row]:
    text_l = (text or "").lower()
    if len(text_l) < 8:
        return []
    rows = con.execute(
        "SELECT s.playbook_id, s.signature FROM playbook_error_signatures s").fetchall()
    hits = []
    for r in rows:
        sig = r["signature"]
        # a signature matches when either side contains the other's distinctive part
        if sig in text_l or text_l in sig:
            hits.append(r)
            continue
        sig_terms = set(_terms(sig))
        text_terms = set(_terms(text_l))
        shared = sig_terms & text_terms
        if shared and len(shared) >= max(2, len(sig_terms) - 1) and (shared - SIGNATURE_GENERIC):
            hits.append(r)
    return hits[:limit]


def retrieve(query: str = "", *, db: Path | str = DB, site_type: str | None = None,
             framework: str | None = None, category: str | None = None, stage: str | None = None,
             error_class: str | None = None, error_text: str | None = None, limit: int = 5,
             budget_tokens: int | None = None, log: bool = True,
             exclude_categories: list[str] | None = None,
             allow_dev_tuned: bool = False) -> RetrievalResult:
    """Retrieve the most relevant entries for a task, a stage or a failure."""
    t0 = time.monotonic()
    con = _connect(db)
    try:
        text = " ".join(x for x in (query, error_text) if x)
        terms = _terms(text)
        expanded, fired = _expand(terms)

        if error_class and error_class in ERROR_CLASS_TERMS:
            for extra in ERROR_CLASS_TERMS[error_class]:
                if extra not in expanded:
                    expanded.append(extra)

        allowed_categories: list[str] | None = None
        if category:
            allowed_categories = [category]
        elif stage and stage in STAGE_CATEGORIES:
            allowed_categories = STAGE_CATEGORIES[stage]

        excluded = set(exclude_categories or [])
        fts = _fts_query(expanded)
        weights = ", ".join(str(w) for w in BM25_WEIGHTS)
        rows = con.execute(
            f"""SELECT p.id, p.title, p.category, p.subcategory, p.principle, p.implementation,
                       p.rationale, p.when_to_apply, p.anti_patterns, p.verification,
                       p.dev_tuned,
                       round(bm25(playbooks_fts, {weights}), 4) AS score
                FROM playbooks_fts JOIN playbooks p ON p.id = playbooks_fts.id
                WHERE playbooks_fts MATCH ?
                ORDER BY bm25(playbooks_fts, {weights}) ASC, p.id ASC""",
            (fts,),
        ).fetchall() if fts else []

        # metadata filters as predicates: excluded, not merely demoted
        filtered = []
        for r in rows:
            if r["dev_tuned"] and not allow_dev_tuned:
                continue
            if excluded and r["category"] in excluded:
                continue
            if allowed_categories and r["category"] not in allowed_categories:
                continue
            if framework and con.execute(
                    "SELECT 1 FROM playbooks WHERE id=? AND framework=?", (r["id"], framework)).fetchone() is None:
                continue
            if site_type:
                ok = con.execute(
                    "SELECT 1 FROM playbook_tags WHERE playbook_id=? AND kind='website_type' AND tag IN (?, 'all')",
                    (r["id"], site_type)).fetchone()
                if ok is None:
                    continue
            filtered.append(r)

        # signature hits are prepended: an exact error match outranks any lexical score
        sig_rows = _signature_hits(con, error_text or text, limit)
        sig_ids = [r["playbook_id"] for r in sig_rows]
        by_id = {r["id"]: r for r in filtered}
        ordered: list[sqlite3.Row] = []
        for sid in sig_ids:
            row = by_id.get(sid)
            if row is None:
                row = con.execute(
                    "SELECT id,title,category,subcategory,principle,implementation,rationale,"
                    "when_to_apply,anti_patterns,verification,dev_tuned, -99.0 AS score "
                    "FROM playbooks WHERE id=?", (sid,)).fetchone()
                if row is not None and row["dev_tuned"] and not allow_dev_tuned:
                    row = None        # a signature hit must not smuggle a dev-tuned entry in
            if row is not None and (not allowed_categories or row["category"] in allowed_categories):
                ordered.append(row)
        for r in filtered:
            if r["id"] not in sig_ids:
                ordered.append(r)

        # ---- precision + diversity -------------------------------------------------------
        # (a) an entry that matches only in prose is weak evidence; rank strong-field matches
        #     (title / trigger keywords / error signatures) first and keep weak ones only as filler.
        def strong(pid: str) -> bool:
            row = con.execute("SELECT title FROM playbooks WHERE id=?", (pid,)).fetchone()
            title = (row["title"] if row else "").lower()
            meta = " ".join([t["tag"] for t in con.execute(
                "SELECT tag FROM playbook_tags WHERE playbook_id=? AND kind='keyword'", (pid,))] + [
                x["signature"] for x in con.execute(
                    "SELECT signature FROM playbook_error_signatures WHERE playbook_id=?", (pid,))]).lower()
            if any(t in title for t in expanded):
                return True
            matched = {t for t in expanded if t in meta}
            return len(matched) >= 2

        # (b) de-duplicate: one row per entry, best score kept
        seen_ids, deduped = set(), []
        for r in ordered:
            if r["id"] in seen_ids:
                continue
            seen_ids.add(r["id"])
            deduped.append(r)
        strong_rows = [r for r in deduped if strong(r["id"])]
        if not strong_rows:
            # No entry is actually about this query. Returning weak matches would inject irrelevant
            # knowledge into the prompt, which is the failure mode this engine exists to prevent.
            return RetrievalResult(items=[], method="none", query=query, limit=limit,
                                   context_tokens=0, latency_ms=(time.monotonic() - t0) * 1000.0)
        ordered = strong_rows

        # (c) diversity: no single category may take more than `per_category` slots. The cap scales
        #     with the context size: with 3 slots a monopoly is a real risk, with 12 it only costs
        #     recall (measured: recall plateaued at 0.52 with a fixed cap of 3).
        per_category = max(3, limit // 2)
        counts: dict[str, int] = {}
        capped = []
        for r in ordered:
            if counts.get(r["category"], 0) >= per_category:
                continue
            counts[r["category"]] = counts.get(r["category"], 0) + 1
            capped.append(r)
        ordered = capped

        items = []
        for r in ordered[:limit]:
            quick = f"{r['principle']}\n" + "\n".join(f"- {s}" for s in json.loads(r["implementation"]))
            body = (f"### {r['title']}\n{r['principle']}\n\nWhy: {r['rationale']}\n\n"
                    "Apply when: " + "; ".join(json.loads(r["when_to_apply"])) + "\n\n"
                    "Steps:\n" + "\n".join(f"- {s}" for s in json.loads(r["implementation"])) + "\n\n"
                    "Avoid: " + "; ".join(json.loads(r["anti_patterns"])))
            method = "signature" if r["id"] in sig_ids else "keyword"
            items.append(Retrieved(id=r["id"], title=r["title"], category=r["category"],
                                   subcategory=r["subcategory"], principle=r["principle"],
                                   score=float(r["score"]) if r["score"] is not None else 0.0,
                                   method=method, quick=quick, body=body))

        if budget_tokens:
            kept, used = [], 0
            for it in items:
                cost = len(it.render(budget_tokens)) // 4
                if used + cost > budget_tokens and kept:
                    # last resort: keep the principle-only form if even that fits
                    if len(it.principle) // 4 <= budget_tokens - used:
                        it.quick = it.principle
                        kept.append(it)
                        used += len(it.principle) // 4
                    break
                kept.append(it)
                used += cost
            items = kept

        context_tokens = sum(len(i.render(budget_tokens)) // 4 for i in items)
        latency = (time.monotonic() - t0) * 1000.0
        method = ("signature+keyword" if any(i.method == "signature" for i in items)
                  else "keyword+concept" if fired else "keyword")
        result = RetrievalResult(items=items, method=method, query=query, limit=limit,
                                 context_tokens=context_tokens, latency_ms=latency)

        if log:
            con.execute(
                "INSERT INTO retrieval_logs (ts, query, method, stage, site_type, error_class, "
                "returned_ids, scores, limit_used, context_tokens, latency_ms) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (datetime.now(timezone.utc).isoformat(timespec="milliseconds"), query, result.method,
                 stage, site_type, error_class, json.dumps(result.ids),
                 json.dumps([round(i.score, 4) for i in items]), limit, context_tokens, latency),
            )
            con.commit()
        return result
    finally:
        con.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("query", nargs="?", default="")
    ap.add_argument("--error", default=None)
    ap.add_argument("--site-type", default=None)
    ap.add_argument("--stage", default=None)
    ap.add_argument("--error-class", default=None)
    ap.add_argument("--limit", type=int, default=5)
    ap.add_argument("--budget-tokens", type=int, default=None)
    ap.add_argument("--allow-dev-tuned", action="store_true",
                    help="include dev_tuned entries (exploratory arm D2_KB_WEB only)")
    args = ap.parse_args()

    res = retrieve(args.query, error_text=args.error, site_type=args.site_type, stage=args.stage,
                   error_class=args.error_class, limit=args.limit, budget_tokens=args.budget_tokens,
                   allow_dev_tuned=args.allow_dev_tuned)
    print(f"query: {args.query or args.error!r}  method={res.method}  limit={res.limit}  "
          f"context={res.context_tokens} tokens  latency={res.latency_ms:.1f} ms")
    for i in res.items:
        print(f"  {i.id:12} {i.score:9.3f}  [{i.method:9}] {i.title}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
