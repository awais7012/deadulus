# M1e — required design rules + static design checks (frozen before inference)

M1d (same contract as M1c, after the harness fix) reached a **functionally complete** page: attempt-02
passed `tsc`, the production build and all 12 browser requirements. Visual inspection of the full-page
screenshots (vision read of `site-1280.png`) shows it is **not acceptable as a finished website**. The
defects are all model-authored and specific:

1. HERO used `bg-cover bg-center h-screen ... text-white` with **no background image supplied** →
   white headline on a plain background: invisible text, plus a full blank viewport.
2. The mobile nav toggle rendered **no panel** (`{site.menuOpen && …}` was never written) → a dead
   control at 375px.
3. Footer mapped the links into a single `<p>` → "MenuOur storyVisit" concatenated with no spacing.
4. Raw palette classes (`bg-white`, `text-gray-600`, `bg-gray-800`) instead of the theme tokens →
   incoherent with the design system and dark mode.

M1e adds an explicit, enforceable **design-rules block** to the same M1c contract and two new
deterministic checks. Nothing else changes.

## Frozen differences from M1c/M1d (exhaustive)

| # | change | reason |
|---|---|---|
| 1 | The contract gains six **required design rules**: theme tokens only (no raw palette), no `h-screen`/`bg-cover`/`bg-center`, hero `<h1>` ≥ `text-4xl` with contrast, the mobile panel must be rendered from `site.menuOpen`, footer links must be separate elements in a flex row with gap, minimum text sizes | the four M1d visual defects, stated as enforceable rules |
| 2 | `designViolations()` static check: rejects raw palette classes, `h-screen`, `bg-cover`, `bg-center`, and a NAV slot without `menuOpen`; runs before compiling and feeds the repair prompt | make the visual rules enforceable rather than hoped for |
| 3 | `verify_site.py` gains two requirements: **hero contrast ratio ≥ 3.0** (computed colour vs nearest opaque ancestor background) and **mobile nav toggle reveals links** at 375px | the objective checks could not see invisible text or a dead toggle; these two can |

Unchanged: user request, model (`qwen2.5-coder:7b`, digest `dae161e2…`), options (attempt 1
`temperature 0, seed 1`; repairs `temperature 0.4, seed 1+call`), `num_ctx 6144`, `num_predict 4096`,
the five labelled slots and structural mounts, ≤2 repairs, the provenance rules.

## Running it

```
cd foundation/api && node --env-file=../../.env scripts/gate-m1c.mjs --output m1e-site --port 4405
```

Evidence in `evidence/m1-website/m1e-site/`; report in `docs/M1-WEBSITE-REPORT.md`.
