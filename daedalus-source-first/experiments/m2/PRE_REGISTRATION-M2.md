# M2 — visual quality and structured composition (frozen before inference)

A prospective matched comparison of **one combined intervention** (the four approved visual-contract
fixes) against the original M1 controller/layout contract. Frozen before any M2 inference. M1a–M1f
results, screenshots, generated TSX and reports are preserved and are **not** rewritten or rescored.

## Frozen request (identical to M1, verbatim)

> Build a premium, modern restaurant website with beautiful typography, responsive navigation, a
> visually impressive hero section, animated calls to action, an interactive food menu, detailed
> product information, and real products loaded from a database. The overall design should feel
> coherent, elegant and professionally finished on both desktop and mobile.

## Frozen configuration (identical in both arms)

| field | value |
|---|---|
| model / digest | `qwen2.5-coder:7b` / `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364` |
| runtime | Ollama `/api/generate`, `raw: true` ChatML, five labelled blocks |
| first attempt | `temperature 0`, `seed 1` |
| repairs | ≤2, `temperature 0.4`, `seed 1+call` |
| context / budget | `num_ctx 6144`, `num_predict 4096`, `stop ["<|im_end|>"]` |
| allowed file | `foundation/web/src/components/generated/RestaurantGenerated.tsx` only |
| components | same verified library; structurally mounted `ctaElement` / `menuElement` / `detailElement` |
| data | the same real Express + MySQL catalogue (`/api/products`) |
| evaluator | `scripts/verify_site.py` (identical for both arms) |

## Arms

- **M2-A** — original M1 controller + M1f layout contract (Tailwind `container`, primary CTA on a
  primary hero, imagery prohibited).
- **M2-B** — same controller architecture with the four fixes: (1) `container-shell` centred/padded
  layout container; (2) a required desktop link row **and** a separate mobile panel; (3) the
  controller's CTA restyled to an inverse pill that contrasts with a required `bg-primary` hero band;
  (4) curated local imagery allowed (`/media/hero-dining.svg`, `/media/texture-linen.svg`, provenance
  recorded) with external URLs and broken assets rejected.

M1f's accepted output is **not** reused; both arms are freshly generated.

## Evaluation (frozen)

Deterministic (per arm, in Chromium at 375/768/1280): the 15 M1 requirements plus 5 new ones —
`containerGutters` (no content flush to the edge), `desktopNav` (≥3 visible header links at 1280),
`ctaContrast` (CTA vs its surface ≥ 3.0), `typography` (h1 ≥ 32px, body ≥ 14px), `mediaLoaded`
(every referenced image loads). Existing functional requirements are not relaxed.

Static (pre-compile) checks, per arm: structural violations, raw-palette ban, legibility rules, and
for M2-B the container/desktop-nav/hero-band/media-existence rules.

### Visual rubric (frozen; scored 0–5 per dimension, blinded)

1. Page composition and visual hierarchy
2. Typography and readability
3. Spacing and alignment
4. Hero appearance and imagery
5. Desktop and mobile navigation
6. Colour harmony and CTA distinction
7. Section transitions
8. Responsive polish
9. Overall design coherence

**Pass bar (stated in advance):** ≥ 32/45 with no dimension scoring ≤ 2.

**Blinding procedure:** the 1280px and 375px full-page screenshots of both arms are copied to neutral
file names in a randomised order before viewing; the arm↔file mapping is recorded in the evidence
directory and revealed only after scoring. Visual scores are reported separately from the
deterministic checks, and a passing build / 100% functional coverage does **not** imply visual
acceptance.

## Reporting and stop rule

Both arms report: first-attempt and final build success, browser checks, requirement coverage, visual
scores and screenshots, images loaded, model-authored TSX, controller-authored code, reused component
source, model calls and repair attempts, and exact failures. Improvements caused by deterministic
controller rules are distinguished from genuine model layout decisions. A single matched pair is not
statistical evidence. **No M3; the component registry is not expanded.**
