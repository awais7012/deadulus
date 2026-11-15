# Template-arm environment correction — audit

**What this fixes.** In panel v1, `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE` received a usage sheet
saying *"Import them from `@/components/ui` … the library is protected (do not edit it)"*, while the
harness prepared **every** arm's project from the plain Vite template — no `src/components/`, no `@`
alias. Both arms therefore failed at `failure_stage=build`, and those failures carried no information
about the sheet (see `STAGE18-PANEL-RESULTS.md` §3 and `docs/EXPERIMENT_FREEZE_AUDIT.md` §8).

**What was approved, and what this implements.** Prepare those two arms' project from `daedalus-starter`
so the library is present, keeping the sheet, KB, checkers, tasks, seeds, thresholds and rules unchanged.
Addendum 12 §3 registers exactly that treatment: *"the project is the Daedalus starter … with the
protected library present … the model may write only `src/App.jsx`, `src/data/**`,
`src/components/generated/**` and its own stylesheet; library files are restored byte-for-byte and every
write attempt is counted as a tamper event."*

---

## 1. Verified counts (measured, not assumed)

| item | value | how verified |
|---|---|---|
| components in the library manifest | **63** across 9 categories (`actions` 5, `charts` 6, `commerce` 6, `data-display` 8, `feedback` 11, `forms` 8, `icons` 2, `layout` 10, `navigation` 7) | `daedalus-starter/COMPONENT-MANIFEST.json`, parsed from source |
| named exports in the nine `ui` modules | **64** (the manifest's 63 components plus exported helpers such as `space`; a couple of hook exports are grouped differently in the manifest) | regex over `src/components/ui/*.jsx` |
| protected files | **10** — the nine `ui` modules and `src/styles/tokens.css` | `daedalus-starter/PROTECTED-FILES.json` |
| overlay files authored/copied | **19** | `agent-system/templates/d2-template-lite/OVERLAY-MANIFEST.json` |
| overlay combined sha256 | **`fa92bed48069af3ed1fe0af6c1b2a3b2e3aae0dc73fca50b87ee416aab51c5f0`** | builder, reproducible (`--check` returns True) |
| overlay size on disk | 176 KB of library + styles | `du` |

## 2. File list: source → destination

Copied from `daedalus-starter/` into the overlay (and therefore into every template-arm project):

| # | source | destination |
|---|---|---|
| 1 | `src/components/ui/index.js` | `src/components/ui/index.js` |
| 2 | `src/components/ui/actions.jsx` | `src/components/ui/actions.jsx` |
| 3 | `src/components/ui/charts.jsx` | `src/components/ui/charts.jsx` |
| 4 | `src/components/ui/commerce.jsx` | `src/components/ui/commerce.jsx` |
| 5 | `src/components/ui/data.jsx` | `src/components/ui/data.jsx` |
| 6 | `src/components/ui/feedback.jsx` | `src/components/ui/feedback.jsx` |
| 7 | `src/components/ui/forms.jsx` | `src/components/ui/forms.jsx` |
| 8 | `src/components/ui/icons.jsx` | `src/components/ui/icons.jsx` |
| 9 | `src/components/ui/layout.jsx` | `src/components/ui/layout.jsx` |
| 10 | `src/components/ui/navigation.jsx` | `src/components/ui/navigation.jsx` |
| 11 | `src/components/shared/hooks.jsx` | `src/components/shared/hooks.jsx` |
| 12 | `src/components/shared/layouts.jsx` | `src/components/shared/layouts.jsx` |
| 13 | `src/components/shared/lib.js` | `src/components/shared/lib.js` |
| 14 | `src/styles/tokens.css` | `src/styles/tokens.css` |
| 15 | `src/styles/themes.css` | `src/styles/themes.css` |
| 16 | `src/styles/globals.css` | `src/styles/globals.css` |

Authored for the overlay (not copied from the starter):

| # | file | why |
|---|---|---|
| 17 | `vite.config.js` | the plain template's config plus the `@` → `./src` alias (the library's published import path) |
| 18 | `src/main.jsx` | the starter's entry wiring (`ErrorBoundary` + `ToastProvider` + `styles/globals.css`), without the starter's demo picker |
| 19 | `src/App.jsx` | the **neutral placeholder** page; a project whose App equals this file fails the template gate |

**Removed** from the plain template copy: `src/index.css`, `src/App.css` (the new entry imports
`styles/globals.css` instead; the overlay is otherwise a superset of the plain template).

**Excluded on purpose:** the five demo apps (`src/demos/**`), the starter's own `App.jsx`/pages,
`src/data/**`, `src/lab/**`, `PROTECTED-FILES.json`, `COMPONENT-MANIFEST.json`, docs and tests.
`shared/lib.test.js` is excluded both as a test and because it imports `node:test`, which the harness's
`ALLOWED_BARE` rule would reject.

## 3. Dependency graph

```
sheet import:  @/components/ui            (the alias, resolved by the overlay's vite.config.js)
                        |
                        v
barrel:         src/components/ui/index.js -> the nine ui modules
                        |
                        v
ui modules:     actions | charts | commerce | data | feedback | forms | icons | layout | navigation
                each -> 'react' and, where needed, './icons.jsx'
                        ^
                        |
shared hooks:   src/components/shared/{hooks,layouts}.jsx -> ../ui/feedback.jsx, ../ui/layout.jsx,
                ../ui/navigation.jsx, 'react'        (lib.js -> 'react' only)
                        |
                        v
styles:         src/styles/globals.css -> @import "./tokens.css" and "./themes.css"
                        |
                        v
entry:          src/main.jsx -> ./App.jsx, @/components/shared/hooks.jsx, @/components/ui/feedback.jsx,
                react, react-dom/client, ./styles/globals.css
```

**Packages required: `react` and `react-dom` only.** Both the starter and the runner template declare
`react@^19.3.1` / `react-dom@^19.3.1` (plus `vite`, `@vitejs/plugin-react`, `oxlint` as dev deps), i.e.
the dependency sets are identical, so **nothing had to be downloaded**. Verified: `npm install` and
`npm run build` in a freshly prepared overlay project both exit 0 with no network fetch, and the builder
rejects any overlay file with a bare import outside `react`/`react-dom`.

## 4. Exact changes to the harness

| file | change | effect on the plain arms |
|---|---|---|
| `runner/check.py` | `check_react(attempt_dir, npm, template_dir=None)`; the gate uses `template_dir or _TEMPLATE_DIR` | **none** — callers pass two arguments, so the pristine template is used exactly as before |
| `agent-system/daedalus_agent/arms.py` | `_single_shot` prepares template arms with the overlay, records a `template_env` note, calls `restore()` after extraction, passes `template_dir` **only** for template arms, attaches `template_discipline` | **none** — the plain call shape is unchanged (this was caught by the existing suite and fixed: `check_react(project, npm)` for every non-template arm) |
| `agent-system/daedalus_agent/arms.py` | `apply_template_discipline(...)` — the pure rule: any tamper ⇒ invalid, score 0 | none |
| `agent-system/daedalus_agent/d2_template_env.py` | **new** — overlay discovery, `prepare`, `restore`, allowed zones, prompt-import resolution | none (never imported on a plain-arm path) |
| `agent-system/tools/make_d2_template_overlay.py` | **new** — deterministic overlay builder with self-checks | none |
| `agent-system/daedalus_agent/cli.py` | `_resolve_runs_root` keeps the exploratory condition isolated *under* an explicit `--runs-root` | none |

**Writable zones** (addendum 12 §3): `src/App.jsx`, `src/App.css`, `src/index.css`, `src/styles/app.css`
(the app's own stylesheets), `src/data/**`, `src/components/generated/**`. Everything else — the nine
`ui` modules, `shared/**`, `styles/tokens.css|themes.css|globals.css`, `main.jsx`, `vite.config.js`,
`index.html`, `package.json` — is restored byte-for-byte from the overlay and counted as **tamper**.

## 5. Per-arm environment

| arm | project source | library present | `@` alias | sheet |
|---|---|---|---|---|
| `A1` | `runner/.cache/vite-react` (plain) | no | no | no |
| `D2_KB` | `runner/.cache/vite-react` (plain) | no | no | no |
| `D2_TEMPLATE_LITE` | plain template **+ overlay** (`fa92bed4…`) | **yes** (63 components, 10 protected) | **yes** | yes (≤15 components, ≤3 KB) |
| `D2_KB_TEMPLATE_LITE` | plain template **+ the same overlay** | **yes** | **yes** | yes + knowledge |
| `D2_KB_WEB` | `runner/.cache/vite-react` (plain) | no | no | no |

Both template arms receive the **identical** overlay: preparation is compared by file manifest and by the
overlay digest, and repeated preparation of the same arm is byte-identical.

## 6. Validation results

`logs/arm-pipeline-fixtures.txt` — the mandatory pre-panel test, no model calls:

| check | result |
|---|---|
| four fixtures (booking, dashboard, blog, quiz) × five arms through that arm's own preparation → extraction → restore → build → `check_react` → nine checks | **20/20 cells, 9/9 checks each** (template arms use fixtures written against `@/components/ui`) |
| an unchanged starter page fails the gate | **PASS** — real build, `stage=template_default`, `template_app=True` |
| a protected-file edit | **PASS** — restored byte-for-byte, `tamper=['src/components/ui/layout.jsx']`, rule gives `valid=False, smoke_score=0` |
| every import path an arm's prompt names resolves in that arm's project | **PASS** — template arms `['@/components/ui']` resolves; `A1`/`D2_KB`/`D2_KB_WEB` reference no path at all |
| plain arms' projects unchanged (panel v1 dirs vs the pristine template) | **PASS** — 4/4 sampled cells: every file the model did not write is byte-identical to the template |
| overlay project installs and builds offline | **PASS** — `npm install` exit 0, `npm run build` exit 0, `dist/index.html` present |
| overlay reproducibility | **PASS** — `make_d2_template_overlay.py --check` returns True |
| unit tests (`tests/test_stage18_panel.py`) | **27 passed**, including: plain arms never receive the library; both template arms have identical overlay hashes; repeated preparation is identical; stale template files cannot appear in a plain preparation; every sheet import resolves; a protected write is restored and counted; the pure tamper rule; the sheet/KB/retrieval hashes unchanged |

## 7. Manifest hashes (panel-freeze v2)

| artefact | sha256 |
|---|---|
| overlay combined digest | `fa92bed48069af3ed1fe0af6c1b2a3b2e3aae0dc73fca50b87ee416aab51c5f0` |
| `d2_template_env.py` | recorded in `PANEL-FREEZE.json` → `artifacts.d2_template_env_sha256` |
| `make_d2_template_overlay.py` | recorded in `PANEL-FREEZE.json` → `artifacts.overlay_builder_sha256` |
| `arms.py`, `cli.py`, `runner/check.py` | recorded in `PANEL-FREEZE.json` |
| the ten protected files (individually) | recorded in `PANEL-FREEZE.json` → `template_environment.protected_files` |

## 8. Residual confounds (stated, not hidden)

1. **The treatment is now "the sheet *plus* access to this library infrastructure", not the wording
   alone.** The two template arms differ from A1 in the prompt *and* in the project they are handed.
   That is what addendum 12 registered, but it means the panel cannot attribute an effect to the sheet
   text by itself; it tests the registered bundle.
2. **The library is this project's own artifact.** Its design (tokens, component API, three themes) is
   part of the treatment, not a neutral baseline.
3. **The placeholder page is part of the environment.** It gives every template-arm run a valid build
   before the model writes anything, and it is what the gate compares against; the gate's failure
   message therefore refers to a starter page the model never sees in the plain arms.
4. **The gate now compares against a different template for the two arms** (the overlay's page), while
   the plain arms keep the Vite starter page. This is intended — an unchanged project must fail in both
   cases — but it means the gate's *reference page* differs per arm, and that is recorded here rather
   than left implicit.
5. **Stylesheet behaviour differs between environments**: the overlay's entry imports
   `styles/globals.css`, so an app's own stylesheet must be imported by the app (this is why the
   dashboard fixture sizes its chart inline). A model that relies on `index.css` being auto-loaded will
   be penalised in the template arms; that is a property of the environment, and it is disclosed.
6. **No dataset of "what the model does with the library" exists yet** — the 12 template-arm cells are
   its first observation.
