# SHOP REPORT — multi-page shirt shop

Date 2026-11-24 · branch `feature/shirt-slot-test`.

## Status per stage

| stage | status | notes |
| --- | --- | --- |
| 0 evidence | **DONE** | `docs/SHOP-STAGE0.md` — nine differences, each with file:line and a VERIFIED/HYPOTHESIS mark, plus the per-stage trace table for one run |
| 1 cart primitive | **NOT STARTED** | blocked by budget, not by a technical blocker |
| 2 hero fidelity | **NOT STARTED** | Stage 0 shows the blocker in advance: **no transparent shirt asset exists** (all 12 are opaque JPEG-derived WebP), so the template's floating cut-out cannot be reproduced without new artwork |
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
