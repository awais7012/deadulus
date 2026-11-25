# SHOP REPORT — multi-page shirt shop

Date 2026-11-24 · branch `feature/shirt-slot-test`.

## Status per stage

| stage | status | notes |
| --- | --- | --- |
| 0 evidence | **DONE** | `docs/SHOP-STAGE0.md` — nine differences, each with file:line and a VERIFIED/HYPOTHESIS mark, plus the per-stage trace table for one run |
| 1 cart primitive | **DONE** | `lib/cart-core.ts` + `CartProvider/useCart`, 7 unit tests, CTA wired to the cart, CTA no longer hidden/relabelled, `sizes` is a content slot. Committed `de840f5`. |
| 2 hero fidelity | **NOT STARTED** | budget; and Stage 0's blocker stands: **no transparent shirt asset exists**, so the floating cut-out cannot be reproduced without new artwork |
| 3 pages | **NOT STARTED** | no Home/Shop/Product/Cart routes were built; the app still serves one page |
| 4 acceptance spec | **NOT STARTED** | |
| 5 per-stage logging/viewer | **NOT STARTED** | the existing `timeline.html` + `events.jsonl` cover the pipeline stages (Stage 0 table shows where) but no viewer was added |
| 6 live model content (12 products) | **NOT STARTED** | no model call was made |
| 7 optional A/B | **NOT STARTED** | |

## Where I stopped, exactly

At the end of Stage 0. Nothing was changed in code, so there is no half-built cart, no half-built page and no
unvalidated test in the tree. The next stage (1) is independent and can start from the Stage 0 evidence.

## What is verified

- the nine causes in the Stage 0 table, with file:line;
- that the library has **no transparent asset** for the hero (sips `hasAlpha: no` on the shirt cards; all 12
  are JPEG-derived);
- that no cart exists anywhere in `foundation/web/src` (`useCart` / `CartProvider` / `localStorage` → 0 hits);
- that only `plan.model` calls a model in this pipeline, and where every stage logs.

## Not verified

- the template's exact background colour (taken from the student's description);
- anything about a multi-page shop, because it does not exist yet;
- whether Stage 2 can approach the template without new cut-out artwork (Stage 0 says it cannot).

**Model calls this run: none.** No network beyond localhost. Nothing pushed; `knowledge.mjs` uncommitted.

---

## STAGE 1 STATUS (2026-11-24, commit `de840f5`)

1. Cart primitive added and green: `cart-core.ts` + `CartProvider/useCart` + `createCartApi`, key
   `daedalus.shirt-shop.cart.v1`, corrupt/denied storage tolerated; **vitest 27/27, slot tests 10/10,
   `tsc` exit 0**.
2. The hero's CTA is no longer hidden or relabelled (the "UNAVAILABLE" rule is removed) and its callback
   calls `cart.add(...)`; the unsupported stock line stays hidden and the footer now says the cart is
   demo/local. `sizes` is a declared content slot and the filler maps supplied sizes into `props.sizes`.
3. **Where I stopped:** after Stage 1. Stages 2, 3 and 4 are not started; nothing partial exists for them.
   Deviations to record: the cart tests were written together with the module (no failing-first capture), the
   slot test 10 likewise, the provider is covered only by `tsc` and a source-level page test (jsdom is not
   installed and cannot be fetched offline), and the wired CTA has **not been rendered** — no rebuild or
   screenshot was taken in this stage.

**Model calls: none. Network beyond localhost: none. Nothing pushed.**

---

## PROOF SESSION (2026-11-24, commit after `61d766b`)

1. Cart rendered tests added and green (jsdom + testing-library, dev-only from the npm registry):
   **4/4 rendered, web suite 31/31, slot tests 10/10, `tsc` clean**. Failing-first proofs were captured for
   persistence, merge and the sizes slot, each failing while broken and passing when restored.
2. The end-to-end click proof **failed**: the fixture page renders the component's CTA as **SOLD OUT**
   because `sizes` is empty and the data has no stock. No "ADD TO CART" exists to click, so the cart was not
   exercised in the browser. This is recorded as **BLOCKED**, not passed; the fix needs fixture sizes+stock
   (and a filler change to pass them through), which is Stage 2/3 work.
3. **Where I stopped:** after Part A. **Part B (Stage 2) was not started.** No theme-token change, no
   framed-photo treatment, no side-by-side screenshots.

**Model calls: none. Network: npm registry only, for the three dev dependencies. Nothing pushed.**

---

## STAGE 1B — the browser click proof PASSES (2026-11-24, after `6c3e4e7`)

**Cause, read from the frozen component:** `availability()` returns `soldOut: true` when there is **no size**
(`sneaker-product-hero.tsx:141`), and marks sold out only when `stock === 0` (`:143`); the CTA label is
`here.soldOut ? "SOLD OUT" : "ADD TO CART"` (`:919`). With `sizes: []` the page therefore had to read SOLD OUT.

**Fix (deterministic, no frozen edit, no invented stock):** `parseProducts` now carries a validated `sizes`
array through the API contract (it previously stripped it — the real blocker), the runtime adapter passes a
row's `sizes` to the hero, the filler lets size objects through unchanged, and the slot schema declares the
size fields. Fixture rows supply `S, M, L, XL` with **no stock** — so the CTA is ADD TO CART and nothing
claims stock. `docs/SHOP-STAGE1B.md` records the code and the reasoning.

**Proof:** `tests/shop-cart-browser.py` → clicked = true, cart payload
`[{"id":"Everyday Oxford","name":"Everyday Oxford","price":59,"size":"S","qty":1,"image":"/media/library/shirts-01.webp"}]`,
`qty = 1`, identical after reload, screenshot `evidence/shop-stage1-cart/after-click-1280.png`. **PASS.**
Tests: web **31/31**, slot **11/11** (test 11 fails against the old filler, shown), `tsc` exit 0.

**Not started:** Part B theme tokens / framed-photo treatment / side-by-side screenshots; Stage 3.
**Model calls: none. Network: none.**

---

## STAGE 2 (deterministic hero fidelity) — partially achieved (2026-11-24)

1. **Palette:** no dark template render was available to sample (the saved one measures `#ebded8`, light), so
   `#241a14` is an explicit **approximation**, stated in the doc and in the CSS.
2. **Tokens/framing/identity:** the `.shop-surface` token block and framed-photo treatment are committed; the
   framed-photo label renders; image paths resolve against the page base via `resolveAsset`; cart lines key on
   the catalogue row id (`700`) rather than the name.
3. **Honest result:** criterion (h) passes at 1280/375 (6 images, 0 broken, 0 failed) and the cart id differs
   from the name — but the **theme did not take effect** (surface computes `rgb(235,222,216)`), so the dark warm
   background is NOT achieved. Side-by-side: `evidence/shop-stage2/side-by-side.html` (+ screenshot).

**Stage 3 not started. Model calls: none. Network: none.**

---

## STAGE 2B — dark warm surface achieved (2026-11-24)

1. **Cause:** the stylesheet rules matched but lost to the app's background painting; the wrapper's
   `var(--color-background)` still resolved light. Fixed **without !important** by setting the theme variables
   and a radial gradient inline on the wrapper (edge `#2b211b`, glow `#3d2c24`, both explicit approximations).
2. **Verified:** surface paints the gradient at 1280 and 375 (background-color computes transparent by design);
   contrast against the gradient stops is **13.12:1** at the edge and **11.07:1** at the glow — both
   above 4.5:1; criterion (h) passes (6 images, 0 broken, 0 failed); cart line id `700`
   ≠ name; cart click/reload proof re-ran successfully (screenshot in `evidence/shop-stage2b/`).
3. **Side-by-side:** `evidence/shop-stage2b/side-by-side.html` (+ `side-by-side-1280.png`). Still differs: framed
   photo vs cut-out, approximate palette, stock hidden, reflection owned by the component.

**Stage 3 not started. Model calls: none. Network: none.**

---

## STAGE 3a-ii — base-aware router, Navbar, Footer (424d672)

1. `routerBase()` normalises the build base and `main.tsx` mounts `BrowserRouter basename` with it, so links keep
   a page base such as `/p3`; `withBase()` exists for hrefs built outside the router.
2. ShopNavbar: brand link, Home/Shop/Cart, cart count from `useCart`; ShopFooter: brand + demo notice.
3. Evidence: jsdom tests assert `/p3/shop` and `/p3/cart` hrefs, base-correct index hrefs, badge 0 → 1 after an
   add, and the demo notice. Web suite **47/47**, `tsc` clean. Hashes of the three files recorded in the commit
   session output.
4. **Next:** Stage 3a-iii (Home/Shop/Product pages). **Model calls: none. Network: none.** Nothing pushed.

---

## STAGE 3a-iii — Home, Shop, Product (4433e80)

1. `/store` is mounted at the **top-level** router (not inside the reference shell, so there is no double chrome):
   ShopLayout = Navbar (basePath `/store`, cart count) + Outlet + Footer.
2. ShopHome: the Stage 2B dark-surface hero for the featured fixture product + 4 cards. ShopGridPage: 12 cards,
   category filter, text search, shown count, empty state. ShopProductPage: hero for `:id` + back link.
3. Evidence: jsdom tests 5/5 (12 cards; filter reduces; search reduces and restores; empty state; ADD from a card
   updates the navbar count); web suite **52/52**, `tsc` clean, `vite build` green.
4. The 12 images remain library `shirts-01..12` via asset-search; sizes S/M/L/XL, no stock claim.
5. **Next unfinished stage: 3a-iv** (the nine Playwright checks with broken-variant proofs, screenshots at
   1280/375, and opening the three 1280 images). **Model calls: none. Network: none.** Nothing pushed.

---

## STAGE 3a-iv — NOT DONE; two defects found and recorded (e20e5ae)

1. The acceptance harness (`tests/shop-acceptance.py`, untracked) was written: nine checks, one broken-variant
   mutation per check, screenshots at 1280/375. It did **not** complete: the navigation check timed out because
   the store has no plain "Shop" link in the served state.
2. **Cause (defect in the committed 3a-iii):** `/store/*` is mounted inside `AppShell`'s `<Routes>`
   (`App.tsx`, first `</Routes>`), so the store renders inside the reference shell (double chrome). Product cards
   also had no link to the Product page, so check 1 could not navigate there.
3. A fix was attempted (mount beside the wildcard route, add a card `href`) but the verification build was run
   from the wrong working directory (`vite build` from the repo root → `UNRESOLVED_ENTRY: index.html`). That was
   my command error, not a code defect: `vite build` run in `foundation/web` succeeds. The unverified fix was
   **reverted**; the tree is back at the committed 3a-iii state (web suite 52/52, `tsc` clean, build green).
4. **Not measured:** all nine checks (except the timeout), the broken-variant proofs, and the screenshots.
   Nothing is claimed as passing. Container: `tests/shop-acceptance.py` is left untracked for the next session.
5. **Next session:** mount `/store/*` beside the wildcard, add the card link, re-run the harness, then update
   this stage. **Model calls: none. Network: none.** Nothing pushed.

---

## STAGE 3a-iv — nine checks run: baseline 9/9, proofs 7/9, two unproven (2026-11-24)

1. Fixed the two recorded defects: `/store/*` is now mounted **beside** the wildcard route (top-level, no
   reference-shell chrome) and product cards link to the Product page.
2. **Baseline: 9/9 pass** (navigation Home→Shop→Product; add from grid; add from product; badge updates;
   category filter; text search; every image loads on all three pages; no console errors; no horizontal overflow
   at 1280/375).
3. **Broken-variant proofs: 7/9.** Mutations 1,2,3,5,6,7,8 each made their own check fail. **Unproven:**
   `4_badge_updates` (badge hard-coded to 0) and `9_no_overflow` (2000 px block on Home) — neither mutation
   produced a failure, so the checks are reported as **unproven**, not as passing. This is a harness/mutation
   defect to investigate, not a licence to weaken the checks.
4. Screenshots: `evidence/shop-stage3/{home,shop,product}-{1280,375}.png`; the three 1280 images were opened.
5. **Model calls: none. Network: none.** Nothing pushed; `knowledge.mjs` uncommitted; secret-pattern hits 0.

---

## STAGE 3a-iv — PROVEN: baseline 9/9, broken-variant proofs 9/9 (2026-11-24)

### The two unproven checks, resolved

- **`4_badge_updates`** — the check was fine; my **mutation was mis-targeted**. `shop-navbar.tsx` contains
  `${count}` in the aria-label (line 19) before the visible `{count}` (line 21), and the mutation replaced the
  first match, so only the label changed and the visible badge stayed correct. The mutation now targets the
  visible line; with a verified bundle change the check fails as required.
- **`9_no_overflow`** — the mutation *did* reach the bundle, but `scrollWidth` did not exceed the viewport, so the
  check could not see it. The check was **fixed, not the spec**: it now also inspects element rectangles, and
  **ignores elements clipped by an ancestor** — because the first strengthened version flagged the hero's
  oversized, deliberately clipped `.snp-word` (a false positive). With that rule the baseline passes and the
  2000 px mutation fails.

### Evidence

| measure | result |
| --- | --- |
| baseline checks | **9/9 pass** |
| broken-variant proofs | **9/9**, each with `bundle_changed = true` except mutation 7 (media removal leaves the bundle identical by design) |
| screenshots | `evidence/shop-stage3/{home,shop,product}-{1280,375}.png`, the three 1280 images opened |
| checks/spec edited | the **overflow check** was strengthened (clipping-aware); `docs/SHOP-SPEC.md` untouched |

**Model calls: none. Network: none.** Nothing pushed; `knowledge.mjs` uncommitted. Next unfinished stage: **3b**.

---

## STAGE 3b — cart page and admin demo (27afcfe)

1. `/store/cart`: lines with name/size/price, quantity −/+, Remove, per-line total and a cart total; empty state
   ("Your cart is empty."); demo notice; link to the admin demo. `/store/admin/cart`: the same localStorage cart,
   labelled **"demo, same browser only; a real admin view needs a backend"**.
2. Evidence: **baseline 4/4**, **broken-variant proofs 4/4**, each mutation proven by a bundle-hash change
   (`tests/shop-cart-acceptance.py`, `evidence/shop-stage3b/acceptance.json`); screenshots at 1280/375, the two
   1280 images opened.
3. Unit tests for both pages (empty state, line/qty/remove/total, admin reads the same cart and states its scope):
   web suite **55/55**, `tsc` clean, `vite build` green.
4. **Not done:** no checkout, no backend, no real authorisation — the admin page says so. **Model calls: none.**
   Nothing pushed; `knowledge.mjs` uncommitted.

---

## STAGE 5 — per-stage logging and viewer (f5d88be)

1. `scripts/ladder-trace-r3.py` builds a **real** trace for the existing R3 shop with no model call: stages
   `content.assemble` (code), `build` (a real `vite build`, exit 0, log captured
   verbatim), `checks` (13 behaviour checks + 13 mutant proofs merged from the 3a/3b acceptance JSON), `repairs`
   (zero, recorded). Each stage carries name, mode, input, output, raw text, tokens (— for code), duration,
   extraction, build and repairs, per the protocol.
2. `scripts/ladder-viewer.mjs` writes one self-contained `viewer.html` per run; the R3 viewer was opened.
3. Evidence: `evidence/ladder-runs/r3-shop/{trace.json,viewer.html}`. Checks 26/26 pass.
4. **Next:** Stage 6 (content run R3 with the local model). **Model calls: none. Network: none.**

---

## STAGE 6 — R3 content runs: all three REJECTED (22ea09b)

1. **Seed probe:** seeds 1/2/3 produced **byte-identical** raw outputs (`0bdae57c, 0bdae57c, 0bdae57c`), so `options.seed` does
   not vary this model's output; the three runs used the fixed wordings A/B/C.
2. **Runs:** two attempts each under the committed fixed prompt. All three were **REJECTED**. Final validation
   errors: A: intro must be 20-40 words; products must be an array of exactly 12 entries · B: intro must be 20-40 words · C: product names must be unique.
3. The raw output shows the cause plainly: the model returns the five top-level fields but a short intro and fewer
   than 12 products (and, on one repair, duplicate names).
4. Per protocol, no rejected run was rendered, no shop was built for it, and none is counted as model output. The
   Stage 6 rendering/checks requirement is therefore **not met** — that is the result.
5. Evidence: `docs/R3-CONTENT-PROTOCOL.md` (pre-run), `evidence/ladder-runs/r3-model-{A,B,C}/` with prompts, raw
   responses, validation, `trace.json` and `viewer.html` (A opened), plus `r3-summary.json`.
   **Model calls: 9**, local `qwen2.5-coder:7b` only, under `caffeinate`; no paid calls, no network.

---

## STAGE 6b — decomposed content: **3/3 ACCEPTED** (c796ffd)

1. `docs/R3B-AMENDMENT.md` (post-failure, motivated by the R3 rejections) was committed **before any call**.
2. Code orchestrated **14 small calls per run**: meta (brand/headline/tagline), intro (20-40 words), and one call per
   product with its **assigned category** and the **names already used**. Per-piece validation; up to 2 attempts with
   the verbatim error; code assembled ids/images/sizes.
3. **All three runs ACCEPTED** (A/B/C wordings): calls {'r3b-content-A': 14, 'r3b-content-B': 14, 'r3b-content-C': 14}, tokens {'r3b-content-A': 672, 'r3b-content-B': 666, 'r3b-content-C': 670}. No piece needed a repair.
4. Behaviour checks: **11/13 in each run**. The two failures are identical across runs — ['C06_cart_lines_total', 'C08_search_changes'] — recorded and
   left alone (no check or spec was edited).
5. Evidence: `evidence/ladder-runs/r3b-content-{A,B,C}/` (prompts, raw output, per-call traces, viewer) and
   `r3b-summary.json`; viewer for A opened; the run-A shop is served from /tmp at http://127.0.0.1:4130/store and was
   opened. **Model calls: 42**, local `qwen2.5-coder:7b` only, under `caffeinate`; no paid calls, no network.

---

## STAGE 6b RE-RUN after the C06 fix (e3eec31)

1. **C06 reconciled:** it failed on the fixture shop too, so it was a check defect. Fixed to seed the cart first
   (assertion unchanged). Validated: fixture build **PASS** (1 line), forced-empty mutant **FAIL** (0 lines).
2. **C08 reconciled:** passes on the fixture (12 → 11), fails on the r3b shop (12 → 12) because every model-chosen
   name contains "a". That is a data-dependent query, so the check was **not** changed; the difference is recorded
   with evidence in `evidence/r3b-reconcile.json` and the dated amendment.
3. **Re-ran all three 6b runs** with the fixed check: A/B/C **ACCEPTED**, 14 calls each, no repairs, **12/13 checks
   each**, the sole failure being C08 (documented). Model calls: 42, local only, under `caffeinate`.
4. **Stage 7 not started — blocker:** there is no R0/R2/R1 runner yet (one-shot whole-project generation + extractor
   + build + the 13 checks + per-stage traces). The protocol is committed and hashed, so Stage 7 starts from it; the
   runner is the next build. No model call was made for Stage 7.

---

## C08 AMENDMENT AND RE-CHECK (A: 13/13, B: 13/13, C: 13/13)

1. C08 is now data-driven: it derives a selective word from the first product's name and asserts the grid shrinks
   while still containing a matching product. Validated: fixture **PASS** (12→1), r3b-A **PASS** (12→3), mutant
   "search ignored" **FAIL** (12→12). Evidence `evidence/r3b-c08.json`, dated amendment in `docs/R3B-AMENDMENT.md`.
2. Re-ran the 13 checks for the three 6b runs from their saved content, no model call: **A: 13/13, B: 13/13, C: 13/13**.
3. **Job 2 (ladder runner) not started.** Blocker: the runner does not exist (R0/R2/R1 one-shot generation +
   extractor + 3-attempt repair + build + 12 checks + trace/viewer/tamper/classification), and this session had no
   budget to build and validate it. The protocol, manifest generator and hashes are committed; the runner is the
   single remaining prerequisite before the 12 runs.

---

## STAGE 7a attempt — NOT DONE (5f66f8d)

`tests/ladder-checks.py` (C01–C12 behaviour-only; mutants applied only to a temp copy, each verified to reach the
served build by bundle hash). Observed matrix transcribed from stdout into `evidence/ladder-checks/observed-matrix.json`
(the runner's own results file was lost to a crash-on-close bug, now fixed).

- Pass 2 baselines: **10/12 on both the fixture shop and r3b-A** — C05 and C06 FAIL on the fixture too, so the new
  cart-count read is a **defect of the check module**, not of the shop.
- Mutants: **1/12 isolated** (M01_build). M02 fails C05/C06 and M07/M08 fail C05/C06, i.e. they are not isolating;
  6 mutants break the build so their checks report INFRA; M12 fails C02 and C12. No mutation failed to reach the
  bundle (hash changed in every case).
- Pass 1 baselines: MISSING (truncated stdout).

7a is **not accepted**. The module and the transcribed matrix are committed as evidence of the attempt; the plan lists
the remaining work (fix C05/C06 count read, re-anchor the mutants, re-run).

---

## STAGE 7a — DONE

`tests/ladder-checks.py`: C01–C12 behaviour-only; absent feature → NOT_FOUND, checker crash → INFRA; 12 mutants
applied only to a temp copy, each verified to reach the served build (11 by changed bundle hash, M04 by removing the
first image from the served `dist`, labelled as such).

- Baselines **12/12 PASS, both the fixture shop and r3b-content-A, in two independent passes**.
- **All 12 mutants fail exactly and only their own check** (M01 build, M02 page heading, M03 card count, M04 image
  load, M05 add control, M06 reload persistence, M07 cart total, M08 search, M09 navigation, M10 console error,
  M11 overflow, M12 other-content strings).
- Pass 1 vs pass 2: **zero flips**.
- Two defects my first attempt had were caught by this same discipline and fixed: C02 counted any visible heading
  (a card `h3` satisfied it) and C07 accepted the per-line amounts as the cart total.
- Evidence: `evidence/ladder-checks/results.json`. The earlier attempt's transcription stays as
  `evidence/ladder-checks/observed-matrix.json`, superseded. No model call; localhost only.

---

## STAGE 7b — DONE (fe9f64a)

`scripts/ladder-run.py` (R0, arm B): prepare the standard starter → build the exact protocol prompt (no system
prompt) → one-shot generation → starter extractor → build → 12 checks → tamper check → trace + viewer, write-once.
Repair loop: up to 3 attempts, attempts 2–3 fed the **verbatim** build error only. Failure classification covers
format/extraction, build, import/path, props mismatch, state wiring, data/assets, layout, did-not-use-primitive, other.

**Stub dry run** (`evidence/ladder-runs/dry-R0/`, fixed fixture response, no model call): built in **1 attempt**;
checks C01:PASS, C02:PASS, C03:NOT_FOUND, C04:NOT_FOUND, C05:NOT_FOUND, C06:NOT_FOUND, C07:NOT_FOUND, C08:NOT_FOUND, C09:NOT_FOUND, C10:PASS, C11:PASS, C12:PASS; tamper none; classification empty; stages prepare → prompt.build → generate.attempt.1.
`tests/test_ladder_stub_no_network.py`: **PASS**, 0 network violations — it trips on any connection to port 11434 or
any non-localhost host, and on `urllib.request.urlopen`.

Offline adaptations (temp copy only, recorded): `@vitejs/plugin-react` is used because the starter's
`@vitejs/plugin-react-swc` is not installed and cannot be fetched without network; PostCSS/Tailwind config is dropped
only when `autoprefixer`/`tailwindcss` are absent. The repository's starter is unchanged.

**Expected time per attempt** (from the real config, `num_predict.single_shot = 8192`, `num_ctx = 12288`, measured
~10 output tokens/s): **≈ 13.7 min per attempt**, ≈ 41 min per run worst case, ≈ 123 min for the three R0 wordings —
an estimate from the measured rate, not a measurement. No real model call was made in this session.

---

## STAGE 7c — DONE (a96aa42)

R2 = R0 + the manifest, product shape and the 12 image ids; R1 = R2 + the eight Appendix K records verbatim. Every
prompt is assembled from the committed files. The runner verifies the pinned sha256 of the manifest, knowledge and
image-id files **at run time** and refuses to start on a mismatch, and it refuses to truncate: if a prompt plus the
8192-token output budget exceeded num_ctx 12288 it would stop and report the numbers.

Prompt sizes (labelled estimates, bytes // 4): R0 536 bytes (~134 tokens) · R2 9145 (~2286) · R1 10642 (~2660). Fit vs num_ctx 12288 with num_predict 8192 — **all FITS**,
headroom 3962 / 1810 / 1436 tokens.

R1 records a `retrieval (Appendix K)` stage: **8 of 8 records delivered, 0 trimmed**, with retrieval hits recorded as
**NOT RUN** (the one-off seed step has not been performed) rather than implying a retrieval that did not happen.

No-model stub dry runs: `evidence/ladder-runs/dry-R0/`, `dry-R2/`, `dry-R1/`, each with trace.json and viewer.html;
each built in 1 attempt, ran all 12 checks (C01/C02/C10/C11/C12 PASS; the shop-only checks NOT_FOUND for the stub),
tamper none, classification empty. `tests/test_ladder_stub_no_network.py` loops over all three rungs and fails on any
connection to port 11434 or a non-localhost host: **PASS, 0 violations**. No real model call was made.

Verification of the guard rails themselves (no model): with the committed files the manifest hash verifies; with a
deliberately wrong pinned hash for the manifest and for `ladder-knowledge.json` the runner **refuses to start**
(`SystemExit: REFUSING TO RUN ... sha256 ... != committed ...`); and with an oversized prompt (~6,000 tokens) the num_ctx gate stops
the run (`SystemExit: STOP: ... exceeds num_ctx 12288; do not truncate — report the numbers`) instead of truncating. Code commit `a96aa42`, docs commit `88cdf96`.

### Stage 7d — logging defect found mid-batch (recorded, not hidden)

The first runs stored only the last 1500 characters of the build log, which for Vite/rolldown failures is the
JavaScript stack, so the actual error message ("Cannot find module …", a JSX error, …) was lost and the four finished
FAILED/OK runs have unusable build detail. The runner now also stores the **first 900 characters** of the build log
(`log_head`) and classifies from head + tail. This is a logging change only — no check, criterion or prompt changed —
but it means runs produced after this point carry build detail that the earlier ones do not. Recorded so the asymmetry
is visible in the final report.

---

## STAGE 7d — the 9 runs finished, but TWO HARNESS DEFECTS CONFOUND THEM ({commit})

All nine runs are written (`evidence/ladder-runs/r{0,2,1}-{A,B,C}-*`). Raw outcomes:

| run | label | attempts | checks PASS |
| --- | --- | --- | --- |
| `r0-A-20261124T210934Z` | OK | 2 | C01,C10,C11,C12 |
| `r0-B-20261124T213018Z` | OK | 2 | C01,C10,C11,C12 |
| `r0-C-20261124T220314Z` | OK | 2 | C01,C10,C11,C12 |
| `r1-A-20261124T211827Z` | FAILED | 3 | - |
| `r1-B-20261124T214309Z` | FAILED | 3 | - |
| `r1-C-20261124T221358Z` | FAILED | 3 | - |
| `r2-A-20261124T211359Z` | FAILED | 3 | - |
| `r2-B-20261124T213455Z` | FAILED | 3 | - |
| `r2-C-20261124T220821Z` | FAILED | 3 | - |

**Defect 1 — I broke the CSS build.** To run offline I deleted the starter's `postcss.config.js`/`tailwind.config.ts`
because `autoprefixer` is not installed. That left the starter's `src/index.css` with bare `@tailwind` at-rules, which
the CSS minifier rejects: `[lightningcss minify] Unknown at rule: @tailwind` → `exit=1`. Every run whose output kept
that file therefore failed its build **for a reason created by me**, not by the model. Reproduced from the preserved
projects, and confirmed fixed by `build.cssMinify: false`.

**Defect 2 — the manifest describes the wrong project.** `docs/ladder-manifest.json` is generated from
`foundation/web`, but the runner builds in `~/coding/fyp-research/daedalus-template`. Verified: the starter has
`src/components/ui/{badge,button,card}` but **not** `src/lib/router-base.ts`, `src/lib/cart.tsx`, `src/lib/cart-core.ts`,
`src/lib/asset-url.ts`, `src/components/blocks/shop-navbar.tsx`, `shop-footer.tsx` or `product-card.tsx`. The R2/R1
prompts nevertheless say “import exactly as shown … the cart hook already persists to localStorage”, so the model
imports helpers that are not there. With Defect 1 removed, the preserved projects fail with, verbatim:
`[MISSING_EXPORT] "resolveAsset" is not exported by "src/lib/router-base.ts"`, `"routerBase" is not exported by
"src/lib/router-base.ts"`, `"ShopNavbar" is not exported by "src/components/blocks/shop-navbar.tsx"`.

**Consequence, stated plainly:** the six R2/R1 `FAILED at build` results **cannot be attributed to model weakness**,
and R2/R1 vs R0 cannot be read as “the manifest/knowledge did not help”. R0 (given no manifest) built on attempt 2 —
its first attempt almost certainly hit Defect 1. These nine runs are therefore **confounded**, kept as evidence of the
attempt, and the affected runs need a re-run after both defects are fixed, recorded as a dated amendment (fix: keep
Tailwind working or disable CSS minification, and generate the manifest **from the starter project** the model is
actually given, or ship the referenced files into it).

One further defect found and fixed mid-batch, for the record: the first runs stored only the build log tail, which is
a JS stack, so the real message was invisible; the runner now stores `log_head` too and classifies from head + tail
(commit `fe43ff5`).

---

## 7d-fix — defects 1 and 2 repaired, gate still to come

**Defect 1 (CSS) fixed properly, not worked around.** The starter's `tailwindcss`, `autoprefixer` and
`@vitejs/plugin-react-swc` are genuine devDependencies that had simply never been installed; installing them from the
npm registry (plus `@radix-ui/react-dialog|select|separator` for the shipped UI primitives) makes the starter build
with **its own** `vite.config.ts` and `postcss.config.js`: `exit=0`, CSS 17.89 kB. The runner no longer rewrites any
config and never deletes the PostCSS/Tailwind files again. The `build.cssMinify=false` fallback was not needed.

**Defect 2 (manifest vs project) fixed at the source.** The runner now ships the referenced frozen files
(`lib/router-base`, `lib/cart-core`, `lib/cart`, `lib/asset-url`, `lib/shop/fixture`, `blocks/product-card`,
`blocks/shop-navbar`, `blocks/shop-footer`, `blocks/sneaker-product-hero/**`, six UI primitives) into the run project
and **regenerates the manifest from that project**, recording `project_root`, `validated_against` and
`paths_validated`. The generator **refuses to emit** if any referenced path is absent — proven by pointing it at an
empty directory (exit 1). A project prepared this way satisfies all 19 manifest paths, including the six UI
primitives the starter lacked.

**Not done: the gate.** The pre-run gate (a known-good answer in the extractor format passing each rung's preparation,
build and all 12 checks with the shop checks *PASSING*) has not been written or run, so **no re-run was started** —
as instructed, no model call happens before the gate passes. The nine Stage 7d runs are **SUPERSEDED/INVALID**, kept
on disk; no number from them should be read as evidence about the model.

---

## 7d-fix — GATE PASSED, re-run started (521e5e7)

**The gate.** `tests/fixtures/golden-shop-response.txt` writes the R3 shop as a model-style answer in the extractor's
exact format, importing only what the regenerated manifest names (`ProductCard`, `useCart`, `FIXTURE_PRODUCTS`,
`fixtureImage`, react-router). `tests/gate.py` drives it through each rung's own preparation, extraction, build and the
12 checks: **all 12 PASS on R0, R2 and R1, in two independent passes, zero flips, no model call**
(`evidence/ladder-runs/gate/summary.json`). This is what makes the earlier `NOT_FOUND`-heavy R0 runs meaningful: the
harness can now carry a good answer all the way to 12/12, so a model run's missing checks are attributable to the
model rather than to the scaffolding.

Two supporting fixes were needed and are included: the asset library is shipped into `public/media/library` so images
are served (C04), and the stub response is overridable so the gate can feed the golden answer through the real path.

**The re-run.** Nine runs (A/B/C × R0/R2/R1) started 2026-11-25T10:48:46Z into the new write-once root
`evidence/ladder-runs-7dfix/`, detached under `caffeinate`, same 45-minute cap, interleaved order and two-consecutive-
INFRA stop rule, resumable. First run `r0-A-20261125T104846Z` confirmed running.

**Keep in mind when reading results:** the nine Stage 7d runs in `evidence/ladder-runs/` are SUPERSEDED/INVALID; only
`evidence/ladder-runs-7dfix/` counts, and R3's 13/13 shop remains the reference ceiling.
