# Gate A — Repository Audit and Isolation

**Status: complete.** Branch `feature/daedalus-source-first` created from
`feature/daedalus-2-architecture` @ `088979d02c76cbf10f57836b528e117aed09072f`.
No historical file was modified. Everything below is evidence gathered from the working tree, not
assumption.

---

## A1. Isolation (SHA-256 inventories, not just `git status`)

- New branch: `feature/daedalus-source-first`. New dir: `daedalus-source-first/`.
- Scanned historical roots: `daedalus-d3 daedalus-d4 daedalus-d5 daedalus-d6 source-aware
  daedalus-starter daedalus-knowledge research runner/serve_domain.py`
  (excluding `node_modules dist .git __pycache__ .pytest_cache .venv .cache`).
- **Before: 3175 files. After: 3175 files. `diff` = IDENTICAL (0 differences).**
- Evidence: `docs/historical-inventory-before.sha256`, `docs/historical-inventory-after.sha256`,
  `docs/isolation-check.txt`.
- The working tree contained only untracked entries (D3–D6, `source-aware`, `research`,
  `runner/serve_domain.py`), so `git switch -c` could not overwrite any uncommitted work. No conflict
  arose; the worktree fallback was not needed.

## A2. Environment (verified on this machine)

| Component | Observed | Note |
|---|---|---|
| Node / npm | `v24.14.1` / `11.11.0` | matches D6 `engines.node` |
| Python | `3.11.15` (`langchain-baseline/.venv`) | D6 controller runtime |
| Docker | `29.3.1`, **daemon UP** | used for pinned `mysql:8.4` |
| MySQL (installed) | **client + server `9.7.2` (Homebrew `mysql@9.7`)** | **not 8.4** — see decision below |
| Ollama | server `0.40.16` | CLI warns `0.21.1` (server is what matters) |
| Qwen model | `qwen2.5-coder:7b`, ID prefix `dae161e27b0e` | matches D6 `DIGEST dae161e2…`; full-digest pin checked in the Gate B preflight |

**MySQL decision.** The brief mandates **MySQL 8.4 InnoDB**. The host has 9.7.2, not 8.4. Per the
locked decision ("prefer a pinned MySQL 8.4 Docker service"), the new architecture targets the pinned
**`mysql:8.4` Docker image** (Docker daemon is up). The host 9.7.2 install is left untouched and is
*not* used by the new system. If the image cannot be pulled, this is reported as a blocker rather than
silently substituting 9.7.

## A3. UI foundation — compatibility audit and decision

**All supplied examples are shadcn/ui on Radix. No example uses Base UI** (grep for
`@base-ui-components` across the workspace: no matches). Two lineages exist:

| Project | Lineage | React | Tailwind | shadcn style | Router | `src/components/ui` |
|---|---|---|---|---|---|---|
| `chat-connect` | Lovable / TanStack Start (SSR) | 19.2 | 4.2 (`@tailwindcss/vite`, `tw-animate-css`) | new-york | TanStack | **46** |
| `your-ecom-hub` | Lovable / TanStack Start | 19.2 | 4.2 | new-york | TanStack | **46** |
| `cozy-coffee-corner` | Lovable / TanStack Start | 19.2 | 4.2 | new-york | TanStack | 46 |
| `task-trellis-team` | Lovable / TanStack Start | 19.2 | 4.2 | new-york | TanStack | 46 |
| `darcode-canvas` | Vite SPA | 18.3 | 3.4 (`tailwindcss-animate`) | default | React Router 6 | **49** |
| `umar-khan-s-animated-vision` | Vite SPA | 18.3 | 3.4 | default | React Router 6 | 49 |
| `bard-s-forge`, `dark-face-forge` | Vite SPA | 18 | 3 | default | React Router 6 | — |
| `daedalus-template` | Vite SPA | 18.3 | 3.4 | default | React Router 6 | 9 (deliberate subset) |

Primitives verified framework-agnostic: `button.tsx`/`card.tsx` import only `react`, `@radix-ui/*`,
`class-variance-authority` and `cn` (`clsx` + `tailwind-merge`); `chart.tsx` adds `recharts`. They do
not depend on Next.js or TanStack APIs and are importable into a client-only Vite SPA.

### Decision (one coherent foundation, pinned)

- **Base:** shadcn/ui on **Radix** — style `new-york`, baseColor `slate`, `cssVariables: true`,
  icons `lucide-react`.
- **React 19** + **TypeScript/TSX** + **Vite** + **Tailwind CSS 4** (`@tailwindcss/vite`,
  `tw-animate-css`, CSS-first `@theme` tokens) + `class-variance-authority` + `clsx` +
  `tailwind-merge` + `react-router-dom`.
- **Primitive source:** the React 19 / Tailwind 4 / `new-york` examples (`chat-connect`,
  `your-ecom-hub`, `cozy-coffee-corner`, `task-trellis-team` all ship the same 46). Extend to the ~55
  target with the additional supported shadcn components (e.g. `native-select`, `empty`, `field`,
  `item`, `button-group`, `input-group`, `kbd`, `spinner`, `sonner`, `chart`).

**Rationale:** the richest, most modern primitive set (46) exists in exactly this configuration, so
the components we ingest in Gate C will match without adaptation of the base. React 19 is the locked
decision and is what the newer examples use.

**Rejected:** (a) **Base UI / Nova** — absent from every supplied example; adopting it would mix bases
and break the examples' Radix imports. (b) **React 18 / Tailwind 3.4 / `default`** — present in the
Vite-SPA lineage, but older and a poorer match to the newer supplied components. The TanStack
Start-specific parts (Router/Start, nitro, drizzle, supabase) are **not** adopted — the foundation is
a client-only Vite SPA.

Exact versions are pinned and locked in Gate B (`foundation/web/package.json` +
`package-lock.json`), and recorded in the freeze manifest.

## A4. D6 reuse map (single-DB aware) — with source hashes

Hashes are SHA-256 of the D6 file at audit time.

| D6 source | sha256 (prefix) | Action | Change |
|---|---|---|---|
| `run.py` | `cbc3532d` | copy → adapt | `STARTER`/`FREEZE` → new TS foundation; MySQL checks |
| `capabilities.py` | `4b7a1074` | copy → adapt | source graph from JSON/MySQL, not `symbols.sqlite` |
| `controls.py` | `9b678a9f` | copy → adapt | MySQL app for deterministic controls |
| `browser.py` | `74a77dfd` | copy → adapt | isolated MySQL test DB; bridge runs the TS server |
| `preview.py` | `253abc6b` | copy → adapt | new foundation paths; MySQL data dir |
| `model/agent.py` | `58363357` | copy **verbatim** | pinned Qwen + schema/grammar/retry unchanged |
| `model/grammar.py` | `e53bf648` | copy **verbatim** | GBNF compiler unchanged |
| `model/gguf_worker.py` | `fd5fb6b1` | copy **verbatim** | socketless CPU fallback unchanged |
| `library/index.mjs` | `790d74fe` | copy → adapt | index `.ts/.tsx`; **emit deterministic JSON/MySQL, not `symbols.sqlite`** |
| `knowledge/agent.py` | `93051b34` | copy → adapt | **MySQL FULLTEXT + explicit-ID/signature fallbacks**, not sqlite |
| `knowledge/build.py` | `aae18d79` | copy → adapt | emit MySQL rows |
| `knowledge/concepts.py` | `a383f1fa` | copy → adapt | emit MySQL rows |
| `knowledge/guides.py` | `5e01eefb` | copy → adapt | concept source for MySQL import |
| `knowledge/reference.py` | `ae5e7627` | copy → adapt | tokenizer/reference helpers |
| `knowledge/evaluate.py` | `35dd9596` | copy → adapt | retrieval eval on MySQL |
| `tests/test_pipeline.py` | `e62f5435` | copy → adapt | MySQL fixtures |
| `tasks/lantern-kiln.json` | `e6ffb722` | copy → reference | frozen task/archive pin (historical) |
| `starter/**` (27 files) | `library/v1/manifest.json` `c58802fa` | **reference only** | rebuilt as TS/TSX + Tailwind + shadcn |
| `library/v1/symbols.sqlite` | `baac8c80` | **historical** | not a runtime dependency (see §A5) |
| `evidence/lantern-kiln-verified/summary.json` | `126d80a8` | **preserve** | D6 verification receipt |

## A5. Single-database enforcement, source & risk inventory

**No runtime SQLite.** The new system must not depend on `symbols.sqlite`, `graph.sqlite`,
`concepts-v1.sqlite`, any FTS5 index, or `node:sqlite` (`DatabaseSync`). These D6 files stay on disk
untouched but are never read/written by the new runtime (except the D6 integrity replay below).

- Repository graph → deterministic JSON artifact (`foundation/web/source-graph.json`) and/or MySQL
  `daedalus_registry` tables.
- Knowledge retrieval → MySQL `FULLTEXT` (InnoDB, boolean mode) + exact concept-ID and error-signature
  fallbacks (short tokens like `id`/`db`/`jwt` are handled by the fallbacks).
- A test greps the new tree for `sqlite`/`DatabaseSync`/`fts5` and fails if any appears in runtime
  code paths.

**Reusable assets:** D6 modules above; `daedalus-starter` protection/verification pattern;
`source-aware/registry.json` v4.0.0 (registry seed); `daedalus-knowledge` (62 entries, retrieval
queries); `daedalus-d3`/`daedalus-d4` (oxc AST, controller/registry/sandbox/verification references);
`daedalus-template` (TS/shadcn scaffold reference, now superseded by the Tailwind 4 decision).

**Licensing/provenance:** anything imported from the workspace examples must carry provenance
(project, path, sha256, license). Primitives are MIT-family shadcn/Radix (package licenses recorded in
the lockfile); re-verify per file when copied in Gate B/C.

| Risk | Severity | Mitigation |
|---|---|---|
| Host MySQL is 9.7, not 8.4 | High | Use pinned `mysql:8.4` Docker; report blocker if unavailable; never substitute silently |
| Ollama full digest not yet re-verified | Medium | Hash check in the Gate B preflight before any inference |
| SQLite creeps back into runtime | High | Grep guard test + code review; JSON/MySQL only |
| Base-UI/Radix mixing | Medium | One base chosen (Radix); any odd component isolated behind an adapter and documented |
| Tailwind 4 token model differs from D6 CSS vars | Medium | Adopt the Tailwind-4 `@theme`/oklch token contract from the examples |
| Frozen-primitive friction | Medium | `shared/` + `generated/` ownership zones (D2 pattern) + documented extension procedure |
| D6 pipeline regression from copies | High | D6 integrity replay below; copies live only in the new dir |
| Historical work disturbed | High | SHA-256 inventory before/after (A1) |

**D6 integrity check (to run in Gate B preflight):**
`cd daedalus-d6 && ../.venv/bin/python run.py replay --archive runs/lantern-kiln` → expect `passed`.

---

## Gate A result

Isolation PASS · environment recorded · UI foundation chosen and pinned (React 19 + TS + Vite +
Tailwind 4 + shadcn/Radix new-york) · D6 reuse map with hashes · single-DB rule set. **No blockers to
Gate A.** Proceeding to Gate B (vertical slice first, then freeze).
