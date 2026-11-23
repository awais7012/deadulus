# Corpus candidates → installability (this is where generation currently blocks)

Built `scripts/corpus-closure.mjs`, a multi-file **source-group resolver**: it walks a candidate's import
graph (relative + tsconfig alias + Next.js `@/*` default), classifies every file
(page / section / component / primitive / support / style / asset), collects external dependencies with
versions from the repo's `package.json`, lists referenced assets, records framework-specific imports that
block installation, and finds the repo's license file.

## Closures actually resolved

| entry | closure files | kinds | external deps | unpinned | assets | framework blockers |
| --- | --- | --- | --- | --- | --- | --- |
| `tailark/registry/bases/base/dusk/pages/landing/one/landing-page.tsx` | 1 (entry) + block dirs | page | ≥1 | 1 | 0 | none in the entry itself |
| `tailark/registry/bases/base/dusk/blocks/hero-section/one/hero-section.tsx` | 1 | section | 3 | 1 | 1 | **`next/image`, `next/link`** |
| `magic-ui/apps/www/components/sections/hero.tsx` | 1 | section | 3 | 3 | 0 | **`next/link`** |

The tailark landing page is a real **eight-section composition** — hero, features ×2, stats, pricing,
testimonials, CTA, footer — importing its blocks through `@/registry/bases/base/dusk/blocks/...`. That is
the complete-layout structure this task asks for, and it was found by retrieval, not by a hardcoded id.

## The concrete installation blocker (recorded, not worked around)

Every eligible library here is a **Next.js application**, not a Vite component set:

- `next/image`, `next/link`, `next/font`, `next-themes` appear inside the very blocks we want;
- tailark's dependency set is `next`, `motion`, `@base-ui/react`, seven `@radix-ui/*` packages,
  `class-variance-authority`, `clsx`, `dotted-map`, `lucide-react`, `tailwindcss@4` (postcss plugin).

So the source **cannot be copied into the frozen Vite foundation unchanged**. Installation requires a
per-file adaptation pass (`next/image`→`<img>` with the same aspect ratio, `next/link`→`<a>`,
`next-themes`→the foundation's token layer, block-local fonts→the foundation stack), plus a per-candidate
eligibility decision.

Per-candidate eligibility notes:
- tailark: license file is `LICENCE.md` (British spelling) — present in the clone; MIT per the catalog,
  needs the per-file check the brief requires before use.
- magic-ui: `LICENSE.md` present.
- corpus permission remains `RESEARCH_INDEX_ONLY`; nothing was installed or copied into `foundation/web`.

## Known resolver limitation (honest)

`@/registry/...` specifiers that point at a block *directory without an index file* are currently counted
as external packages rather than reported as unresolved local imports, which understates some closure
sizes (the tailark landing page shows “1 external, 1 unpinned” for this reason). Fix is a two-line change
(only treat a specifier as external when no alias key matches) — not done in this pass.

## Status

| step | status |
| --- | --- |
| Source-group resolver (1) | **DONE** — `scripts/corpus-closure.mjs`, evidence in `evidence/corpus/closures/` |
| Verified complete-layout candidates (2) | **DONE for discovery** — tailark landing/one + magic-ui marketing page, via retrieval |
| Per-candidate eligibility + closure (2) | **PARTIAL** — license present, deps and blockers enumerated; resolver alias bug noted |
| Knowledge package records (3) | **NOT STARTED** |
| Corpus tools wired into the live workflow (4) | **NOT STARTED** |
| Semantic retrieval (5) | **NOT STARTED** (BM25 only) |
| Landing-page generation run (6) + visual gate (8) | **NOT STARTED** — blocked on the per-file Next→Vite adaptation of the selected group |
| Supervisor demo (9) | **NOT STARTED** — no page, so no screenshots |

## Next executable step

Prefer **Vite-native or registry-manifest-declared** candidates (a shadcn `registry.json` item declares
its own `dependencies`/`registryDependencies` and is framework-agnostic), then perform one adaptation pass
for the selected group (Next→Vite primitives), instantiate into `generated-projects/`, and only then run
Qwen for content/adaptation with the closure guide as context. tailark remains the fallback with a
recorded, bounded adaptation cost.
