# Daedalus Source-First

Source-first, knowledge-grounded React website generation: a verified, reusable engineering
environment where a local 7B model (Qwen2.5-Coder) **composes and customizes** full-stack React
websites from frozen primitives, a verified component registry and real backend APIs — instead of
regenerating foundational code.

This directory is the isolated home of the new architecture (branch `feature/daedalus-source-first`,
created from `feature/daedalus-2-architecture` @ `088979d`). Historical Daedalus work (D3–D6,
`source-aware`, `research`, `runner/serve_domain.py`) is preserved and untouched — verified by
SHA-256 in `docs/isolation-check.txt`.

## Decisions (locked)

- **Hybrid foundation** — reuse D6's proven Python infrastructure (controller, Qwen interface,
  repository graph, source validation, run tracking, browser eval, bounded repair); rebuild the
  frontend as React 19 + TypeScript/TSX + Vite + Tailwind + shadcn/ui (~55 immutable primitives);
  move persistence to **MySQL 8.4 InnoDB** as the single engine.
- **MySQL 8.4 only** — knowledge graph, registry metadata, experiment metadata and generated-app data
  all in MySQL, with per-app isolated databases and restricted credentials.
- **Isolation** — new dir + new branch; nothing historical is modified.

## Status

- **Gate A — repository audit: complete.** See `docs/GATE-A-AUDIT.md`.
- **Gate B — frozen foundation + MySQL backend + reference app: complete and verified.** See
  `docs/GATE-B-REPORT.md`. Run `bash scripts/gateB.sh`.
- **Gate C — advanced component registry + knowledge graph + dynamic data: complete and verified.**
  See `docs/GATE-C-REPORT.md`. Run `bash scripts/gateC.sh`.
- **Gate D — first Qwen TSX composition: run complete — negative result (0/2 arms built).** See
  `docs/GATE-D-REPORT.md`. Reproduce with `bash scripts/gateD.sh`.
- **Gate D.1 — constrained composition: run complete — negative on the frozen criterion (0/2 built),
  but D1-B composed the verified components correctly.** See `docs/GATE-D1-REPORT.md` and
  `experiments/gate-d1/PRE_REGISTRATION.md`. Reproduce with `bash scripts/gateD1.sh`.
- **Gate D.1b — interface fixed: D1b-B SUCCESS (build passed, browser 9/9, catalogue from MySQL;
  4/5 requirements, animated CTA missing); D1b-A INVALID (harness defect).** See
  `docs/GATE-D1B-REPORT.md` and `experiments/gate-d1b/PRE_REGISTRATION.md`.
- **Gate D.1c — fair comparison on corrected harness: both arms build and pass 9/9 first attempt,
  0 repairs; NEITHER used the verified blocks (retrieval did not change behavior); 4/5 requirements
  each (no hero/animated CTA).** Post hoc replay shows both D1b bodies were valid apart from the
  controller import. See `docs/GATE-D1C-REPORT.md` and `experiments/gate-d1c/PRE_REGISTRATION.md`.
- **Gate D.1d — structured page composition (hero + catalogue slots): NEGATIVE (0/2 built).** D1d-B
  composed a real hero with `MagneticButton` and used `ProductCatalogue` with exact props, but failed
  on `strength`/`maxDistance` string-vs-number types; repairs were unproductive. D1d-A failed on
  model type errors. See `docs/GATE-D1D-REPORT.md`.
- **Gate D.1e — exact contracts + fence-tolerant parsing: D1e-A (baseline) ACCEPTED** (first-attempt
  build, hero + six-product MySQL catalogue, 4/5 requirements, no animated CTA); **D1e-B FAILED**
  (used `MagneticButton` correctly but hit a model `emptyLabel` error and a `Product` type-scope gap).
  See `docs/GATE-D1E-REPORT.md`.

## Layout

```
foundation/{web,api,db}      React/TS/Tailwind/shadcn web · Express+TS+MySQL api · mysql:8.4 db
registry/                    incoming/ originals/ ui/ blocks/ pages/ features/ themes/ manifests/
knowledge/                   ingestion/ concepts/ errors/ procedures/ design/ sources/ retrieval/
controller/                  requirements/ planner/ retrieval/ repository-graph/ composer/
                             generator/ validator/ evaluator/ diagnostics/ repair/ provenance/
tests/ experiments/ generated-projects/ evidence/ docs/ scripts/
```

## Research integrity

Lantern Kiln (D6) had Qwen author **only `site.json`**; all React/Express/SQLite source was
Daedalus-authored. It is evidence of *constrained-spec generation*, **not** of Qwen TSX composition.
The first TSX-composition test is Gate C/D, and it reports model-authored lines, reused code, static
validity, UI quality and functional behavior as five separate dimensions.
