# Gate D.1d — structured page composition (report)

**Result: NEGATIVE on the frozen criterion (0/2 arms accepted).** Neither arm produced a buildable
page. The failure is preserved and diagnosed; the prompt and contract were **not** retuned after
seeing results, and no further arm was run.

- Pre-registration (frozen before inference): `experiments/gate-d1d/PRE_REGISTRATION.md`, sha256
  `b52a53f913f5a9443e1bbdd75609b9cb2093d82d5fb48481338ffb54708a8fcb` (commit `ef1ac9c`).
- Model `qwen2.5-coder:7b`, digest `dae161e2…`; temp 0, seed 1, num_ctx 6144, num_predict 3072.
- Intervention: two generic controller-owned page slots (`data-slot="hero"`, `data-slot="catalogue"`);
  Qwen authors the children of each as two labelled blocks.

## Harness history (preserved, attributed)

- The **first D1d-B execution crashed** on a harness defect (the repair-feedback string called
  `slots.hero.slice()` when extraction returned `null`). It is preserved as
  `evidence/gate-d1d/d1d-b-harness-crash/` with `INVALID.json`. The null guard was fixed and D1d-B was
  re-executed (deterministic, temperature 0 / seed 1); the corrected run is reported below.
- A metric bug (`/ProductCatalogue/` matched `useProductCatalogue`) was corrected to a word-boundary
  match; "used" is now computed from Qwen's authored slots, not the controller imports.

## Results

| Arm | First attempt | Repairs | Final | Calls / tokens |
|---|---|---|---|---|
| D1d-A | compile failure (type errors) | 2 | failed (repair repeated) | 3 / 1537 |
| D1d-B | compile failure (type errors) | 2 | failed (repair malformed) | 3 / 501 |

### D1d-A (baseline) — model ignored exact literals/types

Attempt-01 produced valid two-block JSX but with several errors against the declared bindings:

```
Button variant="primary"                        (invalid variant)
catalogue.error.message                          (error is string | null, not an Error)
catalogue.status === 'success'                   (status is "loading"|"ready"|"error")
src={product.imageUrl} type string|null|undefined vs string|undefined
```

Repairs did not resolve `status === 'success'`, and repeated output stopped the loop.

### D1d-B (source-first) — correct composition, blocked on numeric prop types

Attempt-01 **used both verified components correctly**:

```tsx
<MagneticButton onClick={...} disabled={false} className="cta-button"
  strength="medium" maxDistance="100px">Order Now</MagneticButton>
<ProductCatalogue items={catalogue.items} status={catalogue.status} error={catalogue.error}
  onAdd={...} onSelect={...} onRetry={catalogue.reload} emptyLabel="No products available." />
```

The only build errors were `strength` and `maxDistance` being **strings** (`"medium"`, `"100px"`)
where the component expects **numbers** (`TS2322`). The repair response (attempt-02) was **byte-identical
for the hero** (still `strength="medium"`) and emitted the CATALOGUE block **without its opening
fence**, so the strict parser returned `null` and the loop ended as "missing block".

**Qwen selected the verified components:** D1d-A — no / no; **D1d-B — ProductCatalogue yes,
MagneticButton yes** (first attempt).

## Requirement coverage

**Not measurable (not recorded):** neither arm built, so hero/catalogue/api behaviour could not be
rendered. Per the floor-effect rule, the headline is **builds (0/2)**, not per-feature rates. The
behavioural evaluator (`verify_slots.py`, motion-based CTA + reduced-motion + MySQL catalogue +
failure/empty states) is implemented and would have measured coverage had a page built.

## Provenance (separated)

- **Controller-supplied:** shell, routing, imports (from the canonical manifest), the data hook, and
  the two slot wrappers.
- **Qwen-authored composition:** the hero slot children and catalogue slot children.
- **Reused components:** D1d-B used `ProductCatalogue` + `MagneticButton`; D1d-A used neither.
- **Coding-agent intervention:** none (no hand-authored page, no stronger-model rewrite).

## Exact missing capability (diagnosis — no further prompt/agent/component added)

1. **Contract types for block props are incomplete (harness).** Fix B supplied exact *names* for the
   blocks but not *types*; `strength`/`maxDistance` are numbers, so the model's string literals failed.
   The contract must carry `strength?: number; maxDistance?: number` exactly as it already does for
   primitives.
2. **Two-block response parsing is brittle (harness).** A block without an opening fence should be
   tolerated (label + optional fence), and a byte-identical regeneration should be recognised as
   "the model did not fix it" earlier.
3. **The model still ignores declared literals/types** (D1d-A: `variant="primary"`, `status==='success'`,
   `error.message`, `imageUrl` type). Structure alone does not enforce semantic correctness.

## What this experiment does and does not show

- **Does:** explicit slots made D1d-B produce a genuine hero and select the verified `MagneticButton`
  and `ProductCatalogue` with correct names — the strongest composition signal so far.
- **Does not:** either arm build; therefore no claim of working output, no causal isolation between
  structure and retrieval, and no claim of retrieval superiority.

## Smallest next intervention (proposed, NOT run)

Carry **exact prop types** for the blocks in the contract (`strength`/`maxDistance` as numbers) and
make the slot parser fence-tolerant. That is the one change that would have compiled D1d-B's
attempt-01. It must be a **new pre-registered experiment** (`gate-d1e`) — not a re-run of `gate-d1d`.
Per the post-D1d instruction, we stop here and diagnose rather than add more prompts/agents/components.

## Evidence

```
experiments/gate-d1d/PRE_REGISTRATION.md (+ .sha256)
evidence/gate-d1d/report.json
evidence/gate-d1d/d1d-a/attempt-0{1,2,3}/{prompt.txt,response.json,slots.json,assembled.tsx,tsc.log,build.log,report.json?}
evidence/gate-d1d/d1d-b/attempt-0{1,2,3}/...           (corrected re-execution)
evidence/gate-d1d/d1d-b-harness-crash/INVALID.json + attempt-0{1,2,3}/  (preserved first run)
foundation/api/scripts/{scaffold.mjs,gate-d1d.mjs}
scripts/verify_slots.py
```
