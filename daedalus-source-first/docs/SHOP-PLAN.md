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
- Stage 7a — the 12 protocol checks plus one mutant each, validated on the R3 shop: **ATTEMPTED — NOT DONE** (5f66f8d). `tests/ladder-checks.py` implements C01–C12 behaviour-only (roles/text/data hooks; absent feature = NOT_FOUND; checker crash = INFRA), applies 12 mutants in a temp copy only and verifies each reached the served build by bundle hash. **Acceptance not met:** pass 2 baselines are 10/12 on both the fixture and the r3b-A shop, because C05 and C06 FAIL on the fixture too — the new cart-count read in the module is the defect, caught by the same reconciliation rule as before. Only **1 of 12 mutants** (M01_build) fails *only* its own check; 6 mutants (M03, M04, M06, M09, M10, M11) break the build through unbalanced source patches, so their checks report INFRA. Pass 1 baselines are MISSING (stdout truncated); the runner's own results file was lost to a crash-on-close bug, which is now fixed. Evidence: `evidence/ladder-checks/observed-matrix.json` (transcribed, labelled). Remaining: fix the C05/C06 cart-count read; re-anchor every mutant patch to the real files; re-run to two passes with zero flips. Not DONE and not claimed as passing.
- Stage 7b — runner for R0 + no-model stub dry run: **NOT STARTED.** Evidence required: a runner that does one-shot
  generation into the starter, runs the starter extractor, allows up to 3 attempts with the **verbatim** error only,
  builds, runs the 12 checks, writes a per-stage trace and viewer, detects tamper (frozen-file edits, own cart
  storage) and classifies failures by stage and category; plus a **NO-MODEL stub dry run for R0** whose trace shows
  prepare → prompt → extract → build → checks, and a test that **fails if the stub path calls Ollama**.
  Evidence: runner script, the stub test, and `evidence/ladder-runs/dry-R0/{trace.json,viewer.html}`.
- Stage 7c — extend the runner to R2 and R1 + stub dry runs: **NOT STARTED.** Evidence required: the R2 prompt built
  from the committed manifest (with its hash), the R1 prompt adding the eight Appendix K records, per-run
  retrieval-hit logging, and no-model stub dry runs for **R2 and R1** proving the manifest/knowledge prompts are
  assembled and traced. Evidence: `evidence/ladder-runs/dry-R2/` and `dry-R1/` with traces and viewers.
- Stage 7d — 45-minute cap amendment, then the 12 runs: **NOT STARTED.** Evidence required: a **dated amendment to
  `docs/LADDER-PROTOCOL.md`** (committed **before any run**, with the protocol re-hashed) adding a per-run
  wall-clock cap of **45 minutes**, a run over the cap marked **TIMEOUT** and classified by the stage it reached;
  then the 12 real runs (R0/R2/R1 × wordings A/B/C) under `caffeinate`, written once. Evidence: 12 run directories
  with traces, viewers and a rung summary.
- Stage 7e — summary: **NOT STARTED.** Evidence required: `docs/LADDER-RESULTS.md` with the per-rung table (runs,
  valid runs, checks mean and per check, failure stage/category, tokens, wall time, blind UI/UX scores) and links to
  every viewer. Descriptive only; no inferential claims.
- Stage 8 report: docs/SHOP-REPORT.md with all numbers, what is unverified, what each rung shows: NOT STARTED

## Time rule
Student's hard stop for experiments is Wednesday 2026-11-25 evening. Stages not DONE by then stay NOT DONE and are
reported as such; never rushed into a fake pass.
