# Gate D.1b — constrained composition with the interface fixed (report)

**Result: D1b-B SUCCESS (buildable, browser-rendered Qwen-authored page using the verified
catalogue); D1b-A INVALID (harness defect).** Gate D and D.1 results are untouched; `gate-d1b` is not
pooled with `gate-d1`.

- Pre-registration (frozen before implementation): `experiments/gate-d1b/PRE_REGISTRATION.md`, sha256
  `6e3a25582fe3bab5588f6189d508c33761d46eab0adadbf56bba18663a5bc1b9` (commit `9b97724`).
- Base commit `be6245e`; implementation commit recorded below.
- Model `qwen2.5-coder:7b`, digest `dae161e2…`; temp 0, seed 1, num_ctx 6144, num_predict 2048.

## The two interface changes (only changes vs D.1)

- **Fix A** — removed the `QWEN_BODY` marker entirely; the body is inserted directly inside `<main>`
  and the contract says "Return only the JSX children … do not output a main element, placeholder
  tags, imports, exports, Markdown fences or explanatory text."
- **Fix B** — exact prop contracts from the TypeScript source, with unsupported props named
  (`Button` variants/sizes and no `color`; `Badge` variants; `Card*` are divs with no `count`; `Input`
  is an `<input>` with no `variant`; `Skeleton` takes only `className`; `Alert variant="default|destructive"`
  with no `severity`).

## Results

| Arm | First-attempt build | Browser (corrected instrument) | Requirement coverage | Calls / tokens / repairs |
|---|---|---|---|---|
| **D1b-B** (retrieval) | **passed** | **9/9** | **4/5** | 2 / 304 / 1 |
| D1b-A (baseline) | failed — **INVALID** | not run | — | 2 / 566 / 1 |

### D1b-B — what Qwen authored

Qwen wrote the page **children** and composed the verified component correctly:

```tsx
{catalogue.status === "loading" ? (
  <Skeleton className="h-40 w-full" />
) : catalogue.status === "error" ? (
  <Alert variant="destructive"><AlertTitle>Error</AlertTitle><AlertDescription>{catalogue.error}</AlertDescription></Alert>
) : (
  <ProductCatalogue
    items={catalogue.items} status={catalogue.status} error={catalogue.error}
    onAdd={(product) => toast(`Added ${product.name} to cart`)}
    onSelect={(product) => toast(`Selected ${product.name}`)}
    onRetry={catalogue.reload} emptyLabel="No products available" />
)}
```

- Build passed first attempt (tsc + vite).
- Browser: 9/9 — renders, `GET /api/products` 2xx, shows the six MySQL products, navigation,
  a button, descriptions, no overflow at 375/768/1280. Visually confirmed (catalogue grid with
  badges, descriptions, prices, Add buttons).
- **Not produced:** the animated call-to-action and a restaurant hero/headline — `MagneticButton` was
  available but unused. Honest requirement coverage is **4/5**, not a complete restaurant site.

### D1b-A — invalid (harness defect, not the model)

The model's body was correct and consistent with the contract, but the prelude omitted
`CardDescription` while the contract advertised it → `TS2552 Cannot find name 'CardDescription'`.
Recorded in `evidence/gate-d1b/d1b-a/INVALID.json` and excluded; it was **not** regenerated under
`gate-d1b`.

## Instrument defects found and fixed (documented, not hidden)

1. `verify_generated.py` queried the `products` table before the server had migrated/seeded it → threw
   before writing a report.
2. A relative `--project` produced a relative `WEB_DIST`, so Express `res.sendFile` returned 500.

Both are harness defects. They were fixed and the **preserved** D1b-B artifact was re-measured with
**no new model call** (see `evidence/gate-d1b/d1b-b/RE-EVALUATION.md`). Per the fault-attribution rule,
neither defect is read as evidence about the model.

## Comparison with D.1 (interface changed → descriptive only)

| | D.1 (source-first) | D.1b (source-first) |
|---|---|---|
| Syntax of output | malformed JSX (`TS1xxx`) | valid JSX |
| Build | failed | **passed (attempt 1)** |
| Component use | hallucinated imports + MUI props | correct `ProductCatalogue` contract |
| Browser | not reached | **9/9** |
| Repairs | stopped on identical output | stopped on identical output |

The constraint plus the two interface fixes moved the source-first arm from "malformed and
hallucinating" to "builds and renders with the verified component". This is one prompt/model/seed;
it is not a generalisation claim.

## Reported separately

First-attempt build (B: pass) · final build (B: pass) · correct component usage (B: yes for the
catalogue; CTA unused) · browser rendering (B: 9/9) · functional workflows (B: catalogue browse; no
cart/CTA workflow) · MySQL data loading (B: 6 products) · requirement coverage (B: 4/5) · visual
quality (functional catalogue; no restaurant identity) · Qwen-authored contribution (the page
children; imports/wrapper/export/route are shared scaffolding) · model calls/tokens (B: 2 / 304).

## Compliance

Prompt, model, parameters, arms, evaluator and allowed path were frozen before implementation and not
retuned. `gate-d1b` was not re-run after seeing results. D1b-A was not regenerated. No hand-authored
page and no stronger-model rewrite.

## Proposed next: `gate-d1c` (new pre-registration, not run)

A **valid baseline**. Same frozen prompt/model/evaluator, with the scaffold defect fixed (prelude
imports every `Card` subcomponent the contract names) so D1c-A is a fair, comparable baseline to a
re-run D1c-B. This is a new experiment because the scaffold and instrument changed after results.
