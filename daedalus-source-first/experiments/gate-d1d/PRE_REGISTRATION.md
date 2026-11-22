# PRE-REGISTRATION — Gate D.1d: structured page composition

**Experiment ID: `gate-d1d`.** Frozen before any D1d inference. Base commit `111da04` (Gate D.1c).
All earlier runs — D (`ff20b3f`), D.1 (`be6245e`), D.1b (`c0c2fc6`), D.1c (`111da04`) — are preserved
unchanged and are never pooled with D1d.

## Objective

Does an explicit, generic **page-composition contract** (controller-owned shell with two required
slots) let Qwen 7B author a page that renders a real hero and a real MySQL-backed catalogue, and does
it also use the verified blocks when they are recommended?

## The only main intervention: two required page slots

The controller owns the shell, routing, imports, API contracts, data hooks and protected code. It
provides one page with two slots; Qwen authors **meaningful TSX for each slot** (not prewritten
functionality):

```tsx
export default function Generated() {
  const catalogue = useProductCatalogue();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 space-y-12">
      <section data-slot="hero" aria-label="Hero">
        {/* Qwen-authored hero children */}
      </section>
      <section data-slot="catalogue" aria-label="Catalogue">
        {/* Qwen-authored catalogue children */}
      </section>
    </main>
  );
}
```

The slots are **generic** (hero + catalogue apply to restaurant, e-commerce, SaaS, etc.). No
restaurant-specific hero is hardcoded. Qwen never writes imports, the `<main>`/`<section>` elements,
the export, or the route.

## Prompt (frozen; website request unchanged)

> Build a premium responsive restaurant website with a beautiful product menu, animated
> call-to-action, clean navigation, product descriptions and a working MySQL-backed catalogue API.

Controller contract (both arms; D1d-B adds the "recommended implementations" lines):

```
Return exactly two fenced tsx blocks, in this order, each preceded by its label:
HERO:
```tsx
...children for the existing <section data-slot="hero">: an <h1> heading, a short paragraph, and a call-to-action...
```
CATALOGUE:
```tsx
...children for the existing <section data-slot="catalogue">: render catalogue.items with loading, error and empty handling...
```
Do not output <main> or <section> elements, placeholder tags, imports, exports, or text outside the blocks.

Bindings: catalogue {items,status,error,reload}; Product {id,name,description,category,price,currency,imageUrl}; toast(message)
Exact prop contracts: Card/CardContent/CardDescription/CardFooter/CardHeader/CardTitle (divs; no count);
Button variant default|destructive|outline|secondary|ghost|link, size default|sm|lg|icon (no color/contained);
Badge variant default|secondary|destructive|outline; Input (an <input>, no variant);
Skeleton (a div, className only); Alert variant default|destructive + AlertTitle/AlertDescription (no severity); Link to.
```

**D1d-B additionally (recommendation only — not inserted into Qwen's output):**

```
Recommended implementations:
- Catalogue slot: <ProductCatalogue items={catalogue.items} status={catalogue.status} error={catalogue.error}
  onAdd={(p)=>…} onSelect={(p)=>…} onRetry={catalogue.reload} emptyLabel="…" />
  (props exactly: items,status,error,onAdd,onSelect,onRetry,emptyLabel)
- Hero call-to-action: <MagneticButton onClick={…}>…</MagneticButton>
  (props: children,onClick,disabled,className,strength,maxDistance; it animates toward the pointer and
   respects prefers-reduced-motion)
```

## Arms (frozen)

- **D1d-A** — structured baseline: slots + verified primitives + typed API; no advanced-component
  retrieval/recommendation.
- **D1d-B** — structured source-first: identical slots/contracts, with `ProductCatalogue` and
  `MagneticButton` **recommended** (as above).

Deterministic import assembly and preflight (from `scaffold.mjs`) apply to both. Qwen must not modify
frozen primitives.

## Model configuration (frozen)

`qwen2.5-coder:7b` digest `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`;
temperature 0, seed 1, num_ctx 6144, num_predict 3072, stop `["<|im_end|>"]`.

## Allowed model-authored sources (frozen)

`src/components/generated/Generated.tsx` — the two authored slot bodies only.

## Repair budget (frozen)

At most **two** evidence-driven repairs (≤3 model calls), first-attempt result recorded before any
repair, repeated-output detection, no silent JSX repair, no stronger-model rewrite.

## Evaluator (frozen) — behavior, not source

`scripts/verify_slots.py` through Chromium → Express → MySQL. Requirement coverage is behaviourally
verified; a slot name in source earns nothing:

1. **Hero** — inside `[data-slot="hero"]`: an `<h1>`/`<h2>` with ≥8 chars, a paragraph with ≥20 chars,
   and a CTA (button or link).
2. **Animated CTA** — the hero CTA's computed `transform` **changes on pointer movement**, and does
   **not** change under `prefers-reduced-motion`. A static `Button` does **not** count.
3. **Navigation** — ≥2 links (app shell).
4. **Product catalogue** — inside `[data-slot="catalogue"]`: the six MySQL product names are rendered.
5. **Catalogue API** — `GET /api/products` returns 2xx.
Plus: no console errors, no horizontal overflow at 375/768/1280, screenshots, image-request failures
captured, and **loading / API-failure / empty** states exercised.

**Acceptance:** build passes AND renders AND hero requirement AND catalogue requirement AND catalogue
API AND no console errors.

## D1c image defect — diagnosis carried in (does not change frozen components)

D1c-B rendered broken images because the model authored a **relative** fallback (`placeholder.jpg`)
while the seed `image_url` is `null`; D1c-A used an external `via.placeholder.com` URL. Cause:
model-authored image URLs plus unavailable/absent assets — **not** invalid seed data and **not** an
adapter error (the adapter yields `imageUrl: null` correctly). D1d records image-request failures and
does not patch generated output. A reusable asset-handling capability is proposed, not implemented here.

## Reported metrics (frozen)

First-attempt build · final build · browser checks · requirement coverage (behavioural) · verified
advanced components **actually used** (source-level) · real API/MySQL functionality · responsive &
visual quality · source provenance (controller-supplied vs reused component vs Qwen composition vs
Qwen integration) · Qwen calls & output tokens · repair attempts. Improvement source is attributed
explicitly (structure vs retrieval vs combination) without causal over-claim.

## Failure attribution

A harness defect (scaffold/imports/evaluator) is labelled as such and is never read as evidence about
the model; such a run is invalid and is not regenerated under `gate-d1d`.

## Non-goals

No component-library expansion, no MySQL change, no knowledge-graph rewrite, no new agents, no change
to frozen primitives/APIs/requirements/backend.
