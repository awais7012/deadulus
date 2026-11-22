# M1d — M1c re-run after a harness defect (frozen before inference)

M1c (arm m1c) was **invalidated by a controller harness defect**, not by the model: the structural
checker rejected any `<nav>` inside the NAV slot and any `<footer>` inside the FOOTER slot. The
controller wraps NAV in `<header>` and FOOTER in `<footer>`; a `<nav>` nested in a `<header>` is
valid HTML and idiomatic. The run therefore never reached compilation, so its result says nothing
about the model. Evidence: `evidence/m1-website/m1c-site/INVALID.json`.

M1d is the same arm re-run after fixing the checker, following the D1b precedent for harness defects.

## Frozen differences from M1c (exhaustive)

| # | change | reason |
|---|---|---|
| 1 | `structuralViolations` forbids only the controller's own wrapper tag per slot (`<header>` in NAV, `<section>` in HERO/MENU/STORY, `<footer>` in FOOTER) plus `<main>` | the previous rule rejected valid HTML and invalidated M1c |

Nothing else changes: identical user request, model (`qwen2.5-coder:7b`, digest `dae161e2…`),
options (attempt 1 at `temperature 0, seed 1`; repairs at `temperature 0.4, seed 1+call`),
`num_ctx 6144`, `num_predict 4096`, the same five labelled slots, the same structural mounts
(`ctaElement`/`menuElement`/`detailElement`), the same 12-point acceptance and the same provenance
rules, ≤2 repairs.

## Salvaged evidence from M1c (recorded, not discarded)

- Repairs at temperature 0.4 produced **different** completions (attempt-01 `fbb818f3…` vs
  attempt-03 `121ac558…`), confirming the deterministic-repetition diagnosis and the fix.
- `{ctaElement}` and `{menuElement}` were placed correctly in every attempt.
- All five sections were authored.

## Running it

```
cd foundation/api && node --env-file=../../.env scripts/gate-m1c.mjs --output m1d-site --port 4404
```

Evidence in `evidence/m1-website/m1d-site/`; report in `docs/M1-WEBSITE-REPORT.md`.
