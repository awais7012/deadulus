# docs/SHOP-PLAN.md: master plan and status (Command Code works from this file)

## How to continue (read this first, every session)
1. Read this file and `docs/SHOP-REPORT.md`.
2. Do the FIRST stage below whose status is not DONE. Do not skip ahead, do not redo DONE stages.
3. When it is finished (or blocked), update its status here (DONE / BLOCKED + exact error), commit by explicit
   path, print a 5-line status, and stop. Never mark DONE without the evidence named in the stage.
Rules always: no push; no frozen component edits; no API keys or secrets anywhere; no paid call; local Ollama
(`qwen2.5-coder:7b`, 0.40.15) only in Stage 6; never touch `runner/serve_domain.py`; do not commit `knowledge.mjs`;
write pass criteria BEFORE running anything; label fixtures as fixtures; single runs are labelled single-run.

## The question this plan answers (student's words, condensed)
Why do our websites look bad: is the ARCHITECTURE failing, or is the 7B MODEL too weak? Give the model components,
templates and knowledge (how to add to cart, localStorage, dynamic values, admin view), log every stage's input and
output, and find WHERE it breaks.

## Method: a ladder of increasing help, same task, same checks, logs at every stage
Task: "Make an e-commerce website for a shirt shop" (front end only: home, shop grid with cards, product page, cart,
navbar, footer, demo admin cart).
- R3 (CEILING, built in Stages 1-5): code assembles the pages from frozen components; the model only writes text
  content. Shows what the architecture, assets and components can do when the model's job is minimal.
- R2: the model writes the page code using the frozen components via a component MANIFEST (names, props,
  usage) and the cart primitive, no knowledge records.
- R1: R2 + knowledge records that teach how (use the cart hook, dynamic values from data, localStorage
  persistence, admin view), retrieved by the existing retriever and handed to the model.
- R0: model alone, no system prompt (arm B), same task.
Reading: if R3 is good and R2/R1 fail, the architecture is fine and the model is the limit at the point where
the failure stage says (format, imports, props, state wiring). If R3 itself is bad, the architecture is at fault.
Each failure is classified by stage and error type from the traces, not by impression.

## Stages and status
- Stage 0 evidence of template-vs-ours differences: DONE (docs/SHOP-STAGE0.md)
- Stage 1 cart primitive (cart-core, CartProvider, tests): DONE (de840f5)
- Stage 1B hero click proof in a real browser (sizes through parser/adapter/filler): DONE (1af0e0f)
- Stage 2 / 2B hero fidelity: framed photo, dark warm surface verified: DONE (977e07d, fc3a8fe)
- Stage 3a-i card primitive: DONE (3908967) — `foundation/web/src/components/blocks/product-card.tsx` (image via
  `resolveAsset` against a page base, name, 2-decimal price, optional size chips, ADD calling `onAdd`, no cart
  state of its own), 4 jsdom tests with failing-first proofs (price formatting, onClick), web suite 42/42,
  `tsc` clean, sha256 recorded in SHOP-REPORT. Preceded by `docs/SHOP-SPEC.md` and the 12-product fixture
  (0545bb0).
- Stage 3a-ii base-aware router + Navbar (cart count) + Footer: DONE (424d672) — `routerBase()` derives the
  base from the build (`BASE_URL`), `main.tsx` passes it as `BrowserRouter basename`, ShopNavbar shows brand +
  Home/Shop/Cart + `useCart` count, ShopFooter carries the brand and demo notice. Evidence: jsdom tests under
  `MemoryRouter basename="/p3"` assert `/p3/shop`, `/p3/cart` and base-correct index hrefs, the badge 0 → 1
  after an add, and the demo notice; web suite 47/47, `tsc` clean.
- Stage 3a-iii Home, Shop (filter + search) and Product pages: DONE (4433e80) — /store mounts a ShopLayout
  (ShopNavbar with basePath + cart count, Outlet, ShopFooter); ShopHome = the Stage 2B dark-surface ShopHero for
  the featured fixture product plus 4 cards; ShopGridPage = all 12 fixture cards via ProductCard with a category
  filter, a text search, a shown count and an empty state; ShopProductPage = the hero for :id. Evidence: five
  jsdom tests (12 cards, filter reduces, search reduces/restores, empty state, ADD from a card updates the navbar
  count), web suite 52/52, `tsc` clean, `vite build` green.
  **Known defect found while starting 3a-iv (2026-11-24):** in this committed state `/store/*` is mounted
  inside `AppShell`'s `<Routes>` (App.tsx, the first `</Routes>`), so the store renders inside the reference
  shell — double header/footer — and the navigation check could not find a plain "Shop" link. The fix is known
  (mount beside `<Route path="*" element={<AppShell />} />` and give product cards a product-page link); it was
  reverted rather than committed untested. Also: product cards had no link to the Product page, so check 1
  could not navigate there.
- Stage 3a-iv the nine Playwright checks: **DONE** — baseline **9/9 pass**, broken-variant proofs **9/9**,
  each mutation verified by a bundle hash change (mutation 7 excepted by design: it removes the media copy, so
  the bundle is unchanged). Evidence: `tests/shop-acceptance.py`, `evidence/shop-stage3/acceptance.json`,
  screenshots `home|shop|product-{1280,375}.png` (the three 1280 images were opened). Two findings: the badge
  mutation had been hitting the aria-label (`${count}`) instead of the visible `{count}`, so it never changed
  the badge; and the overflow check was strengthened to be clipping-aware because its first version reported the
  hero's deliberately clipped colourway word as overflow (see SHOP-REPORT). The spec was not edited.
- Stage 3b Cart page (lines, quantity, remove, total, empty state) and /admin/cart demo: **DONE** — baseline
  **4/4 pass**, broken-variant proofs **4/4**, each mutation verified by a bundle-hash change.
  Evidence: `tests/shop-cart-acceptance.py`, `evidence/shop-stage3b/acceptance.json`, screenshots
  `cart|admin-{1280,375}.png` (the two 1280 images opened). Routes: `/store/cart`, `/store/admin/cart`
  (labelled "demo, same browser only"). The 3b checks are defined in the harness and documented in SHOP-REPORT;
  `docs/SHOP-SPEC.md` (Stage 3a's nine) was not edited.
- Stage 5 per-stage logging and viewer: **DONE** (f5d88be) — a real R3 trace and its viewer.
  `scripts/ladder-trace-r3.py` writes `evidence/ladder-runs/r3-shop/trace.json` with the four stages
  (`content.assemble`, `build`, `checks`, `repairs`), each carrying: name, mode (code), input (manifest and
  protocol hashes, commands, sources), output, raw text (the real vite log), tokens (— for code), duration,
  extraction result, build result, and its repair attempts (none needed, recorded explicitly). Checks: 13
  behaviour checks + 13 mutant proofs merged from the 3a/3b acceptance files (26/26 pass).
  `scripts/ladder-viewer.mjs` renders one self-contained `viewer.html` per run; it was opened.
- Stage 6 content run (R3): **EXECUTED — all three runs REJECTED** (22ea09b). Seed probe: seeds 1/2/3 gave byte-identical outputs (0bdae57c, 0bdae57c, 0bdae57c), so seeds do not vary this model's output and the runs used the three fixed wordings A/B/C. Every run failed validation on both attempts (final errors — A: intro must be 20-40 words; products must be an array of exactly 12 entries · B: intro must be 20-40 words · C: product names must be unique), so per the protocol none was rendered and none is counted as model content. Evidence: `docs/R3-CONTENT-PROTOCOL.md` (committed before running), `evidence/ladder-runs/r3-model-{A,B,C}/` (prompts, raw responses, validation, trace, viewer), `r3-summary.json`; the viewer for A was opened. Model calls: 9 (3 probe + 6 attempts), local only, under caffeinate.
- Stage 6b decomposed R3 content (R3b, post-failure amendment): **DONE — 3/3 ACCEPTED, 13/13 checks** (1c5de4d).
  C06 was a check defect (failed on the fixture) and was fixed to seed the cart; C08 was data-dependent and is now
  data-driven (derives a selective word from the first product's name). Validated on the fixture (12→1), the
  r3b-A shop (12→3) and the "search ignored" mutant (12→12, FAIL). Re-checked all three runs from saved content
  with no model call: **A/B/C = 13/13 each**. Evidence: `evidence/r3b-c08.json`, `evidence/ladder-runs/r3b-recheck.json`,
  `docs/R3B-AMENDMENT.md`.
- Stage 7 ladder (R0, R1, R2 vs R3): **PROTOCOL COMMITTED AND HASHED; split into 7a-7e; none started.**
  Already committed: `docs/LADDER-PROTOCOL.md` + `docs/LADDER-PROTOCOL.sha256`, script-generated
  `docs/ladder-manifest.json`, `docs/ladder-knowledge.json`, `docs/ladder-image-ids.json`,
  `tests/make-ladder-manifest.mjs`.
- Stage 7a — the 12 protocol checks plus one mutant each, validated on the R3 shop: **DONE** (c88273e). `tests/ladder-checks.py` implements C01–C12 behaviour-only (what a user sees; the only structural hooks are the app's own data attributes and roles/text; an absent feature is NOT_FOUND; a checker crash is INFRA) and 12 mutants applied **only** to a temp copy. Every mutation is verified to reach the served build — 11 by a changed bundle hash, M04 by removing the first image file from the served `dist` (recorded as such). Results in `evidence/ladder-checks/results.json`: **baselines 12/12 PASS on both the fixture shop and r3b-content-A, in two independent passes**; **all 12 mutants fail exactly and only their own check**; pass 1 and pass 2 are identical (**zero flips**). No model call; localhost only.
- Stage 7b — runner for R0 + no-model stub dry run: **DONE** (fe9f64a). `scripts/ladder-run.py`: one-shot
  whole-project generation into the standard starter with the protocol's exact R0 prompt (shared contract, REQUEST
  filled, **no system prompt** — arm B), the starter extractor (`// filepath:` fenced blocks), up to 3 attempts where
  attempts 2–3 receive the **verbatim** build error only, build with the repo's Vite, the 12 checks from
  `tests/ladder-checks.py`, tamper detection (sha256 of the starter's frozen files before/after; the stub run shows
  none), a per-stage `trace.json` and a self-contained `viewer.html`, write-once results under `evidence/ladder-runs/`,
  and failure classification by stage and category. **Stub dry run** (fixed fixture response, no model): built in 1
  attempt; checks C01:PASS, C02:PASS, C03:NOT_FOUND, C04:NOT_FOUND, C05:NOT_FOUND, C06:NOT_FOUND, C07:NOT_FOUND, C08:NOT_FOUND, C09:NOT_FOUND, C10:PASS, C11:PASS, C12:PASS; classification empty; evidence/ladder-runs/dry-R0/{trace.json,viewer.html}.
  `tests/test_ladder_stub_no_network.py` passes with **0 network violations** (it fails if the stub path calls Ollama
  or any non-localhost address). Two recorded offline-environment adaptations: the starter's `vite.config.ts`
  (which wants the uninstalled `@vitejs/plugin-react-swc`) and its PostCSS/Tailwind config (needs the uninstalled
  `autoprefixer`) are replaced in the temp copy only; the repository's starter is untouched.
- Stage 7c — runner extended to R2 and R1 + stub dry runs: **DONE** (a96aa42). Prompts are assembled
  from the committed files, never re-typed: R2 = shared contract + `docs/ladder-manifest.json` + the product shape +
  the 12 image ids; R1 = R2 + the eight Appendix K records from `docs/ladder-knowledge.json` delivered verbatim.
  **At run time the sha256 of the manifest, knowledge and image-id files is verified against
  `docs/LADDER-PROTOCOL.sha256`, and the run refuses to start on a mismatch.** R1 logs a `retrieval (Appendix K)`
  stage: **8 of 8 records delivered, 0 trimmed**; retrieval hits are recorded as NOT RUN because the one-off seed
  step has not been performed (stated, not hidden). Prompt sizes and the num_ctx 12288 fit check (num_predict 8192):
  R0 536 bytes (~134 tokens) · R2 9145 (~2286) · R1 10642 (~2660) — all **FITS**, headroom 3962 / 1810 / 1436 tokens, so nothing is truncated. No-model stub dry runs
  wrote `evidence/ladder-runs/dry-{R0,R2,R1}/` (trace.json + viewer.html); each built in 1 attempt with the same 12
  checks and no tamper. `tests/test_ladder_stub_no_network.py` covers **R0, R2 and R1**: PASS, 0 network violations.
  The guard rails were themselves tested: a deliberately wrong pinned hash for the manifest and for the
  knowledge file makes the runner refuse to start, and an oversized prompt trips the num_ctx gate instead of
  being truncated.
- Stage 7d-fix (repair the two harness defects, gate, then re-run): **DONE** (521e5e7).
  (1) The starter's real build deps are installed from the npm registry (`tailwindcss`, `autoprefixer`,
  `@vitejs/plugin-react-swc`, plus the Radix packages the shipped primitives need) and the starter builds with its
  **own** config (`exit=0`); the runner never rewrites or deletes a config again. (2) The runner ships the frozen
  files **and the asset library** the manifest references into the run project, and the manifest is **regenerated
  from that project** (`paths_validated: 19`, refuses to emit if a path is missing). (3) **The gate passed:** the R3
  shop written as a model-style answer in the extractor's format, using only manifest imports, clears **all 12 checks
  on R0, R2 and R1 in two independent passes with zero flips**, no model call (`evidence/ladder-runs/gate/`, summary.json).
  (4) The nine earlier runs stay on disk marked SUPERSEDED/INVALID (both defects contaminated them).
  The re-run is now live in a **new write-once root**: started 2026-11-25T10:48:46Z, detached under `caffeinate -i`,
  logging to `evidence/ladder-runs-7dfix/batch.log`, first run `r0-A-20261125T104846Z` confirmed RUNNING.
  Command: `LADDER_RESULTS_ROOT=evidence/ladder-runs-7dfix nohup caffeinate -i bash scripts/ladder-batch.sh >> evidence/ladder-runs-7dfix/batch.log 2>&1 &`
  Progress: `.venv/bin/python scripts/ladder-status.py evidence/ladder-runs-7dfix` · `tail -f evidence/ladder-runs-7dfix/batch.log`;
  resume by re-running the same command (finished runs are skipped, never overwritten); stop with `pkill -f ladder-batch.sh`.
- Stage 7e — summary: **NOT STARTED.** Evidence required: `docs/LADDER-RESULTS.md` with the per-rung table (runs,
  valid runs, checks mean and per check, failure stage/category, tokens, wall time, blind UI/UX scores) and links to
  every viewer. Descriptive only; no inferential claims.
- Stage 8 report: docs/SHOP-REPORT.md with all numbers, what is unverified, what each rung shows: NOT STARTED

## Time rule
Student's hard stop for experiments is Wednesday 2026-11-25 evening. Stages not DONE by then stay NOT DONE and are
reported as such; never rushed into a fake pass.
