# Pipeline forensics — input prompt to rendered output

Read from the code, not the docs. No new generation was run. Evidence for every claim below is in
`evidence/pipeline-traces/m2b-replay-2026-11-22T19-43-07-655Z/` unless stated otherwise.

## A. Actual execution architecture

**There is no agent framework.** The pipeline is one deterministic Node driver, **one Qwen call per
attempt** (plus bounded repairs), and Python/Node validators. Retrieval, registry and knowledge are
separate CLI tools; two of them were not called at all by M1/M2.

| # | stage | real implementation | input → output | owner |
|---|---|---|---|---|
| 1 | request ingestion | none in code; `REQUEST` is a string constant in `gate-m1.mjs` / `gate-m2.mjs` | literal string → prompt | driver |
| 2 | requirement analysis | **does not exist as code**; requirements live inside the hand-written contract (`scaffold-m1.mjs contractM2()`) | request → prose contract | controller (author) |
| 3 | planning | **does not exist**; the page shape is hard-coded (`assembleSlots`: NAV/HERO/MENU/STORY/FOOTER) | — → fixed skeleton | controller |
| 4 | component retrieval | `foundation/api/scripts/registry.mjs retrievals()` (MySQL `components`, `graph_edges`, `component_tokens`; token + FULLTEXT scoring) | query → ranked ids + contracts | **not called by M1/M2** (only `gate-d.mjs` called it) |
| 5 | registry / knowledge lookup | `registry.mjs`; `knowledge.mjs retrieve()` (FTS over `knowledge_nodes`) | query → rows | knowledge **never** consulted by any driver |
| 6 | ranking / selection | `scoreComponent()`: IMPLEMENTS=3, SUITABLE_FOR=2, name/summary=1, plus FTS; no threshold | edges → score | M1/M2 selection = a hard-coded constant (`componentSelection`) |
| 7 | source resolution / install | `scripts/intake.py` (`verify`/`instance`/`brief`), `intake-catalogue.mjs` (hash + evidence integrity), `registry.mjs seed/audit` | release → installed files | pre-installed in `foundation/web`; not run at generation time |
| 8 | composition | `scaffold-m1.mjs preludeSlots()/assembleSlots()` + model's five labelled blocks | slots → one TSX file | controller shell + **model** |
| 9 | layout decisions | **model** (no section layer exists) | — | model — *the first stage where design is lost* |
| 10 | contract / import prep | `scaffold-m1.mjs` hand-written prelude; `component-contract.mjs` extracts exact types **at intake only** | files → contract.json | compiler (not fed to the model) |
| 11 | data adapters | `src/lib/api.ts` → `contracts/products.ts parseProducts` → `blocks/*/adapter.ts` | HTTP rows → block props | controller |
| 12 | backend bindings | `foundation/api` Express routes + `mysql2` + migrations/seed (`/api/products`, `/api/metrics`, `/api/chat`, auth, manage) | SQL → JSON | controller |
| 13 | inference | `gate-m2.mjs` → Ollama `/api/generate`, `raw` ChatML, `temp 0`, `seed 1` (repairs `0.4`), `num_predict 4096` | prompt → text | Qwen2.5-Coder 7B (`dae161e2…`) |
| 14 | assembly | `assembleSlots()` writes `src/components/generated/RestaurantGenerated.tsx` | slots → TSX on disk | controller |
| 15 | repair | driver loop: static checks → `tsc` → `vite build` → browser report → feedback (≤2) | diagnostics → next prompt | controller |
| 16 | browser evaluation | `scripts/verify_site.py` (Playwright, 20 requirements) | build → report.json | controller |

Execution graph (linear): `request → contract → [retrieval: absent] → prelude+slots → Qwen → assemble →
static checks → tsc → build → browser eval → repair loop`.

## B. Trace

`evidence/pipeline-traces/m2b-replay-2026-11-22T19-43-07-655Z/` — `events.jsonl` (7 spans, parent ids,
timings, inputs/outputs), `summary.md`, `events.json`, and stage artifacts. The tracing library is
`foundation/api/scripts/trace.mjs` (OTel-shaped fields, run_id, redaction of auth/cookie/token/password).

| span | implementation | ms | result |
|---|---|---|---|
| artifact.load | replay-m2b.mjs | 1 | sha `702661c3…`, 4 462 B; 1 header, 3 sections, 1 footer, 5×`container-shell`, 0×`container` |
| retrieval.probe | `registry.mjs retrieve` | 166 | 5 candidates with contracts (see C) |
| prompt.contract.build | `scaffold-m1.mjs contractM2()` | 3 | 4 608 B prose contract (see C) |
| build.preview | tsc + vite | 5 096 | pass |
| serve | `dist/server.js` | 1 044 | healthy |
| browser.fidelity | `scripts/fidelity.py` | 3 512 | standalone vs assembled (see D) |
| data.adapter.trace | adapters + `/api/products` | 7 | pottery → dishes (see E) |

Model inference spans for the **original** M2-B run are in `evidence/m2/m2b-site/attempt-01..03/`
(`prompt.txt`, `response.json`, `slots.json`; 2 calls, 2 041 output tokens, 1 repair). Historical
values not present there are labelled unavailable rather than reconstructed.

## C. Retrieval and source exposure

### C1. Retrieval is functional but was detached, stale and truncated

Three defects, all reproduced and fixed:

1. **Not wired.** `grep` over every driver: only `gate-d.mjs` calls retrieval; `gate-d1*`, `gate-m1`,
   `gate-m1c` and `gate-m2` hard-code the selection (`componentSelection` in `gate-m2.mjs`).
2. **Stale + incomplete index, fatal on drift.** `components` held **4** rows (the Gate-C blocks); the
   five verified intake releases were absent. `retrievals()` *threw* `Registry version mismatch:
   block.product-catalogue` (indexed `1b8dc645…` vs current `9e3cd3d8…`), aborting the whole query.
   Fixed: drift is reported in `row.registryDrift`; index re-seeded → **9 components, 79 → edges**.
3. **Truncated output.** `registry.mjs` called `process.exit()` immediately after `console.log`, which
   truncates large asynchronous pipe writes: retrieval JSON died at **65 485 bytes** (≈64 KB) with
   `Unterminated string`. Fixed by setting `process.exitCode` instead.

After the fixes, the restaurant query returns (with `hasContract: true` for all):

| rank | id | score | reasons (excerpt) |
|---|---|---|---|
| 1 | block.sushi-conveyor | 13.34 | SUITABLE_FOR restaurant/food/menu; name/summary; FTS |
| 2 | block.dish-orbit-carousel | 10.28 | SUITABLE_FOR restaurant; FTS |
| 3 | block.product-detail | 9.00 | SUITABLE_FOR product detail |
| 4 | block.product-catalogue | 7.00 | SUITABLE_FOR catalogue |
| 5 | block.web-shot-button | 2.00 | SUITABLE_FOR CTA |

No threshold exists: the same query pattern returns 0.09–0.36 noise as "matches" for other domains
(see `docs/CROSS-DOMAIN-CAPABILITY-TEST.md`).

### C2. What Qwen actually received

| fact | M1/M2 prompt | available in the repo |
|---|---|---|
| component names + import paths | yes (prose) | — |
| prop shapes | hand-written prose | compiler-extracted `contract.json` (unused) |
| exact TypeScript declarations | **no** | yes (unused) |
| canonical `example.tsx` | **no** | yes (unused) |
| canonical component source | **no** | yes (unused) |
| dependencies + versions | **no** | yes (unused) |
| capabilities / limitations / suitable-for | **no** | yes (unused) |
| visual reference / screenshot | **no** | verified screenshots exist in evidence |

Demonstrated fix (`foundation/api/scripts/source-exposure-report.mjs`, no inference):
old contract **4 608 B** → injected contracts **30 951 B** (+26 343) including exact props, exact type
declarations, the canonical example, dependency versions, capabilities and limitations. Files:
`evidence/source-exposure/{old-prompt.txt,new-prompt.txt,report.json}`.

### C3. Selected vs referenced vs mounted

| component | controller selected | installed | referenced by model | mounted in browser (M2-B) |
|---|---|---|---|---|
| sushi-conveyor | yes | yes | **no** — placed via `{menuElement}` | yes (6 plates) |
| product-detail | yes | yes | **no** — via `{detailElement}` | yes (opens) |
| magnetic-button | yes | yes | **no** — via `{ctaElement}` | yes (CTA) |
| dish-orbit-carousel | no | yes | no | **no** |

The model never names a component in M2-B; it places three controller-built elements. That is why the
M2-B "required binding" check passes structurally but the model contributes no component knowledge.

## D. Source-fidelity report (Sushi Conveyor and Dish Orbit)

Same server, same viewport (1280×900), same data (`/lab` vs `/m2b-preview`).

| measure | standalone (`/lab`) | assembled (M2-B) | verdict |
|---|---|---|---|
| sushi root | 992×604 at x=144 | 1088×523 at x=96 | component intact |
| sushi ancestor chain | `section` 992 → `div.space-y-12` → `main` max-w-5xl 1024 | `div.max-w-6xl` **1088** → `div.container-shell` 1152 → `section` (no class) 1280 | **double container** (max-w-6xl inside container-shell) |
| sushi legend | 3 items, 11 px, x=**541** | 3 items, 11 px, x=**136** | legend orphaned at the left edge of the stage |
| sushi plates / images | 6 / 6 loaded | 6 / 6 loaded | faithful |
| sushi dialog | opens | opens | faithful |
| conveyor content props | heading "A sushi belt…" | **heading: none** | controller mount dropped `eyebrow/heading/caption` |
| orbit present | yes (992×900, 10/10 images, keyboard steps) | **no** | installed but not mounted |
| orbit data | `t1="Stoneware" t2="mug"`, chef "House kitchen", desc = mug copy | — | wrong domain |

First stage where design was lost: **stage 9 (layout/composition)** — specifically (a) the controller's
structural mount instantiated `SushiConveyorMenu` without its content props, and (b) the model wrapped
the mount in a second `max-w-6xl` container inside `container-shell`, which shrinks the stage below the
component's 1024 px wide-layout threshold and strands the legend. The component source is unmodified
(canonical hash verified), assets load, interactions work: **the widget is faithful; the composition
and the mount are not.**

## E. Data and asset report

`api.products()` → `parseProducts()` → `toOrbitDishes()/toConveyorDishes()` on the **pottery** catalogue:

| MySQL row | orbit dish rendered | semantic check |
|---|---|---|
| Stoneware mug / Tableware / $28 | title "Stoneware", subtitle "mug", chef "House kitchen", rating 4.5 | **none** |
| Studio apron / Studio / $42 | thumb "Studio apron" | none |
| …4 more | pottery throughout | none |

`toOrbitDishes` and `toConveyorDishes` map any `Product` into a food experience with no domain gate;
the dish orbit even invents editorial fields (`chef` fallback "House kitchen", rating 4.5) for
records that are not dishes. Images: M2-B and `/lab` both load every referenced image (6/6 sushi,
10/10 orbit); the failure is semantic, not asset loading.

Fixed: `foundation/web/src/lib/semantics.ts` declares each component's domain assumption
(`sushi-conveyor`/`dish-orbit-carousel` → food; `product-catalogue` → any sellable) and
`checkCompatibility()` classifies rows (`food/homeware/fashion/art/unknown`). Unit tests
`src/lib/semantics.test.ts` (5/5) prove pottery is rejected for both food components and accepted for
the generic grid. The fixture shows the live gate: sushi **0/6 compatible**, orbit **0/6**,
catalogue **6/6**.

## G. Root-cause table

| symptom | first failing stage | evidence | cause | responsible module | targeted fix (status) |
|---|---|---|---|---|---|
| No retrieval record; selection unexplained | 4/6 retrieval+selection | `componentSelection` in `gate-m2.mjs`; grep | retrieval exists but drivers hard-code | controllers | wire retrieval + record spans (in progress: probe stage added) |
| Retrieval throws; 5 blocks unindexed | 4 retrieval | `Registry version mismatch`; DB 4 rows | drift-fatal + stale index | `registry.mjs` | non-fatal drift + re-seed to 9 (**done**) |
| Retrieval JSON unusable | 4 retrieval | 65 485-byte truncation | `process.exit()` after `console.log` | `registry.mjs` | `process.exitCode` (**done**) |
| Model guesses prop shapes/classes | 10 contract prep | 4 608 B prose vs 30 951 B compiled | compiler contract never injected | `scaffold-m1.mjs` | `contractInjection()` + report (**demo done**, not run) |
| Conveyor loses heading/caption; legend orphaned | 8 composition (mount) | `heading: none`; legend x 541→136; double container | mount hard-codes `items/onAdd/autoplay`; extra `max-w-6xl` | `scaffold-m1.mjs` + model | mount exposes content slots (**done in fixture**) |
| Flush content, no desktop nav, dead space | 9 layout | M2 report: gutters 0; desktop links 0 | no section layer; layout delegated to model | architecture | section workflow (**prepared**, Phase 3) |
| Pottery rendered as chef dishes | 11 adapters | data-mapping.json | no semantic gate | adapters | `semantics.ts` + tests (**done**) |
| 20/20 functional, ugly page | 16 evaluation | M2 visual 17–18/45 | evaluator measured function, not design fidelity | `verify_site.py` | `fidelity.py` + fixture checks (**done**) |
| Knowledge graph never used | 5 knowledge | no driver calls `knowledge.mjs` | unwired | architecture | report only |

## H. Controlled integration proof

`/fixture` (controller-authored, **0 model calls**): verified Sushi Conveyor mounted **with its
content props** inside a `container-shell` section, Dish Orbit with compatible dish data, ProductDetail
flow, and the semantic gate evaluated on the live pottery rows.

`scripts/verify_fixture.py` → **14/14 requirements**: nav links, components mounted, heading+caption
kept, 5 plates, 6/6 and 10/10 assets loaded, dish dialog + ProductDetail flow, orbit keyboard
stepping, gate rejects 6/6 for sushi/orbit and accepts 6/6 for the grid, no overflow at 375/768/1280,
no console errors. Screenshots: `evidence/integration-fixture/fixture-{375,768,1280}.png`.

This isolates the defect: **the integration path can preserve the canonical design when the controller
supplies content props and a correct container.** What remains is planning/composition (stage 9) and
source exposure (stage 10) — not component fidelity.
