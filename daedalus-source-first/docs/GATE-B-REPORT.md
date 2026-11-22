# Gate B — frozen foundation, MySQL backend, reference application

**Status: complete and verified.** Branch `feature/daedalus-source-first`.
Every claim below maps to a command whose raw output is in `evidence/gate-b/`.

## What was built

| Area | Path | Summary |
|---|---|---|
| Web foundation | `foundation/web/` | React 19.2 + TypeScript/TSX + Vite 8.1.5 + Tailwind CSS 4.3.5 (`@tailwindcss/vite`, `tw-animate-css`) + shadcn/ui on **Radix** (`new-york`, slate, CSS variables, lucide icons). **55 frozen primitives** in `src/components/ui/**`. |
| API | `foundation/api/` | Node 24 + Express 5.3 + TypeScript + `zod` 4 + `mysql2` 3.15. Routes → services → repositories; shared pool with **parameterized queries**; ordered `.sql` migrations + runner; scrypt password hashing, token sessions, `x-site-request` CSRF guard, admin gate, optimistic `revision`. |
| Database | `foundation/db/` | Pinned **`mysql:8.4`** Docker service (InnoDB, utf8mb4). Isolated databases `daedalus_app_ref`, `daedalus_app_test`, plus `daedalus_knowledge`/`_registry`/`_research`. Least-privilege users `daedalus_app` (only `daedalus_app_%`) and `daedalus_ctl` (meta DBs). |
| Verification | `scripts/` | `gateB.sh` (one command), `verify_browser.py` (Chromium → Express → MySQL with DB assertions), `negative-tests.sh`, `preview.py` + `Open Foundry.command` launcher. |
| Integrity | `foundation/web/tools/` | `generate_manifest.py` (source → manifest), `verify_protection.py` (hash + truth + tamper self-test), `check_imports.mjs` (resolves every `@/` import). |

## UI foundation decision (recorded)

All supplied examples are **shadcn on Radix**; none use Base UI. The richest, most modern
primitive set (46) exists in the React 19 / Tailwind 4 / `new-york` lineage
(`chat-connect`, `your-ecom-hub`, `cozy-coffee-corner`, `task-trellis-team`), so the foundation
adopts that base — **without** the TanStack Start/SSR wrapper. Rejected: Base UI/Nova (absent
from every example; would mix bases) and React 18 / Tailwind 3.4 (older). **55** primitives =
46 copied + 9 authored (`native-select`, `input-group`, `field`, `empty`, `spinner`, `button-group`,
`item`, `kbd`, `direction`). All exact versions are pinned in `package.json` + committed lockfiles.

## Single-database rule honoured

The new runtime uses **MySQL only**; it has no dependency on D6's `symbols.sqlite`, the knowledge
SQLite files, FTS5, or `node:sqlite`. Historical D6 SQLite files remain on disk untouched.

## Verification results (raw)

| Check | Command | Result |
|---|---|---|
| MySQL provisioned | `docker compose ... up -d` + `SHOW DATABASES` | `8.4.11`, 5 `daedalus_*` DBs, 2 restricted users |
| API tests | `npm test` (foundation/api) | **5/5 pass** (seed, auth guard, CSRF, 404, full CRUD + revision) |
| Web build | `npm run build` | **50 modules, 165 ms, exit 0** |
| Web lint | `npm run lint` (oxlint) | **0 warnings, 0 errors** on 67 files |
| Protection | `verify_protection.py` | **55 protected files intact, manifest truthful** |
| Import integrity | `check_imports.mjs` | **68 files, every `@/` import resolves** |
| Browser E2E | `verify_browser.py` | **12/12 checks** (see below) |
| D6 integrity | `run.py replay --archive runs/lantern-kiln` | **passed** |
| Historical files | SHA-256 inventory before/after | **unchanged** |

### Browser checks (Chromium → Express → MySQL)

browse renders headline + search · no horizontal overflow at 375/768/1280 px · search filters ·
detail route · admin guarded before sign-in · admin sign-in reaches dashboard · **create persists
(revision 1)** · **edit persists across reload (revision 2)** · **delete removes from MySQL** ·
no uncaught browser/console errors. Screenshots at three widths are in `evidence/gate-b/` and the
1280 px shot was visually confirmed to render real content (cards, badges, footer).

### Negative tests (fail closed)

1. **Protected-component modification rejected** — tamper self-test detects `modified protected file`.
2. **Invalid `@/` import rejected** — the checker exits non-zero on an unresolved import.
3. **API failure reported accurately** — an unauthorized write returns `401 {"error": "Administrator access required."}`.

## Acceptance criteria (from the brief)

| # | Criterion | Evidence |
|---|---|---|
| 1 | Reference React site renders in Chromium | `browse-*.png`, vision-confirmed |
| 2 | CRUD persists through Express into MySQL | DB assertions in `browser-report.json` |
| 3 | Loading / failed / unauthorized / duplicate handled | API tests; 401/403/409/400 paths |
| 4 | Works at 375 / 768 / 1280 px | overflow checks + screenshots |
| 5 | Frozen UI files pass hash checks | `verify_protection.py` (55 files) |
| 6 | Real execution logs + browser evidence | `evidence/gate-b/` (logs, screenshots, JSON) |
| 7 | Historical D6 files/runs unchanged | SHA-256 inventory identical |

## Research integrity

The reference application is **Daedalus-authored, not Qwen-generated**. Qwen has not been used in
Gate B. The first TSX-composition test is Gate C/D and will report model-authored lines, reused code,
static validity, UI quality and functional behavior as five separate dimensions.

## Known limitations / deferred

- Knowledge-graph and component-registry **MySQL tables are provisioned but not yet populated** (Gate C).
- `foundation/web` `package.json` pins exact versions; lockfiles are committed. `@tailwindcss/vite`
  and `tailwindcss` are held at `4.3.5` (4.2.x does not support Vite 8).
- The launcher serves the app on the dev API port with the `daedalus_app_ref` database; the MySQL
  container is left running after verification.
- No git commit was made (not requested). All new files are under `daedalus-source-first/`;
  `daedalus-d3…d6`, `source-aware`, `research` remain untracked and unchanged.

## Reproduce

```bash
cd langchain-baseline/daedalus-source-first
bash scripts/gateB.sh           # MySQL + API tests + web build/lint + integrity + negatives + browser
open "Open Foundry.command"     # interactive preview (build first: cd foundation/web && npm run build)
```
