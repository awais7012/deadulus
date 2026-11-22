# Root cause — why the generated product site fails visually

Subject: the run at commit `4922519` (`…pipeline-generate-build-a-premium-sneaker-product-website-2026-11-22T21-42-40-278Z`).

**Verdicts, kept separate** (`evidence/visual-review/visual-acceptance.json`):
functional **PASSED 16/16** · source fidelity (component vs release) **PASSED** · **visual acceptance FAILED 7/35**.

A zero-pixel component bounding-box delta is not visual equivalence: my fidelity check compares the
hero's *own* boxes, so a correctly sized hero inside an unstyled page still scores 0 px. Everything below
was introduced *around* the component, not inside it.

## The three renders

| render | asset | measurement |
| --- | --- | --- |
| A — supplied 21st.dev source (untouched, sample content) | `evidence/visual-review/original-supplied-source-1280.png` | identical to B: 4/4 checks, 0 differences, same 27 893-char stylesheet |
| B — verified canonical (fixture content) | `evidence/visual-review/canonical-fixture-1280.png` | hero 1 280×900 = **87 %** of its page; page h 1 029 |
| C — Qwen-generated website | `evidence/visual-review/generated-1280.png` | hero 1 280×900 = **45 %** of a 2 001 px page; hero starts at y=213 |

So A→B is faithful (the adaptation is sound). Every failure is B→C.

## Failures, with measurements

1. **Diagnostics leak into the customer UI (10 strings).** Measured on the live page: `block.sneaker`,
   `component source`, `express`, `mysql`, `inventory is unknown`, `not available in this source`,
   `pottery`, `scoped controller stylesheet`, `seed-footwear`, `test data`.
   *Root cause:* the controller page renders provenance, hashes, schema and evaluation notes inline. Trace
   data and customer copy were never separated.
2. **Imagery is a placeholder, and nothing reports it.** 7 silhouette references, **0 photographs**.
   *Root cause:* the adapter silently substitutes a neutral asset; no component declares *required*
   visual assets (kind, aspect ratio, transparency, count), so a missing asset degrades silently instead
   of being reported as degraded fidelity.
3. **Surrounding composition is unstyled default scaffolding.** body text 12 px, minimum 10.88 px, system
   sans only, five hard white blocks (53 / 1061 / 428 / 194 / 265 px) with no rhythm, hero washed to
   near-white (`oklab(0.9588 …)`) on a near-white body (`oklch(0.99 0.002 250)`).
   *Root cause:* the prompt's design section is a short list of *negative* constraints (“no raw palette
   classes”, “text-sm+”). There is no visual-composition contract the planner can reason about
   (typography relationships, colour relationships, section rhythm, spacing scale).
4. **Hierarchy inverts.** Page `h1` 36 px > product title 30.72 px, and it sits 213 px above the hero.
   *Root cause:* nothing tells the model that a full-viewport product hero *is* the page's visual anchor;
   the composition role says “page-section” but carries no visual precedence rule.
5. **The hero's configuration does not match its data.** “COLOUR” swatches are two *different products*
   (rows #7/#8), thumbnails are seven framings of one silhouette, and unknown inventory is handled by
   hiding the component's status line and relabelling its CTA with controller CSS.
   *Root cause:* last turn's row→colourway mapping is a data convention, not a visual contract; there is
   no typed description of which slots the component can accept, and suppression-by-CSS is a workaround
   rather than a supported configuration.
6. **The model fabricates and contradicts the page.** `available in`, `free shipping`, `order now` appear
   while the same footer says purchase is unavailable.
   *Root cause:* the content boundary is enforced by a regex over a handful of banned words; claims about
   availability, fulfilment and materials pass, and no stage reviews content against the data that exists.
7. **Qwen's plan never survives validation, so “planned by Qwen” is not true.** `validatePlan` requires
   `visual` (and every list field) to be `string[]`; the model returned `"visual": "modern, premium"`.
   The whole plan is discarded, the deterministic plan is used, and `sources` honestly says
   `deterministic`. There is **no repair loop for the plan stage** (unlike authoring).
   *Root cause:* a strict schema with no normalisation and no correction turn.
8. **The planner cannot reason about visual suitability.** It selects a footwear hero for any “product”
   request and never checks domain assumptions or assets, so nothing would stop the same component being
   mounted for headphones or a drink — exactly the fake generalisation the brief warns about.
   *Root cause:* capabilities are declared per component, but *visual requirements, asset needs, domain
   assumptions and composition compatibility* are not machine-readable inputs to retrieval.
9. **The gate was functional-only.** TypeScript, Playwright and the component-relative geometry check all
   pass while the page above fails every visual criterion.
   *Root cause:* no visual acceptance stage exists; promotion-equivalent reporting conflated “checks
   passed” with “good website”.

## Reusable fixes to implement (general, not sneaker-specific)

- **`registry/visual-composition.json` + `visual-contract.mjs`** — typed contract per component: role and
  layout requirements (fills viewport, must-not-be-wrapped in a constrained container), required assets
  (kind, aspect ratio, transparency, count, `degradedIfMissing`), typography and colour relationships,
  customization boundaries, responsive behaviour, interaction capabilities, domain assumptions and
  composition compatibility. Validated; consumed by retrieval/planning so a component that cannot be
  adapted safely is rejected or reported degraded instead of silently substituted.
- **Diagnostics separation** — customer pages render no trace/provenance/schema/evaluation text; the same
  data moves behind a development-only inspector.
- **Plan repair** — normalise list fields and re-prompt with the exact validation errors so a model plan
  can actually be accepted; only then can planning be attributed to Qwen.
- **Visual acceptance gate** — a separate scored stage (automated proxies for image quality, colour
  harmony, typography scale, hierarchy, section rhythm, responsive composition, content accuracy) that
  reports `visualAcceptance` independently and never lets a functional pass stand in for a visual one.
