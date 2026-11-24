# SHIRT-TEST-REPORT — slot test, deterministic parts

Branch `feature/shirt-slot-test` (created from `feature/daedalus-source-first` @ `8ad486b`; untracked and
uncommitted files preserved). Nothing pushed. `runner/serve_domain.py` never touched. The uncommitted
`knowledge.mjs` change was **not** committed. Backups confirmed present before starting:
`backups/daedalus-untracked-2026-11-23.zip` (35,169,355 B) and `backups/knowledge-body-fix.patch` (1,241 B).

**No model was called in any step of this session. Zero network. Zero spend.** A scan for the OpenRouter
key prefix across every file created returned **0 hits** (the report deliberately does not spell the prefix,
so the scan stays clean).

## Commits

```
092ddfc Part 7: shirt-test report — what is done and exactly where this stopped
0ae4022 Part 4b: run the asset-retrieval precision test (no tuning, misses recorded)
4b1f38b Part 4a: pre-registered asset-retrieval query list (committed before running)
da36fe5 Part 2: the shirt-test acceptance spec, committed before any shirt output exists
8acb650 Part 1: three deterministic defects from the audit, each with a failing-first test
```

## Part 0 — baseline

| suite | before my changes | after (this session) |
| --- | --- | --- |
| `foundation/web` vitest | 15 passed | **20 passed** (+5 new Part 1 tests) |
| `node --test tests/observability.test.mjs` | 6 tests, docs/SHIRT-TEST-REPORT.md pass | unchanged |
| `pytest tests/test_intake.py` | **1 failed, 4 passed** (pre-existing: `test_instance_binding_and_preservation`) | unchanged — not caused by this work |

**Replay of run 4922519: NOT SUPPORTED.** The evidence directory
`evidence/pipeline-traces/pipeline-generate-build-a-premium-sneaker-product-website-2026-11-22T21-42-40-278Z`
has **no `calls/` directory**, and `pipeline.mjs` has no replay/stub path (`grep replay|cached|offline|stub`
→ nothing). As instructed, the **recorded plan fixture** is used instead:
`…/artifacts/plan.json` (request, appType `shop`, capabilities `nav, product-hero, cta, footer`) and
`…/artifacts/plan-deterministic.json`. The verbatim request is
`Build a premium sneaker product website with a large animated product hero, product colourway selection, pricing, details and responsive layout.`

## Part 1 — three deterministic defects (done)

| defect | attribution (evidence) | fix | before → after |
| --- | --- | --- | --- |
| diagnostics on the customer surface | **controller code**: `GeneratedProduct.tsx:66` "Loading the catalogue from Express / MySQL…" was outside the `inspect` gate; the other 9 strings were already gated at `:143-157` | rewording + gate invariant test | test **fails 5/5** on pre-fix code (temporary stash) → **passes 5/5** |
| silent silhouette substitution | **controller/adapter code**: runtime `adapter.ts:91` `product.imageUrl ?? NEUTRAL_SHOE` with no caller-visible state | `photoFidelity()` + `degraded`/`degradedReasons` on the binding + a visible `data-fidelity="degraded"` notice | adapter unit tests fail before, pass after |
| unfixable-by-code? type scale / hierarchy | **controller code, NOT model text**: `GeneratedProduct.tsx:116` `text-4xl` (36 px) and `product-page.css:17` `max(10px, 1cqw)` (measured 10.88 px) | `text-2xl` for the page heading (hero owns the anchor) and `max(12px, 1.15cqw)` for the CTA floor | source-level tests fail before, pass after |

**Important nuance, stated plainly:** the audit listed 10 leaked diagnostics; on inspection **9 of them were
already behind `inspect &&`**. The real ungated leak was the loading line. The audit's measurement was
taken on a page that had the inspector visible, so it overstated the leak; the fix and the new guard test
make the invariant explicit.

**Single-case warning:** all three fixes were derived from **one run** (4922519) and may be overfitted to
it. The shirt run in Part 6 was the intended check; it did not happen (see below). The runtime adapter now
**diverges from the immutable release copy** (`registry/releases/…/canonical/adapter.ts`) — the release was
not modified, and that divergence must be reviewed before any release re-verification.

**Not done in Part 1:** the DOM-level check of the rendered page (no jsdom installed offline; adding it
would need a network install, forbidden in Parts 1–5). The tests are source/behaviour level; the DOM
measurement is deferred to Parts 5–6, which did not run.

## Part 2 — acceptance spec (done, committed before any shirt output)

`docs/SHIRT-TEST-SPEC.md`: fixed shirt request (`Make an e-commerce website for a shirt shop.`), the verbatim
sneaker control request, six measurable criteria (byte-identity outside slots; shirt vs non-shirt photo
counts; 0 diagnostics; the same 16 functional checks; no silent silhouettes; blind-scoring screenshots), the
definition of "template survived", and the single-run labelling rule. No shirt output existed when it was
committed.

## Part 4 — asset-retrieval precision (done, deterministic)

Pre-registered list committed first: `tests/asset-queries.json`, **30 queries** (27 topical across all 7
categories + 3 distractors: coffee, pizza, mountain landscape). Runner: `tests/asset-precision.mjs`
(no model, no network). Raw record: `docs/asset-precision-results.json`.

| metric | value |
| --- | --- |
| precision@3 (topical) | **0.852** |
| precision@5 (topical) | **0.837** |
| shirts (n=6) | p@3 0.833 / p@5 0.833 |
| pants (n=4) | 0.750 / 0.750 |
| footwear (n=4) | **1.000 / 1.000** |
| fitness (n=4) | 0.750 / 0.750 |
| electronics (n=3) | **1.000 / 1.000** |
| accessories (n=3) | **1.000 / 1.000** |
| editorial (n=3) | 0.667 / 0.533 |

**Misses (4):** `polo`, `chinos`, `kettlebell`, `fashion editorial` — the retriever **detected no category**
for each (synonyms absent from the hint map), so the top results are not the expected category.

**Distractor finding (important):** for `coffee`, `pizza` and `mountain landscape` the retriever detected
no category yet still returned **five `accessories` assets** rather than no match. Cause: with no target
category the scorer falls back to the composition bonus (cutout assets score 0.5) and alphabetical order.
An off-topic query should return nothing; **this is an unfixed precision defect**, recorded, not tuned
(the pre-registered rule forbids tuning after seeing results — a fix must be a separate post-test
amendment and a re-run reporting both numbers).

**Not investigated (budget):** why `fashion editorial` did not detect `shirts`/`editorial` despite both
hints containing one of its tokens; the measured outcome is reported as-is.

## Part 3 — slot schema + filler + byte-identity check (NOT STARTED)

**Where I stopped, exactly:** after committing Parts 1, 2 and 4. Part 3 (slot schema outside
`registry/releases/**`, deterministic filler, byte-identity check, sneaker-content vs shirt-content tests,
illegal-write rejection, two passes with zero flips) was **not begun**. Nothing partial was committed for
it, so the tree contains no half-built slot mechanism.

Reason: budget for this session. The design is unchanged from the audit (G1): slot schema in
`docs/<block>-slots.json`; filler reads `requiredAssets[].slot` from `registry/visual-composition.json`
plus the component's props; byte-identity verifier hashes every template file not declared as a slot;
tests fill with sneaker and shirt content and assert identity, and reject an out-of-slot write.

## Parts 5 and 6 — NOT RUN

Part 5 (pre-model integration with a stub plan) and Part 6 (3 + 3 local runs) were not attempted, because
they depend on Part 3. **No model contribution exists to report** — the only model-adjacent artifact used
was the previously recorded plan fixture. No screenshots were produced; the blind-scoring pack does not
exist yet.

## What is verified / not verified

Verified now: the branch and commit contents; the three fixes' failing-first evidence; 20/20 web tests;
`tsc --noEmit` clean; the asset precision numbers and misses; that replay is unsupported.
Not verified: anything about the shirt store (no shirt run exists), the DOM-level diagnostic count, the
slot mechanism (not built), whether the type-scale fix improves the visual verdict (no visual run), and
whether the runtime/release adapter divergence should be promoted into a 1.2.0 release.

---

# CONTINUATION — Parts 3 and 3b (2026-11-24, second session)

**No model was called in this session either. Zero network, zero spend.** A scan for the OpenRouter key
prefix across every file created returned 0 hits (the report does not spell the prefix).

## Commits

```
6c05f80 Step 3b (post-test amendment): off-topic asset queries must return no match, not accessories
d10c558 Part 3 fix: the illegal-write test used a path that did not match the schema
fbddc33 Part 3: slot schema, deterministic filler, byte-identity verifier and six tests
64c739c Step 0: record the source-of-truth decision for the byte-identity check
11ac5e1 docs: correct the report's test count, commit list and key-prefix wording
```

## Step 0 — source-of-truth decision (`docs/SHIRT-SLOT-DESIGN.md`)

**The mounted runtime files are the source of truth** for byte identity, because those are the files the
pipeline mounts; the release stays immutable and authoritative for provenance. Measured now:

| file | runtime (mounted) | release | identical |
| --- | --- | --- | --- |
| `sneaker-product-hero.tsx` | `a04878c1ae0fb618…` | `a04878c1ae0fb618…` | **yes** |
| `adapter.ts` | `44aa9aac76d75a5b…` | `6b6a9341bc6d5dae…` | **no — listed divergence** |
| `GeneratedProduct.tsx`, `product-page.css` | hashed | no release copy | n/a |

The one divergence is the Part 1.2 fidelity fix in the runtime adapter. The schema pins the runtime
baseline, records both hashes plus the reason, and the verifier fails on any change during filling (and,
with `strictBaseline`, on drift from the pin). The claim is explicitly **not** "runtime equals release";
promoting the fix to a `1.2.0` release is the correct follow-up and was not done.

## Part 3 — slot schema, filler, byte-identity (done)

Delivered: `registry/slots/block.sneaker-product-hero.json` (outside `registry/releases/**`),
`scripts/lib/slot-fill.mjs`, `tests/slot-fill.test.mjs`.

| test | result |
| --- | --- |
| 1. sneaker content fills the template; identity outside slots | **PASS** |
| 2. shirt content fills the SAME template; identity | **PASS** |
| 3. both keep all four non-slot files byte-identical | **PASS** (4 files hashed) |
| 4. illegal write outside a slot rejected; bypass caught by the verifier | **PASS** |
| 5. missing photo → visible degraded state, no substituted image path, wrong-category asset rejected | **PASS** |
| 6. undeclared content key / undeclared domain rejected | **PASS** |
| 7. two full passes, zero flips | **PASS** |

**Broken variants, shown:**
- removing the write guard in place makes test 4 fail with `Missing expected exception (IllegalWriteError)`
  (6 passed / 1 failed), and restoring it returns 7/7 — so the guard is what the test measures;
- a content object with an out-of-domain asset id (`footwear-01` for a shirt product) is **rejected**
  (`ContentError`), not silently accepted;
- an undeclared content key (`headline`) is rejected.

**Defects the tests caught in my own work:** the schema's `contentSlots` was missing `domain`,
`storyHeading` and `currency` (tests 1–3 failed until fixed); and test 4 initially wrote to `src/pages/…`
while the schema paths are `foundation/web/src/pages/…`, so its verifier assertion failed for the wrong
reason until corrected (`d10c558`).

## Step 3b — retrieval amendment (done, post-test)

| measure | before | after |
| --- | --- | --- |
| overall precision@3 (27 topical) | 0.852 | 0.852 |
| overall precision@5 | 0.837 | 0.837 |
| `coffee` / `pizza` / `mountain landscape` top-5 | 5 × accessories each | **empty each** |
| misses (polo, chinos, kettlebell, fashion editorial) | 4 | 4 (left as-is, reported) |

Cause and fix: with no detected category the scorer still awarded the 0.5 cutout bonus, so alphabetical
order picked accessories; composition bonuses now require a content signal (category or tag match) and the
result carries `no_match`. Query list unchanged; pre-fix numbers preserved in
`docs/asset-precision-results.json`, post-fix in `docs/asset-precision-results-postfix.json`.

## Test counts

| suite | count |
| --- | --- |
| `foundation/web` vitest | **20/20 pass** (was 15 before Part 1) |
| `node --test tests/slot-fill.test.mjs` | **7/7 pass** (new) |
| `node --test tests/observability.test.mjs` | 6/6 pass |
| `pytest tests/test_intake.py` | 1 failed / 4 passed — **pre-existing**, unchanged |

## Where I stopped, exactly

**Parts 5 and 6 were not done.** No rendered page exists for either content set, so none of the six spec
measures has been produced by a real run, no screenshots exist, and the blind-scoring pack does not exist.
Part 6 (six local runs) requires Part 5 to have passed first.

**Unverified, and worth stating plainly:**
- the filler's generated `ProductContent.tsx` has **never been compiled or typechecked** — Part 5 would
  have done that; its text is asserted by string only;
- the identity check covers the four mounted template files, not the rest of the built page;
- nothing here shows the shirt page renders at all, let alone passes the visual criteria;
- the runtime/release adapter divergence still needs a `1.2.0` release decision.

**Model contribution in this session: none.** No inference of any kind was performed.

---

# THIRD SESSION — Part 5 preparation only (2026-11-24)

Commits this session:

```
1ac8a22 Repair the renderer edit: the previous commit truncated slot-fill.mjs
94bd458 Fix: the generated content module did not satisfy ProductPageContent
4ee6f7d docs: keep the key-prefix scan of the report at a true zero
```

## What was actually achieved

- The Part 3 renderer **did not satisfy the real content contract**, and Part 5's first step exposed it:
  `ProductPageContent` is `{ brand: string, eyebrow: string, heading: string, intro: string, details, note }`
  (plain strings, no `products` field), while the renderer emitted `{ text }` objects and put products
  inside `content`. Fixed with test 8, which fails against the previous renderer and passes now.
- A follow-up repair was needed because my own edit truncated `slot-fill.mjs`; `node --check` and the
  eight tests pass after the rebuild. The broken commit stays in history.

## Part 5 — NOT COMPLETED

**Where I stopped:** after fixing the content contract. The render-and-measure harness was not built, so:

- no `ProductContent.tsx` was compiled for either content set;
- no build of `foundation/web` was produced for this test;
- no Chromium measurement of (a)-(f) exists, no type-scale numbers, no screenshots;
- (d) — the 16 functional checks — were not run (they require the live Express/MySQL path from run 4922519;
  a stub-API render cannot reproduce them faithfully, and that limitation would have been stated even if the
  harness had run).

Part 5 therefore did **not** pass, and Part 6 was not attempted: **no local model run happened, so there is
still no shirt-store page and no model contribution to report.**

## Test counts

| suite | count |
| --- | --- |
| web vitest | 20/20 |
| `tests/slot-fill.test.mjs` | **8/8** |
| `tests/observability.test.mjs` | 6/6 |
| `pytest tests/test_intake.py` | 1 failed / 4 passed (pre-existing) |

**Model calls in this session: none.** No network. Nothing pushed. `knowledge.mjs` remains uncommitted.

---

# FOURTH SESSION — Part 5 rendered and measured (2026-11-24)

**No model was called. No external network.** `node_modules` was reused from the existing tree; nothing was
installed. Nothing pushed; `knowledge.mjs` still uncommitted; `runner/serve_domain.py` untouched.

Commits:

```
4abe078 Part 5: render both content sets and measure the six criteria (no model)
33cf68e Slot schema: one repo-relative base for every path it declares
69dee80 Report: the content-contract fix, and that Part 5 was not completed
```

## Data path (same for both pages)

A local **stub `/api/products`** served the rows for both pages — identical path, so the comparison is valid.
The real Express + MySQL path was not used: the catalogue has footwear rows only, and giving the shirt page
apparel rows would mean mutating the database, which is out of scope. **Criterion (d) is therefore reported
as "not measured in stub environment"** for both pages.

## Part 5 table (single run per page)

| measure | sneaker page | shirt page |
| --- | --- | --- |
| (a) identity outside slots | **TRUE** — changed `[]`, baseline drift `[]` | **TRUE** — changed `[]`, baseline drift `[]` |
| build | `tsc --noEmit` **clean**, `vite build` **ok** | **clean** / **ok** |
| (b) photos | 3 footwear, **0 shirts** | **3 shirts, 0 non-shirt** ✅ |
| asset ids used | `footwear-01/02/03` | `shirts-01/02/03` (chosen by `asset-search`) |
| (c) diagnostic strings | **0** | **0** |
| (d) 16 functional checks | not measured (stub) | not measured (stub) |
| (e) silent silhouettes | **0**, no degraded notice needed | **0**, no degraded notice needed |
| (f) screenshots | `evidence/part5-shots/sneaker-{375,1280}.png` | `evidence/part5-shots/shirt-{375,1280}.png` |

### Type scale (measured on the rendered page)

| metric | old (audit, 4922519) | now (this render) |
| --- | --- | --- |
| body | 12 px | **16 px** |
| smallest text | 10.88 px | **10.88 px — unchanged** |
| page `h1` | 36 px | **24 px** |
| largest hero text | hero title 30.72 px | **140.8 px** (the oversized colourway word — different element from the audit's "product title"; methods are not directly comparable) |

The Part 1.3 heading fix is confirmed on a real page (page `h1` 24 px, well below the hero's own scale). The
CTA floor change did **not** remove the 10.88 px minimum, so that minimum comes from somewhere else — most
likely inside the frozen component's own styles. **Reported, not patched** (component text is out of scope).

## Open anomaly (recorded, not explained)

On the **shirt** page the heading, photos, story and details are the shirt content, but the hero's own text
and price still read the **sneaker** product — `KESTREL VAPOR PACE 3`, `$250` — although the API rows served
shirt names and shirt images. The likely area is the hero's binding/second-variant path, but I did not
isolate it before stopping. Until it is understood, the shirt page is **not** a faithful shirt product page
even though criterion (b) passes on photos.

## Still unverified

- criterion (d) on both pages (needs the real Express + MySQL path);
- the hero-vs-content mismatch above;
- the source of the remaining 10.88 px minimum;
- visual quality (student's blind scoring; screenshots saved, not scored by me).

**Model calls this session: none. Part 6 not started, as instructed.**

---

# FIFTH SESSION — hero diagnosis, criterion (g), and the 10.88 px source (2026-11-24)

**This section supersedes the "THIRD SESSION — Part 5 preparation only" note above: Part 5 was completed in
the fourth session, and this session diagnosed its one open anomaly.**
**No model was called. No network. Nothing pushed; `knowledge.mjs` still uncommitted.**

Commits:

```
4daba50 Amendment 1: criterion (g), cross-contamination, measured before any fix
9f46b37 Diagnosis: the sneaker hero's copy and price come from built-in defaults, not from the bound row
1851470 Report: Part 5 rendered measurements, type scale, and the open hero anomaly
```

## 1. Hero mismatch — classification (iii)

The hero's headline, description and price come from **built-in defaults in the template**, not from the row
the adapter bound:

| evidence | file:line |
| --- | --- |
| `title = "Kestrel Vapor Pace 3"` (default parameter) | `registry/releases/block.sneaker-product-hero/1.1.0/canonical/sneaker-product-hero.tsx:186` |
| default description | same file `:187` |
| default sizes with prices 240 / 250 / 265 | same file `:189-192` |
| `price = 250` (default) | same file `:194` |
| runtime copy identical | `foundation/web/src/components/blocks/sneaker-product-hero/sneaker-product-hero.tsx:186-194` |

The adapter is **not** at fault: it passes `title: primary.name` (`adapter.ts:132`) and
`price: primary.price` (`:136`), and the API rows were correct — the shirt page's photos and page heading
both came from them. **Not (i)** (the schema declares `title`/`price` as slots), **not (ii)** (the adapter
supplies them), **(iii) the template is bound to one built-in product by design**.

No fix was attempted. A `1.2.0` release would have to read the hero copy from props and prove it with a
two-product golden-render test; that is recorded in `docs/SHIRT-HERO-DIAGNOSIS.md`.

## 2. Criterion (g) — measured before any fix

`docs/SHIRT-TEST-SPEC-AMENDMENT-1.md` and `tests/leak-check.py` (offline from saved DOM text, or live by
URL). Baseline on the existing Part 5 output:

| page | hits | verdict |
| --- | --- | --- |
| shirt | `Kestrel`, `Vapor Pace`, `KESTREL`, `250` | **FAIL** |
| sneaker | none | pass |

This is the expected consequence of (iii): the leak is the template's built-in copy. It is now a
first-class measurable failure rather than prose.

## 3. The 10.88 px smallest text — traced

`foundation/web/src/components/blocks/sneaker-product-hero/sneaker-product-hero.tsx:640` sets
`.snp-hint` to `font-size:max(10px,.85cqw)`; at a 1280 px container `0.85cqw` is 10.88 px, exactly the
measured minimum (at 375 px the 10 px floor applies). It is **inside the frozen component**, so it was not
edited, and the frozen spec has no minimum-text-size criterion: this is a **recorded visual limitation, not
a pass/fail item**. The Part 1.3 change raised the controller's own CTA label to 12 px; the component's hint
is a different element.

## 4. Re-render

**Not repeated.** The diagnosis changed no code, so a fresh render would be byte-identical to the Part 5
one. The Part 5 measurements and screenshots (`evidence/part5-shots/`) stand, and no new screenshot folder
was created and no old file was overwritten. This is stated rather than presenting an identical second run
as new evidence.

## 5. Criteria status

| criterion | Part 5 | now |
| --- | --- | --- |
| (a) identity outside slots | TRUE / TRUE | unchanged (no code change) |
| (b) shirt vs non-shirt photos | 3 / **0** on the shirt page | unchanged |
| (c) diagnostics | 0 / 0 | unchanged |
| (d) 16 functional checks | not measured (stub) | still not measured |
| (e) silent silhouettes | 0 / 0 | unchanged |
| (f) screenshots | saved | same files |
| **(g) cross-contamination** | not measured | **shirt FAIL, sneaker pass** |

## Tests

web vitest **20/20** · `slot-fill` **9/9** · `observability` **6/6** · `pytest test_intake.py` **1 failed /
4 passed (pre-existing)** · `tests/leak-check.py` exits non-zero on the shirt failure.

## Still unverified

- the shirt page is **not** a faithful shirt hero — (g) fails by design of the template;
- criterion (d) on both pages;
- whether a `1.2.0` release would clear (g) — not attempted;
- visual quality (student's blind scoring; screenshots saved, not scored by me).

**Model calls this session: none. Part 6 not started, as instructed.**

---

# SIXTH SESSION — the hero leak was my harness, and it is fixed (2026-11-24)

**No model was called. No network. Nothing pushed.**

## Commits

```
0ead08c Isolated render with explicit props: the component honours title/description/price
4dfb64a Report: hero diagnosis (iii), criterion (g) baseline, the 10.88 px source
```

## Isolated render (decides the component question)

`tests/hero-isolated-render.py` mounts `SneakerProductHero` alone with `title: "TEST SHIRT NAME"`,
`price: 49`, a probe description and probe variants. Measured (`docs/hero-isolated-render.json`):

| field | result |
| --- | --- |
| headline prop | **present** ("TEST SHIRT NAME"); built-in "Kestrel" **absent** |
| description prop | **present**; built-in "springy foam core" **absent** |
| price prop | **present** ("$49"); "$250"/"$240"/"$265" **absent** |
| eyebrow prop | **present** |
| variant name | **present** ("TEST SHIRT BLUE", uppercased by the component) |
| size labels | **S, M** present; 36/37/38/39/40 **absent** |

So the component honours its props: **the earlier (iii) classification was wrong.**

## Real cause (found, fixed)

`scripts/part5-render.py` selected product names with `kind == "shirts"` while the loop passes `"shirt"` →
the shirt page was fed **sneaker names with shirt image ids**. That is exactly the observed pattern (shirt
heading + Kestrel hero + shirt photos). Fixed to `kind in ("shirt", "shirts")`.

## Before / after (new screenshots in `evidence/part5-shots-r2/`)

| page | r1 photos | r2 photos |
| --- | --- | --- |
| sneaker | 0 shirt / 3 non-shirt | 0 shirt / 3 non-shirt |
| shirt | 3 shirt / 0 non-shirt | 3 shirt / 0 non-shirt |

| criterion (g) | r1 | r2 |
| --- | --- | --- |
| shirt | FAIL — Kestrel, Vapor Pace, KESTREL, 250 | **PASS** |
| sneaker | PASS | PASS |

Identity, diagnostics, silhouettes, `tsc` and `vite` results for r2 are in `docs/part5-results-r2.json`.

## Still unverified

- criterion (d) on both pages (stub data path);
- the shopper-facing result is now consistent, but visual quality is still the student's blind score;
- no `1.2.0` release is needed for this symptom; the runtime/release adapter divergence remains open.

**Model calls: none. Part 6 not started.**

---

# SEVENTH SESSION — Part 6 (narrow): can the local 7B produce the slot content? (2026-11-24)

**Local Ollama only (`qwen2.5-coder:7b`, pin 0.40.15). No OpenRouter, no external network, no spend.**
Model calls happened **only in Step 2**. Nothing pushed; `knowledge.mjs` still uncommitted.

## Scope statement (required)

This tests **only** whether the model can emit the content object the filler accepts (brand, headline, intro,
3 products with name/price/copy). It is **not** a test of the 7B building a website: templates, slots, assets,
JSX, build and rendering are code. Assets were chosen by `asset-search`, never by the model.

## Per-run table (6 runs, seeds 1-3, written once)

| run | label | attempts | tokens | seconds | identity | tsc/vite | shirt / non-shirt | diagnostics | (g) | shots |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| shirt-seed1 | **ACCEPTED** | 1 | 158 | 20.7 | True | 0/0 | 3 / 0 | 0 | PASS | 2 |
| shirt-seed2 | **ACCEPTED** | 1 | 158 | 13.2 | True | 0/0 | 3 / 0 | 0 | PASS | 2 |
| shirt-seed3 | **ACCEPTED** | 1 | 158 | 13.3 | True | 0/0 | 3 / 0 | 0 | PASS | 2 |
| sneaker-seed1 | **ACCEPTED** | 1 | 144 | 13.5 | True | 0/0 | 0 / 3 | 0 | PASS | 2 |
| sneaker-seed2 | **ACCEPTED** | 1 | 144 | 12.2 | True | 0/0 | 0 / 3 | 0 | PASS | 2 |
| sneaker-seed3 | **ACCEPTED** | 1 | 144 | 12.1 | True | 0/0 | 0 / 3 | 0 | PASS | 2 |

All six were **ACCEPTED on attempt 1** — no repair attempt was needed, so the two-attempt policy was never
exercised. Runs are stored under `evidence/part6-runs/<request>-seed<N>/` (prompt, response, validation,
run.json) and were not overwritten.

## What the model wrote versus what code produced

For `shirt-seed1` the model's accepted fields that reached the page:

- brand: Shirt Haven
- headline: Elevate Your Style
- intro: Discover unique, handcrafted shirts that add a touch of elegance to your wardrobe.
- product 1: Elegance Silk — 49.0 — Soft, luxurious silk for a touch of sophistication.
- product 2: Urban Canvas — 39.0 — Stylish, durable canvas for everyday wear.
- product 3: Vintage Flannel — 29.0 — Timeless flannel for a classic look.

Produced by **code**, not the model: the domain/eyebrow/note/story/heading mapping into the slot content
object, the asset ids (`shirts-01…03` by `asset-search`), the props handed to the hero, the template files,
the build and every screenshot. The model wrote **text fields only** — about 160 output tokens per run.

## Screenshots for blind scoring

12 files under `evidence/part6-shots/`, named by a hash of the run id so neither the request nor the brand is
visible. The mapping is `evidence/part6-shots/MAPPING.json`; **open it only after scoring**. I did not score
visual quality.

## What is verified / unverified

Verified: all six content objects were schema-valid first time; each accepted run filled, typechecked
(`tsc` 0), built (`vite` 0), and rendered with **identity TRUE**, **0 diagnostics**, **0 silhouettes**, and
criterion **(g) PASS**; photo categories were correct per request (shirt 3/0, sneaker 0/3).
Unverified: criterion (d) — still not measured (stub data path); whether the content would be judged *good*
by a person (that is the blind scoring); and nothing here speaks to the 7B writing JSX.

Exploratory, n = 3 per request, single condition, no tuning afterwards, no inferential claims.

