# DAEDALUS — FULL CONTEXT TRANSFER (self-contained handoff for another AI)

Audience: an AI assistant (e.g. Claude) picking this project up cold.
Owner: the human who built this as a final-year project (FYP).
Purpose of this document: transfer *all* context — what Daedalus is, what exists, what was run, what
passed, what failed and why, what is reusable, what remains — without the reader needing the prior chat.

Everything below is either (a) verified in this checkout now, or (b) explicitly marked
`[from earlier session brief — not re-verified in this pass]`. Nothing is invented. If a fact is
missing, it says so.

---

## 0. HOW TO USE THIS DOCUMENT

- Sections 1–4 give the model of the system and the reusable inventory.
- Section 5 is the chronological history with commit hashes (use it to find code/evidence).
- Sections 6–8 cover the pipeline, the three controlled experiments and their real results.
- Sections 9–11 are the failure catalogue, the open work, and exact reproduction commands.
- Section 12 is the evidence index; Section 13 lists the hard rules you must not break.
- If you only read two things: **Section 3 (map) + Section 9 (failure catalogue)**.

---

## 1. WHAT DAEDALUS IS

**Thesis:** a *small local model* (Qwen2.5-Coder 7B via Ollama) can generate a credible, working React
website if — and only if — the system around it supplies real **source code**, real **assets** and real
**engineering knowledge**, and the model is asked to **adapt and compose** rather than invent.

Architecture name: **source-first composition** (a.k.a. "Daedalus"). The generator never invents
component source from nothing; it retrieves verified components/pages from a local corpus, retrieves
photography from a local asset library, retrieves verified engineering procedures from a knowledge
graph, and composes a multi-file React app.

**What the project is trying to prove or disprove:** that source-informed generation with a 7B model can
reach "visually credible + genuinely interactive", i.e. that the bottleneck is *context supply*, not
model size. Current evidence says: retrieval and delivery now work and are provable; the remaining
bottleneck is **cross-file interface consistency** for a 7B model (see §9).

**Hard rules the owner enforces (do not violate):**
1. **Never fabricate results.** No invented metrics, screenshots, licences, downloads, dates, or model
   traces. Missing evidence is reported as missing.
2. **Never hand-author the generated application** and attribute it to the model. Controller/assembly
   code is fine; the app under test must be model output.
3. **Never modify** the 55 frozen UI primitives, anything under `registry/releases/**` (immutable
   releases), or historical `evidence/**` runs. Never push to GitHub.
4. **Label provenance explicitly**: user-supplied / external open-source / Command Code adaptation /
   Qwen-generated / Qwen-modified / deterministic assembly / reference implementation.
5. **A passing build is not a successful website.** Functional, source-fidelity and visual acceptance
   are three separate verdicts; a visual failure is never overridden by a functional pass.
6. Failed attempts are **preserved**, never deleted or "cleaned up".

---

## 2. ENVIRONMENT & REPO FACTS (verified now)

- Repo: `~/coding/fyp-research/langchain-baseline/daedalus-source-first`
- Branch: `feature/daedalus-source-first`. Nothing has ever been pushed.
- HEAD at time of writing: `807f892`. Working tree has ~12 untracked entries (scratch dirs
  `daedalus-d3…d6/`, `research/`, `source-aware/`, an untracked `controller/`, some untracked scripts and
  evidence dirs added by earlier sessions). No modified tracked files outstanding except as committed.
- Tooling available: Node v24, `sips` + `cwebp` (image derivatives), Playwright 1.64 (python) in
  `langchain-baseline/.venv`, MySQL on `127.0.0.1:3317` (knowledge DB `daedalus_knowledge`, app DB
  `daedalus_app_ref`), Ollama at `127.0.0.1:11434`.
- Ollama models present: `qwen2.5-coder:7b` (the subject model), `llama3.1:8b`, `qwen3:8b`,
  `deepseek-coder:6.7b`, `nomic-embed-text` (embeddings available but unused so far).
- Network: **image CDNs work** (`images.pexels.com`, `images.unsplash.com` return 200). Unsplash search
  pages and the Openverse API are bot-blocked/challenged from this machine; Wikimedia API returns empty.
- `python-docx` and `Pillow` are **not installed**; `sips`/`cwebp` are the image tools.
- The shared venv is used by the runner: `langchain-baseline/.venv/bin/python`.

---

## 3. REPOSITORY MAP (what each part is for)

```
daedalus-source-first/
├── foundation/web/                     Vite + React 19 + TS + Tailwind v4 app shell (the "foundation")
│   ├── src/components/ui/*.tsx         55 FROZEN shadcn primitives (PROTECTED-FILES.json hashes them)
│   ├── src/components/blocks/          11 verified/registered blocks (component-per-directory)
│   ├── src/pages/                      reference pages: Browse, Detail, Login, Admin, Analytics,
│   │                                   Sneaker, GeneratedDashboard, GeneratedProduct, Lab, Fixture…
│   ├── src/lib/{api,session}.ts        HTTP/session helpers (server-backed, no localStorage layer)
│   ├── public/media/                   controller-authored SVGs; rule: only local /media/* allowed
│   ├── component-manifest.json         55 components with real exports (used by my tooling)
│   └── tools/verify_protection.py      proves the 55 frozen files are intact
├── foundation/api/                     Express + MySQL backend (dist/server.js serves WEB_DIST)
│   └── scripts/knowledge.mjs           knowledge graph CLI: migrate|seed|audit|retrieve (MySQL FULLTEXT)
├── registry/
│   ├── releases/<block>/<x.y.z>/       7 IMMUTABLE releases: original/, canonical/, hashes.json,
│   │                                   manifest.json, contract.json, example.tsx, integration.md, README
│   ├── active/<block>.json             7 promotion pointers (version + releaseSha256 + screenshot hashes)
│   ├── manifests/                      4 manifest-only blocks (not released)
│   ├── composition-roles.json          role per block: application-shell|page-section|widget|feature
│   ├── visual-composition.json         typed per-component visual contract (assets, wrappers, boundaries)
│   └── schema.sql, PROVENANCE.md, queries.json
├── knowledge/
│   ├── records.json                    21 general records
│   ├── intake-records.json             11 project-specific records (with verification fields)
│   └── schema.sql                      knowledge_nodes(id, kind, title, body, source, provenance, related)
├── assets/library/                     THE MIXED PHOTO LIBRARY (46 verified files, see §4.4)
├── scripts/
│   ├── compose-run.mjs                 THE generation pipeline (see §6)
│   ├── lib/ollama-client.mjs           instrumented Ollama boundary (see §6.4)
│   ├── lib/asset-search.mjs            deterministic asset retrieval over the library
│   ├── assets/build-library.mjs        download/derive/index/verify the asset library
│   ├── assets/probe-pexels.mjs         verify Pexels photo ids by HTTP + previews
│   ├── suitability-candidates.mjs      read-only wrapper over the Python suitability gate
│   ├── corpus-closure.mjs              multi-file source-group resolver (imports, aliases, deps)
│   ├── intake.py                       release pipeline: receive|release|verify|instance|review|brief
│   ├── verify-payload-contents.mjs     proves selected material really is in the outbound prompt
│   ├── trace-viewer.mjs                renders per-run stage chain + asset fidelity chain to HTML
│   ├── store-acceptance.py             real storefront interaction tests (writes acceptance.json)
│   ├── knowledge-tests.mjs             isolated knowledge-usefulness experiments
│   ├── trace-viewer / ablation-run/ablation-eval / research-gallery / etc.
│   └── verify_*.py (≈20)               per-block and per-run verifiers from earlier stages
├── controller/                         mostly EMPTY scaffolding + composer/storefront/Storefront.tsx
├── evidence/                           ALL run evidence (see §12); historical runs are immutable
├── generated-projects/                 29 generated outputs (compose-* for the pipeline runs)
├── tests/observability.test.mjs        fake-transport tests for the instrumented boundary
└── docs/                               reports: COMPOSE-RUN, OBSERVABILITY, XYZ-SHIRT-RUN-REPORT, etc.
```

External dependencies of the pipeline (live outside this checkout):
- Suitability gate: `~/coding/fyp-research/daedalus_build_now/tools/suitability_gate.py`
  (capabilities: hero, catalogue-page, product-card, filters, story, newsletter, footer, navigation,
  product-detail).
- UI corpus index: `~/coding/fyp-research/comp/daedalus-ui-corpus/index/components.jsonl`
  (**9,009 records, 386 file groups, 11 cloned repos**, all `verified:false` until Chromium evidence).
- Skipped by licence policy: react-bits (MIT + Commons Clause), shadcnblocks, uiverse.

---

## 4. REUSABLE INVENTORY (what you can actually reuse today)

### 4.1 Frozen UI primitives — 55, complete
`foundation/web/src/components/ui/*.tsx`, import as `@/components/ui/<name>`. Includes button, card,
table, dialog, sheet, tabs, form, navigation-menu, sidebar, carousel, badge, separator, skeleton,
pagination, sonner, select, checkbox, radio-group, input, textarea, accordion, alert-dialog, avatar,
breadcrumb, calendar, chart, chart primitives, command, drawer, dropdown-menu, hover-card, menubar,
popover, progress, resizable, scroll-area, slider, switch, toggle, tooltip, etc.
Verify: `python3 foundation/web/tools/verify_protection.py`.
**Note:** the foundation has **no `index.ts` barrel**; the runner now generates one at assembly time
(controller-owned) because models kept importing `@/components/ui`.

### 4.2 Verified blocks — 7 released + 4 manifest-only
Released + active (`registry/releases/…` + `registry/active/…`):
`block.sneaker-product-hero` 1.1.0 · `block.glassy-dashboard` 1.1.0 · `block.product-detail` 1.0.0 ·
`block.dish-orbit-carousel` 1.0.0 · `block.sushi-conveyor` 1.0.0 · `block.send-button` 1.0.0 ·
`block.web-shot-button` 1.0.0.
Manifest-only (no release dir): `block.product-catalogue` (ProductGrid+ProductCard),
`block.chat-thread`, `block.magnetic-button`, `block.analytics-metrics`.
Sneaker specifics: original 1,029-line TSX; canonical hash `a04878c1…`; adaptation delta is exactly two
lines (`"use client"` removed, `export { SneakerProductHero }` appended); the 1.1.0 addition is a domain
gate `isSneakerCompatible()` with `/footwear|shoe|sneaker|trainer|apparel|garment/i` and
`SNEAKER_UNSUPPORTED`; its demo imagery was never supplied (inline base64 truncated) so **no image assets
exist for it**. Do **not** modify these releases.

### 4.3 Source corpus (external, read-only)
9,009 indexed component/page records across 11 pinned MIT/Apache repos (shadcn-ui, magic-ui, kokonut-ui,
fancy, motion-primitives, cult-ui, smooth-ui, origin-ui, kibo-ui, tremor, tailark) + local Daedalus
releases. Use `scripts/corpus-closure.mjs <entry> --files` to resolve real multi-file groups, and
`scripts/suitability-candidates.mjs --query … --capability … --domain … --limit … --out …` for a
gate-filtered, closure-resolved candidate set with rejections and reasons.
Known open defect: the resolver still mis-reports Tailark's eight `@/registry/...` specifiers as
unresolved (`ts.resolveModuleName` wiring was never added).

### 4.4 Mixed local photo library — 46 files, verified
`assets/library/` with `index.json`. Counts: shirts 12, pants 6, footwear 6, fitness 6, electronics 6,
accessories 6, editorial 4 = **46**. Per asset: original JPEG + 800 px `card` WebP + 1600 px `hero`
WebP, sha256, real pixel dimensions, measured dominant colour, Pexels licence + page URL, checked date,
vision-verified category, composition, suitable uses.
How they were obtained (no API key): Pexels image ids verified by HTTP (invalid ids return 404
`text/plain`, valid ids return 200 `image/jpeg`); candidate ids came from a seeded pool plus the
neighbourhood of six user-supplied, live-verified shirt photos; then **two Chromium contact sheets of
the verified previews were read with a vision model** and only tiles it labelled as the target subject
were kept (contradictory tiles dropped; 326 candidates rejected with reasons recorded in
`assets/library/classification-notes.json`).
Verify: `node scripts/assets/build-library.mjs --stage verify` (expects 46/46, no hash/dimension drift).
Gallery proof: `assets/library/gallery.html` (46/46 images load; screenshot in `evidence/asset-library/`).

### 4.5 Engineering knowledge graph — 32 records in MySQL
`knowledge/records.json` (21) + `knowledge/intake-records.json` (11). DB audit currently reports
**32 records, 56 edges** (authored 2, experimentally-verified 17, source-backed 13). Retrieval is MySQL
FULLTEXT over `knowledge_nodes(title, body)` plus a LIKE fallback.
**Fixed this session:** `retrieve()` previously never selected `body`, so every caller received id+title
only; it now returns the body (verified: a 1,107-char procedure was delivered to the model).
**Known weakness:** relevance is poor for commerce questions (a cart query returned sneaker/send-button
records) — the knowledge set was written for earlier stages, not for e-commerce.

### 4.6 Contracts, gates and validators
`registry/composition-roles.json` (typed roles; a selected `application-shell` suppresses nav/hero/footer;
no component id appears in mount logic) · `registry/visual-composition.json` + `visual-contract.mjs`
(typed per-component visual contract: wrappers, required assets, aspect ratios, `degradedIfMissing`,
allowed customisation) · `customer-copy.ts` (withholds model copy claiming purchase/fulfilment/
availability/materials/origin/ratings) · ~20 `scripts/verify_*.py` per-block/per-run verifiers ·
`foundation/web/tools/verify_protection.py` (frozen files).

### 4.7 Observability tooling (built this session)
`scripts/lib/ollama-client.mjs` (single instrumented model boundary; per-call JSON + `trace.jsonl` with
parent/child stage ids; records exact outbound payload, settings, source/knowledge/asset context with
token estimates, raw response, timings, redaction) · `scripts/verify-payload-contents.mjs` (proves the
material claimed is really in the prompt) · `scripts/trace-viewer.mjs` (clickable stage chain + image
fidelity chain per run) · `tests/observability.test.mjs` (6 fake-transport tests, all passing).

---

## 5. CHRONOLOGY (newest first; commit hash → what it produced)

Stamps in this checkout run 2026-11-22/23; earlier evidence archives at the workspace root are dated
2026-10-25 → 2026-11-14 `[from earlier session brief]`.

| commit | what it is | outcome |
| --- | --- | --- |
| `807f892` | Context bookkeeping now matches what prompts actually contain | fixed my own over-claim (see §8.4) |
| `64e848f` | Payload checker redacts the needle like the stored prompt | checker fix |
| `8c93eaf` | `docs/XYZ-SHIRT-RUN-REPORT.md` + checker normalisation fix | factual run report |
| `aac9a78` | asset.retrieval stage, real excerpts/bodies in prompts, stage chain, payload proof | wiring delivered |
| `0f3b875` | **46-image mixed asset library** | verified 46/46 |
| `e8e9786` | Instrumented client syntax fix; observability + knowledge-graph evidence | 6/6 tests pass |
| `171721c` | First cut of the instrumented Ollama boundary + X-Ray audit + 2 knowledge experiments | (contained a syntax bug, fixed next) |
| `35eb478` | **Photography-blog A/B/C ablation** | A failed to build; B built; C built after one repair |
| `00e6286` | **Source-informed composition system + photography-blog experiment** | delivered a rendering site |
| `0bbc03e` | Ember & Oak one-attempt run recorded | `MODEL_CODE_FAILED` (Markdown fence + 5 imported files never generated) |
| `f128883`, `050e8e4` | Gallery launcher hardening (free-port select, non-numeric arg) | fixed `OSError errno 48` and zsh `#` |
| `cd49860` | **Daedalus Research & Experiment Observatory** (research gallery UI) | supervisor-facing gallery |
| `e606b04` | Source-backed suitability gate wired behind a read-only wrapper | gate integration |
| `8739a27`, `263f7da` | All-stages generation board + generation gallery | served original builds per arm |
| `0c21668` | **Cross-domain Ember & Oak test** | FAILED at retrieval; recorded with limiting stages |
| `7faeaa6` | Rendered the Qwen-customised project | root cause was a cross-project Vite alias |
| `40c718b` | Deliverable B blocker recorded | model run succeeded, render failed |
| `4e032f1` | Ran Qwen against the working Tailark baseline and applied its validated edits | 17 text replacements in 10 files |
| `4a8b385` | Tailark baseline frozen (a11y fix, source typo, port manifest) | 40 file hashes pinned |
| `7d43857` | **Tailark landing page ported to an isolated Vite project** | 8-section page rendered (Command Code port) |
| `8e39b8f`, `06c635c` | Corpus source-group resolution + port manifest | installation blocker recorded |
| `a873ee7` | **UI source corpus acquired and indexed** | 9,009 records / 386 groups |
| `30cf4ee` | Visual-generation architecture corrected; visual acceptance recorded as FAILED | honesty milestone |
| `4922519` | Product page generated by reusing the verified Sneaker Product Hero | 16/16 functional, visually failing |
| `e7ac3a2` | Sneaker 1.1.0: domain gate, marked test data, capability split | 15 capabilities vs 4 domain assumptions |
| `0a2da64` | **Sneaker Product Hero verified and promoted (1.0.0)** | first promoted block |
| `0fe43fd` | Composed a real-data dashboard from the verified full-screen shell | Glassy Dashboard origin |

Earlier stages (before this checkout's log window; from the session brief): the generic-prompt arm, the
domain-prompt arm, arms A1/A2, K1/K2, the T-series, D-series and M-series runs, the source-first registry
itself, and the 11-repo corpus acquisition. Their evidence archives are the
`langchain-baseline-evidence*.zip` files at `~/coding/fyp-research/`.

Frozen artifact facts worth knowing: the **Glassy Dashboard** was verified 19/19 only after fixing an
`honest_labels` verifier bug (labels of *unsupported* cards were being flagged — the invariant was
inverted); its real data-binding lesson is that a verified dashboard is bound by a flat catalogue table
and must render unsupported metrics as an em dash rather than inventing numbers.

---

## 6. THE GENERATION PIPELINE (as it stands at `aac9a78`+)

### 6.1 Entry point
```
node scripts/compose-run.mjs --request "<one sentence>" --slug <slug>
     [--source|--no-source] [--knowledge|--no-knowledge] [--assets|--no-assets] [--repair|--no-repair]
```
`COMPOSE_MODEL` (default `qwen2.5-coder:7b`), `OLLAMA_URL`, `OLLAMA_TIMEOUT_MS` (default 2,400,000).

### 6.2 Stage chain (exact names, in order)
`user.requirements → ui.retrieval → asset.retrieval → knowledge.retrieval → planner → coder → composer
→ builder → browser.tester → debugger`
Deterministic stages are labelled as code, not fake agents. Stage names map to: visitor-task extraction,
corpus retrieval via the gate wrapper, asset retrieval, knowledge retrieval, composition plan, batched
code authoring, deterministic assembly, tsc/vite build, Playwright verification, bounded repair.

### 6.3 Prompt content (this is the part that matters)
- **Planner** receives: the request, the visitor tasks/sections JSON, **real source excerpts** (≤2 ×
  ≤40 lines, ≤2,200 chars each), **real knowledge bodies** (≤3 × ≤500 chars), and the selected asset
  list. It returns `transfer_decisions` (REUSE/ADAPT/NO_MATCH per candidate), `file_plan`, `routes`,
  `design`, `authoring_tasks`. A plan is rejected if `file_plan` has <3 entries or lacks `src/App.tsx`,
  and one bounded plan-repair call then re-prompts with the exact validator complaint.
- **Coder** runs in **batches of 3 files**, then a **final wiring call** writes `src/App.tsx` last, given
  the *real exported signatures* extracted from the files already written. Prompts carry the local
  photography paths (use ONLY these), an optional reference excerpt, the real primitive allowlist, and
  typing rules (no implicit any; declare Product/CartItem/Order/UserProfile interfaces).
- **Composer** copies all of `foundation/web` into `generated-projects/compose-<slug>-<stamp>/`, writes
  the model's `src/**` files, generates `src/components/ui/index.ts` from the real manifest, copies the
  selected photography into `public/media/library/`, and writes controller-owned `src/main.tsx`
  (BrowserRouter only — the model is forbidden to render any Router).
- **Builder** runs `tsc --noEmit` then `vite build`. If tsc fails it still attempts vite, so a run can be
  rendered and tested even when types fail (status `TYPECHECK_FAILED_BUT_RENDERED`).
- **Repairs**: one bounded build repair (errors + the named files) and one bounded browser/runtime
  repair (page errors + App.tsx). Failures of the model call itself are caught and recorded instead of
  crashing the run.

### 6.4 Instrumentation (use it, do not rebuild it)
`scripts/lib/ollama-client.mjs` is the only place a model request is made. Per call it writes
`calls/NNN-<stage>.json` and a `trace.jsonl` line containing: stage + parent stage id, the exact outbound
payload, system/user prompts (redacted), settings (temperature/seed/num_predict/num_ctx), the source
excerpts, knowledge bodies and asset paths *actually interpolated*, raw response, token counts, timings,
and errors. Default transport is `node:http` (undici's 300 s header timeout aborted long local
generations — do not switch back to plain `fetch`).
Verification: `node scripts/verify-payload-contents.mjs <run-dir>` must report `failures: 0`;
`node scripts/trace-viewer.mjs <run-dir>` renders the stage chain and the image fidelity chain.

---

## 7. THE THREE CONTROLLED EXPERIMENTS (real results)

### 7.1 Photography blog (development experiment) — SUCCESS
Request: a premium photography blog with editorial homepage, featured stories, topic filtering,
responsive article cards, article pages, real navigation, mobile polish.
- Run R1 failed and is preserved (`compose-photography-blog-20261123T170011Z`): the model rendered its
  own `<BrowserRouter>` inside the controller's router → "You cannot render a `<Router>` inside another
  `<Router>`". Fix was infrastructure: an explicit routing contract in the prompt plus a repair stage
  driven by *browser* errors (previously only build errors).
- Run R2 succeeded (`compose-photography-blog-r2-20261123T170600Z`): 9 Qwen-authored files, 4 model
  calls (380 / 927 / 1 258 / 201 tokens), initial build passed for the ablation twin, article navigation
  works, 0 page/console errors, no horizontal overflow at 375/768/1280. Controller wrote only `main.tsx`.
- **Honest limits recorded then:** `nav_click` stayed on `/`; the topic-filter interaction could not be
  verified; source reuse was reference-informed adaptation, not copied components; visual quality was
  not scored by the assistant.

### 7.2 Photography-blog A/B/C ablation (commit `35eb478`) — source helps, knowledge does not
Same request, same model, same seeds/settings/budget/repair policy/evaluator for all three arms.
- **A — direct baseline** (`--no-source --no-knowledge`): 4 calls, 11 files authored, initial build
  **FAILED** (TS2741), after one bounded repair **still FAILED**. No site.
- **B — source-assisted** (`--no-source` off): 3 calls, 9 files, **initial build passed**, article route
  works, topic filter inert (card count unchanged), 0 console/page errors, no overflow.
- **C — source + knowledge**: 8 knowledge records retrieved, initial build **failed**, one repair
  (`Cards.tsx`) then **passed**; same routing behaviour; filter still inert.
- Verdict recorded: **source assistance supported** (A could not build; B did first try); **engineering
  knowledge not supported** in this single run (C needed a repair, no functional gain).
- Detected defect: arm A's plan still emitted transfer decisions with fictitious candidate ids because
  the no-source prompt asked for them — A's prompt is therefore not perfectly equivalent. Recorded, not
  hidden. Evidence: `evidence/compose-runs/ablation-{a,b,c}-*`, `evidence/ablation-eval/`.

### 7.3 XYZ shirt store (the big one) — FAILED, six attempts preserved
Request exactly: `Build a modern e-commerce website for a clothing brand named XYZ that sells shirts.`
Attempts under `evidence/compose-runs/xyz-shirts-*`:

| run | status | cause |
| --- | --- | --- |
| `T205134Z` | PLAN_FAILED | planner prompt 30,039 chars vs `num_ctx` 8192 — **my defect**; model planned one footer file |
| `T205521Z` | crashed | undici 300 s header timeout aborted the repair call — **transport defect** |
| `T211438Z` | PLAN_FAILED | same timeout class, before the transport fix |
| `T212158Z` | BUILD_FAILED | coder wrote skeletal files; App.tsx rendered components without their required props |
| `T214807Z` | BUILD_FAILED | same class; invented `@/components/ui/image` |
| `T220452Z` | BUILD_FAILED | prop/signature mismatch (`products` vs `product`, `onSubmit` misuse), invented `Image`/`Text` exports; vite failed on `MISSING_EXPORT` |

What worked in the final attempt: planner produced a 10-file plan with REUSE decisions; `ui.retrieval`,
`asset.retrieval` (12 photos from 46, present in every coder prompt) and `knowledge.retrieval` all
worked; coder wrote 11 files including App.tsx.
**First failing stage: the coder.** It invents primitives that do not exist, misuses
`react-hook-form`'s context API, and cannot keep props consistent across separate authoring calls even
when given the real signatures.
**System-side gap that was NOT closed:** the planner never emits a typed interface contract (props and
data model), which is the upstream cause of the wiring errors.
Full write-up: `docs/XYZ-SHIRT-RUN-REPORT.md`.

### 7.4 Knowledge-graph usefulness experiments (real Qwen, identical settings)
- Q1 "list every metric the verified Glassy Dashboard marks unsupported": **0 % in all three conditions**
  (no knowledge / real retrieval / verified record supplied). The model invented hardware metrics,
  echoed record ids, or gave a generic sentence.
- Q2 (question rewritten to not leak its own answer): no knowledge **0/3**, real retrieval **1/3**,
  verified record supplied directly **2/3**.
- Conclusion recorded: knowledge has a **measurable but insufficient** effect — it only helps when placed
  in context, and retrieval alone barely helps. One run per condition.

---

## 8. WHAT IS VERIFIED vs NOT

### 8.1 Verified in this checkout now
46/46 asset files (hashes, dimensions, load in Chromium) · 55 frozen primitives intact
(`protection check PASS`) · 0 files under `registry/releases/**` touched in the last commits ·
6/6 observability tests pass · payload delivery proven per call (with the caveat in §8.4) ·
knowledge DB audit 32 records / 56 edges · the photography-blog R2 site renders.

### 8.2 Not verified / unavailable
No buildable storefront from the XYZ request; no storefront screenshots; no working preview URL for it ·
Tailark's alias imports still unresolved in the resolver · corpus records all `verified:false` ·
the sneaker demo's own imagery never existed · visual quality of any generated site has never been
scored by the assistant (deliberately — human judgement only).

### 8.3 Attribution taxonomy used everywhere
user-supplied · external open-source (with licence) · Command Code adaptation · Qwen-generated ·
Qwen-modified · deterministic assembly · reference implementation. Stick to it.

### 8.4 A defect the tooling caught in *my own* work (important lesson)
The payload verifier found that the planner prompt embeds at most 3 knowledge records while all 8
retrieved were recorded as "included", and that the final wiring call claimed a source excerpt its prompt
never contained. Fixed at `807f892` (context now carries exactly what is interpolated;
`knowledge.delivered.json` records retrieved-vs-delivered per record). Historical runs keep their
original `payload-verification.json` — cleaning it would be dishonest.
**Rule for you: retrieved ≠ delivered ≠ used. Only prove the last two.**

---

## 9. FAILURE CATALOGUE (with the lesson and whether it is fixed)

1. **Over-stuffed prompt vs context window** (planner 30k chars, `num_ctx` 8192) → FIXED by bounding
   injected material and raising the window; lesson: budget the prompt, not just the output.
2. **undici 300 s header timeout** killing long local generations → FIXED with a `node:http` transport.
3. **No asset stage at all** (the coder was told "prefer CSS gradients") → FIXED: `asset.retrieval` +
   files copied into the project + paths in the prompt.
4. **Source excerpts never reached the model** (written to disk, referenced by filename only; coder
   context hardcoded empty) → FIXED.
5. **Knowledge bodies never retrieved** (`retrieve()` omitted the `body` column) → FIXED.
6. **Cross-project Vite alias** pointing into a sibling project pulled in a second React copy
   (`Cannot read properties of null (reading 'useState')`) → FIXED: aliases must be built with
   `fileURLToPath(new URL(...))`; a duplicate `alias:` key also silently broke `@/registry/*`.
7. **`cp -Rc` APFS clone missing 266 packages** → FIXED with `npm ci`; also delete `node_modules/.vite`
   and `dist` before rebuilding or a stale bundle is served.
8. **Model renders its own Router inside the controller's** → FIXED with an explicit routing contract plus
   browser-error-driven repair.
9. **Fabricated copy in generated UI** (`30+ languages`, `100+ workflows`, `Try for Free`) → the
   `customer-copy.ts` guard withholds purchase/availability/rating claims; demo content must be labelled.
10. **Ember & Oak kit failure** (`MODEL_CODE_FAILED: App must import ./ember-oak.css`): the model kept its
    Markdown fence and imported five never-generated modules. Kit preserved at
    `evidence/ember-oak/attempts/…`; no website produced.
11. **Self-inflicted evidence truncation** (a 30,000-char save cap cut a stored model response) → note the
    cap when storing responses.
12. **My own payload over-claim** (§8.4) → FIXED.
13. **OPEN — coder interface inconsistency** (the XYZ blocker): invented primitives, `onSubmit` misuse,
    props not matching sibling components. Two evidence-backed system changes are proposed in §10.
14. **OPEN — planner emits no typed data model / prop contract**, the upstream cause of #13.
15. **OPEN — knowledge relevance for commerce is poor** (cart queries return sneaker/send-button records).

---

## 10. OPEN WORK, RANKED (evidence-backed)

1. **Planner emits a machine-checked interface contract** (typed props + data model per file), and the
   coder receives it for every batch. This is the single highest-value change; it directly targets the
   observed failure class in §7.3.
2. **Assembly must deterministically reject imports whose names are not in the real primitive manifest**
   (so an invented `Image`/`Text` cannot reach the bundler), and ideally fail the run with a precise
   stage-level reason rather than a bundler `MISSING_EXPORT`.
3. **Write commerce knowledge records** (~20, in the existing verification schema, each with an executable
   fixture that is typechecked before it can be retrieved) for routing, product/cart/order/user models,
   catalogue filter/sort/search, cart persistence, checkout simulation, mock-auth boundaries, admin CRUD.
   The current 32 records do not cover e-commerce.
4. **Fix `corpus-closure.mjs`** with `ts.resolveModuleName` and add the regression test for Tailark's
   `@/registry/...` specifiers.
5. **Re-run the XYZ experiment** with 1–3 in place, then run `scripts/store-acceptance.py` and the
   before/after comparison of canonical vs adapted sneaker hero.
6. Secondary (never allowed to displace a working website): 55-component guides + `UI_COMPONENT_CATALOG.md`
   + component gallery; sneaker visual guide as MD **and** .docx (python-docx is absent — write OOXML via
   stdlib `zipfile`); broaden the commerce block set (navbar, footer, cart drawer, auth forms, admin
   tables) with genuine verified implementations; Magic UI components (verify each one's real motion
   dependency — do **not** blindly swap `motion/react` for `framer-motion`); React Bits is
   reference-only.

---

## 11. EXACT COMMANDS

```bash
cd ~/coding/fyp-research/langchain-baseline/daedalus-source-first

# environment
node -v && python3 foundation/web/tools/verify_protection.py
(cd foundation/api && node --env-file=../../.env scripts/knowledge.mjs audit)

# asset library
node scripts/assets/build-library.mjs --stage verify          # 46/46 expected
node scripts/assets/probe-pexels.mjs                          # re-verify candidate ids by HTTP

# component/source retrieval (read-only)
node scripts/corpus-closure.mjs <entry-file.tsx> --files
node scripts/suitability-candidates.mjs --query "product card grid" --capability product-card \
     --domain commerce --limit 4 --out /tmp/cand.json

# the generation run
node scripts/compose-run.mjs --request "Build a modern e-commerce website for a clothing brand named XYZ that sells shirts." --slug xyz-shirts
# arms: --no-source / --no-knowledge / --no-assets / --no-repair

# verification of a run
node scripts/verify-payload-contents.mjs evidence/compose-runs/<run>
node scripts/trace-viewer.mjs evidence/compose-runs/<run>
/Users/apple/coding/fyp-research/langchain-baseline/.venv/bin/python scripts/store-acceptance.py \
     --url http://127.0.0.1:<port> --out evidence/compose-runs/<run>/acceptance

# observability tests
node --test tests/observability.test.mjs                      # 6/6 expected

# serve a built run (never leave a stale server or use a trailing shell comment with #)
WEB_DIST=<project>/dist API_PORT=4790 node foundation/api/dist/server.js
```

---

## 12. EVIDENCE INDEX

- `evidence/compose-runs/<run>/` — per-run: `trace.json`, `trace.jsonl`, `calls/*.json`,
  `trace-viewer.html`, `payload-verification.json`, `tasks.json`, `plan.json`, `assets.json`,
  `knowledge.json`, `candidates.json`, `source-<id>.txt`, `authored-files.json`, `authoring.N.model.txt`,
  `build.json`, `build.after-repair.json`, `repair*.json`, `browser.json`, `home-{375,768,1280}.png`.
- `evidence/ablation-eval/` — A/B/C comparison page + `evaluation.json` + `report.json`.
- `evidence/asset-library/gallery-1280.png` — the 46-image library rendering.
- `evidence/observability/` — knowledge-test summaries + `reconstruction.json` (what can/cannot be
  reconstructed from historical runs).
- `evidence/gallery/`, `research/observatory/` — supervisor-facing generation galleries.
- `evidence/tailark-baseline/port-manifest.json` — pinned commit `8139698115c1`, 40 file hashes, 9 patch
  rules, asset provenance, build commands.
- `docs/` — `XYZ-SHIRT-RUN-REPORT.md`, `OBSERVABILITY.md`, `COMPOSE-RUN.md`, plus the earlier stage reports
  (SNEAKER-1.1.0, GATE-C, CORPUS-STATUS, SHADCN-DEEP-INVENTORY, …).
- Root-level `langchain-baseline-evidence*.zip` files — archives of the earlier stages.

---

## 13. RULES FOR WHOEVER CONTINUES

1. Never fabricate; mark anything uncertain as uncertain.
2. Never hand-author the app and call it model output.
3. Do not touch `registry/releases/**`, the 55 primitives, or historical `evidence/**`. Never push.
4. Keep the three verdicts separate (functional / source-fidelity / visual) and never let a build pass
   stand in for a website.
5. Use the instrumented client — no separate logging path. Prove delivery with
   `verify-payload-contents.mjs` before claiming the model received anything.
6. Preserve failures in place; the failure catalogue is the most valuable asset in this repo.
7. Budget the *prompt* (context window) as carefully as the output; the 7B model degrades sharply when
   the prompt crowds the window.

## 14. GLOSSARY

**Source-first composition** — retrieve real source and adapt rather than generate from nothing.
**Block / release** — an external component formalised into `registry/releases/<id>/<version>/` with
hashes, contract and manifest; promoted by an `active` pointer.
**Suitability gate** — Python heuristic that filters corpus candidates by capability/domain before the
planner sees them.
**Corpus closure** — the set of files a candidate actually needs (imports, aliases, deps, assets).
**Stage chain** — the ten named pipeline stages in §6.2.
**Attribution categories** — see §8.3.
**Retrieved ≠ delivered ≠ used** — the core observability lesson (§8.4).
