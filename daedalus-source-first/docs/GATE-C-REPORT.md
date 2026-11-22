# Gate C — advanced component registry, knowledge graph, dynamic data

**Status: complete and verified.** Branch `feature/daedalus-source-first`.
Reproduce with `bash scripts/gateC.sh`. Evidence in `evidence/gate-c/`.

## What was built

| Area | Path | Summary |
|---|---|---|
| Ingestion | `registry/incoming/**` | Original sources preserved byte-for-byte with provenance. |
| Adapted blocks | `foundation/web/src/components/blocks/*.tsx` | 4 verified blocks: `magnetic-button` (animation), `chat-thread` (interaction), `product-catalogue` (data-driven catalogue), `analytics-metrics` (data-visualisation). |
| Adapters | `foundation/web/src/lib/blocks/{adapters,hooks}.ts` | Validate API responses (`toCatalogue`, `toMetrics`, `toChatMessages`) and never substitute demo data; hooks wire blocks to the API. |
| Registry | `registry/schema.sql`, `registry/manifests/*.json`, `foundation/api/scripts/registry.mjs` | MySQL `daedalus_registry`: `components`, `component_files`, `component_props`, `component_events`, `component_tokens`, `graph_edges`. |
| Knowledge graph | `knowledge/schema.sql`, `knowledge/records.json`, `foundation/api/scripts/knowledge.mjs` | MySQL `daedalus_knowledge`: 21 records + typed `knowledge_edges`, FULLTEXT retrieval with short-token fallback. |
| Backend | `foundation/api/src/routes/{catalogue,metrics,chat}.ts` + migrations 0004/0005 | Real MySQL endpoints: `GET /api/products`, `GET /api/metrics`, `GET/POST /api/chat`. |
| Lab page | `foundation/web/src/pages/Lab.tsx` | Renders all four blocks against live MySQL data. |

## The five named components were missing

Sushi Conveyor, Analytics Bento, Glassy Dashboard, Web Shot Button and Message Scroller have **no
source in the workspace** (the implementation pack is documentation only). Gate C continued with the
available user-supplied examples. See `registry/PROVENANCE.md`. The animated button uses the supplied
`MagneticButton`; the chat uses the supplied `ChatMessage`/`TypingIndicator`; the catalogue uses the
supplied `ProductGrid`/`ProductCard`. The data-visualisation block is **authored** on the frozen chart
primitive (labelled as such). This is disclosed, not hidden.

## Component capability graph (MySQL)

79 edges across the relationship types: `IMPLEMENTS`, `SUITABLE_FOR`, `CONFLICTS_WITH`,
`USES_PRIMITIVE`, `USES_API`, `USES_ADAPTER`, `SUPPORTS_THEME`, `DEPENDS_ON`, `EMITS_EVENT`,
`VERIFIED_BY`. Retrieval ranks components by capability and use-case, not filename.

## Verification results (raw)

| Check | Command | Result |
|---|---|---|
| Web unit tests (adapters) | `npm test` (foundation/web) | **10/10 pass** |
| Web build / lint | `npm run build` / `npm run lint` | **0 errors, 0 warnings** |
| Frozen primitives | `verify_protection.py` | **55 files intact, manifest truthful** |
| Import resolution | `check_imports.mjs` | **76 files resolve** |
| Registry | `registry.mjs migrate/seed/audit` | **4 components, 79 edges, audit PASS** |
| Knowledge graph | `knowledge.mjs migrate/seed/audit` | **21 records, 30 edges** (13 source-backed, 6 experimentally-verified, 2 authored) |
| Retrieval | `registry.mjs evaluate` | **capability top-1 1.00 vs keyword baseline 0.67** |
| Browser + MySQL | `verify_browser.py` | **16/16 checks** |
| Historical D6 | SHA-256 inventory before/after | **unchanged** |

### Browser checks (`evidence/gate-c/browser-report.json`)

Records CRUD persists · catalogue loads 6 products from MySQL · analytics chart renders from live
aggregation · chat persists both messages to MySQL · magnetic button renders and responds ·
**no horizontal overflow at 375/768/1280** (browse and lab) · **renders under prefers-reduced-motion** ·
**catalogue shows an error state when the API fails** · **catalogue shows an empty state for an empty
table** · no uncaught browser/console errors.

### Retrieval evaluation (`evidence/gate-c/retrieval-eval.json`)

Six labelled queries. Capability ranking is correct on **6/6**; the keyword baseline is correct on
**4/6** — it fails "sushi conveyor menu" (no component is named sushi/conveyor) and picks the chat
block for "a dashboard that tracks chat volume". This is the §9 requirement: rank by capability and
compatibility, not filename.

## Dynamic data (mandatory)

`UI block → adapter → API client → Express → MySQL` is implemented for all four blocks. The
catalogue's `ProductGrid` was adapted to remove its hardcoded `fetch`, proving a block can be reused
with real data instead of being tied to a static example. Loading, empty, error (real failure), and
persistence (chat) are all tested.

## Research integrity

The three imported blocks are **adapted from supplied source** (hashes in `registry/PROVENANCE.md`);
the analytics block is **Daedalus-authored**. No Qwen output is involved in Gate C. Qwen composition
is Gate D.

## Known limitations / deferred

- Only 4 components are registered (deliberately — not 150).
- `analytics-metrics` has a single categorical bar chart; no time series.
- The reference chat assistant is deterministic (no model call), clearly labelled.
- Knowledge graph is 21 records (not a large corpus); no embeddings (FULLTEXT + token fallback).
- Bundled JS is ~859 kB (framer-motion + recharts); code-splitting is deferred.
- No git commit was made (not requested).
