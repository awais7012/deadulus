# M1 — First complete website integration milestone (frozen pre-registration)

Frozen before any inference. The digest of this file is recorded by the driver and must match
`PRE_REGISTRATION.md.sha256` at run time.

## Research question

Can the existing source-first architecture (deterministic controller + Qwen2.5-Coder 7B) compose a
**beautiful, complete, functional website** from the verified component library — real TSX, real
navigation, real MySQL data — rather than a component laboratory?

## Frozen user request (verbatim, not retuned after results)

> Build a premium, modern restaurant website with beautiful typography, responsive navigation, a
> visually impressive hero section, animated calls to action, an interactive food menu, detailed
> product information, and real products loaded from a database. The overall design should feel
> coherent, elegant and professionally finished on both desktop and mobile.

## Model configuration (frozen)

| field | value |
|---|---|
| model | `qwen2.5-coder:7b` |
| digest | `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364` |
| runtime | Ollama, `/api/generate`, `raw: true` (explicit ChatML) |
| options | `temperature 0`, `seed 1`, `num_ctx 6144`, `num_predict 3072`, `stop ["<|im_end|>"]` |
| repairs | at most 2 (feedback = captured compiler/browser diagnostics), no prompt retuning |
| calls | 1 + repairs |

Do not change the model, options, prompt structure or arm after seeing results. A failed attempt is
preserved, not re-run under the same id.

## Responsibility split (frozen)

**Controller owns** (no model involvement): project scaffold, routing and navigation wiring, the
component imports/exports, module paths, the typed data hook and callbacks, the page shell, protected
file enforcement, TypeScript validation, the dev/prod server, and all evaluation tooling.

**Qwen owns** (must be real TSX): the page composition — restaurant identity/copy, hero, responsive
navigation markup, hero headline + supporting copy, section composition and hierarchy, menu section
wiring the required components through the provided typed bindings, supporting content sections and
the footer, and applied Tailwind theme classes within the allowed primitives.

## Component-binding intervention (frozen, controller-selected, required)

Merely listing components is not enough (Gate D). For this milestone the controller **requires** the
model's TSX to bind three verified components through exact typed interfaces:

| component | role | required binding |
|---|---|---|
| `SushiConveyorMenu` | interactive menu, live MySQL dishes | `<SushiConveyorMenu items={site.dishes} status-free; onAdd={(dish) => site.inspect(dish)} ... />` |
| `ProductDetail` | dish information + order interaction | `<ProductDetail item={site.detail} onDismiss={site.closeDetail} action={site.detailAction} />` |
| `MagneticButton` | hero animated call to action | `<MagneticButton onClick={site.goToMenu}>…</MagneticButton>` |

`Dish Orbit Carousel` is deliberately **not** required: the brief already has a menu; forcing both
would duplicate it. It may be omitted entirely. No other components are required.

A deterministic check fails the attempt if any required binding is absent, with the missing names
fed back as repair feedback.

## Deliverable and allowed file

Exactly one model-authored file: `src/components/generated/RestaurantGenerated.tsx`. The controller
writes the surrounding shell (imports + `export default function Generated()` + `<main>`), so the
model cannot invent imports or module paths.

## Evaluation criteria (frozen)

A run is **accepted** only if all hold:

1. **First-attempt integrity**: typescript (`tsc --noEmit`) and production `vite build` pass.
2. **Navigation**: `/` → header link → `/restaurant` renders the site (real routing).
3. **Hero**: an `<h1>` headline and a supporting paragraph render and do not overlap (readable).
4. **Animated CTA**: the MagneticButton transforms toward the pointer; under
   `prefers-reduced-motion: reduce` it does not.
5. **Real data**: the menu plates equal the six `/api/products` rows from MySQL (names match).
6. **Menu interaction**: the dish dialog opens from a plate.
7. **Product detail**: opening a dish shows the `ProductDetail` panel with that dish's name; dismiss
   works.
8. **States**: loading is shown while pending; on a 500 the page shows an error and a retry; on an
   empty catalogue it shows an empty message.
9. **Responsive**: 375 / 768 / 1280 full-page screenshots; no horizontal overflow at any width.
10. **Clean**: no uncaught page exceptions, no console errors, no failed required images.
11. **No dead required controls**: the required buttons perform their documented action.

Visual quality is assessed **separately** from compilation; a page that compiles but looks like an
unfinished demo is reported as a failure with specifics.

## Provenance rules (frozen)

Every file is labelled: (1) immutable foundation, (2) canonical reusable component, (3)
controller-generated, (4) Qwen-generated TSX, (5) repairs. Raw prompts and responses are preserved
verbatim. The controller must not hand-author the hero or the page composition and attribute it to
the model. If the model cannot produce the work, the failure evidence is retained and reported.

## Success definition

Accepted + visually coherent (hero hierarchy, consistent typography/palette, aligned sections,
professional finish at all three widths) + all functional checks green. One milestone is not
evidence of general improvement; a matched baseline comparison is a separate future step.
