# Pipeline trace m2b-replay-2026-11-22T19-38-49-051Z

trace_id: 247ea2c2d1922729
started: 2026-11-22T19:38:49.052Z
events: 7

| stage | implementation | parent | ms | status | note |
|---|---|---|---|---|---|
| artifact.load | `replay-m2b.mjs` | — | 0 | ok |  |
| retrieval.probe | `registry.mjs retrieve (existing tool, not wired into the pipeline)` | — | 121 | ok |  |
| prompt.contract.build | `scaffold-m1.mjs contractM2()` | — | 3 | ok |  |
| build.preview | `vite build in generated-projects/m2b-preview` | — | 4814 | ok |  |
| serve | `fingerprint-web dist/server.js (Express static + SPA fallback)` | — | 1034 | ok |  |
| browser.fidelity | `scripts/fidelity.py (Chromium, same viewport/data)` | — | 11701 | ok |  |
| data.adapter.trace | `src/lib/api.ts -> contracts/products.ts -> blocks/*/adapter.ts` | — | 6 | ok |  |

**artifact:** evidence/m2/m2b-site/attempt-02/assembled.tsx
**artifact_sha256:** 702661c3e9429829597f8ac2454bb4fde66c1a1929c28c23fa9b9b470fe188d9
**stages_traced:** ```json
7
```
