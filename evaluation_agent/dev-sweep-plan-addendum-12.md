# Dev sweep plan — addendum 12 (Daedalus 2.0): the D2 arms — **PROPOSED, NOT RUN**

**Status: proposal for approval. No arm has been run. No task in the held-out test set exists.**

This addendum fixes three arms, the conditions they run under, and the rule that decides between them
and A1. It is committed with a `.sha256` before any D2 run, exactly as addenda 1–11 were. If it is
approved as written, the runs begin; if any part is changed, it changes *before* the first run and the
file is re-committed, never edited after.

Scope limits requested by the researcher and accepted here: **no 8-agent orchestration, no LLM
reviewer** (Phases 4 and 5 of the brief are deferred), **repair stays A1's own loop**, and **no
deterministic fixers in any D2 arm** (see §4).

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
   a worked example invited copying. The template arm here shows **at most 15 components and no
   example**, and the knowledge arm injects **at most 1600 tokens of retrieved rules**, not a rulebook.

## 2. Cells — four new dev tasks, and A1 measured on them

The old dev cells stay in the corpus as secondary evidence but **are not the decision panel**. The four
new tasks are deliberately in genres not used before, with A1's ceilings from the old set as the reason:

| task | site type | what it exercises |
|---|---|---|
| `dev-booking-1` | other (booking) | a form-led flow: date, slot select, validation, a booking list with cancel, search |
| `dev-dashboard-1` | dashboard | stat cards, a hand-drawn chart, a sortable/filterable table |
| `dev-blog-1` | blog | index → detail navigation, category filter, search, empty state |
| `dev-quiz-1` | other (quiz) | a small state machine: one question at a time, score, no double counting, restart |

**All four arms run on all four cells, 3 trials each = 48 runs.** A1 is re-run here on purpose: its
stored numbers are on the old cells, and a comparison is only fair on cells both arms were measured on.
Checks are `S1–S5` (the genre-specific CRUD/e-commerce templates do not apply and their checks are not
attached, so the denominator is the same for every arm).

Budget: 48 runs at roughly 4–5 minutes each, one 120-minute window at a time with `--resume`.

## 3. The three arms

All three are **A1 with one addition**, and nothing else changes: same generic system prompt, same
router and playbooks, same single-shot loop, same frozen extractor, same `check_react`, same 3-attempt
verbatim-error repair, same `num_predict` (8192), same budgets, same seed (= trial number).

| arm | addition |
|---|---|
| **D2_KB** | **Retrieved knowledge only.** `retrieve()` is called with the task prompt and the routed site type: `limit = 5`, `budget = 1600` tokens. The selected entries are rendered (principle + steps, full body when the budget allows) and appended to the system prompt under a `RELEVANT ENGINEERING KNOWLEDGE` heading. Retrieval ids, scores, method, limit, context tokens and latency are written to the trace. The context is **capped at 1600 tokens**; the request is refused (logged, run invalid) if the cap would be exceeded. |
| **D2_TEMPLATE_LITE** | **Narrow component exposure only.** The project is the Daedalus starter (React 19 + Vite 8 with the protected library already present). The system prompt gains **one usage sheet of at most 3 KB** listing **at most 15 components** chosen by the routed site type from the generated manifest — names, one-line purpose, documented props and variants, **no code and no worked example**. The model may write only `src/App.jsx`, `src/data/**`, `src/components/generated/**` and its own stylesheet; library files are restored byte-for-byte and any write attempt is counted as a tamper event (as in arm T). The count of components shown is stored on the run. |
| **D2_KB_TEMPLATE_LITE** | **Both**, with the same caps (5 entries ≤1600 tokens, ≤15 components ≤3 KB). |

### The numbers fixed now (not chosen later)

| parameter | value | why this value |
|---|---|---|
| retrieval `limit` | **5** | measured on the labelled set: P@5 0.548, R@5 0.470, mean context 978 tokens, max 1562 (all below the cap) |
| retrieval budget | **1600 tokens** | comfortably above the measured k=5 maximum, small relative to A1's ~2,900-token prompt |
| components shown | **≤ 15** (`MAX_COMPONENTS`) | measured sheets run 11–15 components, 1,358–1,786 bytes |
| usage sheet | **≤ 3072 bytes** | one screenful; the manifest's examples are never copied |
| worked example | **none, in any arm** | T's measured failure was example-copying (0.60 similarity, 0.2667 held-out) |

## 4. Conditions held identical across arms

- **No deterministic fixers in any D2 arm.** A1's stored baseline was measured without them, and the
  instruction is that fixers may be used only if applied identically everywhere. Applying them to
  D2 arms but not to A1's stored runs would confound the comparison; applying them to all four arms
  would require re-running A1 and re-baselining the whole panel. So: none, in any arm, and A1's loop
  is the repair mechanism for all four.
- Model `qwen2.5-coder:7b`, Ollama **0.40.15** (version pin on), `--set dev`, seeds = trial number,
  write-once run directories, `--cooldown 20 --max-minutes 120`, `STOP` honoured, `--resume`.
- The same checkers: `check_react` (build + template gate + headless 404 rule), `smoke_v2` with
  `smoke_crud` **v2**. Nothing about them changes.
- For `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE`, the template gate compares against the **starter
  page**, with a deliberate test that an unchanged starter must *fail* the gate (the same rule that
  caught arm T).

## 5. Decision rule — fixed now, evaluated after the runs

Over the **12 cells of the four new dev tasks** (4 tasks × 3 trials):

> A D2 arm replaces A1 for the test phase only if **all** of the following hold for that arm:
> 1. mean `smoke_fraction` (invalid = 0) **≥ A1 + 0.05**;
> 2. valid count **≥ A1 − 1**;
> 3. **no single new-task cell** is lower than A1's cell by more than **0.10**;
> 4. the arm's declared discipline held: for the template arms, **protected-file integrity** with
>    **zero** library edits (any edit invalidates the run, and a tampered run cannot count);
>    for the knowledge arms, the injected context **never exceeded 1600 tokens**;
> 5. no *unexplained* infrastructure failure — a run that failed for an environment reason is replaced
>    by a re-run of that cell (documented), not counted as a result.
>
> Among the arms that pass, the one with the highest mean is chosen. If **none** passes, **A1 stays**.

`FROZEN.json` is **not** written. No test-set task is created or run. No further tuning of any arm
after the first run; a defect found later is reported, not fixed.

## 6. What the report will contain

Per cell and per arm: valid, `smoke_fraction`, failure stage; retrieval ids/scores/context tokens per
run (D2_KB arms) and components shown per run (template arms); tamper counts; the five conditions with
numbers; tokens in/out and minutes; which error signatures vanished or remained; A4 best-of-3 as an
upper bound; and an explicit statement of which cells, if any, were re-run and why.

## 7. Approvals requested

1. **The four new dev tasks as written** (`dev-booking-1`, `dev-dashboard-1`, `dev-blog-1`,
   `dev-quiz-1`) — they are `set=dev`, so they are tuning material, not test material.
2. **`limit=5` and `budget=1600` tokens** for retrieval, and **≤15 components / ≤3 KB** for the sheet.
3. **48 runs** (4 arms × 4 tasks × 3 trials) in the order A1 → D2_KB → D2_TEMPLATE_LITE →
   D2_KB_TEMPLATE_LITE, so that a stall in a later arm does not leave the baseline unmeasured.
