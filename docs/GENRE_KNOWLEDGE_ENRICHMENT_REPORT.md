# Genre knowledge enrichment and retrieval validation — evidence report

Preparation task only. **No experimental arm and no panel was run.** Written 2026-11-14 on
`feature/daedalus-2-architecture`.

Scope: improve the relevance of the knowledge base for the four new development genres (booking,
dashboard, blog, quiz), verify that the improvement is real and measured, and extend the labelled
retrieval evaluation. The arm definitions, tasks, checks, seeds, thresholds and decision rules are
**unchanged**.

---

## 1. Initial repository and KB state

Verified from the repository, not from a report.

| item | value |
|---|---|
| branch | `feature/daedalus-2-architecture` |
| HEAD at start | `644361b` |
| working tree | one **pre-existing** untracked file, `runner/serve_domain.py` (dated 26 Oct 2026, the sys-domain gallery server from the 1.x study; already recorded as pre-existing in `docs/DAEDALUS_2_INITIAL_AUDIT.md` §150 and `docs/IMPLEMENTATION_LOG.md` §16). Not authored here, left untouched, **not committed**. |
| knowledge entries | **58** (unique ids 58) |
| provenance split | 27 `verified`, 26 `measured`, 5 `convention` |
| categories present | 9 of the taxonomy's 11 — `performance` and `website_patterns` empty |
| addendum 12 hash | `a6f2c202c216bf304d60896dd786d5a61220d3c438b7b6ccb5176f9f823369eb`, matching its recorded `.sha256` |
| KPZ / DB | `knowledge.db` built from the 58 entries; 49 error signatures; 63 components in the registry |

**The 58-vs-59 discrepancy is resolved and is not an error.** Commit `d1811f0` recorded 59 entries;
commit `a65a953` merged `PB-REACT-008` into `PB-REACT-001` (two entries gave contradictory file-structure
advice), which is exactly the change that took the corpus to 58. `docs/KNOWLEDGE_BASE_SPECIFICATION.md`
records both numbers and the reason.

### 1.1 A metadata finding that governs this whole task

The retrieval filter for a task's site type is a **hard SQL predicate**:

```sql
SELECT 1 FROM playbook_tags WHERE playbook_id=? AND kind='website_type' AND tag IN (?, 'all')
```

The four tasks declare `site_type` as: booking `other`, dashboard `dashboard`, blog `blog`, quiz `other`.
The KB's `website_types` vocabulary is `all, ecommerce, saas, dashboard, tasks, lms, booking, portfolio,
content, social, analytics`. Therefore:

* `dashboard` matches the KB vocabulary; `other` and `blog` **do not**;
* for the booking, blog and quiz tasks, **only entries tagged `all` are eligible at all**.

Consequence (designed around, not worked around): a new genre entry tagged only `booking` could never
be retrieved for the booking task, and one tagged only `content` could never be retrieved for the blog
task. The new entries are therefore tagged `all` **plus** their genre where the vocabulary supports it,
which is also the honest description of them — the mechanics of a form+list page, a sortable table, an
index→detail view or a stepped quiz do not depend on the genre label. Changing the tasks' `site_type`
(or inventing KB vocabulary values no task uses) would alter experimental artifacts, so neither was done.

---

## 2. Gap analysis (written before any entry was authored)

Method: read the four task specifications and their nine checks each, read all 58 entries, and inspect
what retrieval actually returns for each task prompt (from the Phase 4 preview, `logs/d2-prompt-preview.txt`).

### 2.1 What retrieval returned for the four tasks before this work

| task | retrieved (k=5) |
|---|---|
| `dev-booking-1` | A11Y-001, A11Y-002, A11Y-003, APP-001, APP-002 |
| `dev-dashboard-1` | A11Y-002, APP-002, APP-004, APP-006, DBG-001 |
| `dev-blog-1` | A11Y-002, A11Y-003, APP-001, APP-002, APP-003 |
| `dev-quiz-1` | A11Y-002, A11Y-005, APP-001, APP-002, APP-006 |

Nine of the twenty slots are accessibility or generic CRUD entries; **not one entry is about the thing
each task actually is**. The corpus has no entry about a booking flow, a sortable table beside a chart,
an index→detail transition, or a scored step-through.

### 2.2 Per genre: covered parts vs the missing contract

**Booking.** Covered in parts: `PB-REACT-004` (controlled inputs), `PB-APP-003` (validate on submit,
message beside the field), `PB-APP-001` (one array as the source of truth), `PB-APP-004` (derive the
filtered list), `PB-A11Y-002` (label and bind each error). **Missing:** the *flow contract* — that the
header count and the rows must come from one array and move together, that a refused submit must be
visible and must not clear what the user typed, and that a filter box must be identifiable as a search
box. Measured evidence that this is a real gap: the pilot page (`runs/PILOT/A1/dev-booking-1`,
trial-101) **refused an empty name with no message at all** (`BK2` FAIL) and shipped a text input that
nothing identifies as search (`BK4` NOT_FOUND).

**Dashboard.** Covered in parts: `PB-APP-004` (derive search/filter/sort), `PB-REACT-003` (derive, do
not mirror), `PB-RESP-005` (tables at narrow widths), `PB-UI-005` (section rhythm). **Missing:** the rule
that a control must change the data it claims to change and that every number on the page must come from
one source — sort must reorder, filter must narrow, chart and stat labels must agree with the table, and
a control with nothing behind it must not pretend. Measured evidence: the pilot page
(`trial-102`) rendered **four stat cards, a nav and nothing else** — no table, no chart, no search —
so `DB1`, `DB2` and `DB3` all failed; the div-style fixture proves a div grid is accepted when it has a
header container.

**Blog.** Covered in parts: `PB-APP-004` (filter by category/title), `PB-ERR-004` and `PB-UI-004`
(empty/loading/failure states), `PB-REACT-006` (stable keys), `PB-RESP-003` (self-sizing card grids).
**Missing:** the *index↔detail* pattern with a real filter control and an accurate count — category
controls that are controls, a round trip that returns to the same index, and `Posts: N` agreeing with
what is listed. Measured evidence: the pilot page (`trial-103`) rendered "All | Engineering | Design |
Research" with **no buttons on the page at all**, so the filter could not narrow anything (`BL1` FAIL).

**Quiz.** Effectively **uncovered**: no entry in the corpus discusses scored step-through state,
answered-guards, or a reset that must clear several pieces of state at once. Measured evidence: the
pilot page (`trial-104`) raised the score from 1 to 2 when the same answer was clicked a second time
(`QZ2` FAIL).

### 2.3 The four planned entries, and why there is no fifth

| planned id | genre | one-line contract | measured gap it closes |
|---|---|---|---|
| `PB-WEB-001` | booking | one array drives count + rows + filter; a refusal is visible and keeps the input | `BK2`, `BK4` failures in the pilot |
| `PB-WEB-002` | dashboard | every control changes its data; chart, stats and table share one source | `DB1`, `DB2`, `DB3` failures in the pilot |
| `PB-WEB-003` | blog | a real filter control, a lossless index↔detail round trip, a count that matches | `BL1` failure in the pilot |
| `PB-WEB-004` | quiz | answered-guard ⇒ one increment per correct answer; Restart clears all state | `QZ2` failure in the pilot |

A fifth entry was considered and **rejected**: "derive the header count from the same array" appears in
all four genres and is already stated by `PB-APP-001` (one array as the source of truth) and `PB-REACT-003`
(derive what you can). Adding it would duplicate guidance under a new title, which the brief forbids.

**Explicitly not written**, to avoid duplicating or contradicting the corpus: no new validation rule
(`PB-APP-003`), no new filter/sort derivation rule (`PB-APP-004`), no "always use a `<table>` element"
rule (it would contradict the checker's deliberate acceptance of a div grid), and no file-structure
advice (that is `PB-REACT-001`, the single structural authority — the conflict guard in `retrieve.py`
would otherwise have to be extended).

### 2.4 Taxonomy change required by the contract

`PB-WEB-004` needs a subcategory. The taxonomy's `website_patterns` subcategories are
`ecommerce, saas, dashboard, task_management, lms, booking, portfolio, content` — there is no `quiz`,
and the validator rejects a subcategory outside the taxonomy. One subcategory (`quiz`) is therefore
added to `taxonomy.json` (version 1 → 2), which is a knowledge-base change, not an experimental one;
it is recorded in amendment 13 and in §12 below. `PB-WEB-003` uses the existing `content` subcategory.

---

## 3. The new entries and their provenance

Four entries, one per genre, category `website_patterns`, `evidence_status: measured`. Full text is in
`daedalus-knowledge/entries/website_patterns.jsonl`; the model sees only the hashed render (principle,
≤3 do-steps, ≤2 don'ts, right snippet ≤6 lines).

| id | subcategory | title | website_types | provenance |
|---|---|---|---|---|
| `PB-WEB-001` | `booking` | A booking flow submits, cancels and searches from one record array | `all`, `booking` | measured — pilot `dev-booking-1` `BK2`/`BK4` |
| `PB-WEB-002` | `dashboard` | A dashboard page: its stats, chart and sortable rows all read one array | `all`, `dashboard` | measured — pilot `dev-dashboard-1` `DB1`/`DB2`/`DB3` |
| `PB-WEB-003` | `content` | A blog index: working category choices, a lossless reading round trip, an honest tally | `all`, `content` | measured — pilot `dev-blog-1` `BL1` |
| `PB-WEB-004` | `quiz` | A quiz: scored questions advance once, and a restart clears the score | `all` | measured — pilot `dev-quiz-1` `QZ2` |

Each carries principle, rationale, when-to-apply, 5–6 implementation steps, 4 anti-patterns, a
wrong/right example, 4 verification steps tied to the actual check ids, 10–14 trigger keywords,
severity and its `evidence` string. `source_urls` is empty for all four: the guidance is a project rule
validated against this project's own checks, so labelling it `verified` would be a false claim.

**Terms revision, version 1 → 2.** `retrieve.strong()` accepts an entry when any single query term
occurs as a **substring of its title**, so the first titles caused three measured false positives
(`count` ← cart-count query, `answer` ← "the answer was cut off", `per` ← "seats remaining **per**
course"). Diagnosed as a terms problem and fixed in the entries: titles now keep the genre word and the
mechanism and drop the colliding generic words. Effect at k=5 on the original 20-query set: P@5
**0.509 → 0.543** (shipped engine) and 0.518 → **0.551** (ranked), with `Q07` P 0.400 → 0.667 and `Q09`
0.667 → 1.000. Residual overlap is semantic, not accidental: `Q16` (an LMS task that also needs search)
still draws `PB-WEB-001` through the shared word *search*.

## 4. Before/after retrieval metrics

All measured with `tests/evaluate_retrieval_sets.py` (verified byte-identical to the original
`tests/evaluate_retrieval.py` on the same database — see §10). "BEFORE" = the pre-enrichment 58-entry
database; "AFTER" = the 62-entry database. The original 20-query evaluation file
`tests/retrieval-eval.json` was **not** overwritten.

**Shipped engine (the engine the arms would use today).**

| query set | k | P@k | R@k | genre entry in context |
|---|---|---|---|---|
| 20 original — before | 5 | 0.545 | 0.470 | n/a |
| 20 original — after | 5 | 0.543 | 0.470 | n/a |
| genre (6) — before | 5 | 0.050 | 0.083 | **0.000** |
| genre (6) — after | 5 | 0.050 | 0.083 | **0.000** |

The enrichment changes nothing on the shipped engine, and that is the headline finding, not a null
result: the engine returns FTS matches in **insertion order** (§3 of amendment 13), so the new entries —
last alphabetically — can never reach a five-slot payload. The entry BM25 ranks best for the booking
query sits at position **57 of 61**.

**Ranked engine (the proposed one-line fix, measured but not applied).**

| query set | k | P@k | R@k | genre entry in context |
|---|---|---|---|---|
| 20 original — ranked | 5 | **0.551** | **0.489** | n/a |
| 20 original — ranked | 12 | **0.483** | **0.544** | n/a |
| genre (6) — ranked | 3 | 0.667 | 0.833 | **1.000** |
| genre (6) — ranked | 5 | 0.400 | **0.833** | **1.000** |
| genre (6) — ranked | 8 | 0.281 | **0.917** | **1.000** |
| genre (6) — ranked | 12 | 0.188 | **0.917** | **1.000** |

With ranking applied, the four genre entries are the **first** result for their own task and reach the
model-facing context on every run, and the original 20-query set improves on both precision and recall —
so the fix has no trade-off to weigh. It still requires approval because it changes the arm payload.

## 5. Per-query expected and retrieved IDs

Expected sets were written **before** any retrieval ran (§4 of the brief), justified per query in
`tests/retrieval_queries_genre.jsonl`. The query text is the **task prompt itself** (each row records the
task's `prompt_sha256`), because that is exactly what the arm sends.

| query | expected (justified) | must not appear | shipped engine (k=5) | ranked engine (k=5) |
|---|---|---|---|---|
| `GQ1` booking | `PB-WEB-001`, `PB-APP-003`, `PB-APP-004` | the other three genre entries | A11Y-001, A11Y-002, A11Y-003, APP-001, APP-002 | **WEB-001**, UI-004, APP-003, APP-001, WEB-003 |
| `GQ2` dashboard | `PB-WEB-002`, `PB-APP-004`, `PB-RESP-005` | the other three | A11Y-002, APP-002, APP-004, APP-006, CMP-001 | **WEB-002**, RESP-005, APP-004, UI-004, REACT-001 |
| `GQ3` blog | `PB-WEB-003`, `PB-APP-004`, `PB-ERR-004` | the other three | A11Y-002, A11Y-003, APP-001, APP-002, APP-003 | **WEB-003**, APP-004, UI-004, WEB-002, ERR-005 |
| `GQ4` quiz | `PB-WEB-004` | the other three | A11Y-002, A11Y-005, APP-001, APP-002, APP-006 | **WEB-004**, WEB-003, CMP-005, CMP-003, REACT-002 |

Recall at k=5: 0.083 (shipped) → **0.833** (ranked). Genre-entry-in-context: 0.000 → **1.000**.

## 6. Negative-control results

| control | expectation | shipped | ranked |
|---|---|---|---|
| `GQ5` "explain the history of the Roman empire" | nothing relevant, no genre entry | `[]` ✓ | `[]` ✓ |
| `GQ6` "build a chess game with a move history list and a scoreboard" | no genre entry (shared vocabulary: list, score, history) | returns 5 generic entries, **no genre entry** ✓ | returns 5 generic entries, **but `PB-WEB-002` appears** ✗ |

`GQ5` returns nothing at all, which is the engine's `strong()` gate working as intended. `GQ6` is the
sharper test: the metadata filter cannot help (all four entries are tagged `all`), so discrimination has
to come from ranking, and under the proposed fix one genre entry still rides in on shared words. This is
the crowding finding recorded as **D3** in amendment 13, reported rather than tuned away.

Cross-genre leakage inside the genre set (ranked, k=5): `GQ1` also returns the blog entry, `GQ3` the
dashboard entry, `GQ4` the blog entry; `GQ2` is clean. In the **shipped** engine the leakage is worse at
larger k (`excl_ok=False` at k=8 and k=12) purely by file position, since the genre entries sit last.

## 7. Actual prompt-payload comparison across all arms

Generated and machine-checked by `evaluation_agent/d2_prompt_verify.py` (full output in
`logs/d2-prompt-verify.txt`). `A1` is the harness's existing baseline arm, assembled as the
zero-intervention case.

| task | arm | knowledge ids | kb tokens | components |
|---|---|---|---|---|
| `dev-booking-1` | `A1` | – | 0 | 0 |
| | `D2_KB` | A11Y-001, A11Y-002, A11Y-003, APP-001, APP-002 | 898 | 0 |
| | `D2_TEMPLATE_LITE` | – | 0 | 12 |
| | `D2_KB_TEMPLATE_LITE` | A11Y-001, A11Y-002, A11Y-003, APP-001, APP-002 | 898 | 12 |
| `dev-dashboard-1` | `A1` | – | 0 | 0 |
| | `D2_KB` | A11Y-002, APP-002, APP-004, APP-006, **DBG-001** | 972 | 0 |
| | `D2_TEMPLATE_LITE` | – | 0 | 15 |
| | `D2_KB_TEMPLATE_LITE` | A11Y-002, APP-002, APP-004, APP-006, **CMP-001** | 975 | 15 |
| `dev-blog-1` | `D2_KB` / `D2_KB_TEMPLATE_LITE` | A11Y-002, A11Y-003, APP-001, APP-002, APP-003 | 930 | 0 / 13 |
| `dev-quiz-1` | `D2_KB` / `D2_KB_TEMPLATE_LITE` | A11Y-002, A11Y-005, APP-001, APP-002, APP-006 | 882 | 0 / 12 |

The eight checks, `4 tasks × 8 = 32`:

| # | check | result |
|---|---|---|
| 1 | `D2_KB` and `D2_KB_TEMPLATE_LITE` receive identical knowledge | **3 of 4 tasks**; `dev-dashboard-1` differs in the 5th slot (decision **D2**) |
| 2 | `D2_TEMPLATE_LITE` receives no knowledge payload | pass |
| 3 | `A1` receives neither intervention | pass |
| 4 | combined arm = same knowledge as `D2_KB` + the sheet | same as check 1 (3 of 4) |
| 5 | knowledge within the 1600-token budget | pass (max 975) |
| 6 | no `component_usage` entry in `D2_KB` | pass (leaked = []) |
| 7 | component sheet ≤ 15 components and ≤ 3 KB | pass (12–15 components, 1,389–1,775 bytes) |
| 8 | no worked example in any payload | pass (10 entries carry examples; the renderer drops them) |

The component sheet has **no influence on retrieval** — every difference between the two knowledge arms
comes from the ratified `component_usage` exclusion, which is why check 1 fails on exactly the one task
where a `component_usage` entry ranks fifth.

## 8. Token counts and latency

| measure | value |
|---|---|
| knowledge block, per task (shipped engine) | 882–975 tokens; budget 1600, so every block fits |
| model-facing render, mean per entry | 186.5 tokens (median 181, range 146–256 over 58 entries); the four new entries render at 250–315 tokens |
| entries that fit in 1600 at the mean | about 8 (10 if the shortest are chosen); the arm's limit of 5 always fits |
| component sheet | 1,389–1,775 bytes, 12–15 components |
| retrieval latency, shipped | 1.4–1.5 ms on the 20-query set; 3.4–3.7 ms on the genre set (longer prompts) |
| retrieval latency, ranked | 1.5–1.7 ms / 3.4–3.5 ms (ordering costs nothing measurable) |
| mean context tokens returned | 20-query set 1,004 (k=5) → 1,464 (k=12); genre set 1,195 → 2,686 shipped, 1,512 → 3,196 ranked |
| build time, starter | 95 ms, 34 modules |

## 9. Regression and safety results

| suite | result |
|---|---|
| agent-system tests | **416 passed** (run before and after the KB change) |
| KB validation + coverage | **all 62 entries valid**; 51/77 subcategories; only `performance` empty |
| starter production build | ✓ built in 95 ms, 34 modules, 301 kB bundle (92 kB gzip) |
| starter lint (oxlint, 96 rules) | **0 warnings, 0 errors** |
| protected-file verification | protected files intact (10), manifest truthful (63 components), ownership boundary respected |
| component behaviour checks | **40/40 passed** |
| demo checks | **5/5 demos × 3 viewports passed** |
| genre fixtures (static) | **8/8 behaved as required** |
| genre fixtures (React, real pipeline) | **12/12 behaved as required** |
| retrieval evaluation (both sets, both engines) | 6 result files produced; original 20-query artifact untouched |
| A1 baseline and stored runs | untouched — no file under `runs/` was written or read for modification; A1's implementation, prompts and results are unmodified |

## 10. Git commit hashes and artefact hashes

Commits (all on `feature/daedalus-2-architecture`, no remote push):

| commit | contents |
|---|---|
| `644361b` | starting point: the work-and-findings document |
| *(this commit)* | genre enrichment: 4 entries, taxonomy v2, retrieval dataset + evaluator + shadow ranking diagnostic, payload verifier, amendment 13, this report |

| artefact | sha256 |
|---|---|
| KB entries (all 10 files, name+bytes) | `120e9aabc04461a8593de2474f9d14113c7f33f35c7e8b53a3b19572bd93c2c1` |
| `entries/website_patterns.jsonl` (new, v2) | `36419a00cb0ff1d76e378687751fb4b0b486312d5e7048b64a570f29a68a215e` |
| `taxonomy.json` (v2) | `096e911e07d8f1a42a1740117f840d5e3e0ce7f73920dfcb67ee0db9fe6373c5` |
| `knowledge.db` (62 entries) | `2da19fa582bb6c2c6d06298e3966828a5f3a953c96be71b8cac38dae00f47937` |
| `retrieve.py` (**unchanged**) | `6e331c57ac662715d35fc4cfbfa06b32a4c94235ec5f89e07775eb4f0c99488e` |
| model-facing render function | `3208d3f43cad5e1d32a82d0a9fa5db24b1d124e30131e171b58da5aabc29dd81` |
| addendum 12 (**preserved**) | `a6f2c202c216bf304d60896dd786d5a61220d3c438b7b6ccb5176f9f823369eb` |
| amendment 13 | `be159e61bc96543a4042bb6b158331fc1c13e7825f872144ebc178c3cd2de960` (`.sha256` beside the file) |
| `tests/retrieval_queries.jsonl` (original 20) | `112e60820db38c7d7138d6eec83635a3c4d879ed168260781b4cfa81899fcbc2` |
| `tests/retrieval_queries_genre.jsonl` (new 6) | `e98b5087d139e26305d76ea19c99d700891b215fec73be36aaf9573696fd46f2` |

Reproducibility of the before/after comparison: the built database is **not committed**
(`daedalus-knowledge/.gitignore` ignores `knowledge.db`; it is rebuilt from the tracked entries — the
project's existing convention), so "BEFORE" is defined as the 58-entry corpus at commit `644361b`
(sha256 of the rebuilt database at that commit: `0f6cb0e0c651b4b9da35dba81a08700904985941966d326ab1165132e7c5f0ef`)
and "AFTER" as the 62-entry corpus in this commit. Both are re-measurable exactly:

```bash
# BEFORE
git worktree add /tmp/dd-before 644361b
cd /tmp/dd-before/daedalus-knowledge && python3 build_db.py
python3 tests/evaluate_retrieval_sets.py --queries tests/retrieval_queries.jsonl \
    --out /tmp/before-20.json --label before
```

The six result files (`retrieval-eval-{20,genre}-{before,after,ranked}.json`) each record the query set,
database and engine they were produced with.

The new evaluator was cross-checked against the original script on the same database: identical P@k,
R@k, top-1 and exclusion results at k = 3, 5, 8, 12. The original `tests/retrieval-eval.json` remains the
Phase-3 artifact, still showing the numbers it recorded at commit `d1811f0` (58-entry-era differences in
the third decimal come from the KB edits in commit `a65a953`, not from this work).

## 11. Unresolved problems and deviations

1. **D1 — the engine ignores its own BM25 ranking (blocking).** `retrieve()` has no `ORDER BY`, so
   matches return in insertion order. Not fixed: it changes the arm payload. This is the reason the
   enrichment currently has no effect, and the reason the panel must not start.
2. **D2 — `component_usage` exclusion vs byte-identical payloads (needs a decision).** The ratified
   exclusion makes the two knowledge arms differ in one slot on `dev-dashboard-1`. Three options in
   amendment 13 §4; none implemented.
3. **D3 — genre crowding under the proposed fix.** One of five slots goes to another genre's rule for
   3 of the 4 tasks, and one genre entry rides into the chess negative control. Remedies are
   ranking/metadata changes, not implemented.
4. **Deviations from the brief, all documented:** one taxonomy subcategory was added
   (`website_patterns` → `quiz`) because the validator rejects a subcategory outside the taxonomy, and
   the brief's own proposal has no quiz subcategory; the genre entries are tagged `all` because the
   tasks' `site_type` values (`other`, `blog`) do not exist in the KB vocabulary — without `all` the
   entries would be unreachable for their own tasks; and the four genre queries use the full task
   prompts rather than shortened paraphrases, deliberately, because that is the query the arms send.
   Nothing in the brief was contradicted.
5. **A residual false positive remains** (`Q16` draws `PB-WEB-001` via the shared word *search*). Left
   as measured rather than tuned: further title surgery would start fitting the entries to the test set.
6. **`performance` is still the only empty category**, by design under the ~60-entry cap.

## 12. Confirmation

**No experimental arm and no experimental panel was run.** The only model executions in this task were
none at all — the pilot runs referenced throughout are the four A1 runs from the previous task, which
were only *measured*, never re-run. Specifically: no `D2_KB`, `D2_TEMPLATE_LITE`, `D2_KB_TEMPLATE_LITE`
or 48-cell panel run; no held-out task written; `FROZEN.json` not created; no paid API called; no
threshold, task, check, seed or trial count changed; `retrieve.py`, all checkers and every stored run
untouched; nothing pushed to a remote.

## 13. Reproduction

```bash
cd /Users/apple/coding/fyp-research/langchain-baseline

# knowledge base: validate, rebuild, inspect
python3 daedalus-knowledge/validate.py --coverage            # all entries valid, 51/77
python3 daedalus-knowledge/build_db.py                       # 62 entries, 62 fts rows, 63 components
python3 daedalus-knowledge/render.py --stats                 # mean tokens per entry, render hash
python3 daedalus-knowledge/render.py --show PB-WEB-001

# retrieval, shipped engine vs the proposed fix (adds no file to the engine)
python3 daedalus-knowledge/tests/evaluate_retrieval_sets.py \
    --queries daedalus-knowledge/tests/retrieval_queries.jsonl \
    --out daedalus-knowledge/tests/retrieval-eval-20-after.json --label "20, shipped"
python3 daedalus-knowledge/tests/evaluate_retrieval_sets.py \
    --queries daedalus-knowledge/tests/retrieval_queries.jsonl --impl ranked \
    --out daedalus-knowledge/tests/retrieval-eval-20-ranked.json --label "20, ranked"
python3 daedalus-knowledge/tests/evaluate_retrieval_sets.py \
    --queries daedalus-knowledge/tests/retrieval_queries_genre.jsonl \
    --out daedalus-knowledge/tests/retrieval-eval-genre-after.json --label "genre, shipped"
python3 daedalus-knowledge/tests/evaluate_retrieval_sets.py \
    --queries daedalus-knowledge/tests/retrieval_queries_genre.jsonl --impl ranked \
    --out daedalus-knowledge/tests/retrieval-eval-genre-ranked.json --label "genre, ranked"

# payloads for every task and arm, and the eight checks
python3 evaluation_agent/d2_prompt_verify.py                 # logs/d2-prompt-verify.txt

# regression
cd agent-system && ../.venv/bin/python -m pytest tests -q && cd ..
cd daedalus-starter && npm run build && npm run lint \
  && ../.venv/bin/python tools/verify_protection.py \
  && ../.venv/bin/python tools/check_components.py \
  && ../.venv/bin/python tools/check_demos.py && cd ..
python3 evaluation_agent/validate_genre_fixtures.py
python3 evaluation_agent/validate_genre_react_fixtures.py

# hashes
shasum -a256 evaluation_agent/dev-sweep-plan-addendum-12.md   # a6f2c202… (preserved)
shasum -a256 daedalus-knowledge/entries/website_patterns.jsonl
```

