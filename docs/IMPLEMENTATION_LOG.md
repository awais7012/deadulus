# Daedalus 2.0 — implementation log

Append-only. One entry per phase (or per significant change inside a phase): what changed, which files,
what was run, the result, and what is still wrong.

---

## Phase 0 — audit and safety (complete)

**Changed:** nothing in the existing system. Created the branch `feature/daedalus-2-architecture` from
`c7442c3` and the annotated tag **`daedalus-2-baseline`**; created `docs/`.

**Files added:** `docs/DAEDALUS_2_INITIAL_AUDIT.md`, this log.

**Verified before writing anything:**
`git log`/`status` (main clean but for a pre-existing untracked `runner/serve_domain.py`, left alone);
the full test suite of the existing harness (**332 passed**); the environment — Node v24.14.1,
npm 11.11.0, Python 3.11.15, **Ollama server 0.40.15** with `qwen2.5-coder:7b` present.

**Findings that shaped the plan:**
1. The reusable foundation is large (harness, checkers, kit, tasks, evaluation) — Phase 1–6 extend it.
2. There is **no database and no retrieval** anywhere; `router.py` is a keyword router over six rule
   files. Parts 4–5 are genuinely new.
3. The 1.x evidence says the failure mode of this model is architectural over-reach (A2 0.375 vs A1
   0.85), so the ladder must test the cheap hypotheses (knowledge, components) before orchestration.

**Decisions taken:** SQLite + FTS5 (no new dependency, local-first); **no** embedding stack, with
semantic retrieval left behind an interface and its omission justified in the audit; no Tailwind; local
SVG icons; Python/Playwright component tests; category-level component files; new arm ids for D2.

**Limitations:** the audit's "reusable" verdicts are based on reading the implementation, not on
re-running every arm.

---

## Phase 1 — component library and starter (complete)

**Changed:** added a new top-level application, `daedalus-starter/`. Nothing outside it was modified.
The frozen `agent-system/templates/daedalus-kit/` was used as a **reference only** (a lesson from the
kit's held-out collapse: the new library is bigger, but it is not genre-bound).

**Added:** 40 files.

| area | files |
|---|---|
| styles | `src/styles/{tokens,themes,globals}.css` (tokens + 3 themes × light/dark + 900 lines of component CSS) |
| protected library | `src/components/ui/{layout,navigation,actions,forms,feedback,data,commerce,charts,icons}.jsx` + `index.js` — **63 components** |
| controlled zone | `src/components/shared/{lib.js,hooks.jsx,layouts.jsx}` + `lib.test.js` |
| model-owned zone | `src/components/generated/README.md` |
| demos | `src/demos/{Storefront,SaasLanding,Dashboard,TaskManager,Portfolio}.jsx` + `src/lab/ComponentLab.jsx` |
| app | `src/{App.jsx,main.jsx}`, `src/data/sample.js`, `index.html`, `vite.config.js`, `package.json`, `.gitignore` |
| tooling | `tools/{generate_manifest,generate_docs,verify_protection,check_demos,check_components}.py`, `tools/demo-checks.json` |
| generated docs | `COMPONENT-MANIFEST.json`, `PROTECTED-FILES.json`, `COMPONENT-LIBRARY.md`, `COMPONENT-USAGE.md`, `DESIGN-SYSTEM.md` |

**Verification run (all from `daedalus-starter/`):**

| command | result |
|---|---|
| `npm run build` | **✓ 34 modules, built in ~95 ms** |
| `npm run lint` (oxlint) | **0 warnings, 0 errors** on 23 files |
| `node --test src/components/shared/lib.test.js` | **11/11 pass** (total-function contract for every helper) |
| `python3 tools/verify_protection.py` | 10 protected files intact, manifest truthful, ownership respected |
| `../.venv/bin/python tools/check_components.py` | **40/40 behaviour checks pass** |
| `../.venv/bin/python tools/check_demos.py` | **5/5 demos pass at 375/768/1280 px**, with functional assertions |

**Defects found by that verification and fixed (not explained away):**

1. `TaskManager` imported `EmptyState` from `data.jsx`; it lives in `feedback.jsx` — caught by the real
   build (`MISSING_EXPORT`).
2. `IconButton` rendered a `<button>` inside a `<button>` (invalid DOM, broken keyboard use) and read
   `process.env.NODE_ENV`, which does not exist in a browser bundle.
3. The tab strip used `overflow-x: auto`, which showed as horizontal overflow at 375 px; it now wraps.
4. The charts' screen-reader fallback `<table>` has a content-driven layout width, so it reported a
   378 px box on a 375 px viewport. Fixed twice: the clipped wrapper, then — since the *document* no
   longer scrolled — the overflow checker was made honest (element-level reports ignore clipped or
   visually-hidden boxes; the document-level check remains unconditional and is the authority).
5. `StatCard` rendered a fake `0` for a missing or non-finite value; it now renders an em dash (never
   invent a number).
6. `ChartContainer` accepted a `height` prop it never used (oxlint caught it).
7. The component test itself was wrong twice (a switch assertion that assumed an off state, and
   unscoped locators that matched the demo chooser) and once its lab fixture broke a real rule (an
   external image URL caused a network request, which a static app must never make).

**Limitations / not done in this phase:**

- `DatePicker` is **not** implemented: it needs a dependency or a large hand-rolled calendar, and the
  brief allows omitting what is not justified. Documented instead of stubbed.
- No contrast automation and no screenshot *comparison* baseline (see `DESIGN-SYSTEM.md`).
- `src/lab/ComponentLab.jsx` is starter scaffolding, excluded from the manifest and unused by demos.
- The starter links the frozen template's installed `node_modules` (`agent-system/.cache/vite-nm/`)
  rather than installing its own, so its dependency set is exactly the template's. A standalone
  `npm install` is expected to work but has not been exercised.

**Next:** Phase 2 — the knowledge base (taxonomy → structured SQLite entries, sourced and versioned,
seeded from `error-catalog.md`, `routing-audit.md`, `a2-diagnosis.md` and the K1/K2 rule packs).
