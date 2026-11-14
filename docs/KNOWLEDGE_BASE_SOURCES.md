# Knowledge base sources

Every entry records its own provenance in `evidence_status`, `evidence` and `source_urls`. This file
is the consolidated record: which sources were used, for what, and on what basis.

**No citation in this knowledge base was invented.** Each URL below is a canonical documentation page,
and each was used for the specific claim attributed to it. Where a claim is grounded in this project's
own recorded measurements instead, the run evidence and the count are named in the entry.

## 1. Provenance model

| `evidence_status` | meaning | required field |
|---|---|---|
| `measured` | supported by this project's own recorded results | `evidence` — the run paths, counts or stage result |
| `verified` | taken from the canonical public documentation cited | `source_urls` |
| `convention` | widely accepted practice; recorded as no more than that | none |

Current distribution: **13 measured, 4 verified, 1 convention** (18 entries).

## 2. Sources used

### React — https://react.dev/
Used for component composition, state ownership, effect discipline and error handling.

| page | used for |
|---|---|
| `https://react.dev/learn/keeping-components-pure` | entries on pure rendering and immutable state updates |
| `https://react.dev/reference/react/Component` | **PB-ERR-002**: what an error boundary does *not* catch (event handlers, asynchronous code, server rendering) |
| `https://react.dev/learn` | the general composition and state-placement guidance behind the `react_architecture` batch |

### MDN Web Docs — https://developer.mozilla.org/
Used for platform behaviour: layout mechanics, CSS properties, `Intl`/`toLocaleString` formatting,
and the language semantics behind the defensive-rendering entries.

| page | used for |
|---|---|
| `https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout` | responsive layout entries |
| `https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout` | flex wrapping and overflow entries |

### OWASP Cheat Sheet Series — https://cheatsheetseries.owasp.org/
Used for the security and error-handling entries.

| page | used for |
|---|---|
| `https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html` | **PB-ERR-001** (no internal detail in user-facing messages), **PB-ERR-003** (never swallow a failure) |
| `https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html` | **PB-ERR-005** (validate at the boundary), and the `security` batch's input-validation entries |
| `https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html` | the `security` batch's XSS entries (safe rendering, no `dangerouslySetInnerHTML` on user data) |

### W3C WAI — https://www.w3.org/WAI/
Used for the accessibility entries.

| page | used for |
|---|---|
| `https://www.w3.org/WAI/WCAG22/quickref/` | contrast, target size, and the "state is announced" requirement behind **PB-ERR-004** |
| `https://www.w3.org/WAI/ARIA/apg/patterns/` | the ARIA patterns implemented by the component library (tabs, dialog/modal, disclosure/accordion, menu, alert) — the library's keyboard behaviour is written to these patterns and asserted by `tools/check_components.py` |

### Vite — https://vite.dev/guide/
Used for build-failure entries: module resolution, the production build, and the CSS minifier.

| page | used for |
|---|---|
| `https://vite.dev/guide/troubleshooting` | the `build_vite` and `css_build` subcategory entries (unresolved imports, minifier syntax errors) |

### Playwright — https://playwright.dev/docs/
Used for how this project *verifies* UI behaviour rather than for knowledge entries.

| page | used for |
|---|---|
| `https://playwright.dev/docs/best-practices` | the assertion style in `tools/check_demos.py` and `tools/check_components.py` |

## 3. Evidence from this project's own measurements (`measured`)

These entries cite no external page, because the evidence is in the repository:

| source artefact | what it supports |
|---|---|
| `evaluation_agent/error-catalog.md` (33 signatures / 411 occurrences over every run that left a log) | 13 `debugging` entries: the asset 404 (127), the no-fence answer (77), the capped answer (52), the CSS minifier error (32), the 375 px overflow (14), the cart-count failures (14), the missing `// filepath:` label (10), the non-existent API call (18 across three signatures), the missing-export contract error, the missing-hook-import (3), and the `toFixed` crash (14) |
| `evaluation_agent/error-catalog-draft.csv` | the per-signature counts `arms_models_affected` and whether a later attempt fixed it — the basis for **PB-DBG-012** ("change the approach, not the wording") |
| `evaluation_agent/a2-diagnosis.md` | the multi-agent failure mode behind the orchestration caution (A2: 4/7 valid, 0.375) |
| `evaluation_agent/routing-audit.md` | how site-type routing behaved under measurement (Phase 3's metadata filters) |
| `agent-system/config/playbooks_k1`, `playbooks_k2` | the six- and five-rule packs written in Stage 11/15; K2's measured regression is the argument for selective retrieval instead of an always-on pack |
| `agent-system/STAGE16-RESULTS.md`, `STAGE17-RESULTS.md` | the component-library and repair findings: the kit's held-out collapse (0.2667), the fixers' 0-harm result |

## 4. Rules applied when writing entries

1. **A source URL is used only for the claim it actually makes.** Where an entry mixes a documentation
   claim with a project measurement, the status is set to the weaker of the two and both are recorded.
2. **No entry claims a run result the repository does not contain.** Every count quoted in an `evidence`
   field is taken from the catalog or a results file by name.
3. **Convention is labelled as convention.** Twelve of the planned entries will carry no stronger claim
   than "accepted practice"; that is stated rather than dressed up as evidence.
4. **Sources are re-checked when an entry's claim changes**, and the URL is removed if it no longer
   supports the text.
