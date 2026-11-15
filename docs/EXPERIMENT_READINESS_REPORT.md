# Daedalus 2.0 — experiment-readiness report

Remediation and validation only. **No experimental arm and no panel was run, and `FROZEN.json` was not
created.** Written 2026-11-15 on `feature/daedalus-2-architecture`.

Deliverables referenced here: **(A)** `evaluation_agent/dev-sweep-plan-amendment-14.md` (decisions D1,
D2, D3 and the leakage control), **(B)** the corrected retrieval evaluations, **(C)**
`logs/d2-prompt-verify-amendment14.txt`, and this document for **(D)** the regression report, **(E)** the
integrity report and **(F)** the readiness assessment.

---

## D. Regression report

Every suite was run after the D1 and D2 changes and the leakage metadata were in place.

| # | suite | command | result | historical baseline |
|---|---|---|---|---|
| 1 | agent-system tests | `cd agent-system && ../.venv/bin/python -m pytest tests -q` | **441 passed** | 416 passed before this task (+11 D1 tests, +14 D2/leakage tests) |
| 2 | KB validation | `python3 daedalus-knowledge/validate.py --coverage` | **all 62 entries valid**, 51/77 subcategories, only `performance` empty | 62 valid, 51/77 (unchanged) |
| 3 | KB rebuild | `python3 daedalus-knowledge/build_db.py` | 62 entries (**4 dev_tuned**), 62 examples, 49 signatures, 63 components, 3 templates | same counts, plus the `dev_tuned` column |
| 4 | model-facing render | `python3 daedalus-knowledge/render.py --stats` | mean **194.6** tokens/entry (median 183), ~8 fit in 1600 | 186.5 before the genre entries; renderer hash unchanged |
| 5 | payload verification | `python3 evaluation_agent/d2_prompt_verify.py` | **40/40 checks** (10 × 4 tasks) | 32 checks, with 1 failure on `dev-dashboard-1`; now none |
| 6 | starter build | `npm run build` | ✓ built in 105 ms | 95 ms |
| 7 | starter lint | `npm run lint` | **0 warnings, 0 errors** | same |
| 8 | protected files | `python3 tools/verify_protection.py` | protected files intact (10), manifest truthful (63 components), ownership boundary respected | same |
| 9 | component behaviour | `python3 tools/check_components.py` | **40/40 passed** | same |
| 10 | demos × 3 viewports | `python3 tools/check_demos.py` | **5/5 passed** | same |
| 11 | genre fixtures, static | `python3 evaluation_agent/validate_genre_fixtures.py` | **8/8 behaved as required** | same |
| 12 | genre fixtures, React | `python3 evaluation_agent/validate_genre_react_fixtures.py` | **12/12 behaved as required** | same |
| 13 | retrieval, 20 queries | `--impl engine --dev-tuned exclude` | P@5 **0.554**, R@5 **0.489**, top-1 0.900 | pre-D1: P@5 0.545, R@5 0.470, top-1 0.900 |
| 14 | retrieval, genre (exploratory) | `--impl engine --dev-tuned allow` | R@5 **0.833**, genre-in-context **1.00** | pre-D1: R@5 0.083, in-context 0.00 |
| 15 | retrieval, genre (primary) | `--impl engine --dev-tuned exclude` | R@5 0.417, genre-in-context 0.00 (by construction) | not previously measurable |
| 16 | pre-D1 reproduction | `--impl shipped` | reproduces the historical numbers exactly | — |

**Two suites changed their expectations, deliberately and only because a decision changed the contract.**
`test_d2_prompt.py::test_component_usage_is_excluded_from_both_knowledge_arms` and
`::test_no_component_usage_entry_reaches_either_knowledge_arm` replace two tests that asserted the
pre-D2 policy (the category was allowed in the template arm). No test was weakened; the new tests assert
a stricter property than the old ones, and the pre-D2 contracts are recorded in amendment 14 §5.

**One test was corrected after it failed for the wrong reason:** `test_metadata_filters_still_apply`
initially asserted a `lms`-tagged entry was ineligible with no site filter given. The engine was right
(the site-type predicate applies only when a site type is passed) and the assertion was corrected.

---

## E. Integrity report

**Repository state.**

| item | value |
|---|---|
| branch | `feature/daedalus-2-architecture` |
| HEAD at start | `683f0989c98101a440481323d35bacad23e6b2c6` |
| working tree at start | clean except the pre-existing untracked `runner/serve_domain.py` |
| HEAD at end | `992d142308cfbe076dec506565eb194cca326db4` (this task's commit) |
| untracked at end | `runner/serve_domain.py` only (pre-existing, untouched, not committed) |

**Protected artifacts — before and after.** Every hash below was computed before the work and again
after; nothing in this table changed.

| artifact | sha256 (before = after) |
|---|---|
| addendum 12 | `a6f2c202c216bf304d60896dd786d5a61220d3c438b7b6ccb5176f9f823369eb` |
| amendment 13 | `be159e61bc96543a4042bb6b158331fc1c13e7825f872144ebc178c3cd2de960` |
| original 20-query dataset | `112e60820db38c7d7138d6eec83635a3c4d879ed168260781b4cfa81899fcbc2` |
| genre query dataset | `e98b5087d139e26305d76ea19c99d700891b215fec73be36aaf9573696fd46f2` |
| Phase-3 `retrieval-eval.json` | `f54d7178329ba59526e6bd664943627893b53e1b0dc19cebfde52760e513ef52` |
| six enrichment-era result files | `50cfd79a…`, `e025e75d…`, `5ce4675a…`, `88233a96…`, `5c3c03a0…`, `e988e47e…` (unchanged) |
| `logs/d2-prompt-verify.txt` | `e5240f8e33d4802b92aee8167e6fdacb06d26e8b0bcd9943feb969b4cde8edfa` |
| `runner/serve_domain.py` | `dba3ceaf0eac57c1419e6a3f0373cadf83923a885b52e8a935721412102be695` |
| A1 and all stored runs under `runs/` | untouched — not read for modification, not written |

**Files modified (tracked) by this task.**

| file | change |
|---|---|
| `daedalus-knowledge/retrieve.py` | D1 ordering, `dev_tuned` predicate, `dev_tuned_ids`/`entry_is_dev_tuned`, CLI flag |
| `daedalus-knowledge/build_db.py` | `dev_tuned` column + index + count |
| `daedalus-knowledge/validate.py` | `dev_tuned` type check |
| `daedalus-knowledge/schema.json` | `dev_tuned` property |
| `daedalus-knowledge/entries/website_patterns.jsonl` | `dev_tuned: true` on 4 entries — **metadata only**; title, principle, steps, examples, provenance and version were not touched by this task (the entries are at version 2 from the genre-enrichment terms revision in the previous task) |
| `daedalus-knowledge/tests/shadow_ranking.py` | builds either ordering direction |
| `daedalus-knowledge/tests/evaluate_retrieval_sets.py` | `--impl engine\|ranked\|shipped`, `--dev-tuned exclude\|allow` |
| `agent-system/daedalus_agent/d2_prompt.py` | shared KB, `component_usage` excluded from both arms, `D2_KB_WEB`, exposed `parts` |
| `agent-system/tests/test_d2_prompt.py` | D2 contract updated; shared-payload and leakage proofs added |
| `evaluation_agent/d2_prompt_verify.py` | 10 checks, 5 arms, sha256 comparison, `--out` |

New files: `agent-system/tests/test_retrieval_order.py`, `daedalus-knowledge/tests/d3_semantic_audit.py`,
`daedalus-knowledge/tests/d3-semantic-audit.json`, `evaluation_agent/dev-sweep-plan-amendment-14.md`
(+ `.sha256`), the three corrected evaluation outputs, `logs/d2-prompt-verify-amendment14.txt`,
`logs/d3-semantic-audit.txt`, and this report.

**Key hashes of the new state.**

| artifact | sha256 |
|---|---|
| retrieval implementation (`retrieve.py`) | `22a82538662a9a989831ad9014c5c9b6da4bb77c3acbff915ad4d3392b1e27ed` |
| model-facing renderer (`render.py`) | `cadf2fec0a185a1bdce5996d872397200585a831fd517a4e8be6b93d7f38059b` (function `3208d3f4…`, unchanged) |
| knowledge database (rebuilt, 62 entries, 4 dev_tuned) | `0232e3d31f91249907c25f9a6a590e428dfea44678624adbfe692cd3f39774f1` |
| KB entries (10 files, name+bytes) | `6fd877cbbdf33d9857710073baed5e0ed96f7609d9e7f7d45ca2eac382f79726` |
| prompt assembly (`d2_prompt.py`) | `fe345d093faeb7437b4c93143c647df80a9a99f8dc82c52dc5047dbde75ac96f` |
| amendment 14 | see `evaluation_agent/dev-sweep-plan-amendment-14.md.sha256` |

The database is not committed (`daedalus-knowledge/.gitignore`); it is rebuilt from the tracked entries
with `build_db.py`, so its reproducibility rests on the entry hashes above. The 58-entry pre-enrichment
corpus remains reconstructible from commit `644361b`.

---

## F. Experiment-readiness assessment

| Gate | Required state | Status | Evidence |
|---|---|---|---|
| D1 implementation | passed | **PASS** | `ORDER BY bm25(...) ASC, p.id ASC` in `retrieve.py`; 11 focused tests on a synthetic DB, including a source-level guard |
| D1 retrieval evaluation | passed | **PASS** | corrected 20-query P@5 0.554 / R@5 0.489 (pre-D1 0.545 / 0.470); genre R@5 0.833, in-context 1.00; `--impl shipped` reproduces the old numbers exactly |
| D2 shared payload | passed | **PASS** | one `shared_knowledge()` per task; `component_usage` excluded from both arms; 40/40 payload checks |
| D2 byte-identical verification | 4/4 tasks | **PASS** | check 10 on all four tasks: combined prompt minus the sheet has the same sha256 as the `D2_KB` prompt |
| D3 semantic audit | completed | **PASS** | 10 cross-genre results classified (transferable 5 / irrelevant 5), GQ6 mechanism traced; `d3-semantic-audit.json` |
| D3 final disposition | documented | **PASS** | keep the `all` tagging, no schema change, no filter; 0 displacements measured; options B and C listed as future work |
| Leakage control | primary arms never retrieve `dev_tuned` | **PASS** | engine predicate (SQL + signature path), assembly-boundary test, check 9 on all four tasks; `D2_KB_WEB` is the only arm that sees them |
| KB validation | passed | **PASS** | 62/62 valid, taxonomy v2, provenance preserved, DB reproducible |
| Agent-system regression | passed | **PASS** | 441 passed |
| Starter regression | passed | **PASS** | build 105 ms, lint 0 warnings, protection verified, 40/40 component checks, 5/5 demos |
| Genre fixtures | unchanged | **PASS** | 8/8 static, 12/12 React |
| Historical integrity | passed | **PASS** | addendum 12, amendment 13, both datasets, seven historical result files, the historical verify output and `runner/serve_domain.py` all byte-identical |
| Experiment configuration | unchanged | **PASS** | tasks, checks, seeds, trials, thresholds, decision rules untouched; the arm *set* grows only by the exploratory `D2_KB_WEB`, which cannot be selected |
| A1 preservation | confirmed | **PASS** | A1's implementation, prompts, configuration, checks, results and screenshots untouched |

### Final status: **GO FOR EXPERIMENT FREEZE**

The remediation and validation are complete. The remaining step is a separate experiment-freeze
authorization, which is **not** part of this task: the panel (now **60 runs**, order `A1 → D2_KB →
D2_TEMPLATE_LITE → D2_KB_TEMPLATE_LITE → D2_KB_WEB`) must not be started, and `FROZEN.json` must not be
created, until that authorization is given.

### Caveats attached to this GO

1. **Genre-set P@k is bounded by the 1–3 gold entries per query.** With three expected entries and five
   slots, P@5 cannot exceed 0.60 for those queries. On the genre set the meaningful measures are **R@k
   (0.833 at k=5, exploratory)** and **genre-entry-in-context (1.00)**; P@k is reported alongside them,
   not as the headline. On the 20-query set, where the gold sets are larger, the corrected engine
   improves both P and R over pre-D1.
2. **The exploratory arm is not a candidate.** `D2_KB_WEB`'s 12 runs exist to bound the four dev-tuned
   entries and must be reported as an upper bound only; the primary comparison is the four primary arms.
3. **Residual vocabulary matching remains.** `strong()` accepts a substring title match, which is why one
   dashboard entry is reachable from a chess query; the audit shows it displaces nothing, and changing
   the match rule is a behaviour change deliberately not made here.
