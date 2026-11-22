# Independent product-page generation — result

Request: *“Build a premium sneaker product website with a large animated product hero, product colourway
selection, pricing, details and responsive layout.”*

One run, one model call, no repairs. **The pipeline independently retrieved and mounted the canonical
Sneaker Product Hero and preserved its appearance (0 px geometry delta).** One content-honesty defect in
the model's copy is recorded below and was **not** papered over.

Trace: `evidence/pipeline-traces/pipeline-generate-build-a-premium-sneaker-product-website-2026-11-22T21-42-40-278Z/`
(`timeline.html`, `events.jsonl`, `artifacts/*`).

| stage | result |
| --- | --- |
| plan | `appType: shop`, capabilities `["nav","product-hero","cta","footer"]`; the Qwen plan response was logged and **rejected by `validatePlan`** (its `visual` field was a string, not `string[]`) → deterministic plan used, labelled `sources: deterministic` |
| retrieval | `product-hero → block.sneaker-product-hero` **supported**; `cta → block.magnetic-button` supported; `nav`, `footer` **NO_MATCH** (all candidates and rejections in `artifacts/retrieval.json`) |
| mounts | `resolveMounts()` read the `mount` recipe from `registry/composition-roles.json` (role `page-section`, capability `product-hero`) → controller mount at `/generated-product`; no component id in the mount logic |
| packages | hero **1.1.0, 755 tokens** exposing all 18 props + 11 declarations (the example was omitted by the budget and recorded); magnetic-button 330 tokens |
| Qwen | **1 call, 356 output tokens**, prompt 5 912 chars, 0 repairs → typed `content` + `ProductStory` module (28 lines) |
| build | tsc clean, vite build clean |
| browser | **16/16** requirements |

## Verification (16/16)

Hero mounted exactly once · real footwear row (#7 name + `$250`) · colourway selection swaps to the real
second row's image · model-authored content rendered (story, heading, intro, details) · **inventory
unknown, never SOLD OUT** (component's derived stock line hidden, disabled CTA relabelled
“UNAVAILABLE” and asserted unclipped, purchase note present, page text contains no “Sold out”) · no
invented rating (`(0)`) · unsupported list complete · **source fidelity**: root size equal, title and
stage hero-relative deltas `[0,0,0,0]`, swatch count equal, override class applied · **component source
byte-identical to the active release** · no overflow at 375/768/1280 · reduced motion · loading,
error+Retry, empty · console clean · real `/api/products` request.

Screenshots: `generated-product-{375,768,1280}.png` in the attempt directory.

## Findings (disclosed, not hidden)

1. **Model copy over-claims** — `content.note` reads *“Available in select sizes and colourways. Order now
   and get free shipping!”*, contradicting the page's own purchase note. The static guard caught
   stock/rating words but not availability or fulfilment promises. Recorded in
   `artifacts/product-attempt-01/CONTENT-FINDINGS.md`; the artifact is preserved unchanged (the brief
   allows one run) and `productModuleProblems` was tightened so a future run rejects availability,
   shipping, “order now”, size mentions and the like.
2. **Controller CTA label clipped** — the first measurement passed but the screenshot showed
   “PURCHASE UNAV” (the component clips inside its own `min-width`/`overflow`). Label shortened to
   “UNAVAILABLE” and the verifier now asserts `scrollWidth <= clientWidth + 2`; re-measured against the
   same generated artifact with no new inference (`REMEASURE-CSS.md`).
3. **Assets** — the supplied demo's inline WebP colourway images were never delivered, so bundled
   neutral silhouettes are used; no pixel equivalence with the original photography is claimed.

## Preview

```bash
bash scripts/preview-dashboard.sh     # :4470
```

Generated page — <http://127.0.0.1:4470/generated-product> · component fixture —
<http://127.0.0.1:4470/sneaker?mode=fixture> · rejection demo — <http://127.0.0.1:4470/sneaker?product=1>

## Scope

One request, one generation, no multi-arm experiment, no model switch, no component imports beyond the
already-active release, 55 frozen primitives untouched, no push.
