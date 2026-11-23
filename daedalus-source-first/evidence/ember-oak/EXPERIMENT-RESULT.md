# Ember & Oak cross-domain test — FAILED, with the exact limiting stages

No coffee website was produced. The failure is upstream of code generation, and instantiating the
planner's output would have produced precisely the outcome the brief calls a failure: a generic
docs/SaaS page carrying coffee text. Evidence below; nothing was faked.

## Stage 1 — retrieval: 10/10 capabilities MATCHed, semantically wrong

All ten capability queries returned candidates (no NO_MATCH), but the top hits are wrong for a coffee
shop (`evidence/ember-oak/retrieval.json`):

| capability | top candidate | why it is wrong |
| --- | --- | --- |
| complete landing page | `magic-ui/apps/www/app/(marketing)/page.tsx` (10.84) | SaaS marketing page |
| navigation / header | `kibo-ui/packages/patterns/navigation-menu/...` (7.53) | a docs *pattern*, not a site header |
| hero | `smooth-ui/apps/docs/app/(home)/page.tsx` (8.47) | the library's own documentation home |
| product cards / grid | `smooth-ui/.../landing/components-slideshow.tsx` (8.28) | a component **slideshow**, not product cards |
| image gallery | `magic-ui/.../showcase/page.tsx` (8.61) | SaaS showcase, not photography |
| story / editorial | `smooth-ui/.../components-slideshow.tsx` (8.28) | same slideshow, again |
| filters | `cult-ui/.../ai-elements/controls.tsx` (13.06), `fancy-components/.../pixelate-svg-filter.tsx` (9.38) | **AI-chat controls** and **image SVG filters**, not catalogue filters |
| newsletter | `smooth-ui/docs/app/(home)/page.tsx` (6.73) | unrelated |
| footer | `cult-ui/.../landing/footer.tsx` (11.84) | plausible |
| catalogue page | `shadcn-ui/apps/v4/app/(view)/preview/layout.tsx` (9.56) | an app-shell layout, not a product catalogue |

Our **own verified blocks do surface** when the query names commerce explicitly — `local-3-releases
product-detail.tsx` 8.51 for "add to cart product detail dialog", `ProductDetailModal.tsx` 5.91 — but
they are outranked on the broader capability queries, and the retriever hands the model path+score
only, with no domain or asset filtering.

## Stage 2 — planning: valid JSON, zero rejections, false justifications

`qwen2.5-coder:7b`, 144.9 s, 1234 output tokens, `done_reason: stop`, valid JSON
(`evidence/ember-oak/{prompt.txt,response.json,plan.json}`). It returned **REUSE for 8 capabilities and
ADAPT for 1, with 0 NO_MATCH**, chose the wrong-but-higher-scoring sources, and asserted suitability the
sources cannot support ("Closest match for a product card grid" for a slideshow; the smooth-ui docs home
was selected as hero, product grid, story *and* newsletter). Providers mixed: magic-ui, kibo-ui,
smooth-ui, cult-ui. Sample products, brand hexes and filter facets were produced as instructed.

## Stage 3 — composition and build: NOT executed (deliberate)

Instantiating that plan would mean copying four providers' documentation/marketing blocks into one page
and pasting coffee copy over them: a cross-provider SaaS mash-up, i.e. the stated failure mode. Building
it would also have consumed the remaining budget without producing evidence of generalization, so it was
stopped at the decision stage and the failure preserved.

## Exact limiting stages

1. **Corpus coverage.** The 11 eligible repositories are SaaS/docs/marketing component libraries; there
   is no specialty-coffee, photography-led or e-commerce collection. Only our own 4 commerce-ish blocks
   (product-catalogue, product-detail, sushi-conveyor, dish-orbit) are commerce-shaped, and they are
   indexed as 35 local records among 9 009.
2. **Retriever.** BM25 only — `corpus.py embed` was never run, so there is no semantic layer to prefer
   "product cards" over "component slideshow". No role/domain/asset hard filter is applied to the
   candidate list; scores are lexical.
3. **Planner.** It received `{provider, path, role, score}` per candidate and was asked to declare
   NO_MATCH, but nothing in that input lets it judge semantics, and nothing verifies its justifications.
   A 7B model therefore accepted everything and rationalised. No suitability gate exists between planning
   and composition.
4. **Missing capability:** "product cards with working filtering" and "coffee photography" have no
   source-backed origin; per the brief these should have been `NO_MATCH` + bounded custom React — the
   system cannot yet reach that decision.

## Evidence defects found in this run (self-reported)

- `evidence/ember-oak/response.json` is **truncated at 30 000 characters** by my own save cap, so it
  cannot be re-parsed whole; the plan summary covers the decisions visible before the cut. Fix: raise the
  cap and validate JSON at save time.

## Preserved

Tailark baseline (`generated-projects/ai-landing`), the Qwen-customized Astra run
(`generated-projects/ai-landing-qwen`) and its untouched model plan/edits remain intact; the Astra plan
was **not** reused. No new libraries collected, no frozen primitive touched, no push.

## Bounded next steps (no new architecture)

1. Run `corpus.py embed` for the top-N complete layouts and enable hybrid fusion, then re-run these ten
   queries and compare rankings.
2. Add semantic domain/asset metadata per indexed block and apply a **hard domain filter** before the
   model sees candidates (commerce vs docs vs dashboard).
3. Route commerce capabilities to the verified registry blocks first, and hand the planner short source
   descriptions + real exports instead of path+score, with a required justification citing an export.
4. Only then re-run this request; if coffee-specific parts still have no source, require explicit
   `NO_MATCH` + bounded custom React for exactly those parts.
