# EVIDENCE — index of the langchain-baseline study

Raw-prompt website-generation baseline. Every model call is one `HumanMessage` (plus conversation
history on repairs), no system prompt, no agent, no tools, no chain, no retrieval. Model output is
never edited; a broken result is a result.

**Secrets:** the API key lives only in `/Users/apple/coding/fyp-research/.env` (outside this
project, mode 600). It is excluded by `.gitignore` and was never written to any log, result or
commit — see the scan recorded in the final report.

---

## Result trees

| tree | what it holds | runs covered | status |
|---|---|---|---|
| `results/` | original runs. P1 vanilla todo (4 configs × 3 trials) and the first React pass (p2 todo, p3 e-commerce) | P1 stage 1–2, R1–R3 | **P1 VALID.** React: **INVALID** for llama3.1, qwen2.5, qwen3‑8b, qwen3‑8b‑nothink (extractor bug). deepseek React valid but 5 trials are template-default builds |
| `results-fixed/` | rebuilds from the saved attempt‑1 raw outputs using the fixed extractor, plus repair attempts regenerated from the corrected error | 24 trials: llama3.1 / qwen2.5 / both qwen3 variants × p2,p3 × 3 | **VALID** — supersedes the matching `results/` React trials |
| `results-gated/` | the 7 template-default trials re-run with the TEMPLATE_DEFAULT gate active | deepseek p3 t1‑3; llama3.1 p2 t2,t3; qwen2.5 p2 t1,t2 | **VALID**, all UNRESOLVED; 5 of 7 changed from a false `passed` |
| `results-paid/` | paid runs on OpenRouter: `openai/gpt-6-luna` (p2 todo t1–3, p3 e-commerce t1–3, plus p3 `supplementary-32k` t1) and `anthropic/claude-opus-5.5` (p3 e-commerce t1, plus p3 `supplementary-32k` t1) | matched condition (`max_tokens=8192`, temp 0.2, seed=trial) plus a separate 32k supplementary condition | gpt **VALID** (several attempts truncated at 8192); Opus matched **UNRESOLVED** (truncated at 8192), Opus supplementary **VALID**. The Opus runs were executed through **Antigravity** — see "Executing tool per stage" |
| `results-sys/` | **sys-generic experiment**: qwen2.5-coder and qwen3-8b on p3, conditions `sys-generic` (SystemMessage first) and `baseline-extra` (no system prompt) | 14 trials (7 per model) | **VALID.** No timeouts, no infrastructure errors. See `evaluation/sys-generic-report.md` |
| `results-sys-domain/` | **sys-domain experiment**: qwen2.5-coder only, 5 e-commerce variants (V1–V5) × conditions B (no prompt) / D (SystemMessage) × 3 trials | 30 cells | **VALID**, but the cells split across **two Ollama builds** — see below |
| `results-sys-domain/V4/B/extra-0.40.8-trial-1/` | the original V4-B-t1 generated on Ollama 0.40.8, before the thermal interruption | 1 cell | **EXCLUDED from all analysis** by `evaluation/sys-domain-plan-addendum-2.md`; kept as a labelled extra |
| `results-sysdomain-probe/` | **drift probe**: V1-B-t1 and V1-D-t1 regenerated on Ollama 0.40.11 for comparison with their 0.40.8 originals | 2 cells | **Probe only — never enters analysis.** Result: byte-for-byte identical to the originals |

Per-tree totals: `results` 43 trials / 94 raw, `results-fixed` 24 / 59, `results-gated` 7 / 21,
`results-paid` 9 / 15.

## Executing tool per stage

The runs were driven through **two** agent tools. The **Command Code usage limit ran out** during
the paid stage, so the `anthropic/claude-opus-5.5` runs were executed through **Antigravity**
instead of Command Code. The dated entry is in `logs/methodology-changes.md` (2026-10-24) and the
harness diff in `logs/opus-runner-comparison.md`.

| stage | tool | driving agent model |
|---|---|---|
| P1 vanilla todo generation (`runner/run.py`) | Command Code | deepseek/deepseek-v4-flash |
| React generation R1/R3 (`runner/run_react_stage.py`) | Command Code | deepseek/deepseek-v4-flash |
| extractor-fix rebuild + repair regeneration (`runner/rebuild_fixed.py`, `runner/repair_fixed.py`) | Command Code | deepseek/deepseek-v4-flash |
| TEMPLATE_DEFAULT gated re-run (`runner/gated_rerun.py`) | Command Code | deepseek/deepseek-v4-flash |
| frozen-suite evaluation + screenshots (`runner/evaluate_fixed.py`, `runner/eval_suite.py`) | Command Code | deepseek/deepseek-v4-flash |
| E7 stability (`runner/e7_run.py`) | Command Code | deepseek/deepseek-v4-flash |
| v2 e-commerce suite (`evaluation/v2/run_v2.py`) | Command Code | deepseek/deepseek-v4-flash |
| blinded judge (`runner/eval_judge.py`, `runner/judge.py`) | Command Code | deepseek/deepseek-v4-flash |
| paid pilot — `openai/gpt-6-luna` (`runner/paid_pilot.py`) | Command Code | deepseek/deepseek-v4-flash |
| paid pilot — `anthropic/claude-opus-5.5` (`runner/paid_pilot_opus.py`) | **Antigravity** | not recorded |
| report + manifest (`runner/make_report.py`, `runner/make_evidence.py`) | Command Code | deepseek/deepseek-v4-flash |

Runners (sha256):

- `runner/paid_pilot.py` — `130518e5d62c85672422285351918222024e2531d142803d985a14aa934a50a3`
- `runner/paid_pilot_opus.py` — `dd5468de61ae44ab8f4b1db4e8a1f6aed658208cb96dfccf9f8aba9130bd29fb`

The Opus runner is a superset of the gpt runner: the same prompt text, temperature, seed,
extractor, gate, 404 rule, repair loop, 3-attempt cap and frozen-suite + E7 invocation, differing
in the cost guard and the `max_tokens`/`SUBDIR` defaults. The Opus numbers therefore come from a
newer, non-byte-identical harness.

## `evaluation/`

| path | contents |
|---|---|
| `tests/` | **frozen v1** suite: `helpers.py`, `todo.py`, `ecommerce.py` (E1–E6), `portfolio.py`, plus reference apps |
| `tests.freeze.sha256` | hashes of the frozen v1 files (7 entries) |
| `v2/` | **frozen v2** e-commerce suite: `ecommerce_v2.py` (E1v2–E7v2), `run_v2.py`, `tests.freeze.sha256` (2 entries), `results/`, `comparison.json` |
| `e7_stability.py` | E7 stability check (added after a human-observed NaN); kept outside `tests/` so the freeze stayed valid |
| `rubric.md` | UI/UX judge rubric |
| `results/` | frozen-suite feature results per trial key |
| `results-e7/` | E7 results on the local e-commerce artifacts |
| `results-gated/` | feature results for the gated re-run |
| `screens/`, `screens-gated/` | blinded screenshots for judging |
| `blind-map.json` | blind id → trial key (the judge must not read this) |
| `calibration/` | tests-vs-human and judge calibration notes |
| `spotcheck/` | operator spot-check lists, including `p2-blind.md` + `p2-blind-key.json` |
| `judge/` | early calibration packets/results (superseded; see below) |

## Other directories

| path | contents |
|---|---|
| `judge/` (top level) | **SUPERSEDED** first judge scaffolding: 12 blind P1 calibration packets, run‑1 scores, an older rubric. Superseded by `evaluation/` and its rubric when the React stage was re-specified. Kept as history, not used in any current number |
| `logs/` | `qualitative-2026-10-22.md`, `qualitative-2026-10-23.md` (append-only working log), `methodology-changes.md` (every rule/parameter change with date, reason, comparability effect), `challenges.md` (bug post-mortems), `validation-p1.md` (P1 test-vs-human), plus raw run logs (`r1.log`, `r234.log`, `r3-only.log`, `repair-fixed.log`, `eval-fixed.log`, `ollama-serve.log`) |
| `runner/` | the harness: `run.py`, `extract.py`, `check.py`, `featcheck.py`, `judge.py`, `validation.py`, `eval_suite.py`, `eval_judge.py`, `repair_fixed.py`, `gated_rerun.py`, `paid_pilot.py`, `make_report.py`, `make_evidence.py`, unit tests |
| `config/` | `prompts.json` (frozen wording), `models.json` (5 local configs + disabled OpenRouter entry, profiles) |
| `tests/` | the **first** test suite (P1/P2 todo, portfolio, reference apps). Superseded by `evaluation/tests/`; kept for history |
| `viewer/` | local HTML index of artifacts (convenience, not evidence) |
| `REPORT.md` | generated report; `run-manifest.json` environment + hashes |

---

## System-prompt experiments (additive)

Two experiments relax exactly one baseline constraint — a `SystemMessage` — holding everything else
fixed. Both are additive: no existing result, frozen test or log was modified.

| experiment | files | what it tests | status |
|---|---|---|---|
| **sys-generic** | `evaluation/sys-generic-plan.md` (+`.sha256`), `runner/run_sys.py`, `results-sys/`, `evaluation/sys-generic-report.md` | a generic engineering system prompt, p3, qwen2.5-coder + qwen3-8b, n=5 per condition per model | COMPLETE |
| **sys-domain** | `evaluation/sys-domain-plan.md` (+`.sha256`, addendum 2), `config/prompts_v2set.json`, `config/system_prompts.json`, `runner/run_sysdomain.py`, `runner/smoke_v2set.py`, `runner/blind_ratings_v2set.py`, `runner/report_v2set.py`, `runner/probe_compare.py`, `results-sys-domain/`, `evaluation/smoke-v2set/`, `evaluation/blind-ratings-sys-domain/`, `evaluation/sys-domain-report.md`, `evaluation/drift-probe.json` | a domain system prompt (`sys-domain`), 5 e-commerce variants, qwen2.5-coder only, n=3 per cell | COMPLETE — **two Ollama builds**, see below |

**System prompts** (text sha256, `config/system_prompts.json`):

- `sys-generic` — `2a2dbccedb762bbefdf0b54f51c32ade582bf97b33f0e9a00c425a1db52a9874` (1165 chars)
- `sys-domain` — `f128f5cdcb94fa9789e833e1f796aa8a18a2aaee982a8bddb84be6dc8b64c8e1` (1937 chars)

### The sys-domain two-build split (must be reported with the numbers)

Ollama auto-updated **0.40.8 → 0.40.11** during a thermal pause. Per
`evaluation/sys-domain-plan-addendum-2.md`:

- **in-domain cells V1–V3 (18 cells) ran on 0.40.8**;
- **held-out cells V4–V5 (12 cells) ran on 0.40.11**;
- V4-B-t1 was regenerated on 0.40.11; its 0.40.8 original is the labelled extra above;
- the **B-vs-D comparison inside the held-out set is on a single build** and is internally valid;
- **in-domain and held-out sets are on different builds and must never be compared by absolute
  value** — only B-vs-D within a set is compared.

**Drift probe** (`evaluation/drift-probe.json`): V1-B-t1 and V1-D-t1 regenerated on 0.40.11 came out
**byte-for-byte identical** to their 0.40.8 originals (same raw sha256, same token counts, same
build and smoke result; wall time within 2 s). This is n=2 evidence that the build change did not
alter outputs, not proof.

### Known limitation of the sys-domain smoke metric

The pre-registered smoke check "add to cart changes a visible cart count" could not be evaluated
(`NOT_FOUND`) in **27 of 30** cells, and "removing reduces the count" in **26 of 30** — the generic
count-badge locator did not find an identifiable numeric cart badge in most apps. `NOT_FOUND` never
counts as a pass, so these checks depress the 0–5 smoke score for both conditions roughly equally.
The metric is reported as pre-registered and was **not** redefined after seeing results; the
NOT_FOUND counts are in `evaluation/sys-domain-report.md`.



| item | status | why |
|---|---|---|
| `results/{llama3.1-8b,qwen2.5-coder-7b,qwen3-8b,qwen3-8b-nothink}/p2-todo-react/…` | **INVALID** | Extractor bug: when the `// filepath:` label sat on the line **before** the fence, the first line of code was deleted (for CSS, the selector). 22 trial dirs carry `INVALID.json`. Superseded by `results-fixed/` |
| the same configs on `p3-storefront` | **INVALID** | same bug; superseded by `results-fixed/` |
| attempts 2–3 of every invalidated trial | **INVALID** | they were driven by a *false* build error produced by that bug. Regenerated from the corrected error in `results-fixed/` |
| `results/…` trials labelled `passed` whose build is the pristine starter page | **FAIL (template default)** | deepseek p3 t1,t2; llama3.1 p2 t3; qwen2.5 p2 t1,t2. `src/App.jsx` byte-identical to the template; the repair loop stopped because the template passed the mechanical check. Re-run in `results-gated/`; original labels preserved on disk and shown in REPORT.md's `notes` column |
| `judge/` | **SUPERSEDED** | earlier calibration scaffolding; rubric and thresholds were replaced. Not used in any current figure |
| `tests/` (top level) | **SUPERSEDED** | replaced by the frozen `evaluation/tests/` |
| `evaluation/v2` vs `evaluation/tests` | **both live, different roles** | v1 is frozen and still used for the todo prompt; v2 exists only for e-commerce, after v1 produced three false negatives |
| `results-paid/openai-gpt-6-luna/…/supplementary-32k/trial-1/` | first attempt **BLOCKED → SUPERSEDED** | the first 32k attempt was blocked by HTTP 402 (insufficient OpenRouter credits; max affordable 26,610 tokens, $0 spent, no artifact). After credit was topped up the 32k run was executed and **succeeded** (`finish_reason=stop`); the current artifact is that successful run |

## Which numbers to cite

- **Feature checks, e-commerce:** `evaluation/v2` (v2). v1's E1/E5/E6 under-report on real markup.
- **Feature checks, todo:** the frozen v1 `evaluation/tests` (v2 is e-commerce only).
- **UI/UX:** **no authoritative judge.** Calibration was never completed, so the judge is
  supplementary; the operator's scores are authoritative where given (`human-scores.csv`).
- **Mechanical pass alone is not capability:** a pass means "built and ran without errors". Five
  such passes were the untouched scaffold.
- **Paid runs:** cite the matched and the 32k supplementary conditions separately — they are never
  pooled. The gpt-6-luna numbers come from `runner/paid_pilot.py` (Command Code); the Opus 5.5
  numbers come from `runner/paid_pilot_opus.py` (Antigravity) and a non-byte-identical harness —
  see "Executing tool per stage" and `logs/opus-runner-comparison.md`. Opus costs use a different
  basis (OpenRouter key spend delta) and are not comparable to the gpt catalogue-price costs.

---

## Agent system (Daedalus) — `agent-system/`

An additive, separate build: a fully-traced pipeline that turns one prompt into a Vite + React app
through a ladder of arms. New files only: nothing in `runner/`, `evaluation/tests`, `evaluation/v2`,
`config/prompts*.json` or the existing `results*` trees was modified. The generic smoke suite is
`evaluation_agent/smoke_v2.py`, kept outside the frozen suites.

**Ladder.** A1 one-shot in the baseline output format; A2 planner → one-shot; **B** the baseline
harness with no system prompt; **D** the baseline harness with the stored `sys-domain` prompt
(e-commerce only). A3/A3m (planner → one-shot → controller-driven repair) were built and tested and
then **retired from the sweep** after two failed attempts (Stage 9b: the model returned its input
unchanged; Stage 9c: with line-level patching it proposed a correct `toFixed` fix but echoed the
line-number gutter into its answers, and the CSS it produced passed esbuild but broke the
lightningcss build step). A4 is a selection rule, not a generation arm. A follow-up "A5 localized
patch repair" may be considered post-hoc, after the main results; it was not run.

- Model `qwen2.5-coder:7b`, Ollama pinned to **0.40.15**, temperature 0.2, seed = trial,
  `num_ctx` 12288. A build mismatch stops a run before its first call.
- Playbooks **v1** are installed (`config/playbooks/`, real text); stage prompts v1 are installed and
  the older ones are kept as `config/stages/*.v0.md`. `use_brief=false`; `edit_file` is implemented
  but disabled by default (`tools_enabled`), so a disabled tool returns `tool_disabled`.
- One-shot generation (`generation_mode=oneshot`) with the controller — not the model — running the
  repair loop; `repair_mode=file_rewrite` by default, with `line_patch` kept, unmaintained.
- Every run writes a uniform `valid` field (builds, gate ok, no 404) and smoke numbers;
  `smoke_fraction` is over applicable checks only and `NOT_FOUND` never counts as a pass. For
  B/D/A1/A2 the smoke is **measurement only**; it gates PASS in the (retired) repair arms.
- Results: `agent-system/runs/<arm>/<task>/trial-<n>/` with `trace.jsonl`, `run.log`, `summary.json`,
  `calls/`, `final/{src,dist}` and a `trial.json` that is a superset of the baseline keys. Results are
  **write-once**; earlier stages' runs are preserved by renaming (`trial-1.stage5`, `.stage9b`,
  `.pre-sweep`, …) and never deleted.
- `agent-system/MANIFEST.json` hashes every new file that can affect a run.

**The reduced dev sweep (Stage 10).** Arms B, D, A1, A2 × dev-ecom-V1/V2/V3, dev-portfolio-1,
dev-landing-1 × 3 trials (seeds 1, 2, 3) = **54 runs** (`set=dev`), interleaved by task and trial.
The pre-registered decision to drop A3/A3m and the A4 rule are in
`evaluation_agent/dev-sweep-plan-addendum-3.md` (+ earlier `dev-sweep-plan.md` and addenda 1-2).
A4 selects one of the three existing trials per arm and task (highest valid, then highest
`smoke_fraction`, then fewest check errors, then lowest trial) — it **selects and scores on the same
metric**, so it is reported as an **upper bound**, not a capability claim.

<!--SWEEP-->

*Sweep status (Stage 10b, COMPLETE):* **46 of 46 runs done** — the 54-run matrix minus **8 A2 cells
cut by addendum 4** (decided before they ran; A2 keeps only `dev-portfolio-1/t1` and
`dev-landing-1/t1`). 39 valid, 7 invalid; all on Ollama **0.40.15**, `set=dev`, no mechanics-only
runs. Mean `smoke_fraction` with an invalid run as 0: **A1 0.798 (15/15 valid), D 0.778 (9/9),
B 0.485 (11/15), A2 0.375 (4/7)**. A4 best-of-3 (upper bound — it selects and scores on the same
metric): 0.825 / 0.875 / 0.560 / 0.563. By site type: ecommerce 0.621, landing 0.886, portfolio
0.400 — portfolio is where the sweep breaks (3/7 valid; missing-asset 404s and an uninstalled
`react-router-dom`), while landing passes 7/7 and is A2's one clean 5/5. Per-run data:
`evaluation_agent/dev-sweep-results.csv`; tables, the 7 invalid runs and the A4 selection in
`agent-system/STAGE10B-RESULTS.md`. The stored-baseline B/D rescore (0.646 / 0.800) is **reference
only** — those cells ran on Ollama 0.40.8/0.40.11. Gallery of every completed run (screenshots taken
through the served URLs): `agent-system/gallery/index.html`.

- Build status: code, tests and tooling complete — the full suite passes with no model, no npm and no
  browser (except the smoke fixtures).

### Stage 11 — Knowledge Pack v1, arm K1 (tuning iteration 1 of 2)

**K1 = A1 + a written rulebook**: the same router, playbook selection, generic prompt and single-shot
path, plus six always-on rule files in `config/playbooks_k1/` (`R-assets`, `R-imports`, `R-safety`,
`R-state`, `R-responsive`, `R-format`). The rule text was **authored by Claude (Sonnet 5.5)** from
`evaluation_agent/error-catalog.md` + `a2-diagnosis.md` and copied verbatim (only two placeholders
filled: `react, react-dom`; `// filepath: src/App.jsx`); per-file sha256 are in
`logs/methodology-changes.md` and the directory is hashed into every run. Pre-registered in
`evaluation_agent/dev-sweep-plan-addendum-5.md` (+`.sha256`), committed before the run. A1's config
and `config/playbooks/*` are untouched, so A1/B/D/A2 prompts are unchanged.

15 runs, 5 dev tasks × 3 trials, `set=dev`, Ollama 0.40.15, no pause needed. **13/15 valid**, mean
`smoke_fraction` **0.7500** (invalid = 0) against A1's **0.7983** (15/15); A4 0.8500 vs 0.8250
(upper bound). Higher than A1 on **dev-ecom-V3 (0.75 vs 0.625)**, **dev-landing-1 (1.000 vs 0.933)**
and **dev-portfolio-1 (1.000 vs 0.933)** — landing and portfolio are perfect on all three trials —
equal on V1, and lower on **dev-ecom-V2 (1/3 valid vs 3/3)**, where two runs died at runtime
(`selectedSize is not defined`; the 👟 emoji used as a URL). Cost: **×2.11 input tokens** and **×1.68
wall time**. Two catalog signatures **disappeared** (S3 375 px overflow 4 → 0; missing `// filepath:`
labels 1 → 0) and two **rose** (missing-resource 404s 2 → 5; the undeclared-identifier family
0 → 3, plus E-b 1 → 4). R-I3 took effect: K1 wrote `App.jsx` + `data.js` + `index.css` in 15/15 runs
against A1's 9/15. Concerns raised before the run are discussed against the data in
`agent-system/STAGE11-RESULTS.md`. Tuning iteration 2 of 2 remains unused.

### Stage 12 — hosted condition `hosted-deepseek-v4.1-flash` (SEPARATE, never pooled)

A capacity-control condition on a hosted, much larger model: `deepseek/deepseek-v4.1-flash` through
OpenRouter, arms B/A1/A2/K1 × dev-ecom-V1, dev-ecom-V2, dev-portfolio-1 × trials 1-2 = **24 runs**,
same prompts, router, playbooks, K1 rulebook, checks, smoke and repair loop. Pre-registered in
`evaluation_agent/dev-sweep-plan-addendum-6.md` (sha256 `ce8be32…`), committed before any API call.
Results live in `agent-system/runs-hosted/deepseek-v4.1-flash/`, a **sibling of `runs/`**, so no
report tool can pool them; the report is `evaluation_agent/STAGE12-HOSTED.md`.

**All 24 runs completed for $0.153871 (5.1% of the $3 cap)** — 45 calls, 0 truncated, 10 serving
providers (Alibaba, Cohere, CoreWeave, Crusoe, DeepInfra, InferenceNet, Makora, OpenInference,
Venice, Wafer). Valid counts and mean `smoke_fraction` (invalid = 0): **A2 6/6 at 1.0000**, K1 5/6 at
0.8333, A1 4/6 at 0.6667, B 4/6 at 0.6250. By task: V1 0.8750, V2 0.9688, portfolio 0.5000.

**All five invalid runs failed at `extract`**, not at build or runtime: **22 of 45 answers (49%) had
no fenced code block at all** — the model writes `// filepath: src/X` followed by bare code, and the
frozen extractor requires a fence. A2 is the only arm with no invalid run; it also shows the
condition's limit — **3 of its 6 plans are placeholders** (`files: [{"path": "src/"}]`, 0
components), so A2's success here comes from the coder, not the plan. The one repair that mattered
fixed a real JSX syntax error (`<h3 style={{ margin-top: 0 }}>`). The local-7B failure mode
(mis-pathed `../data`, invented `cartSlice.js`) did **not** recur.

**Parameter correction, measured before the sweep:** the endpoint's default reasoning effort is
`high` and reasoning counts against `max_tokens` — default effort spent 14,756 of a 16,000-token
budget on hidden reasoning and returned 1.2k tokens of code cut mid-file; `low` still truncated;
**`none`** returns the complete answer (0 reasoning tokens, `finish_reason=stop`). The condition
therefore runs **with reasoning disabled**, so these numbers are not evidence about the model's
reasoning capability. The tree produced under the first setting is preserved at
`runs-hosted/deepseek-v4.1-flash.config-a-maxhigh/`.

**Secrets:** the key comes only from `OPENROUTER_API_KEY`, is never printed or written to any file,
trace, `calls/` dump, log, commit or zip; request dumps are JSON-body-only (no headers). Two tests
enforce it: one greps the repository, one greps the evidence zip for the key prefix (assembled at
runtime so no file contains it).

### Stage 13 — second hosted condition `hosted-moonshotai-kimi-k3` (PARTIAL: 6 of 24 runs)

Same protocol as Stage 12, one model changed: `moonshotai/kimi-k3`, arms B/A1/A2/K1 × dev-ecom-V1,
dev-ecom-V2, dev-portfolio-1 × trials 1-2, results in `agent-system/runs-hosted/kimi-k3/`, hard
`--max-usd 3`. Pre-registered in `evaluation_agent/dev-sweep-plan-addendum-7.md` (sha256 `249324b3…`)
before any call; reasoning disabled (`effort: none`), 16,000-token `max_tokens` floor.

**The sweep stopped because the API key hit its own $1.00 account limit** (HTTP 403, "Key limit
exceeded (total limit) … does not reset") at **$1.02 used** — the harness's $3 cap was never
reached. **6 of 24 runs completed**, all valid, all with a perfect smoke score (`8/8`): B 2/2,
A1 2/2, A2 1/1, K1 1/1, mean `smoke_fraction` 1.0000 in every arm, **$0.701267** spent. The 18
unrun cells are **not failures** — they were created and rejected with the same 403 before any model
output — and are preserved as `…/trial-N.crashed-keylimit/` so `--resume` can pick them up once the
key has budget. Full write-up: `evaluation_agent/STAGE13-HOSTED-KIMI.md`.

Two findings from the slice that did run: this model's answers use **fenced blocks** (extraction
succeeded offline before the sweep; no format failure in any completed run), and A2's plan was
**real and followed** here (5 components, 8 planned files, 13 written, 0 planned-missing) — unlike
deepseek-flash, where 3 of 6 plans were placeholders. Completion is $16.00/1M tokens (~28×
deepseek-flash), so the full 24-cell matrix would cost ~$2.5-3.0, inside the harness cap but outside
the key's.

### Stage 15 — K2 rulebook + harder dev tasks (tuning iteration 2 of 2, the last)

**K2 = A1 + five positively-phrased rule files** (`config/playbooks_k2/`), 5,356 chars vs K1's 7,563
(29% shorter). Two new dev tasks (`dev-tasks-1`, `dev-lms-1`) exercise the previously untested
**router fallback** (`site_type=other`, `site-generic`), scored by a new `smoke_crud` template
(C1-C5) validated on four hand-written fixtures before any run. Pre-registered in
`evaluation_agent/dev-sweep-plan-addendum-8.md`; **45 of 45 runs** completed on local 0.40.15.

**Decision (rule fixed before the run): A1 is chosen for the test phase.** Condition 1 fails — K2's
mean `smoke_fraction` on the 15 e-commerce runs is **0.6750 vs A1's 0.6917 (−0.0167**, needed
**+0.05)**. Condition 2 passes (14 valid vs 15, need ≥ 14). Condition 3 passes by 0.006 (K2 0.8688 vs
A1 0.9130 on the two new tasks). `FROZEN.json` is **not** written in this stage.

What K2 did change (15 vs 15 e-commerce runs): **missing-resource 404s 3 → 0**, **S3 375 px overflow
5 → 1**, but **E-b remove-from-cart 3 → 6** and one new **build** failure (a JSX syntax error).
New tasks: all 18 valid; K2 best on `dev-tasks-1` (0.9333 vs A1 0.9000, B 0.6333) and worst of the
three on `dev-lms-1` (0.8042 vs A1 0.9259). **Regression check:** K2 0.8000 on landing vs A1's
0.9333, equal on portfolio (0.9333). Cost: **+1,219 input tokens** per run, **−0.55 min** (fewer
retries). A4 best-of-n (upper bound): K2 0.8484, A1 0.8607. Full tables:
`agent-system/STAGE15-RESULTS.md`.

A bug hit and fixed mid-stage: K2 runs first recorded **no smoke** (`import smoke_crud` fails when the
suite is imported as `evaluation_agent.smoke_v2`); the 15 affected runs are preserved as
`trial-N.no-smoke/` and excluded, and P1 was re-run.

### Stage 16 — arm T (fixed template / kit): PRE-REGISTERED, BLOCKED before any model run

Arm T = A1 + a ready-made project kit + a usage sheet + one worked example chosen by the routed site
type; T0 = the same without the example. The kit (`daedalus-kit.zip`, 15 files) was unzipped
**byte-for-byte** to `agent-system/templates/daedalus-kit/` (verified with `diff -r`, every sha256 in
MANIFEST and addendum 9) and is never edited. T/T0 live in a new module
(`daedalus_agent/arm_kit.py`): A1's router, playbooks, prompt, extractor, repair loop, caps,
`smoke_v2` and `smoke_crud` are used exactly as A1 uses them; the frozen `template_default_gate` is
already parameterised by `template_dir`, so a `starter + kit` template is passed in and **no
`runner/` file was edited**. Writes to `src/kit.jsx`, `src/kit.css`, `src/main.tsx` are restored
byte-for-byte and logged as `kit_tamper`.

**The stage stopped at its own pre-run fixture gate.** `evaluation_agent/validate_kit_fixtures.py`
pushed the five hand-written examples through the real build, gate and smoke suites
(`logs/kit-fixtures.txt`): e-commerce **8/8**, portfolio **5/5**, landing **5/5**, but
**`examples/tasks` fails C3** and **`examples/lms` loses C3+C4 as NOT_FOUND**. The examples behave
correctly (the `tasks` counter moves 4 left → 3 left); the cause is `smoke_crud`'s heuristics: rows
are looked up among `li,tr,article` while the kit renders everything as `div`/`section`
(`querySelectorAll('li,tr,article')` matching elements = **0**), the seats pattern expects "3 seats
left" where the kit writes "Seats left: 3", and the card-title lookup needs a heading inside
`article,li,tr`. NOT_FOUND is excluded from the applicable count, so a kit app would be scored on a
**different denominator** than a plain-HTML app — a difference that is **not arm-neutral**, and it
falls inside the 21 cells the decision rule averages over.

Per the brief ("report which check and why, and STOP; do not change any checker") **no run was
started** (0 of the 33 pre-registered runs), no checker was changed, and **`FROZEN.json` was not
written**. All the work stands and is committed: the kit, the arms, 28 new tests (suite **298
pass**), the fixture validator and its proof. Diagnosis, options and my recommendation are in
`agent-system/STAGE16-RESULTS.md`; the pre-registration is
`evaluation_agent/dev-sweep-plan-addendum-9.md`.

### Stage 16 (completed) — arm T (fixed template / kit): **A1 is chosen**

The stage that addendum 9 had to stop was unblocked by **`smoke_crud` v2** (addendum 10): the same
C1-C5 assertions, DOM-generic element location, validated before any run (8/8 on the Stage-15 fixtures,
identical to v1, and **5/5 on the five kit examples** — tasks 10/10, lms 10/10 where v1 gave tasks 8/10
and lms 6/6 with C3+C4 NOT_FOUND). The stored Stage-15 two-task cells were re-scored offline under v2
(A1 dev-tasks-1 0.9000 → **1.0000**, dev-lms-1 0.9259 → **0.9667**; K2 0.9333 / 0.8042 → 0.8857), which
shows part of Stage 15's reading was a checker artefact while its decision stands.

**Runs:** T **21/21** (local 0.40.15, `--set dev`, seeds = trial, write-once, two 120-minute windows);
T0 10 of 12 (stopped on an 8-hour stall in one generation — preserved as `trial-2.interrupted`).

**Result — all three pre-registered conditions fail, so A1 is chosen:**

| condition | numbers | |
|---|---|---|
| T's mean ≥ A1's + 0.05 (21 vs 21) | T **0.7167** vs A1 **0.8512** (−0.1345) | FAIL |
| T's valid ≥ A1's − 1 | 16 vs 21 | FAIL |
| held-out genre (dev-lms-1) not lower by > 0.05 | T **0.2667** vs A1 **0.9667** (−0.70) | FAIL |

**Where T wins:** perfect 1.0000 on dev-landing-1 (3/3) and dev-tasks-1 (3/3), 0.9167 on
dev-ecom-V2, and the **highest A4 best-of-3 ceiling of any arm (0.9714)**. **Where it loses:** the
held-out genre, 5 invalid runs, and the token cap — T's long prompt drives the model into a CSS
repetition loop, so **5 of 34 calls ended at the cap (15%) vs A1's 0/34**, at ~14 minutes each.
**The ablation is the sharpest finding:** T0 (kit + usage sheet, no example) scores **0.1232 with 2 of
10 valid**, 7 of its 8 failures at runtime — the kit alone does not work at this rung; the *example*
does. T copied **60% of the example's lines verbatim**, tried to write kit files 9 times (each
restored byte-for-byte) and invented one kit name (`useSort`). Report: `agent-system/STAGE16-RESULTS.md`.

### Stage 17 (completed) — arm A5 (A1 + deterministic fixers): **A1 is kept**

A5 is A1's own single-shot path with one insertion: between the frozen extractor and the build, the
extracted files pass through a deterministic fixer pipeline (F1 tolerant extract, F2 images,
F3 CSS truncation/loops, F4 imports, F5 box guard). No model call, no network, no randomness, no
overflow masking; each event carries before/after sha256 and the before/after text is kept in the run.

**Runs:** A5 **21/21**, local 0.40.15, `--set dev`, seeds = trial, write-once. A1 was not re-run; its
stored runs (v2 basis) are the baseline.

| # | condition | numbers | |
|---|---|---|---|
| 1 | A5 mean ≥ A1 + 0.03 | **0.8667** vs **0.8512** = +0.0155 | **FAIL** |
| 2 | A5 valid ≥ 20 | 21/21 | PASS |
| 3 | tasks + lms pooled ≥ A1 − 0.05 | 0.9833 vs 0.9833 | PASS |
| 4 | no cell worse by > 0.10 | worst +0.0000 | PASS |
| 5 | `fixer_harm` = 0 | 0 | PASS |

**A1 remains the arm for the test phase** — exactly the disclosure recorded before the run: A1 is at or
near ceiling on four cells, so +0.03 was out of reach on dev even for a useful fixer. A5 never hurt
(0 harm in 21 runs, 0 across all 27 stored valid A1 runs, 2 improved) and it did help where a
mechanical fault existed: portfolio 0.9333 → **1.0000**, e-com V3 0.6250 → 0.6667. It also has the
higher A4 best-of-3 ceiling (0.8929 vs 0.8750). Fixers fired in 21/21 runs (F2 23×, F5 21×; F1/F3/F4
never — A1's answers had no extraction, CSS or import faults). Offline replay of 24 stored invalid runs:
**2 would become valid**, both `runtime` 404s fixed by F2. Report: `agent-system/STAGE17-RESULTS.md`.

Also fixed here: a hosted **401/402/403 now stops the batch gracefully** (`paused` event, exit 0)
instead of letting every remaining cell fail the same way; and the hosted condition label is now
derived from the model, because these six runs inherited the previous model's label (their
`trial.json` keeps it — results are write-once — while `run_start.model`/`model`/`hosted.models`
prove which model ran, and a `CONDITION-LABEL-NOTE.md` in the tree says so).

