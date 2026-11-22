# Pipeline trace m2b-replay-2026-11-22T19-43-07-655Z

trace_id: 539803e822014bac
started: 2026-11-22T19:43:07.657Z
events: 7

| stage | implementation | parent | ms | status | note |
|---|---|---|---|---|---|
| artifact.load | `replay-m2b.mjs` | — | 0 | ok |  |
| retrieval.probe | `registry.mjs retrieve (existing tool, not wired into the pipeline)` | — | 100 | ok |  |
| prompt.contract.build | `scaffold-m1.mjs contractM2()` | — | 5 | ok |  |
| build.preview | `vite build in generated-projects/m2b-preview` | — | 5071 | ok |  |
| serve | `fingerprint-web dist/server.js (Express static + SPA fallback)` | — | 1040 | ok |  |
| browser.fidelity | `scripts/fidelity.py (Chromium, same viewport/data)` | — | 11638 | ok |  |
| data.adapter.trace | `src/lib/api.ts -> contracts/products.ts -> blocks/*/adapter.ts` | — | 6 | ok |  |

**artifact:** evidence/m2/m2b-site/attempt-02/assembled.tsx
**artifact_sha256:** 702661c3e9429829597f8ac2454bb4fde66c1a1929c28c23fa9b9b470fe188d9
**stages_traced:** ```json
7
```
