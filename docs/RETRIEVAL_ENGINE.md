# Retrieval engine (Phase 3)

`daedalus-knowledge/retrieve.py` — BM25 (SQLite FTS5) + deterministic metadata filters + concept
expansion. No model call, no embedding model, ~1.4 ms per query.

## Methods, in order of trust

1. **signature** — the text contains (or is contained by) a known error signature. Highest precision and
   the repair loop's entry point. A match requires at least one *discriminative* shared term: "Unexpected
   token" appears in both a CSS error and a JSON-parse error, so it cannot decide alone.
2. **keyword** — FTS5 BM25 with column weights `title 10, principle 8, rationale 4, body 2, keywords 5,
   signatures 7`, so a title or keyword match outranks a match buried in prose.

> **Correction (2026-11-14, genre-knowledge enrichment task).** The shipped engine does
> **not** currently order its matches by BM25: the keyword query has no `ORDER BY`, so SQLite
> returns FTS5 matches in `playbooks` rowid order (insertion order, alphabetical by entries
> file). The column weights are computed but cannot reorder anything, and the best-scoring
> entry may never reach the prompt. The numbers recorded below therefore describe insertion
> order, not ranked retrieval; the top-1 = 0.900 result comes from the **signature** path,
> which is unaffected. This is decision D1 in
> `evaluation_agent/dev-sweep-plan-amendment-13.md`, which measures the one-line fix
> (`ORDER BY bm25(...) ASC`) and does not apply it, because it changes the knowledge arm's
> payload. A shadow engine that applies it for measurement only lives in
> `daedalus-knowledge/tests/shadow_ranking.py`.

3. **concept** — a deterministic alias table expands the query with the words entries actually use
   (`404 → asset, missing, image`; `cart → commerce, quantity, total`). This is the cheap stand-in for
   embeddings, and it is measured.

## Filters (predicates, not preferences)

`site_type` (matches the entry's `website_types` or `all`), `framework`, `category`, `stage` (maps to
the categories that can help at that stage) and `error_class` (the repair taxonomy → terms). Excluded
entries never reach the context, which is the point: the brief forbids returning unrelated LMS
documentation for an import error.

## Precision devices (each added after a measured failure)

| device | why it exists |
|---|---|
| de-duplication by id | signature hits returned the same entry up to three times |
| strong-match requirement (a query term in the **title**, or ≥2 terms in keywords/signatures) | a single shared word ("status") was pulling contrast guidance into a 404 repair |
| per-category diversity cap, `max(3, limit/2)` | accessibility entries monopolised every result set; a fixed cap of 3 then cost recall at k=12 (0.52 → 0.54 after scaling) |
| return **nothing** when no strong match exists | a nonsense or off-domain query must not inject irrelevant documentation; both negative controls now return `[]` |
| stopword list including negatives and imperatives | "no", "write", "make" were making unrelated entries look relevant |

## Measured results (20 labelled queries: 10 exact errors, 6 task, 2 stage, 2 negative)

| limit | top-1 on exact errors | precision@k | recall@k | mean context | max context | latency | exclusions clean |
|---|---|---|---|---|---|---|---|
| 3 | **0.900** | **0.620** | 0.428 | 680 tok | 947 | 1.4 ms | yes |
| 5 | **0.900** | **0.548** | 0.470 | **978 tok** | 1562 | 1.4 ms | yes |
| 8 | **0.900** | 0.511 | 0.511 | 1262 tok | 2488 | 1.4 ms | yes |
| 12 | **0.900** | 0.507 | 0.544 | 1443 tok | 3617 | 1.4 ms | yes |

Negative controls: `[]` (nothing returned) for both an off-domain request and a nonsense string.

## The decision this settles

**No embedding model is added.** The operational path — a failure in, the repair procedure out — is
strong (top-1 0.90, zero irrelevant inclusions, 1.4 ms). Recall at k=5 is 0.47 and plateaus near 0.54
because some gold entries are only *conceptually* related (no shared vocabulary), which is exactly what
embeddings would fix; but injecting an irrelevant entry is worse than missing a relevant one, and the
arms cap the context at 1600 tokens anyway.

**Revisit trigger, fixed now:** if, after enriching `trigger_keywords` for the entries that the labelled
queries miss, recall@5 is still below **0.60**, add a local embedding model through Ollama and re-run
this evaluation as a fourth method. That is a measurement, not a preference.

## Logging

Every call writes one row to `retrieval_logs` (query, method, stage, site type, error class, returned
ids, scores, limit, context tokens, latency). Retrieval quality is audit-ready from the database.
