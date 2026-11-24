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

---

## CORRECTION — 2026-11-24 (supersedes the classification above; the earlier text is kept for the record)

An isolated render of `SneakerProductHero` with **explicit props** decides the question: `title:
"TEST SHIRT NAME"`, `description: "PROBE DESCRIPTION TEXT"`, `price: 49`, two variants named
`Test Shirt Blue` / `Test Shirt Red`, sizes `S`/`M` (probe: `tests/hero-isolated-render.py`, result:
`docs/hero-isolated-render.json`).

Measured fields:

- `headline_prop_present`: `True`
- `headline_builtin_present`: `False`
- `description_prop_present`: `True`
- `description_builtin_present`: `False`
- `price_prop_present`: `True`
- `price_builtin_present`: `False`
- `eyebrow_prop_present`: `True`
- `variant_names_present`: `[]`
- `variant_names_builtin`: `[]`
- `size_labels_prop_present`: `['S', 'M']`
- `size_labels_builtin_present`: `[]`

### Verdict

**The earlier (iii) classification is WRONG and is superseded.** With explicit props the component renders
`TEST SHIRT NAME`, `PROBE DESCRIPTION TEXT` and `$49` and does **not** render `Kestrel`, `Vapor Pace`,
`250`, `240` or `265`. The default parameters at `sneaker-product-hero.tsx:186-194` are therefore inert when
props are supplied — exactly as the task's reasoning predicted.

The Kestrel text on the Part 5 shirt page must come from the **page/data path**, not from the component.
Corrected classification: **(iv) something else**, and the first suspect is the Part 5 harness: if the stub
server's row list was the sneaker set for the shirt page, the page's heading (from the slot content module)
would still read "Everyday Oxford" while the adapter-bound hero copy would read the sneaker row. That matches
the observed page exactly (shirt heading + Kestrel hero) and also explains why the photos looked correct (the
same sneaker rows would give footwear photos — so the row set is the thing to capture, and this is **not yet
settled**). Next step, before any fix: capture the `/api/products` response body on the shirt page and log
the props the page passes to the hero. No code was changed in this session.
---

## CORRECTION 2 — the real root cause was MY harness, not the template (2026-11-24)

The isolated render (previous section) proved the component honours `title`, `description` and `price`. The
cause of the Part 5 leak was then found in the harness itself:
`scripts/part5-render.py` chose product **names** with `kind == "shirts"` while the loop passes `"shirt"`, so
the shirt page received the **sneaker names with shirt image ids**. One character, and it produced exactly
what looked like a template defect: a shirt heading (from the slot content module) over a Kestrel hero (from
the API rows).

Fixed deterministically (`kind in ("shirt", "shirts")`), re-rendered into a **new** folder
(`evidence/part5-shots-r2/`, old shots untouched), and re-measured.

| page | before (r1) | after (r2) |
| --- | --- | --- |
| sneaker | 0 shirt / 3 non-shirt | 0 shirt / 3 non-shirt |
| shirt | 3 shirt / 0 non-shirt | 3 shirt / 0 non-shirt |

| criterion (g) | before | after |
| --- | --- | --- |
| shirt page | FAIL — Kestrel, Vapor Pace, KESTREL, 250 | **PASS** |
| sneaker page | PASS | PASS |

The earlier diagnosis is superseded twice: **(iii) was wrong** (the defaults are inert), and the leak was
**(iv) a harness data-path defect**, not a template limit. No template file was edited, and no `1.2.0`
release is needed for this particular symptom.

