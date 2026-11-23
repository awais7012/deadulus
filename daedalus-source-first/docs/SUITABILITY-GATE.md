# Pre-planner suitability gate — integration wrapper

Wraps the handoff gate (`daedalus_build_now/tools/suitability_gate.py`) **without modifying it**, the
corpus, the registry or the frozen primitives. The gate is spawned read-only; its JSON is parsed; the
accepted set is filtered again and each candidate's real dependency closure is resolved before anything
reaches the manager/planner.

```bash
node scripts/suitability-candidates.mjs \
  --query 'specialty coffee ecommerce product cards with image price add to bag' \
  --capability product-card --domain commerce --limit 8 \
  --out evidence/ember-oak/candidates/product-card.json
# --gate /path/to/suitability_gate.py  (or DAEDALUS_GATE)
# --index /path/to/components.jsonl     (defaults to the local corpus index)
```

`--capability` is the gate's own enum (`hero`, `product-card`, `catalogue-page`, `filters`, `story`,
`newsletter`, `footer`, `navigation`, `product-detail`). Nothing is hardcoded to Ember & Oak or to a
provider; the same command serves any request/domain.

## What the wrapper adds over the gate

1. **Hard path exclusions** the gate's regex evidence can accept by mistake: `__tests__`, `tests/`,
   `*.test.*`, `*.spec.*`, storybook stories, `*.mdx`, `docs/`, `apps/docs`, `examples/demo/playground`.
   Observed on the real index: the gate's top product-card hit was
   `smooth-ui/.../product-card/__tests__/product-card.test.tsx` — a test file. The wrapper drops it.
2. **Source closure** per accepted candidate (`scripts/corpus-closure.mjs`): file count, kinds, external
   deps with versions, unpinned deps, referenced assets, framework blockers (`next/*`), unresolved
   imports and the repo's licence file. This is what makes a candidate inspectable rather than a path.
3. **Telemetry contract** per candidate (also an ablation hook): requested capability/domain, gate score
   and evidence patterns, rejection reason, source hash, exports observed, licence, closure, model
   selection decision (filled by the planner), accepted/rejected, final site region.

## Results on the real corpus (Ember & Oak request, ≥ this commit)

| capability | reviewed | gate status | accepted after wrapper | dropped by wrapper |
| --- | --- | --- | --- | --- |
| product-card | 300 | ACCEPT_CANDIDATE_FOR_VERIFICATION | 7 | 1 (test file) |
| hero | 83 | ACCEPT_CANDIDATE_FOR_VERIFICATION | 8 | 0 |
| filters | 82 | ACCEPT_CANDIDATE_FOR_VERIFICATION | 8 | 0 |

Gate rejection counts are preserved per run in the same JSON (e.g. product-card: 104 documentation/
preview, 175 insufficient source evidence, 5 footwear-specific, 5 wrong composition role).

## Status and limits (unchanged from the handoff)

- Accepted candidates are **source-evidenced only**: `runtime_verified: false`, `installation_verified:
  false`. Promotion still requires TypeScript-compiler contracts, licence/asset review, browser checks at
  375/768/1280 and a visual verdict.
- The gate is conservative by design; a NO_MATCH on a bounded review is not proof the corpus lacks a
  match, and a false positive is still possible (hence the wrapper exclusions).
- The wrapper does not call a model. It produces the bounded, source-backed candidate set the planner is
  allowed to choose from, and the telemetry needed to measure gate vs no-gate later.

## Reference implementation (not a Qwen result)

The Ember & Oak reference site in `daedalus_build_now/web/` is a **separately authored reference target**
for expected quality. It is **not** in the corpus index (verified: 0 matches for `ember-oak`,
`daedalus_build_now`, `cozy-coffee`), was **not** fed to any model, and must not be presented as Qwen
output. It runs locally at `http://127.0.0.1:8765/` (served from that directory for design review only).
