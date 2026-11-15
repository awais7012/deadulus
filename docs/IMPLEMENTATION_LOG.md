# Daedalus 2.0 — implementation log

Append-only. One entry per phase (or per significant change inside a phase): what changed, which files,
what was run, the result, and what is still wrong.

---

## Phase 0 — audit and safety (complete)

**Changed:** nothing in the existing system. Created the branch `feature/daedalus-2-architecture` from
`c7442c3` and the annotated tag **`daedalus-2-baseline`**; created `docs/`.

**Files added:** `docs/DAEDALUS_2_INITIAL_AUDIT.md`, this log.

**Verified before writing anything:**
`git log`/`status` (main clean but for a pre-existing untracked `runner/serve_domain.py`, left alone);
the full test suite of the existing harness (**332 passed**); the environment — Node v24.14.1,
npm 11.11.0, Python 3.11.15, **Ollama server 0.40.15** with `qwen2.5-coder:7b` present.

**Findings that shaped the plan:**
1. The reusable foundation is large (harness, checkers, kit, tasks, evaluation) — Phase 1–6 extend it.
2. There is **no database and no retrieval** anywhere; `router.py` is a keyword router over six rule
   files. Parts 4–5 are genuinely new.
3. The 1.x evidence says the failure mode of this model is architectural over-reach (A2 0.375 vs A1
   0.85), so the ladder must test the cheap hypotheses (knowledge, components) before orchestration.

**Decisions taken:** SQLite + FTS5 (no new dependency, local-first); **no** embedding stack, with
semantic retrieval left behind an interface and its omission justified in the audit; no Tailwind; local
SVG icons; Python/Playwright component tests; category-level component files; new arm ids for D2.

**Limitations:** the audit's "reusable" verdicts are based on reading the implementation, not on
re-running every arm.

---

## Phase 1 — component library and starter (complete)

**Changed:** added a new top-level application, `daedalus-starter/`. Nothing outside it was modified.
The frozen `agent-system/templates/daedalus-kit/` was used as a **reference only** (a lesson from the
kit's held-out collapse: the new library is bigger, but it is not genre-bound).

**Added:** 40 files.

| area | files |
|---|---|
| styles | `src/styles/{tokens,themes,globals}.css` (tokens + 3 themes × light/dark + 900 lines of component CSS) |
| protected library | `src/components/ui/{layout,navigation,actions,forms,feedback,data,commerce,charts,icons}.jsx` + `index.js` — **63 components** |
| controlled zone | `src/components/shared/{lib.js,hooks.jsx,layouts.jsx}` + `lib.test.js` |
| model-owned zone | `src/components/generated/README.md` |
| demos | `src/demos/{Storefront,SaasLanding,Dashboard,TaskManager,Portfolio}.jsx` + `src/lab/ComponentLab.jsx` |
| app | `src/{App.jsx,main.jsx}`, `src/data/sample.js`, `index.html`, `vite.config.js`, `package.json`, `.gitignore` |
| tooling | `tools/{generate_manifest,generate_docs,verify_protection,check_demos,check_components}.py`, `tools/demo-checks.json` |
| generated docs | `COMPONENT-MANIFEST.json`, `PROTECTED-FILES.json`, `COMPONENT-LIBRARY.md`, `COMPONENT-USAGE.md`, `DESIGN-SYSTEM.md` |

**Verification run (all from `daedalus-starter/`):**

| command | result |
|---|---|
| `npm run build` | **✓ 34 modules, built in ~95 ms** |
| `npm run lint` (oxlint) | **0 warnings, 0 errors** on 23 files |
| `node --test src/components/shared/lib.test.js` | **11/11 pass** (total-function contract for every helper) |
| `python3 tools/verify_protection.py` | 10 protected files intact, manifest truthful, ownership respected |
| `../.venv/bin/python tools/check_components.py` | **40/40 behaviour checks pass** |
| `../.venv/bin/python tools/check_demos.py` | **5/5 demos pass at 375/768/1280 px**, with functional assertions |

**Defects found by that verification and fixed (not explained away):**

1. `TaskManager` imported `EmptyState` from `data.jsx`; it lives in `feedback.jsx` — caught by the real
   build (`MISSING_EXPORT`).
2. `IconButton` rendered a `<button>` inside a `<button>` (invalid DOM, broken keyboard use) and read
   `process.env.NODE_ENV`, which does not exist in a browser bundle.
3. The tab strip used `overflow-x: auto`, which showed as horizontal overflow at 375 px; it now wraps.
4. The charts' screen-reader fallback `<table>` has a content-driven layout width, so it reported a
   378 px box on a 375 px viewport. Fixed twice: the clipped wrapper, then — since the *document* no
   longer scrolled — the overflow checker was made honest (element-level reports ignore clipped or
   visually-hidden boxes; the document-level check remains unconditional and is the authority).
5. `StatCard` rendered a fake `0` for a missing or non-finite value; it now renders an em dash (never
   invent a number).
6. `ChartContainer` accepted a `height` prop it never used (oxlint caught it).
7. The component test itself was wrong twice (a switch assertion that assumed an off state, and
   unscoped locators that matched the demo chooser) and once its lab fixture broke a real rule (an
   external image URL caused a network request, which a static app must never make).

**Limitations / not done in this phase:**

- `DatePicker` is **not** implemented: it needs a dependency or a large hand-rolled calendar, and the
  brief allows omitting what is not justified. Documented instead of stubbed.
- No contrast automation and no screenshot *comparison* baseline (see `DESIGN-SYSTEM.md`).
- `src/lab/ComponentLab.jsx` is starter scaffolding, excluded from the manifest and unused by demos.
- The starter links the frozen template's installed `node_modules` (`agent-system/.cache/vite-nm/`)
  rather than installing its own, so its dependency set is exactly the template's. A standalone
  `npm install` is expected to work but has not been exercised.

**Next:** Phase 2 — the knowledge base (taxonomy → structured SQLite entries, sourced and versioned,
seeded from `error-catalog.md`, `routing-audit.md`, `a2-diagnosis.md` and the K1/K2 rule packs).

---

## Phase 2 — knowledge base (infrastructure complete; content in progress, 18/~50 entries)

**Agreed with the researcher before starting:** depth-first (~50 entries that are verified, then
expand) and **lexical + metadata retrieval only, documented** — no embedding model on this machine, so
SQLite FTS5 (BM25) is the retrieval engine, with a semantic path left available behind the interface.

**Added:** `daedalus-knowledge/` — `taxonomy.json` (10 categories, priorities recorded, 69
subcategories), `schema.json` (the entry contract), `validate.py` (structural + integrity + provenance
gates, stdlib only), `build_db.py` (SQLite + FTS5 builder), `entries/debugging.jsonl` (13),
`entries/error_handling.jsonl` (5), plus `docs/KNOWLEDGE_BASE_SPECIFICATION.md` and
`docs/KNOWLEDGE_BASE_SOURCES.md`.

**Verified:**
`python3 validate.py --coverage` → **18 entries valid**, 13 measured / 4 verified / 1 convention,
47 error signatures, 18 examples, 11/69 subcategories covered.
`python3 build_db.py` → 18 entries, 18 examples, 47 error signatures, **63 components read from the
starter's manifest**, 3 templates. A real BM25 query for `"could not resolve" OR import OR export`
returns PB-DBG-002/003/011 in the right order, and an exact signature lookup for `could not resolve`
resolves to three entries — so the retrieval path this project needs for repair is demonstrated, not
assumed.

**Why the content starts where it does:** the measured error catalog says the failures are mechanical
(asset 404 ×127, CJK-free CSS minifier errors ×32, capped answers ×52, wrong relative paths, missing
exports). Those are the entries an agent can act on immediately, and each carries the literal error
signatures the repair loop will match on.

**Limitations:** 32 entries still to write in priority order (react_architecture 8, responsive 7,
ui_ux 8, application_logic 6, accessibility 5, security 4, performance 3, website_patterns 5); no
retrieval *tests* yet (Phase 3); the `retrieval_logs` and `repair_history` tables exist but are empty
until Phases 3 and 5; `knowledge.db` is generated and gitignored.

---

## Phase 2 — knowledge base (complete for this stage: 59 entries)

Final state: **59 entries** — 29 `verified` (canonical docs), 25 `measured` (this project's error
catalog, counts and stage results), 5 `convention`. 49 error signatures, 59 wrong/right examples, 48 of
76 subcategories covered. Categories: debugging 13, react_architecture 8, responsive_design 7,
application_logic 6, component_usage 6, accessibility 5, error_handling 5, ui_ux 5, security 4.
`performance` and `website_patterns` are intentionally empty (the ~60 cap and the priority order the
researcher set).

**Defects found by my own gates during this phase** (all fixed): the id pattern could not accept
`PB-REACT-`/`PB-A11Y-` ids; one entry's subcategory did not exist; one invented source URL
(`daedalus.internal`) had to be removed — evidence for that entry is the generated manifest, so it is
`measured`, not `verified`.

## Phase 3 — retrieval engine (complete; measured)

`daedalus-knowledge/retrieve.py` (BM25 over FTS5, metadata predicates, concept expansion, signature
lookup) plus `tests/retrieval_queries.jsonl` (20 labelled queries) and `tests/evaluate_retrieval.py`.
Results at four limits are in `docs/RETRIEVAL_ENGINE.md`; the headline is **top-1 0.90 on exact errors,
P@5 0.548, R@5 0.470, 978 tokens at k=5, zero irrelevant inclusions, both negative controls return
nothing, 1.4 ms per query**.

**Three engine defects the evaluation exposed, fixed in order** (each after a measurement, never by
changing the labels): duplicated ids; accessibility entries monopolising every result set (a single
shared word made them "relevant"); and a generic-word signature collision where "Unexpected token" in a
CSS error matched the JSON-parse signature. Then two ranking refinements: signature matches now require a
discriminative term, and a weak-only result set returns **nothing** instead of filler.

**Decision recorded:** embeddings are **not** added. Recall is vocabulary-bound (0.47 at k=5) and the
revisit trigger is written down: recall@5 < 0.60 after keyword enrichment.

## Component exposure — `D2_TEMPLATE_LITE` mechanism (complete, tested)

`agent-system/daedalus_agent/d2_components.py`: selects **≤15 components** by site type from the
generated manifest, renders **one sheet of ≤3 KB** with no code and **no worked example**, and records
the count. Measured: 11–15 components and 1,358–1,786 bytes per site type, 34 tests passing.

**A real manifest bug this exposed:** the JSDoc parser spanned across intervening code, so descriptions
and props were mismatched (Container carried Stack's props). Anchoring the parser on the nearest `/**`
fixed it; `@param` types with nested braces (`{{id: string}} props.product`) needed a separate fix. Both
are now covered by the manifest verifier.

## Four new dev tasks (complete)

`dev-booking-1` (form-led flow), `dev-dashboard-1` (cards, chart, sortable table), `dev-blog-1`
(index → detail, filters) and `dev-quiz-1` (a small state machine). All `set=dev`, `S1–S5` checks,
prompt hashes computed with the same convention as the existing tasks (verified against `dev-lms-1`).
No held-out test task was created.

## Addendum 12 (proposed, NOT run)

`evaluation_agent/dev-sweep-plan-addendum-12.md` + `.sha256`: three arms (`D2_KB`,
`D2_TEMPLATE_LITE`, `D2_KB_TEMPLATE_LITE`), a 48-run panel (4 arms × 4 new tasks × 3 trials,
**including A1 re-run on the new cells**), the two caps fixed now (5 entries ≤1600 tokens; ≤15
components ≤3 KB), the conditions held identical (no fixers anywhere, A1's repair loop only) and the
five-condition decision rule against A1. Awaiting approval; no arm has been run.

## Addendum 12 amendments (approved, applied before hashing; no run)

1. **Genre-specific checks** — `evaluation_agent/smoke_genre.py` (new, versioned v1; `smoke_v2` and
   `smoke_crud` untouched): `BK1–BK4` booking, `DB1–DB4` dashboard, `BL1–BL4` blog, `QZ1–QZ4` quiz.
   Each of the four new tasks now carries **nine checks** (`S1–S5` + four genre), identical for every
   arm. Validated on **eight hand-written fixtures** (correct + deliberately broken per genre) —
   **8/8 behaved as required**, proof in `logs/genre-fixtures.txt`. Four checker defects were found by
   that gate and fixed before any run: a hang on disabled controls, hidden cards counted as visible, a
   sort assertion that assumed the second click restores the original order, and chart detection that
   recognised only one class name.
2. **Tampering counts as a result** — a protected-file edit makes a template-arm run **invalid (0)**, not
   an excluded cell. Stricter than arm T's Stage 16 treatment.
3. **Extra condition** — the arm must be **≥ A1 on at least 3 of the 4 tasks**; per-cell means and a
   seeded bootstrap 95% CI are reported **descriptively only**.
4. **Blind visual pack** — `evaluation_agent/blind_pack.py` captures 375 px and 1280 px screenshots per
   run into a blind pack with seeded shuffled ids, a private `KEY.json` and a blank `RATINGS.csv`;
   gitignored. Tested on four existing runs → 8 screenshots. **Not a decision input.**
5. **KB sample for review** — `docs/KB-SAMPLE-FOR-REVIEW.md`, generated by
   `daedalus-knowledge/render_sample.py`: 12 entries in full (6 component_usage, 6 react_architecture)
   with a five-point review checklist for the advisor.

The amended addendum is re-hashed (`sha256` beside the file) and supersedes the draft hash; nothing
ran against the draft. **No arm is run until the researcher says go**, and no new arms will be added
after this experiment — the winner (or A1) is frozen and the test phase follows.

## Genre knowledge enrichment (complete; NOT run) — 2026-11-14

Four genre entries (`PB-WEB-001`…`PB-WEB-004`, booking/dashboard/blog/quiz), each anchored on a measured
A1-pilot failure, category `website_patterns`, all `measured`. Corpus 58 → 62 entries; taxonomy v1 → v2
(one subcategory, `website_patterns` → `quiz`); `knowledge.db` rebuilt (62 entries, 62 FTS rows, 0
orphans, 63 components intact).

Two defects in my own entries were found and fixed by measurement, not by inspection: `retrieve.strong()`
treats a **substring** match on the title as sufficient, so titles containing `count` / `answer` / `per`
made the entries eligible for a cart query, a truncation error and an LMS task (P@5 0.509 → 0.543 after
the terms revision). A third defect is **not** mine and is **not** fixed: `retrieve()` never orders by
its BM25 score, so the keyword path returns insertion order and the enrichment has no effect at all
(genre-entry-in-context 0.000 before and after). It is recorded as decision D1 with a measured one-line
fix, and the panel is blocked until it and D2 (the `component_usage` exclusion vs byte-identical payloads)
are decided. New: `tests/retrieval_queries_genre.jsonl` (6 labelled queries, gold sets declared before
measurement), `tests/evaluate_retrieval_sets.py`, `tests/shadow_ranking.py`,
`evaluation_agent/d2_prompt_verify.py`, `evaluation_agent/dev-sweep-plan-amendment-13.md`,
`docs/GENRE_KNOWLEDGE_ENRICHMENT_REPORT.md`. Addendum 12 preserved and unmodified; the original 20-query
evaluation and `tests/retrieval-eval.json` preserved. 416 tests pass; starter build/lint, protection,
40/40 component checks, 5/5 demos, 8/8 static and 12/12 React genre fixtures all green.

## Remediation: D1, D2, D3 and the leakage control (complete, validated; NOT run) — 2026-11-15

Starting HEAD `683f098`. Decisions D1 (BM25 ordering), D2 (option C: one shared knowledge payload, with
`component_usage` excluded from both knowledge arms) and D3 (keep the `all` tagging) were implemented and
validated, and a leakage control was added.

D1: `retrieve()` now orders keyword matches by `bm25(playbooks_fts, weights) ASC, p.id ASC` before top-k
truncation. Before the fix, SQLite returned FTS5 matches in `playbooks` rowid order, so the best-scoring
entry could not reach the prompt. Corrected 20-query retrieval improves on both precision and recall
(P@5 0.545 → 0.554, R@5 0.470 → 0.489) with top-1 unchanged at 0.900; the genre set reaches R@5 0.833 and
genre-entry-in-context 1.00 in the exploratory configuration, up from 0.083 and 0.00. Eleven focused
tests run against a synthetic database, plus a source-level guard.

D2: `d2_prompt.shared_knowledge()` builds one payload per task and both knowledge arms read it, so the
component sheet is the only difference between them. Ten payload checks across four tasks pass, including
the strongest one — removing the sheet from the combined prompt leaves a prompt byte-for-byte identical
to `D2_KB`'s (sha256 compared). The `component_usage` audit found no purely general entry in the category;
none was reclassified, and the general principles it carries are stated in library-free form elsewhere.

Leakage control (mandatory amendment): `PB-WEB-001`…`PB-WEB-004` are marked `dev_tuned` (metadata only)
and are unreachable from every primary arm through a predicate in the engine, with tests at the engine and
assembly boundaries. The exploratory arm `D2_KB_WEB` bounds their effect and is never eligible for
selection; the panel order becomes A1 → D2_KB → D2_TEMPLATE_LITE → D2_KB_TEMPLATE_LITE → D2_KB_WEB
(60 runs). It is registered in `d2_prompt.ARMS`, not in `arms.ARMS`, because the D2 arms are not wired
into the harness and nothing may be run.

D3: a single-reviewer semantic audit of all ten cross-genre results (including the chess negative
control) classified them transferable 5 / irrelevant 5 / relevant 0, with **zero displacement** of an
expected entry. GQ6's mechanism was traced: `strong()` accepted a dashboard entry because one shared noun
(`array`) is a substring of its title, and the genuinely useful generic entries rank above it. Disposition:
keep the `all` tagging, no schema change, no hard filter; the principle/instruction split and applicability
metadata are recorded as future work.

Regression: 441 tests pass, KB valid (62 entries, 51/77 coverage), build 105 ms + 0 lint, protection
verified, 40/40 component checks, 5/5 demos, 8/8 static and 12/12 React genre fixtures, 40/40 payload
checks. Historical artifacts verified byte-identical afterwards (addendum 12, amendment 13, both query
datasets, seven historical result files, the historical payload-verification output, `runner/serve_domain.py`,
and everything under `runs/`). No arm, no panel, no model call, no `FROZEN.json`, no push.

