# B renders — exact root cause, and what Qwen actually changed

## Root cause (not a dependency-tree problem)

The crash `Cannot read properties of null (reading 'useState')` came from **two React copies in one bundle**.

- Unminified stack: `at exports.useState (index-*.js:12544:33)` ← `at SessionProvider (index-*.js:41076:52)`.
- The bundle contained **two** annotate regions: `//#region node_modules/react/cjs/react.production.js` **and**
  `//#region ../ai-landing/node_modules/react/cjs/react.production.js` — i.e. a second React resolved from the
  **baseline project's** node_modules.
- Why: the `vite.config.ts` I wrote earlier used **absolute** alias replacements,
  `/…/generated-projects/ai-landing/src/corpus/tailark/registry/` (proof captured, lines 11–13). The B copy
  inherited them, so `@/registry/*`, `next/image` and `next/link` all resolved **into project A**: the corpus
  modules — and their React — were bundled from A while the app used B's React.
- `npm ci` (which added 266 packages) did **not** fix it, because the defect was configuration, not the tree;
  the incomplete clone was a second, separate problem that `npm ci` did fix.

**Fix:** portable aliases in both projects —
`{ find: /^@\/registry\//, replacement: fileURLToPath(new URL("./src/corpus/tailark/registry/", import.meta.url)) }`
plus the same form for `next/image`, `next/link` and `@/`. After the fix the bundle reports **0**
cross-project React regions and the page renders.

## B — rendered result (screenshots in this directory)

| check | result |
| --- | --- |
| sections | **9** (all eight Tailark sections) |
| headings | 1 × `h1` ("Astra Studio"), 6 × `h2`, 1 footer, 39 links |
| page height | 6 875 px (A: 6 935 px) — layout preserved |
| images | 1/1 load; no horizontal overflow at 375/768/1280 |
| console | 2 × 404 — the **pre-existing** baseline caveats (external Pexels video, `/api/session` with no API server). No Qwen-induced regression. |
| build | `tsc` 0 errors, `vite build` clean (bundle `index-DLoUjy52.js`) |

## What Qwen actually changed (17 replacements / 10 files)

Brand + hero headline → **“Astra Studio”**; hero sub → **“Develop AI with ease in a unified workspace.”**;
banner → **“Effortless AI development”**; CTA label → **“Try for Free”**; stats → **“30+ languages”**,
**“100+ workflows”**. Nav labels unchanged. No layout, token or structural decision: this is
**bounded content substitution, not autonomous visual design**.

## Content-accuracy failures (recorded separately, per instruction)

| model-authored string | problem |
| --- | --- |
| `30+ languages` | unverified capability claim (language support is not in the source or any evidence) |
| `100+ workflows` | unverified capability claim |
| `Try for Free` | implies a free tier / commercial offer with no supporting pricing evidence |

Also a quality regression: the source hero headline (“Customer universe, beautifully connected”, 72 px) was
replaced by the bare brand name, which weakens the hero’s value proposition.

## Preventing a repeat A→B failure (recipe additions)

1. **Never bake absolute paths into a project's `vite.config.ts` aliases** — always
   `fileURLToPath(new URL("./…", import.meta.url))`, so a copied project resolves its own files.
2. **Verify portability after copying**: `grep -c "<other-project-name>" <new-project>/vite.config.ts` must be 0,
   and the built bundle must contain exactly **one** `react.production.js` region.
3. **After copying a project, always run `npm ci` in the copy** (the APFS-cloned tree was missing 266 packages)
   and delete `node_modules/.vite` and `dist` before rebuilding.
4. Assert the invariant in the generator: a copied project RENDERS before any model edit is applied.
