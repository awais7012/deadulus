# Dev sweep plan — addendum 12 (Daedalus 2.0): the D2 arms — **APPROVED, AMENDED, NOT RUN**

**Status: approved with five amendments on 2026-11-14. Amended before hashing; no arm has been run.**
This file supersedes the draft hashed as `68cbe219…`; nothing was run against that draft, and the
amendments below are the operative text. The `.sha256` beside this file is the hash of *this* version.

**No task in the held-out test set exists.** `FROZEN.json` is not written. **No new arms will be added
after this experiment**: whichever arm wins (or A1, if none wins) is frozen for the test phase.

Scope limits confirmed: **no 8-agent orchestration, no LLM reviewer** (Phases 4 and 5 of the brief are
deferred), **repair stays A1's own loop**, and **no deterministic fixers in any D2 arm** (§4).

---

## 1. Why these three arms

The measured position at the end of Stage 17:

| arm | mean `smoke_fraction` | valid | note |
|---|---|---|---|
| A1 | 0.8512 | 21/21 | incumbent; **at or near ceiling** on 4 of 7 dev cells (tasks 1.00, lms 0.967, landing 0.933, portfolio 0.933) |
| A5 (fixers) | 0.8667 | 21/21 | +0.0155, short of its pre-registered +0.03 bar; 0 harm |
| T (kit + example) | 0.7167 | 16/21 | held-out genre collapsed to 0.2667; 0.60 of its code was copied from the example |
| T0 (kit, no example) | 0.1232 | 2/10 | the kit alone did not work |

Two conclusions drive this design:

1. **The dev cells cannot show a +0.05 gain** — A1 is already perfect on two of them. The arms must be
   measured on **genres where A1 has headroom**, which is why four new dev tasks exist (§2).
2. **Structure helps only when it is narrow and task-relevant.** T failed because a large library plus
   a worked example invited copying. The template arm shows **at most 15 components and no example**,
   and the knowledge arm injects **at most 1600 tokens of retrieved rules**, not a rulebook.

## 2. Cells — four new dev tasks, genre checks, and A1 measured on them

The old dev cells stay in the corpus as secondary evidence but **are not the decision panel**.

| task | site type | what it exercises |
|---|---|---|
| `dev-booking-1` | other (booking) | a form-led flow: date, slot select, validation, a booking list with cancel, search |
| `dev-dashboard-1` | dashboard | stat cards, a hand-drawn chart, a sortable/filterable table |
| `dev-blog-1` | blog | index → detail navigation, category filter, search, empty state |
| `dev-quiz-1` | other (quiz) | a small state machine: one question at a time, score, no double counting, restart |

### 2a. Genre-specific checks (amendment 1)

Each task carries **five base checks (`S1–S5`) plus four genre checks** — **nine in total, identical for
every arm**, so the denominator is the same for A1 and all three D2 arms.

| task | checks | what each asserts |
|---|---|---|
| `dev-booking-1` | `BK1` | pressing Book with a valid name adds a row **and** raises the header count |
| | `BK2` | pressing Book with an empty name adds **no** row **and** shows an explanation |
| | `BK3` | Cancel removes the row **and** lowers the header count |
| | `BK4` | the search box narrows the list, and clearing it restores the list |
| `dev-dashboard-1` | `DB1` | clicking a column header changes the row order, and clicking again changes it again (reverse or restore) |
| | `DB2` | the filter changes the number of rows, and clearing it restores the count |
| | `DB3` | a chart renders (at least three sized marks inside a chart-ish container, or an SVG with marks) |
| | `DB4` | the four stat labels (Revenue, Orders, Customers, Refund) render |
| `dev-blog-1` | `BL1` | the category filter narrows the visible cards, and All restores them |
| | `BL2` | a card opens a reading view, and Back returns to the index with every card back |
| | `BL3` | a search that matches nothing shows an explicit empty message |
| | `BL4` | the "Posts: N" header agrees with the number of visible cards |
| `dev-quiz-1` | `QZ1` | answering raises the score by **exactly one** |
| | `QZ2` | answering again does not raise it again (or the controls are disabled after one answer) |
| | `QZ3` | Next advances to the following question |
| | `QZ4` | after the last question, Restart returns to question 1 with score 0 |

**Validated before any run** (`evaluation_agent/validate_genre_fixtures.py`, proof in
`logs/genre-fixtures.txt`): eight hand-written fixtures — a correct app and a deliberately broken one
per genre — **8/8 behaved as required**:

| fixture | result |
|---|---|
| booking/good | 4/4 pass |
| booking/bad-cancel (Cancel does nothing) | fails **BK3 only** |
| dashboard/good | 4/4 pass |
| dashboard/bad-sort (header clickable, order never changes) | fails **DB1 only** |
| blog/good | 4/4 pass |
| blog/bad-empty (no empty message) | fails **BL3 only** |
| quiz/good | 4/4 pass |
| quiz/bad-double (a second click counts again) | fails **QZ1 and QZ2** (both are genuine, and are declared here rather than hidden) |

Four defects in the *checker* were found by this gate and fixed before any run: a hang on disabled
controls, counting hidden cards as visible, a sort assertion that assumed a second click restores the
original order, and chart detection that only recognised one class name.

### 2a-ii. Validated again on BUILT React apps (`smoke_genre` v1.1)

Static HTML is not the markup a model produces, so the twelve fixtures were rewritten as real React
applications (`App.jsx` + `data.js`) and run through the **actual pipeline** — `npm run build`,
`check_react` (build + template gate + headless 404 rule) and `checks.run_smoke`. Each of the four
correct apps exists in **two markup styles**: semantic (`ul/li`, `article`, `<button>`, `header/main`)
and div-based (`onClick` on `div`s with `role="button"`).

| fixture set | result |
|---|---|
| 8 correct apps (4 genres × semantic and div) | **every genre check passes in both styles** |
| bad-cancel (Cancel is a no-op) | fails **BK3 only** |
| bad-sort (header clickable, order never changes) | fails **DB1 only** |
| bad-empty (no empty message) | fails **BL3 only** |
| bad-double (re-answering scores again) | fails **QZ2 only** |

**12/12 as required** (`logs/genre-react-fixtures.txt`).

**Then the checks were probed against six stored A1 outputs** from adjacent genres (portfolio ×2,
landing, tasks, lms, e-commerce) — 24 genre-sets. The first probe found the defect this exercise
exists to catch: on pages that are simply *not* of that genre, checks reported **FAIL** (blog checks on
an LMS page, a booking check on a portfolio) and one booking check could **PASS** on a task board. A
FAIL claims "the feature exists and misbehaves"; the honest verdict for a portfolio asked about bookings
is NOT_FOUND. `smoke_genre` **v1.1** therefore gates every genre on the artefact the task requires
(a booking count, a post count, "Question N of M", two of the dashboard stat labels or a chart) and
returns NOT_FOUND for the whole set when it is absent. Re-probed: **24/24 genre-sets NOT_FOUND, zero
false FAIL, zero false PASS.**

The same run also fixed **QZ2**: it used to re-click the *last* answer, which proves nothing. It now
re-clicks the answer that actually raised the score — found because the React `bad-double` fixture
passed while a human pressing the same answer twice would see the count move.

One finding is **not** a checker defect and is recorded rather than fixed: div-only markup loses the
base check **S2** (which asks for three landmarks) on all four div-style fixtures. That is a genuine
property of div-only markup, it applies identically to every arm, and `smoke_v2` is frozen — so it is
reported, not changed.

### 2b. Run panel

**All four arms on all four cells, 3 trials = 48 runs.** A1 is re-run here on purpose: its stored numbers
are on the old cells, and a comparison is only fair on cells both arms were measured on. Order:
**A1 → D2_KB → D2_TEMPLATE_LITE → D2_KB_TEMPLATE_LITE**, so a stall in a later arm cannot leave the
baseline unmeasured. Roughly 4–5 minutes per run, one 120-minute window at a time with `--resume`.

## 3. The three arms

All three are **A1 with one addition**, and nothing else changes: same generic system prompt, same
router and playbooks, same single-shot loop, same frozen extractor, same `check_react`, same 3-attempt
verbatim-error repair, same `num_predict` (8192), same budgets, same seed (= trial number).

| arm | addition |
|---|---|
| **D2_KB** | **Retrieved knowledge only.** `retrieve()` is called with the task prompt and the routed site type: `limit = 5`, `budget = 1600` tokens. Selected entries are rendered (principle + steps; the full body when the budget allows) and appended to the system prompt under `RELEVANT ENGINEERING KNOWLEDGE`. Retrieval ids, scores, method, limit, context tokens and latency go into the trace. A request that would exceed 1600 tokens is refused (logged, run invalid). |
| **D2_TEMPLATE_LITE** | **Narrow component exposure only.** The project is the Daedalus starter (React 19 + Vite 8 with the protected library present). The system prompt gains **one usage sheet of at most 3 KB** listing **at most 15 components** chosen by the routed site type from the generated manifest — names, one-line purpose, documented props and variants, **no code and no worked example**. The model may write only `src/App.jsx`, `src/data/**`, `src/components/generated/**` and its own stylesheet; library files are restored byte-for-byte and every write attempt is counted as a tamper event. The number of components shown is recorded on the run. |
| **D2_KB_TEMPLATE_LITE** | **Both**, with the same caps (5 entries ≤1600 tokens; ≤15 components ≤3 KB). |

### The numbers fixed now (not chosen later)

| parameter | value | why this value |
|---|---|---|
| retrieval `limit` | **5** | measured on the labelled set: P@5 0.548, R@5 0.470, mean context 978 tokens, max 1562 |
| retrieval budget | **1600 tokens** | above the measured k=5 maximum, small relative to A1's ~2,900-token prompt |
| components shown | **≤ 15** | measured sheets run 11–15 components, 1,358–1,786 bytes |
| usage sheet | **≤ 3072 bytes** | one screenful; manifest examples are never copied |
| worked example | **none, in any arm** | T's measured failure was example-copying |

## 4. Conditions held identical across arms

- **No deterministic fixers in any D2 arm.** A1's stored baseline was measured without them, and the
  instruction is that fixers may be used only if applied identically everywhere. So: none anywhere, and
  A1's own repair loop is the repair mechanism for all four arms.
- Model `qwen2.5-coder:7b`, Ollama **0.40.15** (pin on), `--set dev`, seeds = trial number, write-once
  directories, `--cooldown 20 --max-minutes 120`, `STOP` honoured, `--resume`.
- The same checkers: `check_react` (build + gate + headless 404 rule), `smoke_v2` + `smoke_crud` v2, and
  `smoke_genre` v1 for the nine-check tasks. Nothing about them changes after the first run.
- For the template arms, the gate compares against the **starter page**, with a deliberate test that an
  unchanged starter must *fail* the gate.

## 5. Decision rule — fixed now, evaluated after the runs

Over the **12 cells of the four new dev tasks** (4 tasks × 3 trials):

> A D2 arm replaces A1 for the test phase only if **all** of the following hold for that arm:
> 1. mean `smoke_fraction` (invalid = 0) **≥ A1 + 0.05**;
> 2. valid count **≥ A1 − 1**;
> 3. **no single new-task cell** is lower than A1's cell by more than **0.10**;
> 4. the arm's declared discipline held: for the template arms, **protected-file integrity** with
>    **zero** library edits; for the knowledge arms, injected context **never exceeded 1600 tokens**;
> 5. no *unexplained* infrastructure failure — a run that failed for an environment reason is replaced
>    by a re-run of that cell (documented), not counted as a result;
> 6. **(amendment 3)** the arm is **at least equal to A1 on at least 3 of the 4 tasks** (task-level
>    means over the three trials).
>
> Among the arms that pass, the highest mean is chosen. If **none** passes, **A1 stays**.

### 5a. Tampering counts as a result, not an exclusion (amendment 2)

For `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE`, a run in which any protected file was modified is
**invalid and scores 0** — it is *not* dropped from the denominator. A template arm therefore cannot
improve its mean by damaging the library: the attempt costs it a cell. (This is stricter than arm T's
Stage 16 treatment, where tamper events were counted but the run could still pass.)

### 5b. Reporting beyond the rule (amendment 3)

Reported for every arm, in addition to the six conditions: **per-cell means**, and a **bootstrap 95%
confidence interval** over the 12 cells (10,000 resamples, seeded and recorded). The CI is **descriptive
only — it is not part of the decision**; condition 1 remains the pre-registered threshold. Reporting it
prevents an over-confident reading of a small panel without letting a wide interval change the rule.

## 6. Blind visual pack (amendment 4)

For every finished run, screenshots at **375 px and 1280 px** are captured into a blind pack:
`evaluation_agent/blind_pack.py` writes `shot-<id>-375.png` and `shot-<id>-1280.png` with ids from a
seeded permutation, plus a private `KEY.json` (id → arm/task/trial) and a blank `RATINGS.csv`. The pack
directory is gitignored so the key stays private; the generator and the seed are recorded here.

**This is an evidence artefact and explicitly NOT a decision input.** It is used to describe visual
quality honestly and to let a human rater compare without knowing which arm produced what.

## 7. What the report will contain

Per cell and arm: valid, `smoke_fraction`, failure stage and per-check verdicts (including the genre
checks); retrieval ids/scores/context tokens per run (knowledge arms) and components shown per run
(template arms); tamper counts; the six conditions with numbers; per-cell means and the bootstrap CI;
tokens in/out and minutes; which error signatures vanished or remained; A4 best-of-3 as an upper bound;
and an explicit statement of which cells, if any, were re-run and why.

## 8. Pre-run checklist (all satisfied before this file was hashed)

| item | state |
|---|---|
| four dev tasks created, `set=dev`, `S1–S5` + four genre checks each | done |
| genre a checker validated on 8 hand-written fixtures (correct + broken) | **8/8 as required** |
| genre checks merged into one score with one denominator for every arm | done (`checks.run_smoke`) |
| component cap (≤15) and sheet cap (≤3 KB), no example, count recorded | done, 34 tests |
| retrieval caps (5 entries, 1600 tokens) and measured baseline | done, 20 labelled queries |
| twelve knowledge entries rendered for advisor review | `docs/KB-SAMPLE-FOR-REVIEW.md` |
| blind-pack generator tested on existing runs (4 runs → 8 shots) | done |
| A1 re-run on the four new cells | in the panel (48 runs) |

**Nothing is run until the researcher says go.**
