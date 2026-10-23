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
| `results-paid/` | paid model `openai/gpt-6-luna` (OpenRouter), p3 e-commerce, trial 1 | 1 primary run at `max_tokens=8192`; 1 supplementary at 32768 | primary **VALID but TRUNCATED**; supplementary **BLOCKED (HTTP 402)** |

Per-tree totals: `results` 43 trials / 94 raw, `results-fixed` 24 / 59, `results-gated` 7 / 21,
`results-paid` 2 / 2.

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

## INVALID and superseded, with reasons

| item | status | why |
|---|---|---|
| `results/{llama3.1-8b,qwen2.5-coder-7b,qwen3-8b,qwen3-8b-nothink}/p2-todo-react/…` | **INVALID** | Extractor bug: when the `// filepath:` label sat on the line **before** the fence, the first line of code was deleted (for CSS, the selector). 22 trial dirs carry `INVALID.json`. Superseded by `results-fixed/` |
| the same configs on `p3-storefront` | **INVALID** | same bug; superseded by `results-fixed/` |
| attempts 2–3 of every invalidated trial | **INVALID** | they were driven by a *false* build error produced by that bug. Regenerated from the corrected error in `results-fixed/` |
| `results/…` trials labelled `passed` whose build is the pristine starter page | **FAIL (template default)** | deepseek p3 t1,t2; llama3.1 p2 t3; qwen2.5 p2 t1,t2. `src/App.jsx` byte-identical to the template; the repair loop stopped because the template passed the mechanical check. Re-run in `results-gated/`; original labels preserved on disk and shown in REPORT.md's `notes` column |
| `judge/` | **SUPERSEDED** | earlier calibration scaffolding; rubric and thresholds were replaced. Not used in any current figure |
| `tests/` (top level) | **SUPERSEDED** | replaced by the frozen `evaluation/tests/` |
| `evaluation/v2` vs `evaluation/tests` | **both live, different roles** | v1 is frozen and still used for the todo prompt; v2 exists only for e-commerce, after v1 produced three false negatives |
| `results-paid/…/supplementary-32k/trial-1/` | **BLOCKED** | HTTP 402, insufficient OpenRouter credits (max affordable 26,610 tokens). $0 spent; no artifact |

## Which numbers to cite

- **Feature checks, e-commerce:** `evaluation/v2` (v2). v1's E1/E5/E6 under-report on real markup.
- **Feature checks, todo:** the frozen v1 `evaluation/tests` (v2 is e-commerce only).
- **UI/UX:** **no authoritative judge.** Calibration was never completed, so the judge is
  supplementary; the operator's scores are authoritative where given (`human-scores.csv`).
- **Mechanical pass alone is not capability:** a pass means "built and ran without errors". Five
  such passes were the untouched scaffold.
