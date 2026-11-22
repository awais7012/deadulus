# Pipeline trace m2b-replay-2026-11-22T19-42-34-218Z

trace_id: c0072c719cafe532
started: 2026-11-22T19:42:34.219Z
events: 7

| stage | implementation | parent | ms | status | note |
|---|---|---|---|---|---|
| artifact.load | `replay-m2b.mjs` | — | 1 | ok |  |
| retrieval.probe | `registry.mjs retrieve (existing tool, not wired into the pipeline)` | — | 94 | ok |  |
| prompt.contract.build | `scaffold-m1.mjs contractM2()` | — | 4 | ok |  |
| build.preview | `vite build in generated-projects/m2b-preview` | — | 5011 | ok |  |
| serve | `fingerprint-web dist/server.js (Express static + SPA fallback)` | — | 1042 | ok |  |
| browser.fidelity | `scripts/fidelity.py (Chromium, same viewport/data)` | — | 12022 | ok |  |
| data.adapter.trace | `src/lib/api.ts -> contracts/products.ts -> blocks/*/adapter.ts` | — | 7 | ok |  |

**artifact:** evidence/m2/m2b-site/attempt-02/assembled.tsx
**artifact_sha256:** 702661c3e9429829597f8ac2454bb4fde66c1a1929c28c23fa9b9b470fe188d9
**stages_traced:** ```json
7
```
