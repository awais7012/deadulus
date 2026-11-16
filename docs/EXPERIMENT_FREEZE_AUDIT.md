# Daedalus 2.0 — experiment freeze audit

Records what was inspected, what was changed, every gate's evidence, the arm-registry discrepancy and its
resolution, unresolved items, the freeze authorization, and the confirmation that no experimental
execution occurred. Written 2026-11-15 on `feature/daedalus-2-architecture`.

---

## 1. Repository identity

| item | value |
|---|---|
| branch | `feature/daedalus-2-architecture` |
| HEAD at start of this task | `421920e1dd82d806a51feb1f36b290d03aa7ee9f` |
| working tree at start | clean except the pre-existing untracked `runner/serve_domain.py` |
| HEAD at end | `b1446dee069f7d61b87ef0649bcb94e6fea28146` — the freeze commit (this document's follow-up records it; the manifest was built from `421920e`, the state it audited) |

**Commit ancestry, established from git rather than from the report.** The task named `992d142` as the
remediation commit and the readiness report also referenced `421920e`. Both were checked:

* `992d142` — "D1 BM25 ordering, D2 shared KB payload, D3 audit, dev_tuned leakage control; none run":
  the remediation work (13 files changed).
* `421920e` — "docs: record the final HEAD in the readiness report; clarify the entry version note": a
  **descendant** of `992d142`, documentation only (one file).
* Both are ancestors of the freeze commit (`git merge-base --is-ancestor` returns 0 for each), and there
  is no other commit between them and the freeze work.

## 2. Authoritative documents read

Addendum 12 (the pre-registered panel, §2b run panel, §3 arms, §4 conditions held identical, §5 the
decision rule and tamper rule, §5b reporting), amendment 13 (genre enrichment), amendment 14 (D1, D2, D3,
the leakage control, the 60-run order), `docs/EXPERIMENT_READINESS_REPORT.md` (regression, integrity and
the 14-gate table), plus, by source inspection rather than by report: `daedalus_agent/arms.py`,
`daedalus_agent/cli.py`, `daedalus_agent/config.py`, `config/agent_config.json`, `config/stages/generic.md`,
the routed playbooks, `daedalus_agent/checks.py`, `evaluation_agent/smoke_genre.py`, `smoke_v2.py`,
`smoke_crud` (v2), `daedalus-knowledge/retrieve.py`, `build_db.py`, `validate.py`, `render.py`,
`agent-system/daedalus_agent/d2_prompt.py`, `d2_components.py`, the four task JSONs, `results.py`,
`tasks/*.json` and the run layout under `runs/`.

**Contradictions resolved against the implementation, not the prose:**

1. Addendum 12 §4 says "`smoke_genre` v1"; the shipped checker is **v1.2** and the patches are recorded in
   addendum 12 **§2a-iv** (the pilot found five defects). The freeze uses v1.2, which is what the
   pre-registration itself records, and quotes the version explicitly rather than silently.
2. Amendment 14 §5 states `D2_KB_WEB` is registered in `d2_prompt.ARMS` and not in `arms.ARMS`. That was
   true when written but is **no longer sufficient**: the panel must execute the arm through the harness.
   Resolved in §6 below, with the smallest change that keeps the primary path clean.
3. The readiness report's gate table lists "Experiment configuration | unchanged". Adding arms changes
   `arms.py`; the *scientific* variables (tasks, checks, seeds, thresholds, decision rule, model, KB,
   prompts) are unchanged, and §6 documents exactly what changed.

## 3. Initial integrity of protected artifacts

Hashed before any edit and after all edits — all identical:

| artifact | sha256 |
|---|---|
| `dev-sweep-plan-addendum-12.md` | `a6f2c202…` |
| `dev-sweep-plan-amendment-13.md` | `be159e61…` |
| `dev-sweep-plan-amendment-14.md` | `c6a3c4da…` |
| `tests/retrieval_queries.jsonl` (original 20) | `112e6082…` |
| `tests/retrieval_queries_genre.jsonl` | `e98b5087…` |
| `tests/retrieval-eval.json` (Phase 3) | `f54d7178…` |
| six enrichment-era result files | `50cfd79a…`, `e025e75d…`, `5ce4675a…`, `88233a96…`, `5c3c03a0…`, `e988e47e…` |
| `logs/d2-prompt-verify.txt` (historical verify output) | `e5240f8e…` |
| `runner/serve_domain.py` (pre-existing, untracked) | `dba3ceaf…` |

`git status --porcelain agent-system/runs` was empty before and after: **no historical run record was
modified**, and `runner/serve_domain.py` remains untracked and untouched.

**A1 preservation is verified two ways**: (a) `_run_a1`'s source lines are byte-identical to what the
frozen Stage 17 guard asserts (`tests/test_stage17.py::test_a1_and_every_other_arm_prompt_is_unchanged`,
which still passes), and (b) the *composed* A1 system prompt for `dev-booking-1` was recomputed and
compared with the stored historical A1 record
(`runs/PILOT/A1/dev-booking-1/trial-105/calls/0001-code-attempt-1-request.json`): **7,076 characters,
identical**.

## 4. Gate evidence

| gate | result | evidence |
|---|---|---|
| Repository identity | PASS | branch `feature/daedalus-2-architecture`; `992d142` and `421920e` both ancestors of HEAD (checked with `git merge-base --is-ancestor`) |
| Historical integrity | PASS | 14 protected artifacts match their recorded hashes; `runs/` unchanged; A1 prompt byte-identical to the stored record |
| Primary design | PASS | 4 arms × 4 tasks × 3 trials = 48, agreed by the harness's own `_plan_cells` |
| Exploratory design | PASS | `D2_KB_WEB` × 4 tasks × 3 trials = 12, isolated runs root |
| Allocation | PASS | 48 + 12 = 60 (`logs/panel-plan.json`, regenerated deterministically) |
| Arm isolation | PASS | `primary_arms_only` refuses `D2_KB_WEB`; exploratory path refuses primaries; roots differ (`runs` vs `EXPLORATORY`); 16 tests |
| D1 | PASS | `ORDER BY bm25(playbooks_fts, weights) ASC, p.id ASC` present; `dev_tuned` predicate in the filter loop and in the signature path; 11 tests |
| D2 | PASS | verifier reports 40/40 checks, including combined-minus-sheet byte-identical to `D2_KB` (sha256) for all four tasks |
| D3 | PASS | audit artifact: 10 cross-genre results, transferable 5 / irrelevant 5, displacement 0/10; `all` tagging kept; no schema change; no filter |
| Model configuration | PASS | `qwen2.5-coder:7b`, Ollama pin `0.40.15` (server reachable, model present, version matches), temp 0.2, `num_ctx` 12288, seed = trial |
| Evaluation protocol | PASS | `check_react` + `smoke_v2` + `smoke_crud` v2 + `smoke_genre` v1.2; 9 checks per task; tamper = invalid 0 |
| Statistical protocol | PASS | the six registered conditions are quoted verbatim from addendum 12 §5; bootstrap CI descriptive only; no new test added |
| Artifact integrity | PASS | every hash in `PANEL-FREEZE.json` recomputed from the files at build time |
| Execution boundary | PASS | no arm, panel, pilot or model call was made; `runs/` has no changes |

`evaluation_agent/panel_freeze.py` implements these checks and **refuses to write the manifest if any
gate fails** (it exits non-zero without creating the file).

## 5. Freeze artifacts

| artifact | sha256 |
|---|---|
| `PANEL-FREEZE.json` | `8335fad47789f1ccef0093401f52d02ed3966628e72f1eed67cc98ac2d528688` |
| `PANEL-FREEZE.json.sha256` | contains the same digest; verified independently by `shasum -a 256` and by recomputation |
| `docs/EXPERIMENT_FREEZE_PROTOCOL.md` | see §8 |
| `docs/EXPERIMENT_FREEZE_AUDIT.md` | this file |
| `logs/panel-plan.txt`, `logs/panel-plan.json` | the 60-cell allocation with per-cell exposure |
| `evaluation_agent/panel_freeze.py`, `panel_plan.py` | the gate checker and the allocation generator |
| `agent-system/tests/test_stage18_panel.py` | 16 tests for wiring, measurement parity and isolation |

`FROZEN.json` was **not** created — reserved for the arm chosen for the test phase after the panel, per
the authorization's amendment 1.

## 6. The arm-registry discrepancy and its resolution

**Discrepancy.** Amendment 14 recorded the four D2 arms as prompt-builder concepts (`d2_prompt.ARMS`) and
explicitly not runnable through `arms.ARMS`. Inspection confirmed that: `arms.ARMS` held only the eleven
1.x arms, `run_arm` had no D2 branch, and `--arm/--arms` validate against `arms.ARMS`. As it stood, the
frozen design could not be executed, and the batch runner had no exploratory path at all.

**Smallest safe change, implemented and tested:**

1. `arms.ARMS` gains the four D2 arms; `arms.BASELINE_ARMS` gains them too, so each receives the **same**
   smoke measurement as A1 (`_finalize` only measures arms in that list). `PANEL_PRIMARY_ARMS`,
   `D2_PRIMARY_ARMS`, `D2_EXPLORATORY_ARMS` are declared explicitly.
2. `run_arm` dispatches the four arms to a new `_run_d2`, which composes A1's prompt **exactly as
   `_run_a1` composes it** (the composition is repeated, not extracted, so `_run_a1`'s guarded source
   stays byte-identical), appends the `d2_prompt` intervention, records a `d2_exposure` trace event
   (knowledge ids, tokens, components, policy, exploratory flag) and then runs A1's path with no fixer
   and no extra model call.
3. **Isolation** (amendment 3): `arms.primary_arms_only()` raises `RefuseToRun` for any exploratory arm;
   both `run` and `batch` call it on the primary path and refuse *before* planning or creating any
   directory; `--exploratory` requires the arm to be exploratory and switches the runs root to
   `runs/EXPLORATORY/` with `condition = "exploratory"`. `run_arm` itself refuses an exploratory arm
   unless `opts.exploratory` is set, before computing or creating a path.
4. Tests (`tests/test_stage18_panel.py`, 16): the selector accepts the four primaries and rejects
   `D2_KB_WEB`; `run_arm` refuses it without creating a directory; `cmd_batch` returns 2 for
   `--arms A1,D2_KB_WEB` on the primary path and for `--arms D2_KB --exploratory`, writing nothing; the
   exploratory root differs from the primary root; explicit `--runs-root` still wins; each D2 arm's prompt
   starts from A1's unchanged composition with only its own intervention added and no fixer; the exposure
   event carries the right policy; A1's source composition and its captured prompt are unchanged.

The primary comparison therefore contains only the four primary arms, and `D2_KB_WEB` can be represented
in the frozen protocol without being reachable from the primary path.

## 7. Unresolved items

1. **`D2_KB_WEB` has no inferential analysis** in the registered protocol, n = 12. It is reported
   descriptively; no test was invented.
2. **The D2 arm implementations are new code and are unexercised against the model** at freeze time. The
   prompt assembly, the path and the measurement parity are verified deterministically (tests + the
   payload verifier) but the first real cell is the first end-to-end execution; the documented
   one-re-run-per-infrastructure-failure rule covers a plumbing failure, and any such re-run is recorded.
3. **Addendum 12 §4's "smoke_genre v1"** wording versus the shipped v1.2 is resolved as in §2; the
   addendum is not edited.
4. `performance` remains the only empty KB category; residual substring title matching in `strong()`
   remains, with measured zero displacement.
5. The panel is small (3 trials per cell) and single-model.

## 8. Execution attempt and blocker (2026-11-15)

All 14 freeze gates passed and the freeze was committed, so execution was authorized (amendment 2) and
was started. It was **stopped after 6 cells** by a configuration defect in the template arms, found only
by executing them.

**What happened, in order.**

1. First attempt: the nine D2 cells of the first (task, trial) block crashed with
   `ValueError: unknown trace event type 'd2_exposure'`. The trace schema's event enum is frozen and is
   part of the per-run config hash, so a new event type would have put the D2 runs under a different
   config hash from A1's completed runs. Fixed by emitting the exposure as an existing `note` event
   (`message="d2_exposure"`) — **no schema change, no config-hash divergence**. The nine crashed
   directories are preserved as `*.crashed-infra-1`. A1's three cells completed before the failure and
   never emitted the event, so they are unaffected. One `D2_KB` cell was re-run to verify the fix and
   passed (PASS, 6/8, 1 model call).
2. Panel resumed with `--resume`. The first `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE` cells both
   **FAILed at `failure_stage=build`**.
3. Diagnosis: the component sheet the template arms receive says *"Import them from `@/components/ui` …
   the library is protected (do not edit it)"*, but `_single_shot` prepares **every** arm's project from
   `runner/.cache/vite-react`, the plain baseline template, whose `src/` holds only
   `App.css, App.jsx, assets, index.css, main.jsx` — **no `src/components/`, and no `@` alias in its
   `vite.config.js`**. The library the sheet describes exists in `daedalus-starter/` (63 components, 10
   protected files, `ui/`, `shared/`, `generated/`), which no arm receives. As a prompt-level check:
   `@/components/ui` appears 0 times in A1's and `D2_KB`'s requests and 1 time in
   `D2_TEMPLATE_LITE`'s.

**Consequence.** Both observed template-arm failures are **configuration artefacts, not results**: an arm
instructed to import a library that the prepared project does not contain cannot succeed, so the two
cells carry no information about the sheet. `D2_KB` and `A1` are unaffected (neither references the
library). The two affected cells are preserved as `*.config-invalid-1` and are excluded from any
analysis.

**Why this stops the panel rather than being fixed in place.** The correctness fix is to prepare the
template arms' project from the starter (library, alias, tokens) instead of the plain template — the
registered treatment for those arms is "A1 + the improved protected component library", and
`D2_KB_TEMPLATE_LITE` is defined as the sheet *plus* that same environment. That changes **what the
template arms receive**, which is a change to the intervention, and the authorization forbids changes to
arms, checkers, KB or prompts once the panel is running. It also changes the environment a reviewer must
see in the frozen manifest. So the panel was stopped, no further cells were run, and the decision is left
to the researcher.

**Minimum corrective action (proposed, not implemented).** In `_single_shot` (or an arm-conditional
helper), prepare the project from `daedalus-starter` for `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE`
only, keeping `runner/.cache/vite-react` for `A1`, `D2_KB` and `D2_KB_WEB`; verify with the existing
protection/builder checks; then **re-freeze** (`PANEL-FREEZE.json` gains the project-template variable
and its hashes, and its checksum changes) and run all 60 cells under that single manifest, so every cell
records the same configuration. The four cells already completed (A1 ×3, `D2_KB` ×1) were produced under
the pre-fix manifest and should be re-run with the rest rather than mixed in.

An alternative the researcher may prefer: rewrite the sheet as a **specification to build** rather than
an import list (the model would create `src/components/generated/**` itself). That is also a change to
the intervention and needs the same approval.

## 9. Freeze authorization, commit and execution status

* **Authorized on the evidence above:** all 14 gates PASS, and `PANEL-FREEZE.json` exists with a verified
  checksum.
* **Commit:** the freeze artifacts are committed on `feature/daedalus-2-architecture` as
  **`b1446de`**, on top of `421920e` (the state the manifest was built from). Nothing was pushed.
* **Execution:** started under amendment 2 and **stopped after 6 cells** by the blocker in §8. At the
  moment of freezing, **zero** model calls, arms, pilots and panel runs had occurred; the freeze itself
  performed none. The execution attempt produced 4 valid cells and 2 configuration-invalid cells plus 9
  preserved crashed-cell directories, all recorded above. **The panel is not complete and no result is
  claimed.** It can only restart after the corrective action in §8 is approved and the manifest is
  re-frozen.

## 10. Frozen-artifact divergence created by the execution attempt

`arms.py` was edited after `PANEL-FREEZE.json` was built (the `note`-event fix in §8), so the manifest's
`artifacts.arms_py_sha256` is the pre-fix value and no longer matches the file on disk. This is recorded
rather than repaired: the manifest and its checksum (`8335fad4…`) are unchanged, the fix is documented,
the scientific configuration is untouched, and the re-freeze the blocker requires will capture the fixed
file. The pre-fix and current values of `arms.py` are given in `STAGE18-PANEL-RESULTS.md` §5.

## 11. Panel-freeze v2

After the blocker in §8 was approved for correction, the design was re-frozen.

* **What changed:** the two template arms' project preparation only (plain template + the library
  overlay). The sheet, KB, retrieval, renderer, checkers, tasks, seeds, trials, thresholds, decision
  rules, arm set, order and exploratory isolation are unchanged. Full detail:
  `docs/TEMPLATE_ARM_ENVIRONMENT_CORRECTION_AUDIT.md`.
* **New gates (16 total, all PASS):** `Template environment` (overlay `fa92bed4…`, 19 files, both
  template arms byte-identical, plain arms never receive it) and `Arm-pipeline fixtures`
  (`logs/arm-pipeline-fixtures.txt` → 20/20 cells with 9/9 checks, unchanged-starter gate failure,
  tamper restore + invalidation, prompt-import resolution, plain-arm projects byte-identical).
* **New manifest:** `PANEL-FREEZE.json` schema `daedalus-panel-freeze/2`, sha256
  **`ff518ccbfcd27d8b6b866ae2765552e5ab757435992fa937a2f163dfba0a4602`**, recording
  `supersedes.sha256 = 8335fad4…` (v1) and the incident reason. v1's manifest and checksum are preserved
  byte-for-byte in `evaluation_agent/frozen-panel-v1/` and marked superseded there.
* **Panel v1 evidence** remains under `agent-system/runs/` (4 completed cells and the preserved
  `*.crashed-infra-1`, `*.config-invalid-1`, `*.interrupted-1` directories) and is not used in any
  analysis.
* **Execution:** panel v2 runs into `agent-system/runs/PANEL-V2` (primary) and
  `agent-system/runs/PANEL-V2/EXPLORATORY` (`D2_KB_WEB`), so v1's write-once cells are untouched.
* **No mid-panel fixes.** If anything breaks during v2, the panel stops and is reported.

## 12. Panel-freeze v3 — the measurement instrument

Amendments 15 and 16 fixed the two defects that limited panel v2. Both were instrument defects found by
re-measuring, independent of any arm's output.

| # | defect | evidence at the time | fix in v3 |
|---|---|---|---|
| 1 | `forbidden_imports` treated the project's own `@` alias as an external package, so the template arms could not be measured | 13 of 24 template cells failed on the environment's own `src/main.jsx` | `@/…` allowed **only** when it resolves under `src/`; `@/missing/x` and external packages still rejected; the overlay entry uses relative imports |
| 2 | S2 was timing dependent: a fixed 600 ms wait, then counting *rendered* landmark boxes | 12 of 36 stored cells moved by one check, both directions, on re-measurement | a deterministic settle (root child, fonts, network idle, bounded quiescence, two frames) used by both `smoke_v2` and `smoke_genre`; S2's fallback bounded |

Both were proven harmless where they had to be: the alias rule returns **identical violations (zero)** on
all 36 stored plain-arm projects, and the settled instrument gives **zero flips across two passes** over
those 36 cells.

**v3 state:** `PANEL-FREEZE.json` schema `daedalus-panel-freeze/3`, sha256
**`3556338cf9c351a54436f05a1c57013ebde2e562a2805e9a67f4acac733eb779`**, **17 gates, all PASS**
(the 16 from v2 plus `Measurement instrument`), `supersedes` v2 `ff518ccb…`, runs root
`agent-system/runs/PANEL-V3`, and the re-scored A1 (0.8102) recorded as the comparison baseline.
v2's manifest and checksum are preserved byte-for-byte in `evaluation_agent/frozen-panel-v2/` and marked
superseded. Panel v2's cells and results are unchanged.

**Execution:** 24 cells (the two template arms only) into `runs/PANEL-V3`, with the same watchdog,
`--cooldown 20 --max-minutes 120 --resume`, and no mid-run fixes.

## 13. Panel v3 executed — and the experiment is complete

The 24 template-arm cells ran under v3 into `agent-system/runs/PANEL-V3` (18 cells, one graceful pause at
the 120-minute limit, the last 6 after `--resume`; no mid-run fixes). **24/24 cells, 21 valid.**

| arm | valid | mean | by task (book / dash / blog / quiz) |
|---|---|---|---|
| A1 (re-scored, panel v2) | 12/12 | **0.8102** | 0.833 / 0.667 / 0.889 / 0.852 |
| `D2_TEMPLATE_LITE` | 11/12 | **0.6736** | 0.800 / 0.435 / 0.756 / 0.704 |
| `D2_KB_TEMPLATE_LITE` | 10/12 | **0.5095** | 0.222 / 0.579 / 0.570 / 0.667 |

Failure taxonomy: **0 alias artefacts** (the defect fixed in amendment 15 is gone), 3 model failures (all
"used a library component without importing it"), 0 build, 0 other. Neither arm passes the six conditions
(`D2_TEMPLATE_LITE` clears validity only), so **A1 remains the configuration**.

The instrument was verified before the run: 17/17 freeze gates; stability 0 flips over two passes × 36
cells; three S2 fixtures as specified; 20/20 fixtures at 9/9 through `checks.check_project`; one stubbed
end-to-end `arms.run_arm` per template arm valid at 9/9. Blind pack: 48 screenshots
(`logs/blind-packs/panel-v3`). Results: `STAGE18-PANEL-V3-RESULTS.md`; analysis `logs/panel-v3-analysis.json`.

This closes the harness work: amendment 16 was the last one, and no further re-run is proposed.

