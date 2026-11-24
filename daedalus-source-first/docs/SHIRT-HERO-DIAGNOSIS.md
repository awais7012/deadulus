# SHIRT HERO DIAGNOSIS — where the hero's text and price come from

Date 2026-11-24 · branch `feature/shirt-slot-test` · no model call, no network.
Subject: the Part 5 shirt page showed the shirt heading, shirt photos and shirt story, while the hero's own
text and price still read **KESTREL VAPOR PACE 3 / $250**.

## Finding: **(iii) — the hero reads a hard-coded sneaker product by design**

The template's own defaults, not the API row and not the slot content module, supply the hero's headline,
description and price:

| evidence | file:line |
| --- | --- |
| `title = "Kestrel Vapor Pace 3"` — a **default parameter** of the component | `registry/releases/block.sneaker-product-hero/1.1.0/canonical/sneaker-product-hero.tsx:186` |
| `description = "The Vapor Pace 3 pairs a springy foam core…"` — default | same file `:187` |
| default sizes with prices 240 / 250 / 265 — default | same file `:189-192` |
| `price = 250` — default | same file `:194` |
| the runtime copy carries the same defaults | `foundation/web/src/components/blocks/sneaker-product-hero/sneaker-product-hero.tsx:186-194` |

The adapter is **not** at fault: it passes the bound row's values for exactly those props —
`title: primary.name` at `foundation/web/src/components/blocks/sneaker-product-hero/adapter.ts:132` and
`price: primary.price` at `:136`. The API rows were correct too (the page's photos were `shirts-01/02/03`
and the page heading was the shirt heading).

So the rendered headline/price do not follow the props that were passed. The slot schema **declares**
`title` and `price` as prop slots, the adapter **supplies** them, and the template nevertheless renders its
built-in copy. That is a **limit of this template**, not a filler or adapter defect:

- the slot boundary ends at the component; the component's visible copy is bound to its built-in product;
- changing it would mean changing the template file — either to read `title`/`price`/`eyebrow`/
  `description` from props in the markup, or to make the built-in block a declared slot.

## What a template change would need (not done; forbidden here)

1. a new release (`block.sneaker-product-hero@1.2.0`, via `intake.py release/verify/review`) whose markup
   reads the hero copy from `title`, `description`, `price`, `eyebrow` and the active variant's `name`;
2. a golden-render test that fills two different products and asserts the visible hero copy differs;
3. then the slot schema's existing `title`/`price` prop slots become effective for the rendered page.

Until that release exists, a shirt page built on this template can be **structurally** correct (same
sections, same photos) but cannot honestly be presented as a shirt product hero.

## Note on the sneaker page

On the sneaker page the built-in defaults coincide with the intended content, which is why the mismatch
was invisible there. That coincidence is the reason the diagnosis needed the shirt page.
