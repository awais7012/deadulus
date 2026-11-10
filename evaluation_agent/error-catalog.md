# Error catalog (draft) — every logged build / runtime / smoke / extract error

Read-only mining of every run that left a log. No model calls, no re-runs, no code change.

* **Table:** `error-catalog-draft.csv` — **33 signatures, 411 occurrences**.
* **Sources:**
  * `agent-system/runs/**/trace.jsonl` — arms A1/A2/A3/A3m/B/D and all smoke runs:
    `check_result` (build/runtime/extract), `smoke_result` (per-check FAIL), `guard_refusal`,
    `format_retry`.
  * `results*/*/*/*/attempt-*.check.log` — the earlier baselines: extraction decisions, npm/vite
    build output, and the playwright runtime findings (`[console.error]`, `[pageerror]`, `[http 404]`).
  * `results*/*/*/*/trial.json` — terminal outcome strings.
* **Columns:** `signature`, `family`, `count`, `arms_models_affected`, `example`,
  `file_where_it_happened`, `fix_a_later_attempt_applied`.
* **Normalisation:** ANSI stripped, localhost ports → `PORT`, absolute paths → `PATH`,
  `line:col` → `L:C`; each error is mapped to a family (`extract`, `build`, `runtime`, `smoke`,
  `guard`, `format`, `outcome`).
* **Counting rule:** one occurrence per attempt, so a single run contributes several counts.
* **`fix` column rule:** "fixed" is claimed **only** when the run really had a later attempt, the
  signature stopped appearing, and the run then built/passed; otherwise it says "repeated … without
  being fixed" or "never fixed: no later attempt, or a terminal outcome".
* **Caveat:** the smoke rows carry the check name and the plain-English meaning from
  `smoke_v2` (`S3` = 375 px overflow, `E-b` = remove-from-cart count, …). The traces store the
  per-check verdict but usually not the offender detail, so there is no per-row example text for
  those; the baseline logs and the earlier A3 diagnostics supply the detail where it exists.

## Top 15 signatures

| # | count | signature | family |
|---|---|---|---|
| 1 | 82 | runtime: 404 for a missing resource | runtime |
| 2 | 77 | extract: the answer had no fenced code block at all | extract |
| 3 | 52 | outcome: UNRESOLVED at cap | outcome |
| 4 | 45 | runtime: 404 for a placeholder image that was never created | runtime |
| 5 | 32 | build: CSS pseudo-element with stray whitespace (lightningcss minify) | build |
| 6 | 14 | smoke: S3 — no horizontal scroll at 375 px (overflow) | smoke |
| 7 | 10 | smoke: E-b — removing from the cart reduces the count | smoke |
| 8 | 10 | extract: code blocks with no `// filepath:` label | extract |
| 9 | 9 | runtime: non-JSON response parsed as JSON (the app expected an API) | runtime |
| 10 | 9 | runtime: the app calls an API endpoint that does not exist | runtime |
| 11 | 9 | extract: the answer was cut off mid-code-block (an unterminated fence) | extract |
| 12 | 7 | smoke: E-c — prices render in the required format | smoke |
| 13 | 7 | smoke: S4 — the main interaction runs without crashing | smoke |
| 14 | 5 | runtime: the app fetches an endpoint that fails (Failed to fetch) | runtime |
| 15 | 4 | build: missing named export `cartSlice` from a module the app imports | build |

Rows 16-33 in the CSV add: `E-a` cart count (4), invented npm packages `axios` /
`postcss-calc` / `postcss-minify-styles` / `postcss-preset-env` (3+2+2+2), a hook used without its
import (3), `S2` repeated items (3), `S1` mount (2), the empty-selector CSS from the line_patch
repair (2), postcss unclosed block (2), and six different `unresolved relative import` targets
(`../data`, `../data.js`, `./components/Cart`, `./components/CartPanel`, `./components/ProductGrid`,
`./components/ProductList`).

## The top 15 as junior mistakes

1. **Referring to a file you never created.** `placeholder.jpg`, `cactus.jpg`, `palm.jpg` — 127
   occurrences of an asset 404 across the baselines, A1, A2, B and D. The page asks the server for
   an image that does not exist. It is the single most common error in the whole corpus.
2. **Replying with prose instead of code.** 77 answers contained **no fenced code block at all**
   (every qwen3-8b / qwen3-8b-nothink run) — the coder narrated what it would build and emitted
   nothing, so there was nothing to extract.
3. **Running out of output space mid-file.** 9 answers ended with an **unterminated code block**
   (claude-opus-5.5, gpt-6-luna, qwen3-8b): the file was cut in half because the response hit the
   output cap.
4. **Forgetting the `// filepath:` label.** 10 blocks arrived with no file label, so the harness
   cannot tell which file the block is meant to replace — the answer was unusable even though the
   code inside it was fine.
5. **Importing a component you didn't write.** deepseek-coder wrote an `App.jsx` importing
   `./components/ProductList` and `./components/Cart` and emitted **only `App.jsx`** (log:
   "code blocks found: 1 … files written: src/App.jsx"). 8 occurrences across four signatures —
   the model plans a component split in its head and ships one file.
6. **Getting your own relative path wrong.** `from '../data'` inside `src/ProductGrid.jsx`, which
   sits *next to* `data.js` and should import `./data` — and one A2 build contained **both**
   spellings at once.
7. **Importing a package nobody can install.** `axios`, `postcss-calc`, `postcss-preset-env`,
   `postcss-minify-styles` — 9 occurrences. A browser app cannot fetch an npm dependency at
   runtime, and nothing installs one.
8. **Inventing a module and not exporting what you import from it.** A2's `src/cartSlice.js` was
   never planned, was imported from `App.jsx` and `CartPanel.jsx`, and never exported the
   `cartSlice` name it was imported for — the identical error three attempts in a row.
9. **Calling an API that does not exist.** `fetch('/api/todos')` in a purely static Vite build —
   18 occurrences: first a 404, then `Unexpected token '<', "<!DOCTYPE "` because the dev server's
   HTML error page was parsed as JSON.
10. **Using a React hook without importing it.** `useState is not defined` — 3 occurrences
    (qwen3-8b): the component was written but the import line was not.
11. **Writing CSS the minifier refuses.** 32 occurrences of lightningcss "invalid token in pseudo
    element" (llama3.1, qwen2.5-coder), plus 2 where a repair answer carried the **line-number
    gutter** into the stylesheet and produced an empty selector that broke the build (arm A3,
    Stage 9c).
12. **Leaving CSS unclosed.** 2 occurrences of postcss `Unclosed block` / `Unknown word padding`
    (gpt-6-luna) — a brace or a stray word that makes the whole stylesheet unparseable.
13. **A layout that scrolls sideways on a phone.** S3, 14 occurrences — the most common smoke
    failure (A2, A3, A3m, B). Fixed pixel widths on a product grid with no `max-width: 100%` and no
    wrapping. A1 never failed this check in six runs.
14. **A cart whose badge never moves.** E-a / E-b, 14 occurrences (D, A2, B): adding and removing
    items changes internal state but no visible count, so the interaction cannot be seen from the
    outside.
15. **Calling `.toFixed()` on a value that may be missing.** 7 S4 + 7 E-c occurrences: a cart line
    with no price crashes the render (`Cannot read properties of undefined (reading 'toFixed')`)
    instead of falling back to a default.

### What the corpus says about repair

Grouped by the `fix` column: the errors that a later attempt reliably clears are the **shallow,
single-location** ones (a missing image reference, a missing label, a syntax slip). The ones that
**repeat to the cap** are the **contract** errors — a missing export, a wrong relative path, a
component that was never written. That matches the Stage 9b/9c finding and the A2 diagnosis: given
the same error text again, this model tends to re-emit the same broken structure rather than fix it.
