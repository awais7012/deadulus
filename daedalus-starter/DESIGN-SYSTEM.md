# Daedalus 2.0 — design system

The design system is a **token layer plus three theme presets**. Components never choose a colour,
size or radius directly; they resolve a semantic token. That is what makes a theme a one-line change
and what stops a generated page from inventing a fourth shade of grey.

## Files

| file | role | zone |
|---|---|---|
| `src/styles/tokens.css` | primitives + semantic slots + structural scales | **protected** |
| `src/styles/themes.css` | the theme presets (`[data-theme]` overrides) | controlled |
| `src/styles/globals.css` | reset, base typography, component classes, utilities | controlled |

## Token layers

1. **Primitives** — a neutral ramp (`--n-0 … --n-950`), type scale (`--fs-2xs … --fs-4xl`), spacing
   (`--space-1 … --space-20`), radii, shadows, motion, container widths. Components must not use these.
2. **Semantic** — what components actually read:
   `--bg`, `--bg-elevated`, `--surface`, `--surface-2`, `--text`, `--text-muted`, `--text-inverse`,
   `--border`, `--border-strong`, `--primary`/`--primary-hover`/`--on-primary`,
   `--secondary`/`--on-secondary`, `--accent`/`--accent-soft`/`--on-accent`,
   `--destructive`/`--destructive-soft`/`--on-destructive`, `--success`, `--warning`, `--info`
   (each with a `-soft` companion), `--ring`, `--radius`.
3. **Structural** — `--header-h`, `--sidebar-w`, `--container-*`, breakpoints (640/900 px, consumed
   inside `globals.css`).

## Theme presets

Each preset is a **coherent identity**, not a recolour: the accent family, the neutral temperature and
(in the editorial case) the type family all change together.

| preset | `data-theme` | intent |
|---|---|---|
| Minimal neutral | `neutral` | quiet, high-contrast, product-agnostic; safe default for tools and dashboards |
| Modern SaaS | `saas` | indigo accent on cool greys; landing pages and product marketing |
| Editorial | `editorial` | warm paper, deep ink, serif display headings; portfolios and content |

Dark variants ship for all three (`[data-mode="dark"]`), and `color-scheme` is set so native controls
follow.

## Rules a generated app must follow

1. **Pick a theme, do not invent colours.** `data-theme` on `<html>` (or via the app's theme state).
2. **Semantic tokens only** in any custom CSS: `var(--surface)`, not `#fff`.
3. **Spacing on the scale**: `var(--space-4)`, not `13px`.
4. **Contrast**: text tokens are chosen so `--text` on `--bg` and `--on-primary` on `--primary` clear
   WCAG AA. A new colour pair must be checked, not assumed.
5. **One radius system**: use `var(--radius)`/`--radius-sm`; do not mix square and round.
6. **Motion is optional**: `--motion-fast/base` with `--ease-out`, and every animation is disabled
   under `prefers-reduced-motion` (already handled globally).

## Verification

- `tools/check_demos.py` builds the reference apps and asserts **no horizontal overflow at 375, 768 and
  1280 px** and **no console/page errors** — the two design-system failures that show up most often.
- `tools/verify_protection.py` fails if `src/styles/tokens.css` was modified outside a deliberate
  library change.
- Theme switching is exercised in the app shell, so every demo is rendered under its intended preset.

## Known limitations

- No automated **contrast audit** yet (the Stage-17 era `contrast_check.py` exists for the older
  harness and will be ported in Phase 6); contrast is currently guaranteed by construction and
  reviewed by eye.
- No visual-regression baseline yet: screenshots are captured by the demo checker but not compared.
  Part 9.3 of the brief asks for comparison; that lands with the Phase 6 visual pipeline.
- Tailwind was deliberately not adopted (see the audit, §8): the library is written against these
  tokens, and adding a utility layer would mean rewriting ~40 components for no measured gain.
