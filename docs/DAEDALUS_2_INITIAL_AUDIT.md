# Daedalus 2.0 — Initial Repository Audit

**Phase 0 deliverable.** Written before any Daedalus 2.0 code exists.
Baseline commit: **`c7442c3`** (`Stage 17: arm A5 … DECISION: A1 kept`), tagged **`daedalus-2-baseline`**.
Branch: **`feature/daedalus-2-architecture`** (created from that commit; `main` untouched).
Audit date: 2026-11-14.

---

## 1. Executive summary

Daedalus is not a greenfield project. It is a **mature, pre-registered research harness** with eleven
frozen addenda, ~16,000 tracked files of run evidence, and a working agent system that has already
answered the question "do more agents help a 7B model?" (answer so far: **no** — A1, the simplest arm,
is the best). Daedalus 2.0 is therefore an **additive** programme: new subsystems in new files, new
arm identifiers, and a hard boundary around everything that produced published numbers.

Three findings shape the whole plan:

1. **The reusable foundation is much larger than the brief assumes.** The harness (arm dispatch, router,
   context trimming, budgets, sandbox, tools, trace/results, checkers, browser validation) already
   exists and works. Phase 1–6 should *extend* it, not rebuild it.
2. **There is no database and no retrieval of any kind.** `router.py` is a 70-line deterministic keyword
   router that selects *playbooks* (6 hand-written rule files). That is the entire "knowledge" story
   today. Parts 4–5 are genuinely new.
3. **The known failure mode of this exact model is architectural over-reach, not missing features.** A2
   (planner + coder + repair) scored 0.375 against A1's 0.85; T (fixed template + worked example) scored
   0.7167 with a held-out-genre collapse to 0.2667. Every D2 arm must therefore be introduced as a
   *separately measurable* condition, and the cheapest hypothesis (better knowledge, better components)
   must be tested before the expensive one (orchestration + repair).

---

## 2. Repository map (verified, not assumed)

```
langchain-baseline/
├── agent-system/        11,998 files   the agent harness + kit + tasks + tests  (the product)
├── evaluation_agent/        77 files   checkers, pre-registered addenda, reports, fixers
├── evaluation/             332 files   blind ratings, LLM judge, calibration, stability probes
├── runner/                  70 files   FROZEN baseline harness (build/check/extract/serve/playwright)
├── logs/                  1,414 files  every sweep log + methodology/challenge record
├── config/                  4 files    prompts.json, prompts_v2set.json, system_prompts.json, models.json
├── results*/                          stored result trees from earlier phases (results, -fixed, -gated, -paid, -sys, -sys-domain, -sysdomain-probe)
├── tests/, judge/, viewer/, evidence-report/
├── human-scores.csv                   human UI/UX scores (research artifact)
├── run-manifest.json, EVIDENCE.md, REPRODUCE.md, REPORT.md
└── docs/                              created by this phase
```

Key sub-trees:

| Path | What it is |
|---|---|
| `agent-system/daedalus_agent/` | the harness: `arms.py` (dispatch + A1 loop), `router.py`, `context.py`, `stages.py` (ModelRunner/Budgets), `sandbox.py`, `tools.py`, `protocol.py`, `checks.py` (frozen-harness adapters), `trace.py`, `results.py`, `config.py`, `cli.py`, `ollama_client.py`, `hosted_client.py`, `arm_kit.py` (T/T0), `arm_fixers.py` (A5), `fixers/` (7 modules) |
| `agent-system/config/` | `agent_config.json` (model, num_predict, budgets, smoke, batch), `site_types.json` (the router's table), `playbooks/`, `playbooks_k1/` (6 rules), `playbooks_k2/` (5 rules), `stages/` (8 stage prompts, incl. v0 variants) |
| `agent-system/tasks/` | 7 dev tasks (`dev-ecom-V1/V2/V3`, `dev-landing-1`, `dev-tasks-1`, `dev-lms-1`, `dev-portfolio-1`) + held-out `test-ecom-V4/V5` |
| `agent-system/templates/daedalus-kit/` | **the existing component library**: `src/kit.jsx` (558 lines, 33 exports), `kit.css` (647 lines), `index.css`, `KIT-USAGE.md`, 5 example apps |
| `agent-system/tests/` | 23 test files, **332 passing** |
| `evaluation_agent/` | `smoke_v2.py`, `smoke_crud.py` (v1) + `smoke_crud_v2.py`, `smoke_fixtures/`, `error-catalog.md` (+ draft CSV), 11 addenda + `.sha256`, `dev-sweep-results.csv`, `routing-audit.md`, `a2-diagnosis.md`, fixer tooling |

## 3. Environment (verified on the target machine)

| | |
|---|---|
| Host | MacBook Air M1, 16 GB RAM (no NVIDIA/CUDA, no GPU rental assumed) |
| Node / npm | **v24.14.1** / **11.11.0** |
| Python | **3.11.15** (`/Users/apple/coding/fyp-research/langchain-baseline/.venv`) |
| Ollama **server** | **0.40.15** (pinned; the CLI client warns 0.21.1 — the *server* is what the harness pins) |
| Models present | `qwen2.5-coder:7b` 4.7 GB, `qwen3:8b` 5.2 GB, `llama3.1:8b` 4.9 GB, `deepseek-coder:6.7b` 3.8 GB |
| JS stack in the template | **React ^19.3.1**, **Vite ^8.3.4**, `@vitejs/plugin-react ^6.1.2`, `oxlint ^1.88.0`, **JavaScript/JSX (no TypeScript)** |
| Python deps | `pytest`, `playwright 1.64.1`, `requests`, `tiktoken`, `python-dotenv`, `PyYAML`, `tenacity`, `websockets`, `xxhash`, `zstandard` — **no numpy, no torch, no SQLAlchemy, no embedding stack** |

Consequence: any embedding model must be added (network + ~GB) or semantic retrieval must be
justified as omitted/lexical. This audit takes the second route and documents it in §8.

## 4. Current architecture (how a run actually works)

1. `python -m daedalus_agent run|batch` → `arms.run_arm(opts)`.
2. Guards: known arm; `require_frozen_for(task)` refuses `set=test` until `FROZEN.json` exists (it does
   **not** exist, by design); run dir `runs/<arm>/<task>/trial-N` is claimed **write-once**.
3. `Tracer` → `trace.jsonl`; **deterministic keyword router** → `site_type` + playbook list; placeholder
   guard; **Ollama version pin** (`VersionDriftError` on drift); `run_start`/`router_decision` events
   record config hashes, task sha256, playbook hashes, seed.
4. `Budgets` (14 model calls, 40 tool actions, 3 repair rounds, 8 turns/stage, 1500 s wall, rollback
   after 2 identical errors) + `ModelRunner` (seed = trial number) + `RunState`.
5. **Arm dispatch** — one of: A1 (single shot), K1/K2 (A1 + rule pack), A5 (A1 + fixers), T/T0 (kit),
   A2 (planner), B (no system prompt), D (sys-domain), A3/A3m (tool loop with sandbox/snapshots).
6. **Extraction → build → gate → runtime**: `runner/extract.py` (needs `// filepath:` + fences),
   `npm install`, `npm run build`, `template_default_gate` (still the pristine starter?), then headless
   Chromium on `dist/` enforcing the no-network/404 rule.
7. `_finalize`: definitive check (decides `valid`), **measurement-only** smoke (`smoke_v2` + `smoke_crud`
   per site type), snapshots `final/src` + `final/dist`, writes `trial.json` / `summary.json` / `run.log`.
8. `batch` walks cells, skips complete ones, honours `STOP` and `--max-minutes` with a **graceful pause**
   (resumable), never kills a stalled generation silently.

## 5. Existing experimental assets (all preserved; none may be modified)

| Arm | Configuration | Result recorded |
|---|---|---|
| **A1** | generic system prompt + routed playbooks, one call, no planner | **21/21 valid, mean 0.8512** (Stage 16, v2 basis) — the incumbent |
| A2 | planner + coder + repair | 4/7 valid, mean 0.375 |
| A3 / A3m | tool loop / tool loop + multi-agent | worse than A1 (see `a2-diagnosis.md`) |
| B | no system prompt | 7 tasks, mean 0.5435 |
| D | sys-domain prompt | 3 tasks, mean 0.7778 |
| K1 / K2 | + knowledge rule packs | K2 14/15 valid, 0.6750 |
| T / T0 | kit template (+ worked example / ablation) | T 16/21, 0.7167 (held-out LMS **0.2667**); T0 2/10, 0.1232 |
| A5 | A1 + deterministic fixers | **21/21 valid, mean 0.8667** — best mean measured, still below the pre-registered +0.03 bar |

Metrics in use: `valid`, `smoke_fraction` (invalid = 0), `smoke_score/applicable/not_found`,
`failure_stage`, A4 best-of-3 upper bound, error-catalog signatures, tokens in/out, wall minutes,
plus (Stage 16/17) example similarity, kit-tamper, fixer harm, and the offline replay. Human/LLM-judge
visual scores live in `evaluation/` and `human-scores.csv`.

## 6. Reusable vs refactor vs new

| Subsystem | Verdict | Why |
|---|---|---|
| Arm dispatch, `RunState`, budgets, trace, results, write-once, batch/resume | **reuse as-is** | battle-tested; D2 arms plug into `ARMS` exactly as A5/T did |
| Ollama client + version pin + seed discipline | **reuse as-is** | the reproducibility spine |
| `checks.py` + `runner/` (build, gate, 404 rule, extract) | **reuse, never edit** | frozen by protocol |
| `sandbox.py` (snapshots/rollback), `tools.py`, `protocol.py` | **reuse** for the repair engine | the A3 machinery is exactly what targeted repair needs |
| `fixers/` (F1–F5) | **reuse** | already validated, 0 harm over 27 valid runs |
| `daedalus-kit` (33 exports) | **extend, do not modify** | it is a frozen artifact; D2 gets a *new* starter that supersedes it |
| `router.py` | **keep for A1; add** a retrieval engine beside it | A1 must stay byte-identical |
| Knowledge (5+6 rule files, `error-catalog.md`, `routing-audit.md`, `a2-diagnosis.md`) | **seed and extend** | real, evidence-backed content — the honest basis for the 100–150-entry KB |
| Everything in Parts 3–7 of the brief (starter, KB, retrieval, orchestration, repair engine) | **new** | does not exist |

## 7. Existing bugs and known weaknesses

Already found and fixed (kept here as a record of the codebase's failure modes): the Stage-15
`smoke_crud` import bug (`smoke_fraction = None` on 15 runs), the trajectory-guard glob one level too
deep, duplicate `check_ids`, C-check ordering, four `conftest` fakes, the `example_block` filepath
label, unregistered trace event types, and in Stage 17 three fixer bugs (F2 cascading, unsafe
data-URI, F4 dropping import names).

Known open weaknesses relevant to D2:

1. **`template_default_gate` is all-or-nothing** — it compares against one pristine template, so a
   *new* starter needs its own gate template; a wrong wiring silently passes the starter page.
2. **Extraction is brittle by design** (needs `// filepath:` labels + fences) — 77 catalog cases;
   F1 mitigates it after the fact rather than at the source.
3. **No file-ownership enforcement**: `arm_kit.restore_template_files` is a coarse restore-and-count, not
   a hash-verified protection boundary. Part 3.6 needs the real thing.
4. **Context is chars/4 estimated, 12,288 tokens**, with no retrieval budget concept (Part 5.6 requires
   context-size controls and retrieval logging).
5. **`smoke_v2` `nf` field is computed after the NOT_FOUND exclusion**, so it always reads 0 for CRUD
   checks — a reporting artefact (Stage 16 §1), not a scoring bug.
6. **Stalled generations are only detected by a human** (`--max-minutes` fires between runs).
7. `runner/serve_domain.py` is untracked/modified in the working tree — pre-existing, not authored here.
   **Left untouched** (it is a historical artifact of an earlier phase).

## 8. Technical decisions taken in this audit (with rationale)

| Decision | Choice | Why |
|---|---|---|
| Knowledge storage | **SQLite + FTS5**, via stdlib `sqlite3` | no DB exists; zero new dependencies; local-first; BM25 ranking built in; single file, easy to version and to test |
| Embeddings / semantic retrieval | **Not installed.** Lexical FTS5 + metadata + a deterministic concept/alias expansion layer; semantic retrieval stays behind a documented interface | No embedding model is present; adding torch/sentence-transformers on a 16 GB M1 for unproven gain contradicts "avoid unnecessary dependencies". The brief explicitly permits omission **with documented justification**. Revisit only if lexical retrieval measurably fails its own relevance tests. |
| CSS strategy | **Keep CSS variables + plain CSS** (extend the kit's approach); **do not introduce Tailwind** | The protected library is already written against a token system; Tailwind would mean rewriting ~45 components and adding a PostCSS pipeline for no measured benefit. Tokens give the same design-system guarantees. |
| Icons | **Local inline SVG set**, zero dependencies | avoids a network install; Lucide can be swapped in later behind the same `<Icon>` API |
| Component tests | **Python + Playwright (already installed) driving the built app**, plus `node --test` / `oxlint` for syntax+lint | zero new JS test dependencies; reuses the repo's established browser-validation path |
| Component file layout | **one file per category** under `ui/` (layout, navigation, actions, forms, feedback, data, commerce, charts, icons) + a barrel `index.js` | 45 single-file components would be needless churn; category granularity still gives a precise protection boundary and a stable manifest path |
| New arms | `D2_KB`, `D2_TEMPLATE`, `D2_KB_TEMPLATE`, `D2_ORCH`, `D2_FULL` — **new ids, new code paths**; A1's code and stored runs untouched | Part 11.1–11.2; also the only way the ladder is interpretable |
| Dev vs test tasks | tune only on the 7 `dev-*` tasks; `test-ecom-V4/V5` stay held out | Part 11.2 / rule 16 |
| Model | `qwen2.5-coder:7b` via Ollama **0.40.15**, seed = trial, unchanged budgets | the comparability spine |

## 9. Migration strategy

```
Phase 0  audit, branch, baseline tag                                  [this document]
Phase 1  daedalus-starter/: tokens + themes + protected component library + manifest
         + protection verifier + docs + demos + tests        (extends daedalus-kit, never edits it)
Phase 2  knowledge base: taxonomy -> structured entries in SQLite, sources recorded
         (seeded from error-catalog.md, routing-audit.md, a2-diagnosis.md, k1/k2 rules)
Phase 3  retrieval engine: metadata + FTS5 keyword + optional semantic; retrieval logging; tests
Phase 4  D2 orchestration: requirement analysis -> retrieval -> architecture -> design spec ->
         implementation, all via JSON contracts, deterministic Python orchestration
Phase 5  repair engine: taxonomy + evidence collection + knowledge-assisted diagnosis +
         targeted patching (reusing sandbox snapshots) + repair history + regression checks
Phase 6  integration: full pipeline + demo apps + protection + determinism verification
Phase 7  experimental prep: D2 arms registered, versions frozen, dev fixtures vs held-out tasks,
         evaluation protocol documented          <-- no test task is ever run before this freeze
```

Each phase ends with: tests run, results recorded, known limitations listed, and a commit.

## 10. Files that must remain untouched

- `runner/**` (all of it), `evaluation_agent/smoke_v2.py`, `smoke_crud.py`, `smoke_crud_v2.py`,
  `smoke_fixtures/**`
- `config/prompts.json`, `config/prompts_v2set.json`, `config/system_prompts.json`
- `agent-system/config/stages/*.md` (all stage prompts), `playbooks/`, `playbooks_k1/`, `playbooks_k2/`,
  `site_types.json`
- `agent-system/tasks/*.json` (dev and held-out alike)
- `agent-system/templates/daedalus-kit/**` (frozen; D2 gets its own starter)
- A1's code path: `arms.py::_run_a1`, `_single_shot`'s A1 semantics, `ARMS` entries A1/A2/A3/A3m/B/D/K1/K2/T/T0/A5
- every existing run tree (`runs/**`, `results*/**`), every `*.sha256`, `MANIFEST.json`, `run-manifest.json`,
  `logs/**` (append-only), `evaluation/**`, `human-scores.csv`
- `FROZEN.json` — must **not** be created until Phase 7 is complete and the protocol says so

## 11. Implementation risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| **D2 loses to A1** (the A2/T precedent) | the whole programme yields a negative result | the ladder tests KB and template *before* orchestration; every arm is separately measurable; a negative result is reportable, not hidden |
| Context overflow on a 12,288-token window | retrieval that injects too much makes things worse | retrieval budget as a first-class configurable; log retrieved ids + context size per call; evaluate limits empirically (Part 5.6) |
| Protected-library friction | a model blocked by a missing primitive may produce worse code | `shared/` (controlled) + `generated/` (model-owned) escape hatches; an explicit extension procedure instead of silent edits |
| Manifest drift | a manifest that lies about the code is worse than none | manifest is **generated from source** by a script and verified in CI-style tests; the protection verifier hashes the files |
| M1 memory / wall-clock | builds + Chromium + Ollama on 16 GB; Stage 16 already hit 8-hour stalls | cooldowns, `--max-minutes` pauses, one model at a time, no parallel builds during runs |
| Frozen-gate interaction with a new starter | silently passing the starter page would invalidate every D2 number | a D2-specific gate template is built and a deliberate "unchanged starter page" test must **fail** the gate — same rule that caught arm T |
| Scope | the brief is a multi-week programme | phases are independently deliverable and committed; partial results are reported as partial |
| Research validity | tuning on held-out tasks or re-using dev task ids would void the study | strict dev/held-out separation; `FROZEN.json` absent; addendum-style pre-registration before any D2 sweep |

## 12. What this phase did *not* do

No source file was modified, no dependency was installed, no result directory was read or written, and
no D2 implementation exists yet. `docs/` was created and this audit is its first file; the branch and
the `daedalus-2-baseline` tag are the only repository state changes.

**Proceeding to Phase 1.**
