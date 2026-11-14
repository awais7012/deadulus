# Daedalus 2.0 — testing report (Phase 1)

Phase 1 tests are **executable and were executed**; nothing below is a claim about untested code.
Raw results: `daedalus-starter/tools/component-test-results.json` (40 checks) and
`daedalus-starter/tools/demo-check-results.json` (5 demos × 3 viewports).

## 1. What is covered (Phase 1 scope)

| layer | test | command | result |
|---|---|---|---|
| pure helpers (`shared/lib.js`) | 11 unit tests: total-function contract for hostile input | `node --test src/components/shared/lib.test.js` | **11/11 pass** |
| protected files | sha256 per file against `PROTECTED-FILES.json` | `python3 tools/verify_protection.py` | **intact** |
| manifest truth | every component exists as an export; every documented prop appears in the source; every listed variant exists | same | **truthful** |
| ownership zones | `ui` never imports `shared`; only `generated` imports `generated` | same | **respected** |
| component behaviour | 40 browser assertions: variants, fallbacks, ARIA, keyboard, defensive rendering | `python3 tools/check_components.py` | **40/40 pass** |
| reference applications | 5 demos × 3 viewports: console/page errors, failed requests, horizontal overflow, plus a functional assertion per demo | `python3 tools/check_demos.py` | **5/5 pass** |
| build + lint | production build and static analysis | `npm run build`, `npm run lint` | **built (~95 ms)**, **0 warnings** |

## 2. The assertions that matter (and why)

**Variants and fallbacks.** Each Button variant renders its own class, and an *unknown* variant falls
back to `primary` rather than rendering unstyled — a generated page that typos `variant="outilne"` gets
a button, not a bug report.

**Accessibility, asserted not assumed.** `IconButton` exposes `aria-label`; `Input` with an error wires
`aria-invalid` + `aria-describedby`; tabs implement the ARIA tab pattern (roving tabindex, arrow
keys, Home/End, `aria-selected`, panel linkage); menus report `aria-haspopup`/`aria-expanded` and close
on Escape returning focus; the modal is `role="dialog" aria-modal="true"`, traps focus and closes on
Escape; the accordion links panel to trigger with `aria-expanded`.

**Defensive rendering.** With a `null` product, an empty data set, a `NaN` price and a non-numeric stat
value, the page renders **no** `undefined`, `NaN` or `[object Object]` anywhere, the table shows its
empty message, progress values clamp to 0–100, and a missing value reads as an em dash rather than a
fake zero. This is the error catalog's top UI signature, tested at the source.

**Responsive.** Every demo is loaded at 375, 768 and 1280 px and must show **no horizontal document
scroll** and no visible element crossing the viewport edge. Two real overflows were found this way (the
tab strip, the clipped charts fallback) and fixed.

**Functional, not just "it renders".** Each demo performs a real interaction and asserts the result:
the storefront's cart count reaches "Cart (1)"; the dashboard sorts and filters its table and keeps
both charts mounted; the task manager adds a task through the form; the SaaS page opens an FAQ panel;
the portfolio submits a validated form and leaves no error text behind.

## 3. What is **not** covered yet

| gap | why it matters | when |
|---|---|---|
| retrieval accuracy (precision/recall on labelled queries) | the Phase 3 deliverable | Phase 3 |
| knowledge-entry schema + source validation | a fabricated citation is worse than none | Phase 2 |
| agent contract validation (bad JSON, missing fields, invalid architecture) | Part 10.3 | Phase 4 |
| repair on deliberately broken fixtures (`MISSING_EXPORT`, bad casing, hook misuse, null access…) | Part 10.4; the pattern already exists as `evaluation_agent/fixer_fixtures.py` and will be reused | Phase 5 |
| integration generation of the seven app types | Part 10.5 | Phase 6 |
| contrast automation, screenshot comparison | visual quality beyond "no overflow" | Phase 6 |
| end-to-end determinism check (same seed → same output) | Part 11.3 | Phase 7 |

## 4. Test-integrity notes

- The component tests run against the **production build**, not a dev server, so what passes is what
  ships.
- Two of the failures fixed in this phase were failures of the *tests* (a switch assertion, unscoped
  locators) and one was a failure of a *fixture* (an external image URL violating the no-network rule).
  They are recorded in `IMPLEMENTATION_LOG.md` rather than quietly corrected.
- The overflow checker was changed after a false positive. That change is narrow and documented in the
  checker itself: element-level reports ignore boxes clipped by an ancestor or visually hidden, while
  the document-level scroll-width check — the one that decides whether a user can scroll sideways —
  was left unconditional.
