# UI source corpus — execution status (2026-11-22)

Executed, not planned. The corpus lives **outside** the repository at
`~/coding/fyp-research/comp/daedalus-ui-corpus/` (clones + index; 362 MB); only the receipts and this
status are committed here.

## Phase A — acquisition and indexing (DONE, receipts verified)

- Kit read: `README.md`, `catalog/sources.json`, `docs/VERIFIED_SOURCES.md`, `docs/COMMAND_CODE_EXECUTION.md`, `tools/corpus.py`.
- Offline tests: `python3 tests/test_corpus.py` → **3 tests, OK** (no network, no model).
- `python3 tools/corpus.py collect` → **11 repositories cloned**, each with a pinned 40-char SHA and a
  license-file receipt (`collect-report.json`, snapshotted here):

| repo | commit | license file | files |
| --- | --- | --- | --- |
| shadcn-ui | `bfa64ff4d1cb7317d2403ecb176df6826d4caffc` | `LICENSE.md` sha `1564074e…` | 3 671 |
| magic-ui | `b0b2e4974b1b68cd5278277c6837a27736e20c3a` | MIT | 339 |
| kokonut-ui | `7e4bd770ca3f1ff4d93b9c1d0a61b11c3a51cbce` | MIT | 208 |
| fancy-components | `f9f62c61207b2dd3210476dd98af3c9a5be24094` | MIT | 190 |
| motion-primitives | `120f64f6ca60348e251f929e9c81f11ccbe45eda` | MIT | 157 |
| cult-ui | `d71b1428b811c2779d46ea41b7ef8c9f9c9991c2` | MIT | 497 |
| smooth-ui | `0b2aa170c577…` | MIT | 141 |
| origin-ui | `f4f366ae3975…` | MIT | 91 |
| kibo-ui | `3d63cdb15b79…` | MIT | 88 |
| tremor | `ca4d588f4782…` | Apache-2.0 (root; per-file notices still to inspect) | 96 |
| tailark | `8139698115c1…` | MIT | 224 |

- **Skipped by policy, not downloaded** (licence/usage restrictions): `react-bits` (MIT + Commons
  Clause), `shadcnblocks` (Commons Clause / site terms), `uiverse-community-archive` (unverified origin).
  They remain link-only references.
- `python3 tools/corpus.py index --extra …` (screenshot-perfect, the recovered sneaker source, the glassy
  dashboard source, `registry/releases`) → **9 009 file records, 386 multi-file groups**; local extras
  contributed 35 records from `registry/releases`.

## Role classification actually produced

| role | records |
| --- | --- |
| widget | 7 798 |
| page-section | 622 |
| app-shell | 479 |
| primitive | 110 |

`guides` produced **9 009** per-file where/how-to-use records
(`knowledge/component_guides.jsonl`), all marked unverified.

## Retrieval examples (real output)

1. `search "marketing landing page hero section with navigation" --role page-section` → smooth-ui
   `apps/docs/app/(home)/page.tsx` (12.91), then a multi-provider page-section list.
2. `search "tailark marketing hero features testimonials pricing footer"` → magic-ui marketing page
   (20.25) and **tailark `registry/bases/base/dusk/pages/landing/one/landing-page.tsx`** (17.86) — the
   complete landing-page source Phase D needs.
3. `search "quantum payroll compliance ledger for aerospace suppliers" --role app-shell` → **0 results**
   (§NO_MATCH honoured; no fabricated candidate).

`brief` returned a bounded, hash-anchored context for the magic-ui marketing page: exact source path,
`source_sha256 75d3c04a…`, licence MIT, the real imports (`@/components/sections/hero|showcase|testimonials`)
and a 320-char excerpt with `permission: RESEARCH_INDEX_ONLY`.

## Truthful status of the remaining work

| phase | status | notes |
| --- | --- | --- |
| A1–A3 acquire + index + hashes + local extras | **DONE** | 11 clones, 9 009 records, 386 groups, receipts committed |
| A4 TS-compiler contracts + registry.json/`_registry.ts` block graphs | **PARTIAL** | corpus indexes imports/exports and groups; the TypeScript-compiler contract extraction for corpus records is **not** wired (Daedalus's own intake already uses `component-contract.mjs`) |
| A5 per-candidate react/tailwind/deps/media/viewport metadata | **PARTIAL** | tags, `external_media`, licence and imports recorded; per-candidate dependency/version extraction not verified |
| A6 licence gating | **DONE** | 3 repos skipped by policy; `reference_only`/`HOLD_LICENSE_REVIEW` preserved |
| B knowledge records in MySQL + retrieval tools routed through the manager/coder/debugger | **NOT STARTED** | corpus is a standalone read-only provider; nothing was migrated into `daedalus_knowledge`, and the eight tool names (`search_source`, `search_layouts`, …) are not implemented as agent tools |
| B semantic fusion (Ollama embeddings) | **NOT STARTED** | searches were `bm25_only`; `corpus.py embed` not run |
| C per-action Qwen context, tool-call execution, manager-led handoff | **NOT STARTED** | last turn repaired plan validation only |
| D one complete landing page from retrieved source, 375/768/1280, fidelity + visual gate | **NOT STARTED** | the tailark/magic-ui sources are retrieved and ready; no generation run was performed |
| E supervisor demo (launch command, counts, retrieval examples, screenshots, trace, classification) | **PARTIAL** | counts, receipts and 3 retrieval examples are real and reproducible; **no generated page, no screenshots, no trace of corpus-guided generation** |

## Reproduce

```bash
cd ~/coding/fyp-research/daedalus_ui_corpus_kit
python3 tests/test_corpus.py
python3 tools/corpus.py collect
python3 tools/corpus.py index --extra ~/coding/fyp-research/comp/screenshot-perfect \
  --extra ~/coding/fyp-research/langchain-baseline/daedalus-source-first/registry/releases
python3 tools/corpus.py guides
python3 tools/corpus.py search "tailark marketing hero features testimonials pricing footer" --limit 8
python3 tools/corpus.py brief "complete marketing landing page hero features cta footer" --role page-section --limit 3
```

No npm package was installed, nothing was copied into `foundation/web`, no historical experiment or
verified release was touched, and nothing was pushed.
