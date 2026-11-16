# Daedalus 2.0 — experiment freeze protocol (60-run design)

**The authoritative human-readable freeze.** It freezes the experimental design and configuration; it does
not authorize or record an execution result. Written 2026-11-15 on
`feature/daedalus-2-architecture`, starting HEAD `421920e`.

Authority chain, all preserved and unmodified: `dev-sweep-plan-addendum-12.md` (the pre-registered
panel), `dev-sweep-plan-amendment-13.md` (the genre enrichment), `dev-sweep-plan-amendment-14.md`
(decisions D1/D2/D3 and the leakage control), `docs/EXPERIMENT_READINESS_REPORT.md` (the remediation
evidence), and this protocol. Where a value here and a value there disagree, the earlier amendment wins
for its own scope and this document is wrong; nothing in the earlier documents was changed by this
freeze except as recorded in §15.

The machine-readable form is `PANEL-FREEZE.json` (with `PANEL-FREEZE.json.sha256`). `FROZEN.json` is
**deliberately not created**: it is reserved for the arm chosen for the test phase *after* the panel.

---

## 1. Research objective

How much of the quality gap between a small open-weight model and frontier models can be closed for
website generation by engineering the environment around the model, rather than the model itself?
Daedalus 2.0 tests two environment interventions against the intact A1 baseline — retrieval of
engineering knowledge, and a limited protected component sheet — singly and together.

## 2. Experiment history and relationship to A1/A2

A1 (generic system prompt, keyword-routed playbooks, one generation call, no planner, no extra agents) is
the strongest consistently valid small-model configuration in this project: 21/21 valid at mean 0.8512 on
the Stage 16 dev sweep. A2 (planner + coder + repair) reached 0.375 with 4/7 valid; T (fixed kit + worked
example) 0.7167 with a held-out collapse to 0.2667; K2 (a larger always-on rule pack) 0.6750. Those three
results are why this panel adds *inputs* to A1 rather than agents or orchestrators, and why the
interventions are bounded (≤5 entries / 1600 tokens; ≤15 components / ≤3 KB; no worked example).

A1 is re-run on the panel's cells so the comparison happens on cells both configurations were measured on.

## 3. Primary hypotheses and comparisons

| # | hypothesis | comparison |
|---|---|---|
| H1 | retrieved engineering knowledge improves output over A1 | `D2_KB` vs `A1` |
| H2 | a limited protected component sheet improves output over A1 | `D2_TEMPLATE_LITE` vs `A1` |
| H3 | the two interventions together improve output over A1 | `D2_KB_TEMPLATE_LITE` vs `A1` |
| H4 | the combination is additive or interacting | `D2_KB_TEMPLATE_LITE` vs `D2_KB` and vs `D2_TEMPLATE_LITE` |

No new hypotheses, metrics, significance thresholds or decision rules are introduced by this freeze.

## 4. Primary arms (48 runs)

| arm | intervention | runs |
|---|---|---|
| `A1` | none (baseline: generic prompt + routed playbooks, one call, A1 repair loop) | 12 |
| `D2_KB` | + up to 5 retrieved knowledge entries (≤1600 tokens), `component_usage` excluded, `dev_tuned` excluded | 12 |
| `D2_TEMPLATE_LITE` | + one component sheet (≤15 components, ≤3 KB, no example) | 12 |
| `D2_KB_TEMPLATE_LITE` | + the *identical* knowledge payload of `D2_KB` **and** the sheet | 12 |
| **total** | | **48** |

All four arms use A1's path exactly: one generation call, the frozen extractor, `check_react` (build +
gate + 404 rule), and A1's verbatim-error repair loop with `MAX_ATTEMPTS = 3`. **No deterministic fixer
runs in any arm**, and the D2 arms differ from A1 in the system prompt only. Each arm gets the same smoke
measurement (`BASELINE_ARMS`).

## 5. Exploratory condition `D2_KB_WEB` (12 runs, reported separately)

`D2_KB_WEB` = `D2_KB` with the four `dev_tuned` entries (`PB-WEB-001`…`PB-WEB-004`) permitted. Those
entries were written from the same four tasks' pilot failures, so they restate the tasks' checks; a
primary arm can never retrieve them (engine predicate, tested). The exploratory arm bounds their effect
and is:

* **never eligible for selection** (not a candidate for the test phase, never pooled into the primary
  comparison, never used to revisit the primary hypotheses or thresholds);
* run through an **explicit isolated path**: `--exploratory`, which writes to `runs/EXPLORATORY/`,
  carries `condition = "exploratory"`, and is refused on the primary path by
  `arms.primary_arms_only()`, while the exploratory path refuses any arm that is not exploratory;
* interpreted as evidence about the genre-enriched knowledge intervention **subject to n = 12**.

The registered analysis has no inferential test for the exploratory condition; none is invented here. It
is reported descriptively.

## 6. Run allocation (48 + 12 = 60)

* Tasks (4, `set = dev`): `dev-booking-1`, `dev-dashboard-1`, `dev-blog-1`, `dev-quiz-1`.
* Trials (3): `1, 2, 3`; **seed = trial number** (`agent_config.json` → `options.seed_rule`).
* Primary: 4 arms × 4 tasks × 3 trials = **48**. Exploratory: 1 arm × 4 tasks × 3 trials = **12**.
* The exact schedule (every cell with the exposure it will receive) is `logs/panel-plan.txt` /
  `logs/panel-plan.json`, generated deterministically by `evaluation_agent/panel_plan.py`, which also
  checks the count against the harness's own `_plan_cells`.
* The harness interleaves a batch as **task → trial → arm** (Stage 10), so `--arms` in the registered
  order gives `A1 → D2_KB → D2_TEMPLATE_LITE → D2_KB_TEMPLATE_LITE` within each (task, trial) block and a
  pause leaves balanced data. `D2_KB_WEB` is a separate invocation.

## 7. Frozen experimental variables

| variable | frozen value | source |
|---|---|---|
| model | `qwen2.5-coder:7b` | `config/agent_config.json` |
| provider / runtime | Ollama 0.40.15 (pin on, `ollama_version_pin`) | `agent_config.json`; version verified reachable at freeze time |
| temperature | `0.2` | `agent_config.json` → `options.temperature` |
| `num_ctx` | `12288` | `options.num_ctx` |
| seed | trial number | `options.seed_rule` |
| `num_predict` | single_shot `8192`; code `6144`; repair `3072` | `agent_config.json` → `num_predict` |
| budgets | `max_model_calls` 14, `max_repair_rounds` 3, `max_wall_seconds` 1500 | `budgets` |
| smoke | `timeout_ms` 9000, viewports 375/1280, `crud_version` v2 | `smoke` |
| batch | `cooldown_seconds` 20 | `batch` |
| system prompt | A1's generic prompt + routed playbooks, per task, byte-identical to the historical A1 record (7,076 chars on `dev-booking-1`) | `config/stages/generic.md` + `config/playbooks/*` |
| retrieval | `limit` 5, budget 1600 tokens, `component_usage` excluded from both knowledge arms, `dev_tuned` excluded from primaries, `ORDER BY bm25(...) ASC, p.id ASC` | amendment 14 §1–§3 |
| component sheet | ≤15 components, ≤3072 bytes, no example | `d2_components.py` |
| renderer | `render_model_facing` (principle, ≤3 do-steps, ≤2 don'ts, right snippet ≤6 lines) | `render.py`, hash `3208d3f4…` |
| checkers | `check_react`, `smoke_v2`, `smoke_crud` v2, `smoke_genre` v1.2 (9 checks/task: `S1–S5` + 4 genre) | hashes below |
| tasks | the four dev tasks, `prompt_sha256` recorded in each task file | `tasks/*.json` |
| run layout | write-once `runs/<arm>/<task>/trial-<n>/`; exploratory `runs/EXPLORATORY/…` | `results.py` |
| environment | local only, no paid API, no held-out task, `FROZEN.json` not created | this freeze |

## 8. Retrieval and prompt controls

* **D1** — keyword matches are ordered by `bm25(playbooks_fts, {weights}) ASC, p.id ASC` before top-k
  truncation; weights, metadata filters, the signature path, the `strong()` gate, dedup and the
  diversity cap are untouched (amendment 14 §1, 11 tests).
* **D2** — one `shared_knowledge()` per task feeds both knowledge arms; removing the sheet from the
  combined prompt leaves a prompt byte-identical to `D2_KB`'s (sha256, 4/4 tasks; 40/40 payload checks).
* **Leakage** — `dev_tuned` is a predicate in the engine, applied to the SQL filter **and** the signature
  path; only `D2_KB_WEB` sets `allow_dev_tuned=True`.
* **D3** — no retrieval change: the `all` tagging is kept, no hard genre filter, no schema change, no
  embeddings. The documented residual (substring title matching) is disclosed, and the audit found zero
  displacement of an expected entry.

## 9. Evaluation and statistical analysis plan

Per run: `check_react` (build, template gate, 404 rule) and the smoke checks, all nine per task, giving
`smoke_fraction` with invalid = 0. Tampering with a protected file in a template arm is **invalid and
scores 0** (not dropped). The registered decision rule (addendum 12 §5, unchanged) is applied to the 12
cells of the four new dev tasks:

> A D2 arm replaces A1 for the test phase only if **all** hold: (1) mean `smoke_fraction` (invalid = 0)
> ≥ A1 + 0.05; (2) valid count ≥ A1 − 1; (3) no single new-task cell lower than A1's cell by more than
> 0.10; (4) the arm's declared discipline held — for template arms protected-file integrity with zero
> library edits, for knowledge arms injected context never above 1600 tokens; (5) no *unexplained*
> infrastructure failure (an environment failure is replaced by a documented re-run, not counted);
> (6) at least equal to A1 on at least 3 of the 4 tasks (task-level means over three trials).
> Among arms that pass, the highest mean is chosen; if none passes, A1 stays.

Reported in addition, and **descriptive only**: per-cell means, and a bootstrap 95 % CI over the 12 cells
(10,000 resamples, seeded and recorded). The CI never changes the decision.

## 10. Failure, missing-run and retry rules

* Write-once directories: an existing non-empty cell directory is never overwritten; `--resume` skips
  completed cells.
* `--max-minutes 120` pauses gracefully between cells; `--resume` continues in the next window.
* A 30-minute generation watchdog applies (the model's request timeout is 1800 s); a hung generation is
  killed and that cell re-run **once**, documented in the results.
* One documented re-run per cell is permitted for a failure that is *infrastructure*, not a result
  (Ollama not reachable, version drift, a killed process). Any re-run is recorded with its reason; a
  second failure of the same cell is counted as that cell's result.
* No checker, KB entry, prompt, arm definition or threshold changes once the first panel run starts.

## 11. Reporting rules

`STAGE18-PANEL-RESULTS.md` reports: every cell's verdicts and score, per-arm means, the six conditions
per arm, the exploratory arm separately and labelled exploratory, the blind visual pack outcome, the
bootstrap CIs (descriptive), and the decision. The exploratory arm is never presented as a fifth
confirmatory arm. Failures are reported, not hidden; no metric is combined into a single score without
the registered methodology.

## 12. Known limitations

1. Genre-set P@k is bounded by the 1–3 gold entries per query, so retrieval quality is read from R@k and
   genre-entry-in-context.
2. Substring title matching in `strong()` can admit a genre entry on one shared noun (measured: zero
   displacement).
3. `D2_KB_WEB` is exploratory, n = 12, not inferential.
4. The panel is small: 3 trials per cell; the CI is descriptive.
5. The model is a single 7B checkpoint on one machine; the component sheet was built by this project and
   is not a neutral artifact.
6. `performance` is the only empty KB category.

## 13. Artifact hashes

See `PANEL-FREEZE.json` (the authoritative machine-readable list) and
`docs/EXPERIMENT_FREEZE_AUDIT.md`. Key values: KB entries `6fd877cb…`, database `0232e3d3…`,
`retrieve.py` `22a82538…`, `render.py` `cadf2fec…` (render function `3208d3f4…`), `d2_prompt.py`
`fe345d09…`, addendum 12 `a6f2c202…`, amendment 13 `be159e61…`, amendment 14 `c6a3c4da…`.

## 14. Freeze authorization and repository identity

Branch `feature/daedalus-2-architecture`; commit ancestry verified (`992d142` is the remediation commit
and `421920e` its documentation follow-up, both ancestors of the freeze commit). The freeze is authorized
only if every gate in §9 of the freeze task passes with evidence; the gate table and its evidence are in
`docs/EXPERIMENT_FREEZE_AUDIT.md`.

## 15. What this freeze changed, and what it did not

Changed, minimally, to make the registered design executable and safely isolated:

* `daedalus_agent/arms.py` — the four D2 arms registered in `ARMS` and `BASELINE_ARMS`, dispatched to a
  new `_run_d2` (A1's path, A1's prompt plus the `d2_prompt` intervention, no fixer), `RunOpts.exploratory`,
  and `is_exploratory()` / `primary_arms_only()`.
* `daedalus_agent/cli.py` — `--exploratory` on `run` and `batch`, the isolated runs root
  `runs/EXPLORATORY/`, and the primary-path refusal.
* New: `tests/test_stage18_panel.py` (16 tests), `evaluation_agent/panel_plan.py`, the freeze documents
  and `PANEL-FREEZE.json`.

**Not changed:** A1's implementation (its prompt composition is byte-identical in source and its composed
prompt is byte-identical to the stored historical record), every task, check, seed, threshold, arm
definition and decision rule, the KB entries, `taxonomy.json`, `retrieve.py`, `render.py`, the checkers,
addendum 12, amendment 13, amendment 14, all historical results, and `runner/serve_domain.py`.

---

## 16. Panel-freeze v2 (supersedes v1)

Panel v1 froze this design and was then executed; it was **aborted at cell 6** because the two template
arms' projects did not contain the component library their usage sheet instructs them to import (the
harness prepared every arm from the plain Vite template). The incident is recorded in
`docs/EXPERIMENT_FREEZE_AUDIT.md` §8 and `STAGE18-PANEL-RESULTS.md`; v1's manifest and checksum are
preserved byte-for-byte in `evaluation_agent/frozen-panel-v1/`.

**v2 changes exactly one thing: what the two template arms are handed.**

| arm | project source | library | `@` alias | sheet |
|---|---|---|---|---|
| `A1` | `runner/.cache/vite-react` | no | no | no |
| `D2_KB` | `runner/.cache/vite-react` | no | no | no |
| `D2_TEMPLATE_LITE` | plain template **+ overlay** | **yes** | **yes** | yes |
| `D2_KB_TEMPLATE_LITE` | plain template **+ the same overlay** | **yes** | **yes** | yes |
| `D2_KB_WEB` | `runner/.cache/vite-react` | no | no | no |

The overlay (`agent-system/templates/d2-template-lite`, combined sha256
`fa92bed48069af3ed1fe0af6c1b2a3b2e3aae0dc73fca50b87ee416aab51c5f0`) carries the full protected library as
addendum 12 §3 registers it — `components/ui` (protected), `components/shared` hooks/layouts/lib
(controlled), `styles` (tokens/themes/globals), the `@` alias, and the starter's entry wiring — and
excludes the demo apps, the starter's own App/pages/data/lab, docs and tests. Both template arms receive
the identical overlay. Library and template files are restored byte-for-byte after extraction and a write
to one makes the run **invalid and scores 0**; the writable zones are `src/App.jsx`, `src/App.css`,
`src/index.css`, `src/styles/app.css`, `src/data/**` and `src/components/generated/**`. No dependency had
to be added: the starter and the runner template declare the same `react`/`react-dom` set, and the overlay
project installs and builds offline.

**Treatment statement, for the record:** the template treatment is *the component sheet **plus access to
this library infrastructure***. The wording alone is not isolated; that confound is stated in
`docs/TEMPLATE_ARM_ENVIRONMENT_CORRECTION_AUDIT.md` §8 and must be part of how the arms are described.

Everything else is unchanged: the same tasks, nine checks per task, seeds (= trial number), 48 + 12
allocation, six registered decision conditions, bootstrap CI descriptive only, `--cooldown 20
--max-minutes 120 --resume`, the exploratory isolation, and the requirement of no mid-panel fixes. The
panel runs into a **new results root** — `agent-system/runs/PANEL-V2` for the primary arms and
`agent-system/runs/PANEL-V2/EXPLORATORY` for `D2_KB_WEB` — so v1's write-once cells stay untouched.

Before any cell runs, the mandatory pre-panel test
(`evaluation_agent/arm_pipeline_fixtures.py`, log `logs/arm-pipeline-fixtures.txt`) must pass: four
fixtures (booking, dashboard, blog, quiz — the template arms' versions written against the library) pushed
through **each arm's own** preparation, extraction, restore, build, `check_react` and nine checks, plus
an unchanged-starter gate failure, a tamper fixture, prompt-import resolution per arm, and proof that the
plain arms' projects are byte-identical to before. It reports **ALL GATES PASS** (20/20 cells).

---

## 17. Panel-freeze v3 (supersedes v2): a deterministic browser measurement

Panel v2 ran all 60 cells and produced the reported comparison, but re-measuring its stored artifacts
(amendment 15) showed that **S2 was timing dependent**: 12 of 36 cells moved by one check, in both
directions, because `smoke_v2` waited a fixed 600 ms before any check measured the page while S2 counts
*rendered* landmark boxes.

**v3 changes the instrument, not the questions.** Before any check measures, `smoke_v2.settle` now waits
for `#root` to have a child, `document.fonts.ready`, network idle, and then a **bounded quiescence window**
(the rendered landmark count unchanged for 1200 ms, capped at 4000 ms) followed by two animation frames.
`smoke_genre` uses the same settle. S2's body-children fallback is bounded to real, rendered, non-empty
content. **No threshold, task, KB entry, sheet, renderer or decision rule changed** — 3 landmarks and 6
repeated items are exactly as registered.

Evidence: two passes over the 36 stored `A1`/`D2_KB`/`D2_KB_WEB` cells with **zero flips**
(`logs/amendment16-stability.txt`); three new S2 fixtures (late landmarks PASS, absent FAIL, a `0×0`
landmark FAIL); the 20 existing fixtures still 9/9 on every arm through `checks.check_project`; one
end-to-end `arms.run_arm` dry run per template arm with the model stubbed (both valid at 9/9)
(`logs/arm-pipeline-fixtures-v3.txt`).

**A1 is re-scored under the settled instrument** (`logs/panel-v2-rescored.json`): A1 0.7789 → **0.8102**,
`D2_KB` 0.5521 → 0.6007, `D2_KB_WEB` 0.6644 → 0.6736. The direction does not favour one arm (A1 +0.031,
`D2_KB` +0.049, `D2_KB_WEB` +0.009), and the decision is unchanged: `D2_KB` still fails every condition
against the re-scored A1 (0.6007 vs 0.8102; worst task −0.630), so **A1 stayed**.

**Scope of v3:** `D2_TEMPLATE_LITE` and `D2_KB_TEMPLATE_LITE` × 4 dev tasks × 3 trials = **24 cells**
into `agent-system/runs/PANEL-V3`; `A1` and `D2_KB` are not re-run; the comparison uses the **rescored
A1** and the unchanged six conditions. Panel v2's files are untouched; its manifest is preserved
byte-for-byte in `evaluation_agent/frozen-panel-v2/` and marked superseded.

---

## 18. Panel v3 executed — final state

24 cells (`D2_TEMPLATE_LITE`, `D2_KB_TEMPLATE_LITE` × 4 dev tasks × 3 trials) ran under v3 and were
compared against the re-scored A1 from §17. Result: `D2_TEMPLATE_LITE` **0.6736** (11/12 valid) and
`D2_KB_TEMPLATE_LITE` **0.5095** (10/12) against A1 **0.8102** (12/12). No arm passes the six conditions;
**A1 remains the configuration**. Full report: `STAGE18-PANEL-V3-RESULTS.md`.

The instrument behaved as frozen: zero alias failures, three genuine model failures, no build or
infrastructure failures, and the S2 checks stable. This is the end of the harness amendments — no further
re-run is proposed.

