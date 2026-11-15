# Amendment 14 — D1 retrieval ordering, D2 shared payload, D3 relevance audit, and the leakage control

**Status: implemented, validated, and NOT run.** No experimental arm and no panel was executed. This
amendment records decisions D1, D2 and D3, the four `dev_tuned` entries and the exploratory
`D2_KB_WEB` arm. It supersedes nothing: addendum 12 remains the pre-registered plan for the primary
panel, amendment 13 remains the record of the genre enrichment, and both are preserved byte-for-byte.

Date: 2026-11-15. Branch: `feature/daedalus-2-architecture`. Starting HEAD `683f098`.

---

## Decision table

| Decision | Approved treatment | Implementation | Evidence | Status |
|---|---|---|---|---|
| D1 | BM25 ordering before top-k | `ORDER BY bm25(playbooks_fts, weights) ASC, p.id ASC` in `retrieve()` | 11 focused tests; corrected 20-query and genre evaluations | **done** |
| D2 | One shared KB payload (option C: `component_usage` excluded from both knowledge arms) | one `shared_knowledge()` operation per task; both arms read it | 10 payload checks × 4 tasks, incl. byte-identical sha256 | **done** |
| D3 | Keep the `all` tagging; no schema change; no filter | none (evidence-based disposition) | semantic audit of 10 cross-genre results, 0 displacements | **done** |
| Leakage | `dev_tuned` entries never reach a primary arm; exploratory arm bounds them | `dev_tuned` metadata + predicate in `retrieve()` + `D2_KB_WEB` | predicate test; 40/40 payload checks; arm comparison | **done** |

## 1. D1 — corrected retrieval ordering

**Defect.** `retrieve()` computed `bm25(playbooks_fts, weights)` with column weights but never used it
in an `ORDER BY`, so SQLite returned FTS5 matches in `playbooks` rowid order — insertion order,
alphabetical by entries file. The best-scoring entry could not reach the prompt.

**Fix.** The keyword query is now ordered by the score, with the entry id as a deterministic tie-break:

```sql
ORDER BY bm25(playbooks_fts, {weights}) ASC, p.id ASC
```

Ordering happens **before** top-k truncation. Everything else is untouched: the column weights, the
metadata filters, the signature path (which still prepends exact matches and is still reported as
`method="signature"`), the `strong()` gate, deduplication, the per-category diversity cap
(`max(3, limit//2)`), the query text, the task prompts, and the absence of any embedding stack.

**Tests** (`agent-system/tests/test_retrieval_order.py`, 11 tests on a **synthetic** database built in a
temporary directory, so they assert the contract rather than the current corpus): different scores
rank correctly; scores ascend; the tie-break is deterministic by id and stable across calls; top-k takes
from the ordered head (truncation after ordering); category exclusion and the site-type predicate remain
predicates; the signature path still prepends and still reports itself; the `strong()` gate still
returns nothing for an unrelated query; deduplication and the diversity cap still hold; `dev_tuned` is
excluded by default and reachable only with `allow_dev_tuned=True`, including via the signature path;
and a source-level guard asserts the `ORDER BY` clause is present.

**Behaviour, measured.** `--impl shipped` rebuilds the pre-D1 engine from the live source and reproduces
the historical numbers exactly; the corrected engine was cross-validated against the shadow that had
predicted the fix.

| query set | k | P@k | R@k | top-1 | genre entry in context |
|---|---|---|---|---|---|
| 20 queries — Phase-3 record (`retrieval-eval.json`, preserved) | 5 | 0.548 | 0.470 | 0.900 | n/a |
| 20 queries — pre-D1 reproduction (`--impl shipped`) | 5 | 0.545 | 0.470 | 0.900 | n/a |
| **20 queries — corrected** | 5 | **0.554** | **0.489** | 0.900 | n/a |
| 20 queries — pre-D1 (enrichment era) | 12 | 0.500 | 0.533 | 0.900 | n/a |
| **20 queries — corrected** | 12 | **0.510** | **0.556** | 0.900 | n/a |
| genre — corrected, `dev_tuned` excluded (primary arms) | 5 | 0.250 | 0.417 | n/a | 0.00 |
| genre — **corrected, `dev_tuned` allowed** (exploratory) | 5 | 0.400 | **0.833** | n/a | **1.00** |

**The precision trade-off is real and is not hidden.** On the genre set at k=5, P@k is 0.400 while R@k
is 0.833: retrieval finds 5 of the 6 relevant gold entries on average, but the returned block of five
also carries one entry the gold set does not list. **Genre-set P@k is bounded by the 1–3 gold entries
per query** — with three expected entries and five slots, P@5 cannot exceed 0.60 for those queries even
if every returned entry were expected. For this set the meaningful measures are **R@k** and
**genre-entry-in-context**, which is why they are reported above alongside P@k rather than instead of it.
On the 20-query set, where the gold sets are larger, the corrected engine improves both P and R over the
pre-D1 engine; top-1 accuracy on error queries is unchanged at 0.900 because it comes from the signature
path, which this change does not touch.

## 2. D2 — one shared knowledge payload (option C)

**Implementation.** Both knowledge arms now read a single retrieval-and-render operation per task
(`d2_prompt.shared_knowledge`, cached per task/site-type/budget/dev-tuned switch). `component_usage` is
excluded from **both** arms, so the component sheet is the only intended difference between `D2_KB` and
`D2_KB_TEMPLATE_LITE`. No arm-specific retrieval filter exists; component availability cannot influence
knowledge ranking, selection, rendering or token allocation.

**Component-usage audit (required before finalising the exclusion).** All six `PB-CMP-*` entries were
inspected. None is purely general React guidance:

| entry | library-specific statements | classification |
|---|---|---|
| `PB-CMP-001` ownership zones | 5 of 9 | library-specific ("import from the library entry point and compose") |
| `PB-CMP-002` documented props | 0 of 9 by keyword, but the props it names (`variant`, `size`, `tone`) are the library's API | library-shaped |
| `PB-CMP-003` write zones | 5 of 9 | template-specific (`src/components/generated/**`, tokens) |
| `PB-CMP-004` design tokens | 4 of 9 | template-specific (`var(--space-N)`) |
| `PB-CMP-005` selective exposure | 1 of 9 | framed around the library, principle is general |
| `PB-CMP-006` shared hooks | 0 of 9 by keyword, but it instructs about "the provided hooks" | library-specific |

`PB-CMP-002`, `PB-CMP-005` and `PB-CMP-006` carry a **general principle** expressed in library terms
("use documented props", "use few components well", "reuse tested logic"). They were **not** reclassified
and their provenance was **not** changed; excluding the whole category from both arms is the treatment
that keeps the comparison interpretable, and the general principles they carry are already stated in
library-free form by `PB-REACT-003`, `PB-REACT-007` and `PB-REACT-001`. Splitting principle from
library-specific instruction is D3 option B, listed as future work below.

**Byte-identical verification.** `evaluation_agent/d2_prompt_verify.py` now runs **10 checks × 4 tasks**
(output `logs/d2-prompt-verify-amendment14.txt`, new file; the historical `logs/d2-prompt-verify.txt` is
untouched). **40/40 pass**, including: identical ordered knowledge ids; identical rendered text;
identical token counts and sha256; `D2_TEMPLATE_LITE` gets no knowledge; `A1` gets neither intervention;
no `component_usage` in either arm; the sheet within 15 components / 3 KB; no worked example; no
`dev_tuned` entry in a primary arm; and the strongest acceptance test — **removing the sheet from the
combined prompt leaves a prompt byte-for-byte identical to `D2_KB`'s** (sha256 compared, all four tasks).

## 3. The leakage control (mandatory amendment)

`PB-WEB-001`…`PB-WEB-004` were written from the pilot failures of the same four development tasks the
panel uses, so they restate those tasks' checks. They are now marked **`dev_tuned: true`** — a metadata
change only; entry text, provenance and version are unchanged — and a primary arm **can never retrieve
one**: the predicate is in the engine (`allow_dev_tuned=False` by default, applied to the SQL filter and
to the signature path), with tests at both the engine and the assembly boundary.

**Arm set and panel order (60 runs).**

| position | arm | runs | role |
|---|---|---|---|
| 1 | `A1` | 12 | baseline |
| 2 | `D2_KB` | 12 | primary |
| 3 | `D2_TEMPLATE_LITE` | 12 | primary |
| 4 | `D2_KB_TEMPLATE_LITE` | 12 | primary |
| 5 | `D2_KB_WEB` | 12 | **exploratory, never eligible for selection**, reported as a dev-tuned upper bound |

Equality between the two knowledge arms is judged on the **primary** configuration. `D2_KB_WEB` exists
so the effect of the four dev-tuned entries is bounded and visible rather than hidden; it is not a
candidate for the winner.

## 4. D3 — semantic relevance audit and disposition

Artifact: `daedalus-knowledge/tests/d3_semantic_audit.py` → `tests/d3-semantic-audit.json` and
`logs/d3-semantic-audit.txt`. Scope: the corrected engine with `dev_tuned` allowed — the only
configuration in which the genre entries can be retrieved (under the primary configuration the leakage
predicate excludes them, so there is no cross-genre result to audit). One reviewer (the engineer); the
advisor adjudicates. Genre mismatch alone was never the reason.

**Result: 10 cross-genre results (4 inside the k=5 context), classified transferable 5 / irrelevant 5 /
relevant 0, with `displaces_expected = false` for all 10.** Displacement is derived, not asserted: the
slot an entry occupies would go to the next entry by BM25 score, and the expected entries' ranks are
printed next to it.

| query | retrieved | genre | rank | class | displaced an expected entry? |
|---|---|---|---|---|---|
| GQ1 booking | `PB-WEB-003` | blog | 5 | transferable | no (slot would go to `PB-ERR-005`) |
| GQ1 booking | `PB-WEB-002` | dashboard | 12 | irrelevant | no |
| GQ2 dashboard | `PB-WEB-003` | blog | 6 | transferable | no (outside the top 5) |
| GQ3 blog | `PB-WEB-002` | dashboard | 4 | transferable | no (slot would go to `PB-WEB-001`) |
| GQ3 blog | `PB-WEB-001` | booking | 6 | transferable | no (outside the top 5; `PB-ERR-004` ranks 8 and would move only to 6) |
| GQ4 quiz | `PB-WEB-003` | blog | 2 | irrelevant | no (gold set has one entry, ranked first) |
| GQ4 quiz | `PB-WEB-001` / `PB-WEB-002` | booking / dashboard | 9 / 11 | irrelevant | no |
| GQ6 chess | `PB-WEB-002` | dashboard | 3 | transferable (weak) | no (see below) |
| GQ6 chess | `PB-WEB-001` | booking | 7 | irrelevant | no (outside the top 5) |

**GQ6 (chess negative control) — mechanism, not judgement.** Query terms: `chess, game, move, history,
list, scoreboard`. Concepts fired: `list → map, key, array, filter`. `PB-WEB-002` was accepted because
**one shared noun, `array`, appears in its title** (title rule of `strong()`; the keyword rule would have
needed two matches and had one). Its BM25 score is `-7.942`, ranked 3rd of 12 candidates. The entries
that genuinely help a chess app — one source of truth (`PB-APP-001`), stable keys for the move list
(`PB-REACT-006`), immutable updates (`PB-APP-002`), derived state (`PB-APP-004`) — rank **1, 2, 4 and 5**,
above or beside it, so it displaces none of them; removing it would promote `PB-A11Y-003` (keyboard focus,
mildly useful and not more relevant). The mechanism therefore ranks applicability *reasonably* at the
top and cannot *reject* an entry that shares a single generic noun.

**Disposition — keep the existing `all` tagging (option A).** No schema change, no hard genre filter, no
reduced category cap, no removal of tags, and no title or keyword fitting to these six queries. The
`all` tagging is what makes the entries reachable at all for the booking, blog and quiz tasks, whose
`site_type` values (`other`, `blog`) do not exist in the KB's website-type vocabulary. The measured
evidence is that cross-genre results are transferable or irrelevant but **never displaced a more useful
entry**, so the harm this decision is designed to prevent is not occurring.

**Future work (not implemented, listed for the record).**
* **Option B — separate the general principle from the genre-specific instructions.** The strongest
  long-term architecture: a task could then receive the transferable principle without the inapplicable
  instructions. It requires an entry-shape change and a KB rebuild.
* **Option C — applicability metadata** (`applies_to`, `site_genre`, `transferability`) with a validator
  update, KB rebuild and its own treatment decision. Related: `strong()` uses **substring** containment
  on the title, which is why `array` in a title matched a chess query; a word-boundary match would be a
  behaviour change and is not made here.

## 5. Deviations, unresolved issues and preserved artifacts

**Deviations.** (a) Starting HEAD was `683f098`, not `edb0eee`: `edb0eee` is the enrichment commit and
`683f098` is its documentation follow-up, both from the previous task. (b) `D2_KB_WEB` is registered in
`d2_prompt.ARMS` (the prompt builder) and in this plan, **not** in `arms.ARMS` (the harness dispatch),
because the D2 arms are not wired into the harness at all and adding the exploratory arm there would
imply it is runnable; the amendment is the authority for the 60-run order. (c) Two test expectations in
`test_d2_prompt.py` were updated **because decision D2 deliberately reversed their contract**
(`component_usage` was allowed in the template arm, now excluded from both); they were not changed to
make a failing implementation pass, and the old expectations are quoted in the commit message.
(d) `tests/evaluate_retrieval_sets.py` gained `--impl engine|ranked|shipped` and `--dev-tuned
exclude|allow`; `--impl ranked` is retained as an alias so the previously published reproduction
commands still work, and `shadow_ranking.py` now builds either direction from the live source.

**Unresolved.** The genre set's P@k ceiling (1–3 gold entries per query) is a property of the labelled
dataset, not of the engine; it is reported rather than "fixed" by relabelling. Residual vocabulary
matching (`array`, and earlier `search`) remains; further title surgery would fit the entries to the
evaluation. `performance` is still the only empty KB category.

**Historical artifacts preserved (hashes unchanged, verified after the work).** Addendum 12
(`a6f2c202…`), amendment 13 (`be159e61…`), the original 20-query dataset (`112e6082…`), the six
enrichment-era result files, the Phase-3 `retrieval-eval.json` (`f54d7178…`), `logs/d2-prompt-verify.txt`
(`e5240f8e…`), the pre-existing untracked `runner/serve_domain.py` (`dba3ceaf…`), and every stored run
under `runs/`. A1's implementation, prompts, configuration, checks, results and screenshots are
untouched; no task, check, seed, threshold, trial count or decision rule was changed.

## 6. New artifact hashes

| artefact | sha256 |
|---|---|
| KB entries (10 files, name+bytes) | `6fd877cbbdf33d9857710073baed5e0ed96f7609d9e7f7d45ca2eac382f79726` |
| `entries/website_patterns.jsonl` (v2, `dev_tuned`) | `558b48d72dfd526dc542fde284fe0a64440bdb1e286369f907706b26101813d2` |
| `schema.json` (`dev_tuned` added) | `b07e119afe7414975363059beaf7c69a78c2809af9c3899b0b9a66791b92c306` |
| `taxonomy.json` (v2, unchanged by this task) | `096e911e07d8f1a42a1740117f840d5e3e0ce7f73920dfcb67ee0db9fe6373c5` |
| `knowledge.db` (62 entries, 4 `dev_tuned`) | `0232e3d31f91249907c25f9a6a590e428dfea44678624adbfe692cd3f39774f1` |
| `retrieve.py` (D1 + leakage predicate) | `22a82538662a9a989831ad9014c5c9b6da4bb77c3acbff915ad4d3392b1e27ed` |
| `render.py` (model-facing render, unchanged) | `cadf2fec0a185a1bdce5996d872397200585a831fd517a4e8be6b93d7f38059b` |
| `build_db.py` | `6d0037c31d01042c6537c7544a988944f5f767da00398fd59126b48d8dd9d7ff` |
| `validate.py` | `05012399f9855593000dcc0952058bf2225db337a966947955c6252111dd5774` |
| `d2_prompt.py` (shared KB + `D2_KB_WEB`) | `fe345d093faeb7437b4c93143c647df80a9a99f8dc82c52dc5047dbde75ac96f` |
| `evaluate_retrieval_sets.py` | `80e09a2d60ed680efa737fa6ed1b929bc794c52291cf81db74ab867f3a6ea48b` |
| `shadow_ranking.py` | `31ebeac1c78bc1e9ec56c73958633c5337047796f033fbc35b403c25193eb582` |
| `d3_semantic_audit.py` / `d3-semantic-audit.json` | `18091ae10c056955a6197f5ddbfc9926597842c97189283482c9469310ce34ad` / `4630559136cd3706b09e7ebb650b606b3d7ad0b6775913caee6c8b2d26d66fd4` |
| `d2_prompt_verify.py` | `8d2a726e85e8ca3a0c6f4585ba9daeed3b766436007e41c35e7b3e01d2b60e3b` |
| `logs/d2-prompt-verify-amendment14.txt` | `b6922fadec6f96c2e80e3bf10095640b9544c3b95806c8574f6cb7fd995de393` |
| `logs/d3-semantic-audit.txt` | `53c54b75f22cd781d22d929542d1784105d2c94a4c32f97d3cdcb55655573665` |
| `test_retrieval_order.py` / `test_d2_prompt.py` | `3359a8a380a8afe1276d714229f6ea3d793b6c6a6e304fc7cda3337588e5eb04` / `1875b45e33b7bda742a8203abd817511d718f54daccb01d09ffca9db15f0d496` |

New evaluation outputs (with their engines and `dev_tuned` settings recorded inside):
`retrieval-eval-20-corrected.json`, `retrieval-eval-genre-corrected.json` (exploratory upper bound),
`retrieval-eval-genre-corrected-primary.json` (primary arms).

## 7. Repository state

Working tree at the start: HEAD `683f098`, one pre-existing untracked file (`runner/serve_domain.py`),
no other modifications. Nothing under `runs/` was written or read for modification. No commit was pushed.

## 8. No-run confirmation

No experimental arm was executed — not `A1`, `D2_KB`, `D2_TEMPLATE_LITE`, `D2_KB_TEMPLATE_LITE` or
`D2_KB_WEB`; no pilot; no held-out task; no 48-run (now 60-run) panel. No model was invoked, locally or
through a paid API. `FROZEN.json` was not created. The only executions were KB validation and rebuild,
retrieval evaluation, deterministic prompt construction and verification, the semantic audit, and the
static/regression test suites.
