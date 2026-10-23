# Challenges log (append-only)

## 2026-10-23 -- Extractor deleted real code; React results for 4 configs invalidated
- WHAT HAPPENED: react-mode extraction removed each code block's first line unconditionally,
  to drop the `// filepath:` label. When a model put that label on the line BEFORE the fence
  (which most did), the deleted line was real code -- for example `.App {` at the top of App.css.
- HOW IT SURFACED: six React build failures that all ended in a lightningcss minify error about an
  "Invalid token in pseudo element". The quoted source was `}` followed by a bare declaration.
- CAUSE: inconsistency between label MATCHING (tolerant of placement) and label STRIPPING (still
  assuming inside). One line: `body = code.split("\n",1)[1]`.
- FIX: _parse_path returns where the label was found; strip only when it was inside the block.
  Unit test runner/test_extract.py added (7 cases) and passing.
- WHAT WAS LOST: the React outcomes for llama3.1-8b, qwen2.5-coder-7b, qwen3-8b and
  qwen3-8b-nothink, including their repaired attempts (which were driven by the false error).
  deepseek-coder-6.7b's React results are unaffected. P1 is unaffected.
- WHAT WE DID NOT DO: no model output was edited, no results were deleted or overwritten; the
  invalid trials carry an INVALID.json marker and stay on disk as evidence.
- LESSON: when widening a parser's acceptance, check every consumer of the parse result, not just
  the matcher.

## 2026-10-23 -- TEMPLATE_DEFAULT: a "passed" build that was the untouched starter page
- WHAT HAPPENED: five trials were recorded as `passed` although the artifact was the pristine
  Vite starter page ("Count is 0"), not the model's app. In each case the model's answer never
  replaced `src/App.jsx`; deepseek additionally wrote components (`ProductGrid.jsx`,
  `ProductList.jsx`, `Cart.jsx`) that nothing imports.
- HOW IT WAS FOUND: while auditing why deepseek showed 0/6 e-commerce features on apps the
  mechanical check called passing. Dumping the served page's body text showed the starter page.
  Then every built React trial's `src/App.jsx` was compared byte-for-byte with the template's:
  5 of 20 built trials were template-default and all had been labelled `passed`.
- WHAT IT AFFECTED (all five):
  * deepseek-coder-6.7b  p3 e-commerce  trial 1  (attempt 2)
  * deepseek-coder-6.7b  p3 e-commerce  trial 2  (attempt 2)
  * llama3.1-8b          p2 react todo  trial 3  (attempt 2)
  * qwen2.5-coder-7b     p2 react todo  trial 1  (attempt 2)
  * qwen2.5-coder-7b     p2 react todo  trial 2  (attempt 2)
  In every one of the five, the REPAIR LOOP STOPPED because the template page passed the
  mechanical check. The loop was not told the model had produced nothing; it saw a clean build
  and a clean console and stopped. That is the root cause of the false passes.
- FIX: `runner/check.py` now runs `template_default_gate()` after a successful build and before
  the browser check. An artifact fails with stage `template_default` when either (a) `src/App.jsx`
  is identical to the pristine template, or (b) model-written source files exist and none of them
  is reachable from `src/main.jsx` through relative imports. The failure text is fed back through
  the normal repair loop, so the model is told what is wrong instead of the loop stopping.
  Unit tests: `runner/test_template_gate.py` (3 cases: template -> flagged, orphan component ->
  flagged, genuine model-written App.jsx -> not flagged), 3/3 passing.
- SCOPE OF THE FIX: applies to new runs only. No existing result was deleted, regenerated or
  overwritten; the five historical trials keep their original label on disk and are re-labelled
  only in REPORT.md, with the original label preserved in a notes column.
- DATE: 2026-10-23.
- LESSON: a mechanical check that only asks "does it build and run" cannot distinguish the
  model's app from the scaffold it was handed.
