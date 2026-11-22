# M1 — First complete website integration milestone (report)

**Outcome: functional success, visual failure.** The controller + Qwen2.5-Coder 7B architecture
produced a real, working, MySQL-backed restaurant website that compiles on the first compiling
attempt and passes all 24 browser checks — but it is **not** a professionally finished design. The
shortcomings are specific, reproducible and partly traceable to the controller contract (see §7).

Six pre-registered arms were run before this result; all evidence is preserved.

## 1. Deliverable

| item | value |
|---|---|
| project | `foundation/web` (the existing Vite + React 19 app) |
| route | `/restaurant` (full-bleed layout, linked from the app header) |
| model-authored file | `foundation/web/src/components/generated/RestaurantGenerated.tsx` |
| controller files | `foundation/web/src/lib/restaurant.ts`, `src/App.tsx` (route + link) |
| harness | `foundation/api/scripts/scaffold-m1.mjs`, `gate-m1.mjs`, `gate-m1c.mjs`, `scripts/verify_site.py` |
| pre-registrations | `experiments/m1-website/PRE_REGISTRATION*.md` (+ `.sha256`) |
| evidence | `evidence/m1-website/{m1-site,m1b-site,m1c-site,m1d-site,m1e-site,m1f-site}` |

## 2. Model and configuration (frozen)

`qwen2.5-coder:7b`, digest `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`,
Ollama `/api/generate`, `raw: true` ChatML. Attempt 1: `temperature 0, seed 1`. Repairs from M1c on:
`temperature 0.4, seed 1+call` (see §5.2). `num_ctx 6144`, `num_predict 4096`,
`stop ["<|im_end|>"]`, ≤2 repairs.

## 3. What the controller owned vs. what Qwen authored

**Controller (never model-authored):** the shell and all imports; the typed data hook
`useRestaurantSite()` (live `/api/products` through `src/lib/api.ts` and the verified adapters);
routing and the header link; the **structural mounts** `ctaElement` (MagneticButton),
`menuElement` (SushiConveyorMenu + loading/error/empty branches) and `detailElement` (ProductDetail);
the five labelled sections (NAV, HERO, MENU, STORY, FOOTER); preflight, static design checks, tsc,
the production build and all browser evaluation.

**Qwen (real TSX, five labelled blocks):** the navigation markup and identity text, the hero headline
and supporting copy, the menu section framing, the story cards, and the footer — plus all Tailwind
styling choices within the allowed tokens/components.

**Component binding (controller-selected, required, structural):** SushiConveyorMenu (interactive
menu, live dishes), ProductDetail (dish panel + order action), MagneticButton (animated hero CTA).
Dish Orbit Carousel and Web Shot Button were deliberately omitted to avoid duplicating the menu.

## 4. Functionality results (M1f attempt-02, re-verified)

`tsc --noEmit` clean, `vite build` clean, then 24/24 browser checks — **15/15 requirements, 0 unmet,
no console errors, no page exceptions, no failed images, no overflow at 375/768/1280**:

navigation (`/` → header link → `/restaurant`), hero headline + copy, hero contrast 12.02, nav
contrast ≥17, animated magnetic CTA, menu plates equal the six `/api/products` rows (MySQL), dish
dialog, ProductDetail opens with the chosen dish and dismisses, `#story` + footer, no unnamed
buttons, three widths without overflow, mobile nav toggle reveals links at 375px, loading skeletons,
error alert + working Retry, empty-catalogue message, reduced-motion disables the magnetic CTA.

**MySQL:** the menu is `api.products()` → `toConveyorDishes()`; the verifier independently fetches
`/api/products` and asserts the plate names equal the DB rows. `databaseVerified: true`.
**Mutation scope:** "Add to order" is explicitly presentation-only (a local counter + toast); no
orders table exists and none was added — documented in `src/lib/restaurant.ts`, not presented as
backend functionality.

**Screenshots:** `evidence/m1-website/m1f-site/attempt-02/site-{375,768,1280}.png` (plus
`m1f-site/final-check/`).

## 5. The six arms (all preserved)

| arm | change | first attempt | final | outcome |
|---|---|---|---|---|
| m1a | prose contract, single body | type error (`site.name`, undeclared state) | identical output on repair | **fail** |
| m1b | + `site.name`, `site.menuOpen`/`toggleMenu`; `useState` removed | dropped the hero, `<Button>` for the CTA | 3 byte-identical outputs | **fail** |
| m1c | structural mounts + 5 slots; repairs temp 0.4 | structural check rejected a harmless `<nav>` | — | **invalid (harness)** |
| m1d | same, checker fixed | model emitted its own wrapper tags | tsc + build + 12/12 checks passed | functional pass, visual fail |
| m1e | + design rules (tokens only, no `h-screen`/`bg-cover`, mobile panel, footer list) + static checks + 2 browser checks | structural problems | **13/14** (nav brand invisible) | close |
| m1f | + legibility rule (no `text-primary-foreground` off `bg-primary`; brand not `<h1>`) + nav/hero contrast checks | structural + legibility problems | **15/15 accepted** | **functional accept** |

### 5.1 Generation calls and repairs

| arm | calls | repairs | output tokens | accepted |
|---|---|---|---|---|
| m1a | 2 | 1 | 1630 | no |
| m1b | 3 | 2 | 2076 | no |
| m1c (invalid) | 3 | 2 | 2086 | n/a |
| m1d | 3 | 2 | ~2100 | no (harness fixed) |
| m1e | 3 | 2 | 2058 | no |
| **m1f** | **2** | **1** | **~1350** | **yes** |

Two model limitations were isolated with evidence:
1. **Required components are not bound by prose.** M1/M1b named `<MagneticButton>` explicitly; the
   model still used a plain `<Button>` (M1b) or invented bindings (M1a). Only the structural mount
   (controller-rendered `ctaElement`) made the binding reliable.
2. **`temperature 0` makes repairs byte-identical.** M1 and M1b produced identical completions on
   every call despite different repair feedback (identical sha256 per arm). Switching repairs to
   `temperature 0.4` (M1c onward) produced genuinely different attempts and is what allowed M1f to
   converge on its second attempt.

### 5.2 Harness defects found and fixed (recorded, not hidden)

- `structuralViolations` rejected a valid `<nav>` inside the controller's `<header>` → invalidated
  `m1c-site` (`INVALID.json`); fixed to forbid only the controller's own wrapper tag per slot.
- `verify_site.py` crashed twice: a route handler raced with `unroute` (lost the M1d report) and
  `--single-process` cannot open extra pages. Both fixed; M1d attempt-02 was re-measured from the
  preserved build **with no new model call**.
- The hero-contrast probe first mis-parsed `oklch()` (canvas `fillStyle` cannot normalise it) → false
  pass. Replaced with an OKLCH→sRGB conversion in Python; calibration against the M1d page then
  correctly reported contrast 1.03.

## 6. Visual assessment (the actual result)

Judged from the full-page screenshots with a vision read (and corroborated by DOM probes), M1f
attempt-02 is **still an unfinished developer demo**:

1. **No desktop navigation.** The model rendered links only inside `{site.menuOpen && …}` with
   `md:hidden`; at ≥768px the header is just the brand text. (The contract required a *mobile*
   panel but never a desktop link row — a contract gap, §7.)
2. **The hero CTA blends into the hero.** The model used `bg-primary` for the hero band while the
   controller's `ctaElement` is itself `bg-primary` → near-zero contrast between the button and its
   background. (Joint model/contract cause.)
3. **Content is flush to the screen edge.** Every section uses Tailwind v4's `container`, which in v4
   neither centres nor pads; the footer's last link is clipped at the right edge.
4. **Large empty areas; no imagery.** Flat colour bands, `py-16` sections, and a small green/yellow
   price legend floating far from the dish image (the sushi block's wide-layout legend at
   `text-[11px]`).
5. **Thin composition.** Two story cards of one sentence each; no hours/location/contact/legal
   content; no logo or mark.

What *is* right: coherent token palette, correct section order, legible hero (contrast 12.02), the
animated CTA, the live MySQL menu with three real states, and the menu → dish → detail interaction.

## 7. Requirement coverage and remaining limitation

Covered: identity, navigation (routing + in-page anchors + mobile panel), hero with headline and
supporting copy, animated CTA, interactive MySQL menu, product detail, supporting section, footer,
responsive behaviour without overflow, loading/error/empty states, reduced motion, real data,
persistence scope documented.

Not covered: a professional visual finish. **The precise remaining limitation is a split one:**

- **Contract/architecture (controller, fixable now):** the contract never required a desktop nav row;
  it permitted `bg-primary` for the hero while the controller supplied a `bg-primary` CTA (guaranteed
  collision); it never provided a centred, padded container utility or required `mx-auto px-4`; and
  rule 2 banned background-image utilities, which removed any hero imagery. These are single-sentence
  contract/utility fixes, not model changes.
- **Model (Qwen2.5-Coder 7B):** it satisfies a precise functional spec but does not spontaneously
  produce visual hierarchy, spacing rhythm or composition polish; its default idiom is
  `container` + `py-16` + a single heading, with no imagery.

Not claimed: this one milestone is not evidence of general improvement; a matched baseline under the
same evaluator is the next step.

## 8. Provenance of the final page

| role | path |
|---|---|
| immutable foundation | `foundation/web/src/components/ui/**` (55 files, hash-checked), tokens, `App.tsx` |
| canonical components | `sushi-conveyor`, `product-detail`, `magnetic-button` (registry releases 1.0.0) |
| controller-generated | `src/lib/restaurant.ts`, `APP.tsx` route/link, scaffold shell + mounts, `verify_site.py` |
| Qwen-generated TSX | `src/components/generated/RestaurantGenerated.tsx` — five labelled section blocks (attempt-02) |
| repairs | attempt-02; the feedback was the M1f static checks + the browser diagnostics |
| raw prompts/responses | `evidence/m1-website/m1f-site/attempt-0{1,2}/{prompt.txt,response.json,slots.json,assembled.tsx}` |

No part of the page was hand-authored by a stronger model; the hero and page composition are the
model's own output inside the controller's shell. The one controller-authored page fragment is the
**placeholder** used before inference and after any failed run (clearly marked, never presented as
model output).
