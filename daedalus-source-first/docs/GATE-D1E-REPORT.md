# Gate D.1e — exact contracts + fence-tolerant parsing (report)

**D1e-A (baseline): ACCEPTED — first-attempt build, hero + MySQL catalogue, 4/5 requirements.
D1e-B (source-first): FAILED.** Only the two approved fixes were applied. No D1f was created.

- Pre-registration (frozen before implementation): `experiments/gate-d1e/PRE_REGISTRATION.md`, sha256
  `1e4c3ade…` (commit `1223c7b`). Model `qwen2.5-coder:7b`, digest `dae161e2…`, temp 0 / seed 1.
- Deterministic harness tests ran **before inference**: `scaffold.test.mjs` **12/12** (incl. the D1d-B
  un-fenced-catalogue format and the exact-type contract strings).

## The two fixes (only changes vs D1d)

1. **Exact TypeScript contracts** — numeric `strength?: number` / `maxDistance?: number`, `status`
   literal `"ready"`, `error: string | null`, `imageUrl?: string | null`, exact Button/Badge/Alert
   literals.
2. **Fence-tolerant slot parsing** — a labelled block parses with or without fences.

## Results

| | D1e-A (baseline) | D1e-B (source-first) |
|---|---|---|
| First-attempt build | **passed** | failed (type error) |
| Final build | passed | failed (repair repeated) |
| Browser checks | **14/16** | not run (no build) |
| Requirement coverage | **4/5** | not measurable |
| Components used (1st attempt) | none | **MagneticButton** (not ProductCatalogue) |
| Model calls / tokens / repairs | 1 / 281 / 0 | 3 / 577 / 2 |

### D1e-A — accepted, real hero + catalogue

Rendered (visually confirmed): hero heading "Welcome to Our Restaurant", supporting copy, a working
CTA; a catalogue grid of the **six MySQL products** with categories/descriptions/prices; nav; no
overflow at 375/768/1280; API failure state renders. Gaps: **no animated CTA** (plain Button) and the
**empty state is missing** (not part of the 5 acceptance requirements, reported separately).

### D1e-B — fixed problems solved, then two new ones

- **Fix 1 worked:** attempt-01 used `<MagneticButton onClick={...}>` with **no string props** (the D1d
  `strength="medium"` error is gone).
- **Fix 2 worked:** all three attempts' labelled blocks parsed, including un-fenced ones.
- Remaining failures: attempt-01 referenced **`catalogue.emptyLabel`** (the model invented a field);
  the repair then annotated `(product: Product)` — and `Product` (a type the contract advertises) was
  **not imported into the generated file** → `TS2304 Cannot find name 'Product'`. So B failed on a
  model error plus a **type-scope gap** in the scaffold.

## Instrument fixes during the run (harness, preserved and attributed)

- The evaluator crashed creating a second browser context under `--single-process`; rewritten to a
  **single page/context**.
- The failure-state probe intentionally aborts the request (`net::ERR_FAILED`), which was wrongly
  counted as an uncaught error; console errors are now judged on the **normal phase**.
- D1e-A was **re-measured from its saved artifact** (no regeneration): `d1e-a/reeval2/report.json`.
  The original `summary.json` (accepted=false) is preserved; the corrected verdict is accepted.

## Provenance (separated)

- Controller-supplied: shell, routing, imports from the canonical manifest, data hook, slot wrappers.
- Qwen-authored: hero children and catalogue children.
- Reused components (D1e-B, first attempt): `MagneticButton` yes; `ProductCatalogue` no.

## Responsibility-boundary evaluation (requested stop)

Across D→D.1e the 7B reliably composes a **bounded, structured** page when the shell, literals and
types are exact, but it repeatedly fails on **cross-file type/import scope** (`Product`), **exact
literal recall** (`status==='success'`, `variant="primary"`), and **unproductive repairs**.

**Recommendation: shift more type/import/scope responsibility to the controller and narrow the model's
surface to content + layout.** Concretely:
- Import the domain **types** (`Product`) into the generated scope, and/or provide **pre-bound typed
  callbacks** so the model never writes type annotations for domain types.
- Keep the model responsible for: copy/hero text, catalogue presentation/layout, and event wiring via
  simple callbacks.
- The controller owns: shell, routing, imports/scope, exact types, and known patterns.

This experiment also shows the **structure + exact types** fix (D1e-A) was sufficient for a working
page; retrieval did **not** improve D1e-B here. That is a single paired comparison — no claim of
retrieval inferiority in general.

## Evidence

```
experiments/gate-d1e/PRE_REGISTRATION.md (+ .sha256)
evidence/gate-d1e/report.json
evidence/gate-d1e/d1e-a/{attempt-01,reeval,reeval2}/…   (reeval2 = corrected single-page evaluator)
evidence/gate-d1e/d1e-b/attempt-0{1,2,3}/…
foundation/api/scripts/{scaffold.mjs,gate-d1e.mjs}; scripts/verify_slots.py
```
