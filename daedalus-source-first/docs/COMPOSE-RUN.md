# Source-informed composition runner — implementation and first real run

`scripts/compose-run.mjs` extends the existing Daedalus pieces (suitability wrapper → gate, corpus,
foundation) instead of adding a framework. One pass per run:

request → Qwen visitor tasks → gate-backed retrieval per section role (bounded) → real source excerpts on
disk → Qwen composition plan (per-candidate REUSE / ADAPT / NO_MATCH + file plan) → Qwen multi-file
authoring (`=== FILE: path ===` protocol) → deterministic assembly (path allowlist, controller-owned
`main.tsx` + router) → `tsc` + `vite build` → Playwright (routes, article open, filters, 3 widths) →
one bounded repair, from build errors **or** browser errors.

Conditions are switchable in the same runner (`--no-source`, `--no-knowledge`, `--repair/--no-repair`),
so the three-condition comparison uses one implementation and one evaluator.

## First development run (photography blog)

First attempt (`photography-blog-20261123T170011Z`): Qwen authored **9 files**, the build passed, but the
page threw `You cannot render a <Router> inside another <Router>` — the model added its own
`<BrowserRouter>` while the controller owns routing. Recorded as a controller/model boundary defect.

Second attempt (`photography-blog-r2-*`), after adding the explicit routing contract and a browser-error
repair stage:

- files: `App.tsx`, `pages/{HomePage,ArticlePage}.tsx`, `components/{Navigation,Hero,Cards,Filters,Footer}.tsx`,
  `data/articles.ts` — **all Qwen-authored**; the controller wrote only `main.tsx`.
- build: `tsc` + `vite build` pass.
- browser: **0 page errors, 0 console errors**; article navigation works (`/article/1`, h1 “Sample Article 1”,
  2 paragraphs); screenshots at 375 / 768 / 1280; no horizontal overflow.
- attribution: source candidates were used as **reference material** (transfer decisions recorded per
  candidate); no candidate was installed as a copied component, so no third-party code is claimed as reused.
