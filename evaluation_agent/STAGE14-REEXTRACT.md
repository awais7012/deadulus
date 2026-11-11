# Stage 14 — offline re-extraction of the hosted deepseek-v4.1-flash answers

**Tolerant extractor, post-hoc, not a pre-registered metric.** No API calls and no model calls were
made for this stage. Every number here is a *re-reading of answers that already exist*: nothing in
`agent-system/runs-hosted/deepseek-v4.1-flash/` was modified, and the official Stage 12 numbers are
unchanged. This document answers one question — *what would those answers have produced if a
`// filepath:` label alone had been enough?* — and it must not be quoted as a sweep result.

## Why it was worth asking

In the Stage 12 sweep, **all five invalid runs failed at `extract`**, and **22 of 45 answers (49%)
carried no fenced code block**: the model writes `// filepath: src/X` and then bare code. The frozen
extractor (`runner/extract.py`, called through `daedalus_agent.checks.extract_text`) requires a
fence, so those answers produced nothing.

## What was re-extracted

Of the 22 fence-less answers, **10 are planner answers** (`*-plan-*`) — not code, and not extractable
by design, so they are out of scope. The remaining **12 are coder answers, in 4 runs**:

| run | answers | files the labels yielded |
|---|---|---|
| A1 / dev-ecom-V1 / t1 | 3 | 1 each (`src/data.js` only) |
| B / dev-portfolio-1 / t1 | 3 | 11, 1, 8 |
| B / dev-portfolio-1 / t2 | 3 | 11, 11, 11 |
| K1 / dev-portfolio-1 / t2 | 3 | 5, 5, 5 |

Each answer was re-extracted with `evaluation_agent/tolerant_extract.py` into a fresh copy of the
untouched starter template, then built (`check_react`) and smoke-scored (`smoke_v2`, e-commerce,
8 checks) — in a **new tree**, `agent-system/runs-hosted/reextract-deepseek-v4.1-flash/`, with
`final/src`, `final/dist` and `result.json` per answer. The originals were only read.

The tolerant parser accepts the label forms `// filepath:`, `/* filepath: */`, `# filepath:`,
`<!-- filepath: -->`, bare `filepath:`, backticks and quotes, and fenced answers (it is a superset).
It also **drops leaked tool markup** — lines like `</｜DSML｜ parameter>` that this model emitted
between files (24 such lines across the 12 answers) — because that is transport noise, not code. It
refuses absolute paths, `..`, and anything outside `src/**` / `index.html`. **The frozen extractor is
untouched** and still the only one used by a run.

## Per arm: before (as recorded) vs after (tolerant, post-hoc)

**Tolerant extractor, post-hoc, not a pre-registered metric.**

| arm | runs | valid before | mean smoke_fraction before | valid after | mean smoke_fraction after |
|---|---|---|---|---|---|
| B | 6 | 4 | 0.6250 | **6** | **0.8750** |
| A1 | 6 | 4 | 0.6667 | 4 | 0.6667 |
| A2 | 6 | 6 | 1.0000 | 6 | 1.0000 |
| K1 | 6 | 5 | 0.8333 | **6** | **0.9583** |
| **all** | **24** | **19** | — | **22** | — |

Means count an invalid run as 0. The three runs that change are all `dev-portfolio-1`:

| run | before | after | which answer decided it |
|---|---|---|---|
| B / dev-portfolio-1 / t1 | invalid (extract) | **valid, 6/8 = 0.75** | attempt 3 (8 files) |
| B / dev-portfolio-1 / t2 | invalid (extract) | **valid, 6/8 = 0.75** | attempt 3 (11 files) |
| K1 / dev-portfolio-1 / t2 | invalid (extract) | **valid, 6/8 = 0.75** | attempt 3 (5 files) |

The two A1 failures are **not** extractor casualties and do not move: all three of its answers
contained **only `src/data.js`** — no `App.jsx` at all — so the re-extracted project is the pristine
template and the `template_default` gate rejects it. A tolerant extractor cannot repair an
incomplete answer.

One more detail worth recording: **8 of the 12 individual answers** would have produced a valid app
on their own. `B/dev-portfolio-1/t1` is the clearest case — its **first** answer (11 files) already
builds and scores 0.75 — so with a tolerant extractor that run would not have needed three attempts
at all. The 4 that would not: A1's three single-file answers and `B/t1` attempt 2 (one file, build
failure).

## A2 vs A1 vs B: who needed a retry or a repair to become valid

Read from the stored traces of all 24 runs (not from the re-extraction):

| arm | runs | first answer failed | needed >1 call | became valid after a retry | planner format retries |
|---|---|---|---|---|---|
| B | 6 | 2 | 2 | **0** | 0 |
| A1 | 6 | 2 | 2 | **0** | 0 |
| **A2** | 6 | **1** | 6 | **1** | **7** |
| K1 | 6 | 1 | 1 | 0 | 0 |

* **A2 needed one repair** to reach a valid answer: `dev-portfolio-1/trial-2`, whose first attempt
  failed the build (`<h3 style={{ margin-top: 0 }}>` — a JSX syntax error) and whose second attempt
  was clean at 5/5 smoke.
* **A2 also needed 7 planner format retries** across its 6 runs — plans that failed schema
  validation (typically `files: [{"path": "src", …}]`, a directory instead of files) and were
  re-requested. That is the planner's own retry path, not the coder's repair loop. A1, B and K1 have
  no planner step and so no such retries.
* **A1 and B never recovered** from a failed first answer: their retries repeated the same defect
  (extract failures, byte-identical answers), which is why their invalid runs are the ones the
  tolerant extractor picks up.
* A2 contains **no extract failure at all** — its answers were always fenced; its only non-valid
  moment was the one build error above.

## Caveats, stated plainly

1. **Post-hoc and not pre-registered.** Stage 12 was pre-registered as-is; this is a secondary
   reading of its stored answers after the fact, and it changes no recorded result.
2. **One answer per run decides the "after" value** (the last re-extracted answer of a run that was
   invalid). The per-answer table shows the individual answers, including the two that would have
   been valid earlier than the stored run.
3. **The tolerant parser is deliberately lenient** (label-only bodies, fence unwrapping, leaked
   markup dropped). Each tolerance is a choice, documented and unit-tested (23 tests), and it never
   guesses: no label is an error.
4. **The smoke suite is unchanged** (8 e-commerce checks), so the 0.75 after-values are directly
   comparable with the before-values on the same metric.
5. The re-extracted tree holds `final/src`, `final/dist` and `result.json`; the per-answer
   `node_modules` scratch was removed (645 MB), which is build scratch, not evidence.

## Files

* `evaluation_agent/tolerant_extract.py` — the tolerant parser (new; the frozen extractor is
  untouched).
* `evaluation_agent/reextract_hosted.py` — the offline rebuild/score runner.
* `evaluation_agent/reextract-deepseek-v4.1-flash-results.csv` — 12 rows, one per answer.
* `agent-system/runs-hosted/reextract-deepseek-v4.1-flash/` — the re-extracted apps.
* `agent-system/tests/test_stage14.py` — 23 tests (label forms, boundaries, markup, path guards, and
  the frozen-vs-tolerant contrast).
* `logs/stage14-reextract.log` — the run's own output.
