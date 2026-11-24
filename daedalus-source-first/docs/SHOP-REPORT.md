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
