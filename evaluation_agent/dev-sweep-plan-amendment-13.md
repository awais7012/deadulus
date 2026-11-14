# Amendment 13 — genre-specific knowledge enrichment, and the defects it exposed

**Status: PROPOSED. Nothing here has been applied to the experiment.** Addendum 12 is preserved,
unmodified and still authoritative for the panel; its recorded hash is unchanged
(`a6f2c202c216bf304d60896dd786d5a61220d3c438b7b6ccb5176f9f823369eb`). This amendment changes **no**
decision rule, threshold, task, check, seed, trial count or arm definition. It records a knowledge-base
enrichment and the decisions that must be taken **before** the 48-run panel can start.

Date: 2026-11-14. Branch: `feature/daedalus-2-architecture`.

---

## 1. Why genre-specific entries were added

Gap analysis in `docs/GENRE_KNOWLEDGE_ENRICHMENT_REPORT.md` §2: retrieval for the four new development
tasks returned nine accessibility or generic CRUD entries out of twenty slots and **not one entry about
the thing each task is**. Four entries were added, each anchored on a measured failure of the A1 pilot:

| entry | genre | measured failure it addresses |
|---|---|---|
| `PB-WEB-001` | booking | pilot booking: `BK2` FAIL (empty name refused with no message), `BK4` NOT_FOUND (text box nothing identifies as search) |
| `PB-WEB-002` | dashboard | pilot dashboard: `DB1`, `DB2`, `DB3` FAIL (no table, no chart, no search on the page) |
| `PB-WEB-003` | blog | pilot blog: `BL1` FAIL (category labels rendered with no clickable control at all) |
| `PB-WEB-004` | quiz | pilot quiz: `QZ2` FAIL (score 1 → 2 on re-answering the same question) |

A fifth entry was considered and rejected as a duplicate of `PB-APP-001` / `PB-REACT-003`. All four are
`evidence_status: measured` (provenance = this project's own pilot runs and checks). They are not
`verified`: their guidance is a project rule validated against the task checks, not a documentation claim.

## 2. What changed

| item | before | after |
|---|---|---|
| entries | 58 | **62** (+4, category `website_patterns`) |
| provenance | 27 verified / 26 measured / 5 convention | 27 / **30** / 5 |
| subcategory coverage | 47/76 | **51/77** |
| categories present | 9 of 11 | **10 of 11** (`performance` still empty by design) |
| taxonomy | v1 | **v2** — one subcategory added: `website_patterns` → `quiz` (needed by `PB-WEB-004`; the validator rejects a subcategory outside the taxonomy) |
| `knowledge.db` | 58 entries | rebuilt: 62 entries, 62 FTS rows, 0 orphans, 63 components, 3 templates |
| error signatures / examples | 49 / 58 | 49 / **62** |

**Vocabulary decision (a finding, not a fix).** All four entries carry `website_types: ["all", <genre>]`
(`PB-WEB-004` carries `["all"]` alone, because the vocabulary has no `quiz` and the quiz task declares
`site_type: "other"`). The `all` tag is not a convenience: the retrieval filter is
`tag IN (site_type, 'all')`, and the booking/blog/quiz tasks declare `other` / `blog`, **neither of which
exists in the KB's website-type vocabulary**, so an entry tagged only with its genre would be permanently
unreachable for its own task. Changing the tasks' `site_type` would alter experimental artifacts, so it
was not done.

**Terms revision (entry version 1 → 2).** `retrieve.strong()` accepts an entry when **(a)** any single
expanded query term occurs as a **substring** of its title, or **(b)** two or more of its keyword tags
match. The first version of these entries had titles containing high-frequency words, which produced
three measured false positives on the original 20-query set:

| query | text | matched because |
|---|---|---|
| `Q07` | "removing from the cart reduces the count" | `count` in the titles of `PB-WEB-001` and `PB-WEB-003` |
| `Q09` | "the answer was cut off mid-code-block" | `answer` in `PB-WEB-004`'s title |
| `Q16` | "seats remaining **per** course" (LMS task) | `per` in `PB-WEB-004`'s title (substring match) |

Diagnosed as a terms problem and fixed in the **entries**, not by touching the engine or the gold sets:
each title now keeps the genre word and the mechanism and drops the generic words (`count`, `answer`,
`per`) that collide with other genres, and `count` was dropped from two keyword lists. Effect measured on
the original 20-query set at k=5: P@5 **0.509 → 0.543** under the shipped engine and 0.518 → **0.551**
under the ranked engine, with `Q07` restored to P=0.667 and `Q09` to P=1.000. The principles still state
the count rule in full; only the titles and two keyword entries changed.

## 3. Retrieval behaviour — one defect, found by this work and **not** fixed here

The engine **ignores its own BM25 score**: the keyword query in `retrieve()` has no `ORDER BY`, so SQLite
returns FTS5 matches in `playbooks` rowid order — insertion order, i.e. alphabetical by entries file. The
column weights and the `strong()` gate exist and run, but they cannot reorder anything.

Measured consequences:

* For every task query the "top 5" is the first five eligible entries in file order (accessibility, then
  application logic, …) — which is why the four task previews looked generic and near-identical.
* The entry BM25 scores best **never reaches the prompt**: for the booking query,
  `ORDER BY bm25 ASC` puts `PB-WEB-001` **first of 61 matches**; the shipped engine returns it 57th.
* The enrichment therefore changes **nothing** while the defect stands: the genre queries measure
  R@5 = 0.083 and genre-entry-in-context = **0.000** both before and after the four entries were added.
* The Phase-3 numbers remain true *as measurements of the shipped engine*, but the documented description
  of the method ("BM25 … so a title or keyword match outranks a match buried in prose",
  `docs/RETRIEVAL_ENGINE.md` §11 and `retrieve.py`'s docstring) does not hold. Top-1 = 0.900 on error
  queries comes from the **signature** path (exact error text prepended), which is unaffected.

Measured effect of the one-line fix (`ORDER BY bm25(playbooks_fts, {weights}) ASC`), with the terms
revision in place:

| query set | k | P@k | R@k | genre entry in context |
|---|---|---|---|---|
| 20 original — shipped | 5 | 0.543 | 0.470 | n/a |
| 20 original — ranked | 5 | **0.551** | **0.489** | n/a |
| 20 original — shipped | 12 | 0.478 | 0.533 | n/a |
| 20 original — ranked | 12 | **0.483** | **0.544** | n/a |
| genre — shipped | 5 | 0.050 | 0.083 | **0.000** |
| genre — ranked | 5 | 0.400 | **0.833** | **1.000** |
| genre — ranked | 12 | 0.188 | **0.917** | **1.000** |

Under the fix, each new entry is the **first** result for its own task, and the fix also improves the
original 20-query set on both precision and recall — i.e. there is no trade-off to weigh.

**Decision D1 (needs approval — this changes the arm payload).** Applying the fix changes what every
`D2_KB` and `D2_KB_TEMPLATE_LITE` run receives, so it is a change to the intervention, not a neutral
repair, and this amendment does not apply it. Recommended: **apply it**, because otherwise the knowledge
arms measure "the alphabetically-first five eligible entries" rather than relevant retrieval, which is
not the treatment addendum 12 describes.

Reproduce (the shadow copy is derived from the live source at runtime; the shipped engine is untouched):

```bash
cd daedalus-knowledge
python3 tests/evaluate_retrieval_sets.py --queries tests/retrieval_queries_genre.jsonl \
    --out tests/retrieval-eval-genre-after.json --label "genre, shipped engine"
python3 tests/evaluate_retrieval_sets.py --queries tests/retrieval_queries_genre.jsonl --impl ranked \
    --out tests/retrieval-eval-genre-ranked.json --label "genre, ranked (proposed)"
```

## 4. Phase E verification — one failure to decide

`evaluation_agent/d2_prompt_verify.py` checks eight payload conditions for 4 tasks × 4 arms. Seven pass
everywhere; **check 1 fails for `dev-dashboard-1` only**:

| arm | knowledge ids (dashboard) |
|---|---|
| `D2_KB` | A11Y-002, APP-002, APP-004, APP-006, **DBG-001** |
| `D2_KB_TEMPLATE_LITE` | A11Y-002, APP-002, APP-004, APP-006, **CMP-001** |

The cause is the **previously ratified rule** that `component_usage` is excluded from `D2_KB` (that arm
has no library, so "import from '@/components/ui'" is advice it cannot follow). The component sheet has
**no** influence on retrieval — the difference comes solely from that category predicate, and it appears
in the 5th slot because `CMP-001` ranks fifth for the dashboard task.

So "the two arms should retrieve identical knowledge; their difference is the component sheet" and the
earlier ratified exclusion are in tension. **Decision D2 (needs approval):**

* **(a)** keep the exclusion — the arms differ by design in one slot, documented; or
* **(b)** drop the exclusion so payloads are byte-identical, accepting that `D2_KB` may inject
  component-usage advice it cannot act on; or
* **(c)** exclude `component_usage` from **both** knowledge arms (byte-identical; the template arm loses
  one entry it could have used).

Nothing was changed: the exclusion stands as ratified, so check 1 fails for one task out of four and is
reported rather than papered over.

## 5. Decision D3 (advisory): genre crowding under the proposed fix

With ranking fixed, the four entries share the `website_patterns` category and the `all` tag, and the
diversity cap (`max(3, limit//2)` = 3 at k=5) lets up to three of them into one payload. Measured at k=5:

| query | first result (correct) | also present (other genre) |
|---|---|---|
| `GQ1` booking | `PB-WEB-001` | `PB-WEB-003` (blog) |
| `GQ2` dashboard | `PB-WEB-002` | none — clean |
| `GQ3` blog | `PB-WEB-003` | `PB-WEB-002` (dashboard) |
| `GQ4` quiz | `PB-WEB-004` | `PB-WEB-003` (blog) |
| `GQ6` chess (negative) | — | `PB-WEB-002` (dashboard) |

The target entry is always first, so the enrichment works; the cost is 1 of 5 slots. Remedies (a
per-category cap of 2 for `website_patterns`, or genre-aware tagging) are **ranking/metadata changes and
are not implemented**. Recommended: measure them only after D1 is decided, and never by editing the gold
sets.

## 6. Hashes

| artefact | sha256 |
|---|---|
| KB entries (all 10 files, name+bytes) | `120e9aabc04461a8593de2474f9d14113c7f33f35c7e8b53a3b19572bd93c2c1` |
| `entries/website_patterns.jsonl` (new, v2) | `36419a00cb0ff1d76e378687751fb4b0b486312d5e7048b64a570f29a68a215e` |
| `taxonomy.json` (v2) | `096e911e07d8f1a42a1740117f840d5e3e0ce7f73920dfcb67ee0db9fe6373c5` |
| `knowledge.db` (rebuilt, 62 entries) | `2da19fa582bb6c2c6d06298e3966828a5f3a953c96be71b8cac38dae00f47937` |
| `retrieve.py` (**unchanged**) | `6e331c57ac662715d35fc4cfbfa06b32a4c94235ec5f89e07775eb4f0c99488e` |
| model-facing render (`render.py`) | `cadf2fec0a185a1bdce5996d872397200585a831fd517a4e8be6b93d7f38059b` (function hash `3208d3f43cad5e1d32a82d0a9fa5db24b1d124e30131e171b58da5aabc29dd81`, unchanged) |
| addendum 12 (**preserved, unmodified**) | `a6f2c202c216bf304d60896dd786d5a61220d3c438b7b6ccb5176f9f823369eb` |
| `retrieval_queries.jsonl` (original 20, unchanged) | `112e60820db38c7d7138d6eec83635a3c4d879ed168260781b4cfa81899fcbc2` |
| `retrieval_queries_genre.jsonl` (new, 6) | `e98b5087d139e26305d76ea19c99d700891b215fec73be36aaf9573696fd46f2` |

The model-facing render is unchanged: the new entries are rendered by the same function, so the render
hash recorded in addendum 12 §3a still applies.

## 7. Relationship to addendum 12

* Addendum 12 stands: same arms, same tasks, same checks, same seeds, same trials, same decision rule.
* This amendment **adds** four knowledge entries and changes no experimental condition.
* It **records a defect** in the retrieval engine that addendum 12 §3a describes as working, and
  therefore blocks the panel: with the defect in place the knowledge arms do not receive the treatment
  the addendum describes.
* **The 48-run panel must not start until D1 and D2 are decided.**

## 8. What was not done

No arm was run. No panel was run. No threshold, task, check, seed or trial count was changed.
`FROZEN.json` was not created. No held-out task was written. `retrieve.py`, `smoke_v2`, `smoke_crud`,
`smoke_genre` and all stored runs are untouched. No paid API was called. Nothing was pushed to a remote.
