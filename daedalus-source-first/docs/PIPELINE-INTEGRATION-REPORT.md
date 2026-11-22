# Connected source-first pipeline — implementation report

The pipeline now runs from an arbitrary request through planning, MySQL retrieval, compiler-contract
source packages, knowledge retrieval, source-preserving composition and (for one live run) Qwen
authoring + build + browser verification — with a trace per stage. No hard-coded component selection,
no restaurant-specific driver.

## 1. Entrypoint

`foundation/api/scripts/pipeline.mjs`

```
cd foundation/api
node --env-file=../../.env scripts/pipeline.mjs --mode plan     --out <name> --request "<arbitrary request>"
node --env-file=../../.env scripts/pipeline.mjs --mode generate --out <name> --request "<request>"
```

`--mode plan` stops after composition (no Qwen authoring). `--mode generate` adds one live Qwen slot
authoring loop (≤2 repairs), `tsc`, `vite build` and `scripts/verify_shop.py`.

## 2. Execution graph (real functions)

```
request.ingest                     pipeline.mjs (deterministic)
plan.deterministic                 deterministicPlan()            — labelled deterministic
plan.model                         ollama() + extractJson() + validatePlan()  — bounded Qwen call, labelled qwen
plan.merge                         union(deterministic, validated model plan), sources recorded
retrieval.capabilities             resolveCapability() → registry.mjs retrieve (MySQL) + THRESHOLD + CAPABILITY_SUPPORT
source.packages                    sourcePackage() → resolveRelease() → contract.json / intake.json / example.tsx (token budget)
knowledge.retrieve                 knowledge() → knowledge.mjs retrieve (MySQL FULLTEXT)
composition.plan                   compose() → mounts + layout constraints (deterministic)
serve.eval / browser.evaluate      dist/server.js + scripts/verify_shop.py (generate mode only)
model.inference (slots)            ollama() → extractLabelled() → slotProblems() → tsc → vite → verify
```

Tracing: `foundation/api/scripts/trace.mjs` — OTel-shaped spans in `events.jsonl` + `events.json` +
`summary.md` + **`timeline.html`** (human-readable viewer with prompts/responses), run-scoped,
secrets redacted. Evidence: `evidence/pipeline-traces/<run-id>/`.

## 3. Three cross-domain runs (same entrypoint, no generation)

| run | appType | supported | NO_MATCH | notable rejections |
|---|---|---|---|---|
| restaurant (`…20-06-59-846Z`) | restaurant | catalog → `product-catalogue` 20.53; detail → `product-detail` 19.62; cta → `magnetic-button` 22.09 | nav, hero, footer | `product-detail` 14.22 rejected for *catalog* (declares no catalog capability) |
| community (`…20-07-12-522Z`) | community | thread → `chat-thread` 21.62 | feed, votes, auth, moderation, nav, hero, footer | **`magnetic-button` 3.0 rejected for *votes***; `dish-orbit-carousel` 2.36 rejected for *hero* |
| publishing (`…20-07-27-810Z`) | publishing | — | nav, hero, articles, editor, auth, footer | `analytics-metrics` 4.07 rejected for *nav*; `editor` returned 0 candidates |

The planner ran as a bounded Qwen call in every run; its JSON failed validation on `backend`/`visual`
(strings instead of arrays), so the deterministic baseline was used and labelled
`sources: {appType: deterministic, capabilityTypes: deterministic}`. That is reported, not hidden.

## 4. Component selection and rejection evidence

Every capability records: query, ranked candidates with scores, accepted pick + score + reasons,
and rejected candidates with the reason (`declares no "<type>" capability` / `no component declares`).
Acceptance requires `score ≥ 2.0` **and** membership in an explicit capability map
(`CAPABILITY_SUPPORT`) — keyword score alone can never accept a component. That is what stops an
animated button from being the answer to “votes”.

## 5. Exact source exposed to Qwen

Per selected component, `sourcePackage()` exposes the **compiler-extracted** contract under a token
budget: import line, exact props, dependency versions, declared capabilities, limitations, canonical
example, and type declarations (budget 450; declarations omitted at 317–351 tokens used). Examples
from the runs: `product-catalogue` 351 tokens, `product-detail` 317, `magnetic-button` 330,
`chat-thread` 329. Included/omitted parts are recorded in `artifacts/source-packages.json` and the
slot contract (`artifacts/slot-contract.txt`).

Knowledge retrieval is consulted (3 topics per run) and logged, e.g. `component composition layout`
→ `K-INTAKE-BIND`, `KI-001`, `K-VERIFY-001`; `reduced motion accessibility` → `K-DETAIL-MOTION`.

## 6. Live generation

Two runs (the first is preserved as evidence):

1. `…20-07-57-641Z` — **failed at slot parsing**: the model delimited blocks with `<NAV>…</NAV>` and
   the parser expected `NAV:`; harness defect, fixed (both forms accepted, self-tested).
2. `…20-10-55-198Z` — 3 model calls, 1 274 output tokens, every attempt compiled and built.

| attempt | contract | build | requirements |
|---|---|---|---|
| 01 | 5 blocks, container-shell, `<NAV>` form | pass | 9/11 (hero, cta) |
| 02 (repair) | re-authored | pass | 8/11 (hero, cta, story) |
| 03 (repair) | re-authored | pass | 9/11 → **10/11** after a deterministic re-measure |

The CTA failure was a **measurement defect** of mine (real pointer never delivered), proven by a
direct probe (`matrix(1.06,…)` under a dispatched event), fixed in `verify_shop.py`, and the preserved
attempt-03 build was re-measured **with no new model call** → `10/11`.

Remaining failure: **`hero`** — the `<h1>` is the shop name at `text-3xl` (30 px) while the evaluator
requires ≥ 32 px, and the contract itself said “headings text-3xl+”. The model satisfied the contract
but not the visual bar; this is recorded as the first failing stage (model slot authoring for the
hero), not papered over. Acceptance therefore stayed `false` and the controller placeholder was
restored in the tree.

## 7. Generated TSX and provenance

Per attempt: `artifacts/attempt-0N/{prompt.txt, slots.json, authored.tsx, tsc.log, build.log,
report.json, shop-*.png}`. Provenance: controller owns the shell, imports, data hook (`src/lib/shop.ts`),
three component mounts (`ctaElement`/`catalogueElement`/`detailElement`), routing (`/shop`) and all
verification; **Qwen authored the five section blocks** (NAV/HERO/CATALOGUE/STORY/FOOTER) and nothing
else. Real MySQL rows back the catalogue; no invented chef names/ratings (the shop domain is
semantically compatible with the pottery data).

## 8. Browser results and visuals

`10/11`: nav links, animated CTA, catalogue equals `/api/products` (6 rows), product detail opens with
the chosen product, story heading, footer, gutters, no overflow at 375/768/1280, no failed images, no
console errors. Screenshots: `attempt-03/remeasure2/shop-{375,768,1280}.png`.

Visual assessment (blinded vision read of the 1280 shot): **2/5** — structurally coherent (nav, hero,
4-column grid, about, footer) but the product tiles are letter placeholders (MySQL `image_url` is
null, so the component's own fallback renders), the hero headline is just the brand name, the last
grid row is ragged, and there is a doubled period in the footer.

## 9. Missing capabilities (reported, not invented)

Sections: **navigation, hero, footer** (also editorial/gallery/CTA bands). Domains: **feed, votes,
moderation, auth pages, article/editor, conversation list** — the registry has no such components; the
planner returns `NO_MATCH` with the rejected candidates listed. Retrieval also needs a structural
capability type (feed/thread/editor) rather than free-text similarity, and the registry has no graph
of backend capabilities (tables/routes).

## 10. Remaining architecture failures

1. **No section layer** — hero/nav/footer are still model-authored; the hero failed the bar. This is
   the structural blocker (`docs/SECTION-WORKFLOW.md` is prepared, not populated).
2. **Planner reliability** — a 7B JSON plan is often schema-invalid; there is validation + deterministic
   fallback, but no planner repair loop.
3. **Registry drift is now reported, not fatal**, and the index covers 9 components — but community/
   publishing simply have no capabilities.
4. **Data richness** — null `image_url` on every product row means the catalogue's visual fallback,
   which dominates the page. Not a component defect; a data/art-direction gap.
5. **Contract vs evaluator mismatch** — `text-3xl+` wording vs a 32 px bar; needs one source of truth
   (a typography token/rule) before the next run.

No push, no M3, no model switch; the 55 frozen primitives and all historical experiments are untouched.
