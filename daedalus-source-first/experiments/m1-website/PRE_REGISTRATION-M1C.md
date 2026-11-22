# M1c — structural component binding + non-deterministic repairs (frozen before inference)

Two pre-registered runs failed for two distinct reasons, both diagnosed from evidence:

- **M1 (m1a)**: strong composition (nav, hero with `MagneticButton`, menu, story, footer) but two
  type errors — it invented `site.name` and referenced an undeclared `showMobileMenu` state — and its
  repair output was byte-identical, so it never compiled.
- **M1b (m1b)**: the controller-surface fix worked (`site.name`, `site.menuOpen`/`site.toggleMenu`
  used correctly, no invented fields) but the model **dropped the hero entirely** and used a plain
  `<Button>` instead of the required `<MagneticButton>`; all three completions were byte-identical.

Diagnosis: (1) asking for a required component *by name in prose* does not bind it; (2) at
`temperature 0` this model returns byte-identical completions, so compiler/browser feedback cannot
drive a repair.

M1c changes exactly two things, both already sanctioned by the programme (D.1d/D.1e used structural
slots; directive #4 lets the controller supply bindings deterministically):

| # | change | reason |
|---|---|---|
| 1 | **Structural binding**: the controller mounts `ctaElement` (`MagneticButton`), `menuElement` (`SushiConveyorMenu` + loading/error/empty branches) and `detailElement` (`ProductDetail`) itself; the shell provides five labelled sections (NAV, HERO, MENU, STORY, FOOTER) and the model authors the JSX children of each, placing `{ctaElement}` and `{menuElement}` | M1/M1b show the model will not reliably bind a required component from prose |
| 2 | **Repair sampling**: attempt 1 stays `temperature 0, seed 1`; repairs use `temperature 0.4, seed 1+call` | temperature 0 made every repair byte-identical |

Unchanged: the user request, `qwen2.5-coder:7b` (digest `dae161e2…`), `num_ctx 6144`, `num_predict 4096`,
the three required components, the 12-point acceptance criteria, ≤2 repairs, and the provenance rules.

The model still authors meaningful page-level TSX: the navigation (identity, links, mobile toggle),
the hero headline and copy, the menu section's framing, the supporting story section and the footer.

## Pre-inference harness check

The controller shell (imports + the three mounted elements + five labelled sections) must typecheck
on its own with placeholder slot content before any inference. Recorded as `harness-check.txt`.

## Running it

```
cd foundation/api && node --env-file=../../.env scripts/gate-m1c.mjs --output m1c-site
```

Evidence in `evidence/m1-website/m1c-site/`; report in `docs/M1-WEBSITE-REPORT.md`.
