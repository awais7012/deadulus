# M2 — visual quality and structured composition (report)

**Outcome: the four-fix intervention works deterministically (20/20 vs 18/20), but the visual bar
was not reached by either arm.** Both arms remain "unfinished demo" quality (blinded rubric 18/45 and
17/45 against a pre-registered 32/45 bar). The goal — a polished site a real user would confidently
show someone — is **not** met.

M1a–M1f artifacts are untouched; nothing was rewritten or rescored.

## 1. Arms (frozen before inference; `experiments/m2/PRE_REGISTRATION-M2.md`, sha `50253233…`)

| | M2-A | M2-B |
|---|---|---|
| contract | original M1f layout contract | M1f + the four fixes |
| layout container | Tailwind `container` (v4: no centring/padding) | required `container-shell` |
| navigation | as M1f (mobile panel required) | desktop row **and** mobile panel required |
| CTA | controller `MagneticButton` (primary) | same component, inverse pill (`bg-background text-foreground` + ring) on a required `bg-primary` hero band |
| imagery | prohibited | curated local `/media/*` allowed (provenance recorded) |
| everything else | identical: request, model/digest, `num_ctx 6144`, `num_predict 4096`, attempt 1 `temp 0/seed 1`, repairs `temp 0.4/seed 1+call`, ≤2 repairs, allowed file, evaluator, MySQL data | same |

## 2. Deterministic results (Chromium, same evaluator)

| | M2-A | M2-B |
|---|---|---|
| first attempt compiled | no (static: emitted its own `<header>/<section>/<footer>`) | no (static: emitted its own `<footer>`) |
| first **compiling** attempt | 03 | 02 |
| final build | passed | passed |
| output tokens / calls / repairs | 2,014 / 3 / 2 | 2,041 / 3 / 2 |
| requirement coverage | **18/20** | **20/20** |
| unmet | `containerGutters`, `desktopNav` | — |
| horizontal overflow | none at 375/768/1280 | none |
| console errors | none | none |
| images loaded | 6/6 (no hero image) | 7/7 (incl. curated hero image) |
| gutters (375/768/1280) | 0 / 0 / 0 px | 16 / 24 / 96 px |
| desktop links at 1280 | 0 | 3 |
| CTA vs surface contrast | 12.35 (hero happened to be light) | 12.35 (inverse pill on the primary band) |
| functional suite (navigation, CTA, reduced motion, Sushi Conveyor, Product Detail, MySQL, API failure, empty state, asset loading) | all pass | all pass |

Both arms pass the full M1 functional suite unchanged, so the intervention did not regress function.

**Measurements were re-taken deterministically from the preserved builds** (no new model calls) after
fixing a probe that had measured the hero's absolutely-positioned image instead of its text
(`evidence/m2/*/attempt-*/remeasure/`).

## 3. Blinded visual review

1280px and 375px full-page screenshots were copied to neutral names in a randomised order
(`evidence/m2/visual-review/`, mapping recorded in `MAPPING.txt`, revealed after scoring).
Rubric: 0–5 per dimension, pre-registered pass bar ≥ 32/45 with no dimension ≤ 2.

| dimension | img-1 → **M2-B** | img-2 → **M2-A** |
|---|---|---|
| 1 composition & hierarchy | 2 | 2 |
| 2 typography & readability | 3 | 3 |
| 3 spacing & alignment | 1 | 2 |
| 4 hero appearance & imagery | 2 | 2 |
| 5 desktop & mobile navigation | 2 | 0 |
| 6 colour harmony & CTA distinction | 3 | 3 |
| 7 section transitions | 1 | 2 |
| 8 responsive polish | 2 (3 at 375px) | 1 |
| 9 overall coherence | 2 | 2 |
| **total** | **18/45** | **17/45** |

**Both fail the pre-registered visual bar.** Reviewer verdicts: "unfinished developer demo /
stripped scaffold" for both.

Screenshots: `evidence/m2/visual-review/{img-1,img-2,mobile-1,mobile-2}.png`.

## 4. What the intervention actually changed

- **Deterministic wins (controller rules, not model judgement):** gutters 0 → 16/24/96 px and a real
  desktop link row (0 → 3). These account for the entire 18 → 20 requirement delta. They were
  produced by the `container-shell` utility and the desktop-nav requirement + static checks, i.e. by
  the controller, and should not be credited to the model.
- **Genuine model decisions:** the model *chose* to use the curated hero image
  (`<img src="/media/hero-dining.svg">`), which is why arm B loads 7 images instead of 6. It then
  obscured it with `bg-primary/70`, so the hero still reads as a dark band (hero appearance 2/5).
  The model also composed the story cards and footer, and wrote the copy.
- **Unchanged by the intervention:** the largest visual problems remain model-authored — huge dead
  whitespace between sections, filler copy ("Menu is a key part of our story"), an orphaned price
  legend (inherent to the wide layout of the Sushi Conveyor block), a text-only mobile affordance
  with no icon, and no section-to-section visual rhythm.

## 5. Exact failures / missing features (both arms)

No restaurant-grade imagery (the curated asset is abstract and, in B, largely covered by the
overlay); no menu item names/prices listing outside the carousel; filler card copy; no hours,
location, contact or legal content; no reservation flow; weak mobile nav affordance (plain text);
oversized vertical gaps; the hero in A is text-only; the footer in A is clipped at the right edge.

## 6. Provenance

| role | M2-A | M2-B |
|---|---|---|
| immutable foundation | `components/ui/**` (55 hash-checked), tokens, `App.tsx` | same + `styles.css` `container-shell` + `public/media/*` |
| canonical components | sushi-conveyor, product-detail, magnetic-button | same (CTA restyled via the block's `cn`/tailwind-merge) |
| controller-generated | `src/lib/restaurant.ts`, shell + structural mounts, `verify_site.py` | same + container utility, media assets, M2 static checks |
| **Qwen-authored TSX** | `RestaurantGenerated.tsx` (five labelled blocks, attempt-03) | same file (attempt-02) |
| controller-authored page fragment | the pre-inference placeholder (clearly marked; never presented as model output) | same |

## 7. Limitations of this result

A single matched pair is not statistical evidence. The two arms differ by one *combined* intervention,
so nothing here isolates the contribution of any single fix. The visual rubric was scored by one
reviewer (blinded to arm labels but not to the fact that two arms existed).

**Stop point: no M3, no registry expansion.** The evidence says the remaining gap is not a
mechanically fixable contract defect: it is the model's inability to produce layout rhythm, real
imagery treatment and non-filler copy, plus the repertoire's lack of a photographic/typographic
layer. Any next step should be a product decision, not another contract patch.
