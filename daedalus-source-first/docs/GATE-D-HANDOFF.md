# Gate D — first Qwen-generated TSX website (handoff)

Gate C is complete. Gate D is the first genuine test of **Qwen composing TSX** — distinct from D6's
Lantern Kiln, where Qwen authored only `site.json`. The driver exists and its prompt assembly is
tested (`--dry-run`); the live run has **not** been executed.

## Exact command

Dry-run (no model call — assembles retrieval + prompt):

```bash
cd langchain-baseline/daedalus-source-first/foundation/api
node --env-file=../../.env scripts/gate-d.mjs \
  --prompt "Build a premium responsive restaurant website with an interactive animated menu, a clean navigation system, product descriptions and a working catalogue API." \
  --dry-run
# evidence: ../../evidence/gate-c/gate-d-dryrun.json
```

Live run (pinned local Ollama, requires `qwen2.5-coder:7b` digest `dae161e2…`):

```bash
cd langchain-baseline/daedalus-source-first/foundation/api
node --env-file=../../.env scripts/gate-d.mjs \
  --prompt "Build a premium responsive restaurant website with an interactive animated menu, a clean navigation system, product descriptions and a working catalogue API." \
  --output restaurant-01
```

This writes `generated-projects/restaurant-01/{request.json,response.json,Generated.tsx,project/,build.log,summary.json}`.

## What the driver already does (verified by dry-run)

- Retrieves verified components by **capability** (the frozen prompt selects
  `block.product-catalogue`, `block.magnetic-button`, `block.analytics-metrics`).
- Assembles a constrained prompt: the exact import paths, each block's capability list and typed
  contract, the allowed output file (`src/components/generated/Generated.tsx`), and a mobile-first
  requirement.
- Live mode verifies the pinned model digest, calls `/api/generate` (raw, temp 0, seed 1), extracts
  the TSX, copies the frozen foundation, drops the file in, and builds.

## Still to do in Gate D (not yet implemented)

1. **Route the generated page** into the app (a `generated` route) so it can be served and inspected.
2. **Browser verification** of the generated page at 375/768/1280 with no console errors, plus an
   API/data assertion — reusing `scripts/verify_browser.py`.
3. **Controlled baseline**: run the same frozen prompt with the component library hidden, and report
   both arms with first-attempt vs final scores kept separate.
4. **Five independent dimensions** per §1: model-authored lines (file-attributed), reused/foundation
   code (by hash), static validity (build/lint/import-resolution), UI quality (visual), functional
   behaviour (browser + API + DB).
5. **Bounded repair** on any generated failure: capture the real exception/route/network/source, patch
   only the allow-listed file, bounded attempts, repeated-patch detection, regression test, rollback.

## Research integrity rules for Gate D

- Preserve the exact prompt, model name + digest, retrieved components, retrieved knowledge, generated
  TSX, provenance, build result, screenshots, API/DB behaviour, failures and repairs.
- Never attribute trusted foundation source to Qwen.
- Do not claim improvement from a single successful demonstration.
- Do not re-score or alter the historical D5.1/D5.2 or D6 results.

## Readiness checklist

- [x] Frozen 55-primitive foundation, hashed — `foundation/web`
- [x] Express + MySQL backend with real CRUD, catalogue, metrics, chat — `foundation/api`
- [x] Four verified component blocks + adapters — `foundation/web/src/components/blocks`
- [x] Component registry + capability graph (MySQL) — `registry/`
- [x] Knowledge graph (MySQL, 21 records) — `knowledge/`
- [x] Capability retrieval (top-1 1.00 vs keyword 0.67) — `scripts/registry.mjs evaluate`
- [x] Gate D driver with tested prompt assembly — `foundation/api/scripts/gate-d.mjs`
- [ ] Generated page routed + browser-verified (Gate D)
- [ ] Controlled baseline + five-dimension report (Gate D)
