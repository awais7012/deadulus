# Knowledge base specification

**Entry schema note (2026-11-15, amendment 14).** Entries may carry `dev_tuned: true`. It marks
guidance derived from a development task's own checks or pilot failures, which a primary
experimental arm must never retrieve: `retrieve()` excludes those rows by default and only the
exploratory arm `D2_KB_WEB` sets `allow_dev_tuned=True`. Four entries carry it: `PB-WEB-001`…
`PB-WEB-004`.

**Status: complete for this stage — 58 entries, plus 4 genre entries added by the genre-knowledge
enrichment task (2026-11-14) for a total of 62. `PB-REACT-008` was merged into `PB-REACT-001`, which is
why the commit at `d1811f0` recorded 59. `performance` remains deliberately empty; `website_patterns` is
now populated with 4 entries; the taxonomy is v2 (one subcategory added, `website_patterns` → `quiz`).
See `docs/GENRE_KNOWLEDGE_ENRICHMENT_REPORT.md`.**
Location: `daedalus-knowledge/`. Storage: SQLite + FTS5 (stdlib only, no dependency, offline).

## 1. What this is (and what it is not)

It is **actionable engineering documentation** — what to do, why, when, how, and how to verify — with
structured metadata so retrieval can filter and rank it deterministically.

It is **not** a pile of prompt text. The Daedalus 1.x evidence is emphatic on this point: K2, a fifth
rule file added to every prompt, scored **0.6750 against A1's 0.8512** — a bigger always-on pack was
worse than none. So the knowledge base is built to be *selected from*, not appended wholesale.

Two further constraints come from the project's own measurements:

- the failure corpus is dominated by **mechanical** errors (a missing asset 127×, a missing label 10×,
  a stray CSS token 32×, a wrong relative path, a missing export), so the `debugging` and
  `error_handling` categories are written first and carry error signatures;
- **contract errors repeat to the attempt cap** while single-location errors clear, so an entry must
  say what to do *differently*, not merely what went wrong.

## 2. Taxonomy — ten categories

| key | title | entries so far | subcategories |
|---|---|---|---|
| `ui_ux_visual_design` | UI/UX and visual design | **5** | hierarchy, typography, colour, spacing, layout_composition, navigation, components, states, theming, genre_identity |
| `responsive_design` | Responsive design | **7** | mobile_first, layout_mechanics, units, breakpoints, responsive_components, overflow, touch |
| `react_architecture` | React architecture | **7** | composition, state_ownership, data_flow, hooks, effects, lists, file_organisation, errors_in_render |
| `application_logic` | Application logic and CRUD | **6** | create_read_update_delete, forms_validation, search_filter_sort, derived_state, persistence, commerce_flows, multi_step |
| `error_handling` | Error handling and reliability | **5** | boundaries, async_failures, user_messaging, fallbacks_retry, logging, degradation |
| `debugging` | Debugging and troubleshooting | **13** | imports_exports, jsx_syntax, runtime_errors, hooks_errors, build_vite, css_build, assets_network, state_bugs |
| `accessibility` | Accessibility | **5** | semantics, aria, keyboard_focus, forms, contrast, dialogs, tables_navigation |
| `performance` | Performance | 0 | assets, dependencies, rendering, large_lists |
| `security` | Security | **4** | xss, input_validation, secrets, client_side_limits |
| `website_patterns` | Website-specific patterns | 0 | ecommerce, saas, dashboard, task_management, lms, booking, portfolio, content |

Priority order is explicit and recorded in `taxonomy.json`: `error_handling` and `debugging` first
(priority 0), then `react_architecture` and `responsive_design`, then design and accessibility. The
genre patterns come last so that universal knowledge is written before any genre-specific advice.

## 3. Entry schema

One JSON object per line in `entries/<category>.jsonl`, validated against `schema.json` by
`validate.py`. Required fields:

`id`, `title`, `category`, `subcategory`, `principle`, `rationale`, `when_to_apply`,
`implementation`, `anti_patterns`, `verification`, `framework`, `website_types`, `trigger_keywords`,
`evidence_status`, `version`. Optional: `examples`, `error_signatures`, `severity`, `evidence`,
`source_urls`, `related`.

Why these exist:

- **`id`** (`PB-<AREA>-<nnn>`) — stable, never reused, the key for retrieval logs and repair history.
- **`principle` / `rationale` / `when_to_apply` / `implementation` / `anti_patterns`** — the do it, why
  it matters, when it applies, the steps, and the traps. The prompt builder uses `principle` +
  `implementation` when the budget is tight and the full body when it is not.
- **`examples`** — `wrong` and `right` side by side, because a single correct snippet teaches less than
  a contrast.
- **`verification`** — the rule must be checkable, ideally by a command the harness already runs.
- **`error_signatures`** — literal error text this entry repairs. This is the hook the Phase 5 repair
  loop uses: classify the failure, look up the signature, retrieve the procedure.
- **`trigger_keywords` / `website_types` / `framework` / `category`** — the metadata filter that keeps
  irrelevant knowledge out of the context window.
- **`evidence_status`** — `measured` (this project's recorded results), `verified` (canonical public
  documentation, cited), or `convention` (accepted practice, no stronger claim).
- **`evidence` / `source_urls`** — provenance. A `verified` entry **must** carry source URLs; a
  `measured` entry **must** name the run evidence.

## 4. Quality gates (`validate.py`)

Structural: required fields, id format, title length, category/subcategory membership, minimum item
counts, non-trivial steps, lower-case keywords, known framework/website types, valid URLs, examples
with both halves and not identical, error signatures long enough to match, version ≥ 1.

Integrity: no duplicate ids, no duplicate error signatures across entries, no duplicate principles.

Provenance: `verified` requires `source_urls`; `measured` requires an `evidence` string.

```
entries: 58 | by status: {verified: 27, measured: 26, convention: 5}
error signatures: 49 | examples: 62 | subcategory coverage: 51/77   (62 entries)
all entries valid
```

The `component_usage` category was added when the researcher made component usage a priority: it holds
the rules that arm `D2_TEMPLATE_LITE` depends on (import and compose, use documented props, own your
components, style with tokens, use a handful not all of them, reuse the shared hooks).

## 5. Storage (`build_db.py`)

Stdlib `sqlite3`, single file, rebuilt from the JSONL sources — the JSONL is the source of truth and
the database is derived, so the two can never drift.

| table | purpose |
|---|---|
| `playbooks` | one row per entry with every prose field |
| `playbook_examples` | wrong/right code pairs |
| `playbook_tags` | trigger keywords + website types (one row per tag) |
| `playbook_dependencies` | the `related` graph |
| `playbook_error_signatures` | lower-cased signature → entry, for the repair loop |
| `component_registry` | **the protected library**, read from `daedalus-starter/COMPONENT-MANIFEST.json` (63 rows) — the architect agent must plan against real components |
| `template_registry` | the starter, the frozen kit and the baseline template |
| `retrieval_logs` | empty until Phase 3 records queries, ids, scores, latency, context size |
| `repair_history` | empty until Phase 5 records attempts, patches and outcomes |
| `playbooks_fts` | FTS5 (`porter unicode61`) over title, principle, rationale, body, keywords, signatures |

Verified working, not assumed:

```
knowledge.db: 18 entries, 18 examples, 47 error signatures, 63 components, 3 templates
query "could not resolve" OR import OR export ->
  PB-DBG-002  Resolve every relative import against the file that contains it   (bm25 -3.092)
  PB-DBG-003  Match the export style of the module you import                    (bm25 -2.910)
  PB-DBG-011  Ship every file you import, in the same answer                     (bm25 -2.791)
exact signature lookup 'could not resolve' -> PB-DBG-002, PB-DBG-004, PB-DBG-011
```

## 6. Deliberate deviations from the brief

| brief | decision | reason |
|---|---|---|
| "approximately 100–150 entries" | **~50, verified first**, then expand | agreed with the researcher: 50 entries that are true and cited beat 150 that are thin; the schema and the retrieval tests should be proven before the corpus is widened |
| "semantic retrieval" | **omitted, documented** (agreed) | no embedding model is installed and no vector stack exists on this machine; SQLite FTS5 gives BM25 with zero install. The retrieval interface keeps a semantic path available if the Phase 3 relevance tests show lexical recall is insufficient |
| "vector database" | **not introduced** | the brief itself requires demonstrating the need first; nothing here does yet |

## 7. Remaining work

0. **Stopped at ~60 by instruction**, with `performance` (3) and `website_patterns` (5) left empty on
   purpose: the researcher asked for quality and a cap rather than full category coverage, and the two
   remaining categories are the least likely to change a generation outcome. They are the first thing to
   add if a retrieval test shows a gap.
1. **Content**: the remaining entries, in priority order — `react_architecture` (8), `responsive_design` (7),
   `ui_ux_visual_design` (8), `application_logic` (6), `accessibility` (5), `security` (4),
   `performance` (3), `website_patterns` (5). Same contract: real sources or measured evidence.
2. **Retrieval tests** (Phase 3): labelled queries with expected ids, precision/recall, irrelevant-result
   exclusion, limit evaluation, latency and context-size measurement.
3. **Repair coverage check**: every one of the 33 measured catalog signatures must resolve to at least
   one entry — currently 47 signatures cover the mechanical families; the smoke-check families
   (S1–S5, E-a–E-c) are covered by the debugging and error-handling entries and will be extended with
   the `application_logic` batch.
