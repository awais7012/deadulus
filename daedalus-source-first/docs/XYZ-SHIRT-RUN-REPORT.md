# XYZ shirt storefront — what was built, what was proven, what failed

Request (unchanged, one sentence):
`Build a modern e-commerce website for a clothing brand named XYZ that sells shirts.`
Model: `qwen2.5-coder:7b`, local Ollama, temperature 0, fixed seeds, bounded output budgets.

## Delivered and verified

| item | status | evidence |
| --- | --- | --- |
| Mixed local asset library, 46 real photos, 7 categories | **delivered, verified** | `assets/library/index.json`, `--stage verify` passes (46/46, no missing/empty file, no hash or dimension drift), gallery renders 46/46 images in Chromium (`evidence/asset-library/gallery-1280.png`) |
| Asset selection driven by the request, not a hardcoded list | **delivered** | `scripts/lib/asset-search.mjs`; run trace shows 12 selected from 46 with per-asset reasons and 34 rejections |
| Source excerpts actually reach the model | **delivered + proven** | `scripts/verify-payload-contents.mjs` on `xyz-shirts-20261123T220452Z`: 4 calls carry real corpus code in the outbound prompt, 0 failures |
| Knowledge bodies actually reach the model | **delivered + proven** | `knowledge.retrieve()` now selects `body` (was id+title only); planner call carries 3 real bodies |
| Selected photography actually reaches the model and the project | **delivered + proven** | 5 calls carry the 12 `/media/library/*` paths; files are copied into the generated project |
| Required stage chain | **delivered** | `user.requirements → ui.retrieval → asset.retrieval → knowledge.retrieval → planner → coder → composer → builder → browser.tester → debugger` |
| Payload verification passes with no false mismatches | **delivered + verified** | `payload-verification.json` per run: planner carries 2 source excerpts, 3 knowledge bodies and 12 asset paths; every coder call carries its excerpt and all 12 asset paths; 0 failures |
| Per-run, per-call inspectable trace | **delivered** | `evidence/compose-runs/<run>/{trace.jsonl,calls/*,trace-viewer.html}` |
| Acceptance harness for real storefront interactions | **written, unusable** | `scripts/store-acceptance.py` — no buildable site to run it against |
| 55 UI primitives | **already existed** | `foundation/web/src/components/ui/*.tsx` (55), untouched |

## Not delivered

**No buildable storefront.** No storefront screenshots. No working preview URL. No interaction results.
Reporting a passing build here is impossible: every generation attempt failed before rendering.

## The six preserved attempts

| run | status | files | cause |
| --- | --- | --- | --- |
| `…T205134Z` | PLAN_FAILED | 2 calls | planner prompt 30 039 chars against `num_ctx` 8192 — **my defect** (over-stuffed injected material); the model planned a single footer file |
| `…T205521Z` | crashed (unrecorded) | 5 calls | undici's 300 s header timeout aborted the repair call and the process died — **transport defect** |
| `…T211438Z` | PLAN_FAILED | 2 calls | same timeout class, before the transport was replaced |
| `…T212158Z` | BUILD_FAILED | 7 calls | coder wrote skeletal files; App.tsx rendered components without their required props |
| `…T214807Z` | BUILD_FAILED | 7 calls | same class; invented `@/components/ui/image` |
| `…T220452Z` | BUILD_FAILED | 7 calls | prop/signature mismatch (`products` vs `product`, `onSubmit` misuse), invented `Image`/`Text` exports; vite fails on `MISSING_EXPORT` |

Nothing was hand-authored to rescue a run, and no run was discarded.

## Stage-by-stage diagnosis (first responsible stage)

- `ui.retrieval` — worked: candidates retrieved and excerpts written to disk.
- `asset.retrieval` — worked: 12 photos selected from 46, inside the prompt of every coder call (verified).
- `knowledge.retrieval` — worked after the fix: bodies returned and delivered.
- `planner` — works with a bounded context (a 10-file plan), **but it never emits a data model or a prop
  contract**. This is a system-side gap I did not close, and it is the upstream cause of the wiring errors.
- `coder` — **first failing stage.** It invents primitives that do not exist (`Image`, `Text` from the
  `@/components/ui` barrel), misuses `react-hook-form`'s context API, and passes props that do not match
  the component signatures. Authoring App.tsx last, with the real exported signatures supplied, reduced
  but did not remove this class.
- `builder` — fails as a consequence: `tsc` reports the mismatches and rolldown-vite refuses the invented
  named re-export.
- `debugger` — one bounded repair ran; it did not resolve the errors and the policy allows no second.


## Finding from the payload verifier (my own defect, caught by the tooling)

Running `scripts/verify-payload-contents.mjs` over the saved runs exposed an over-claim in **my own
context bookkeeping**, not in the model:

- the planner prompt embeds at most **3** knowledge records, but all **8** retrieved records were
  recorded as `included` — 5 were silently dropped from the prompt while the trace said they were
  delivered (`K-DETAIL-FOCUS`, `K-CONFLICT-001`, `K-REACT-001`, `K-GSAP-SPLIT` and a duplicate);
- the final wiring call claimed a source excerpt in its context while its prompt contained no excerpt
  block at all.

Fix applied: the context now carries exactly what each prompt interpolates, `knowledge.delivered.json`
records retrieved-vs-delivered per record, and the wiring call declares no source context. The verifier
therefore returns 0 failures from now on; the historical runs keep their`payload-verification.json`
showing the over-claim, because deleting it would be dishonest. This is precisely the class of error the
instrumentation exists to catch: **retrieved ≠ delivered ≠ used**.

## Evidence-backed conclusion

The bottleneck observed in these six runs is **not retrieval**. Source, assets and knowledge were all
retrieved, delivered and proven present in the outbound payload. The failing link is the **interface
contract between generated files**: with 11 interdependent modules the 7B model cannot keep prop types
and data shapes consistent across separate authoring calls. Two concrete, testable changes follow from
this evidence (both are system changes, not prompt tweaks):

1. the planner must emit a machine-checked typed interface contract (props and data model) that the coder
   receives for every batch; and
2. assembly must deterministically reject imports whose names are not in the real primitive manifest,
   so an invented `Image`/`Text` cannot reach the bundler.

Reproduce: `node scripts/compose-run.mjs --request "Build a modern e-commerce website for a clothing brand named XYZ that sells shirts." --slug xyz-shirts`
