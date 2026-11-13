# REPRODUCE — how to re-run each stage

All commands run from `langchain-baseline/`. Python is a local venv; nothing is global.

## 0. Environment

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install langchain-ollama langchain-openai python-dotenv playwright
.venv/bin/python -m playwright install chromium
npm --version && node --version        # Vite scaffold needs Node; recorded in run-manifest.json
```

Ollama must be running and the four tags present. **Check, do not pull blindly:**

```bash
ollama list
.venv/bin/python runner/run.py doctor            # models, server, node, chromium, ChatOllama fields
.venv/bin/python runner/run.py doctor --probe    # dumps the real response_metadata field set
.venv/bin/python runner/run.py doctor --selftest # offline extraction + repair-loop tests
```

## 1. Unit tests

```bash
.venv/bin/python runner/test_extract.py          # 7 cases: label inside/outside, bold, heading, CSS selector
.venv/bin/python runner/test_template_gate.py    # 3 cases: template App.jsx, orphan code, genuine app
```

## 2. P1 — vanilla todo (4 configs, 3 trials, seed = trial number)

```bash
.venv/bin/python runner/run.py stage1            # trial 1, all configs — GATE: stop for verdicts
.venv/bin/python runner/run.py stage2            # trials 2-3
.venv/bin/python runner/run.py stage1 --model qwen3-8b-nothink
.venv/bin/python runner/run.py stage2 --model qwen3-8b-nothink
```

## 3. Frozen feature suite — validation and calibration

```bash
.venv/bin/python runner/validation.py            # frozen todo checks vs the 12 P1 artifacts
.venv/bin/python runner/eval_calibrate.py        # tests vs human CRUD verdicts, acceptance check
.venv/bin/python runner/eval_suite.py --reference todo
.venv/bin/python runner/eval_suite.py --reference ecommerce
.venv/bin/python runner/eval_suite.py --reference portfolio
```

## 4. React stage — generation + evaluation

```bash
.venv/bin/python runner/run_react_stage.py --prompt p2 --trials 1          # R1 pilot
.venv/bin/python runner/run_react_stage.py --prompt p3 --trials 1,2,3      # R3 e-commerce
# R4 (portfolio) was NOT run: operator stopped after e-commerce because of laptop heat.
```

Re-running the *saved* attempt‑1 outputs after an extractor fix (no generation):

```bash
.venv/bin/python runner/rebuild_fixed.py         # re-extract + rebuild every React attempt-1
.venv/bin/python runner/repair_fixed.py          # regenerate repairs from the CORRECTED error
.venv/bin/python runner/gated_rerun.py           # 7 template-default trials with the gate active
```

Feature tests, screenshots, E7:

```bash
.venv/bin/python runner/evaluate_fixed.py        # frozen suite + screenshots on rebuilt artifacts
.venv/bin/python runner/e7_run.py                # E7 stability on local e-commerce artifacts
.venv/bin/python evaluation/v2/run_v2.py         # v2 e-commerce checks, frozen vs v2 table
```

## 4b. System-prompt experiments (sys-generic, sys-domain)

Both relax exactly one constraint — a `SystemMessage` before the single `HumanMessage`, kept on
repair attempts. Everything else (extractor, TEMPLATE_DEFAULT gate, strict 404 rule, 3-attempt
repair loop, react profile) is unchanged. Plans are frozen and committed before generation.

```bash
# store the system prompt texts and hashes
.venv/bin/python runner/make_sys_prompt.py        # config/system_prompts.json, id sys-generic
.venv/bin/python runner/make_domain_configs.py    # config/prompts_v2set.json + id sys-domain

# sys-generic: p3, qwen2.5-coder + qwen3-8b, n=5 per condition per model
.venv/bin/python runner/run_sys.py --dry-run
caffeinate -dimsu .venv/bin/python runner/run_sys.py
.venv/bin/python runner/sys_eval.py               # frozen E1-E6 + v2 + E7 on results-sys
.venv/bin/python runner/blind_ratings_sys.py
.venv/bin/python runner/sys_report.py

# sys-domain: 5 e-commerce variants, qwen2.5-coder only, 3 trials per cell, interleaved
caffeinate -dimsu .venv/bin/python runner/run_sysdomain.py
caffeinate -dimsu .venv/bin/python runner/run_sysdomain.py --resume   # skip finished cells
.venv/bin/python runner/smoke_v2set.py            # 0-5 variant-agnostic smoke checks
.venv/bin/python runner/blind_ratings_v2set.py    # seed 20261026
.venv/bin/python runner/probe_compare.py          # drift probe vs the 0.40.8 originals
.venv/bin/python runner/report_v2set.py
```

`--resume` skips any cell that has a `trial.json` (written only after `final/dist` is copied, so a
completed cell is complete on disk) and renames a half-written cell to
`trial-<n>.incomplete-<timestamp>` instead of overwriting it. `--resume --force` is refused.

**The sys-domain numbers come from two Ollama builds.** The in-domain cells V1–V3 ran on 0.40.8 and
the held-out cells V4–V5 on 0.40.11 (auto-update during a thermal pause); see
`evaluation/sys-domain-plan-addendum-2.md`. Compare B vs D **within** a set only.

## 5. Paid model (OpenRouter)

Key in `/Users/apple/coding/fyp-research/.env` as `OPENROUTER_API_KEY` (never logged).

```bash
.venv/bin/python runner/paid_pilot.py                                    # matched condition, max_tokens 8192
PAID_MAX_TOKENS=32768 PAID_SUBDIR=supplementary-32k/trial-1 \
  .venv/bin/python runner/paid_pilot.py                                  # SUPPLEMENTARY condition
```

## 6. Judge (blinded)

```bash
.venv/bin/python runner/eval_judge.py packets     # write blind packets
.venv/bin/python runner/eval_judge.py collect     # merge the two scoring passes
.venv/bin/python runner/eval_judge.py calibrate   # vs human scores (incomplete)
```

## 7. Report and manifest

```bash
.venv/bin/python runner/make_report.py           # regenerates REPORT.md
.venv/bin/python runner/make_evidence.py         # regenerates run-manifest.json (re-hashes raws)
```

---

## What can NOT be reproduced exactly

**Treat the saved raw files as the evidence; the commands above re-create the procedure, not the
result.**

1. **Paid-model outputs.** No seed was echoed by the API and no `system_fingerprint` was returned,
   so the provider offers no determinism guarantee. The same prompt and parameters will very
   likely produce different text, and different truncation. The primary run is also truncated at
   `max_tokens=8192`, so the artifact depends on exactly where the cut fell.
2. **Anything that depends on the Ollama version.** The server auto-upgraded twice:
   **0.40.6 → 0.40.8** mid-study (2026-10-22 16:39) and **0.40.8 → 0.40.11** during the sys-domain
   thermal pause (2026-10-26). Runs across those boundaries are not strictly comparable unless a
   probe says otherwise: for the sys-domain pair the outputs were **byte-for-byte identical** across
   the two builds (`evaluation/drift-probe.json`), which is n=2 evidence, not a guarantee. Every
   attempt records the version it ran under, and the `results-sys-domain` split is visible in
   `run-manifest.json`.
3. **Model digests / quantisation.** `qwen2.5-coder:7b`, `qwen3:8b`, `llama3.1:8b` are Q4_K_M and
   `deepseek-coder:6.7b` is Q4_0. A re-pull can yield a different digest, which changes outputs.
   Digests observed for this study are in `run-manifest.json`.
4. **Build outcomes depend on the toolchain.** The scaffold is whatever `npm create vite` produced
   on that date (Vite 8.3.x, React 19.3.x, `lightningcss`, Node 24 / npm 11). A different Vite or
   minifier changes what builds — the original lightningcss failure hinged on this.
5. **Judge scores.** The judge is the Command Code agent's vision model, scoring screenshots one
   image per call. It is not scriptable and not deterministic; calibration was never completed, so
   those scores are supplementary anyway.
6. **Human verdicts and spot-check scores.** Subjective, given once, stored in `verdict.json` and
   `human-scores.csv`; they are inputs, not reproducible outputs.
7. **Anything derived from a stage that was superseded.** P1 `results/` is final. The React trials
   in `results/` for llama3.1 / qwen2.5 / both qwen3 variants are INVALID (extractor bug) — do not
   re-derive conclusions from them; use `results-fixed/`.
8. **Wall-clock and cost figures.** Machine load, model load time and OpenRouter pricing tiers
   change. Cost was computed from catalogue prices where the API did not report it.

---

## Agent system (Daedalus) — `agent-system/`

```bash
cd agent-system
../.venv/bin/python -m pip install -r requirements.txt   # requests, jsonschema, pytest, playwright
../.venv/bin/python -m pytest tests -q                   # full suite; only smoke_v2 launches Chromium

../.venv/bin/python -m daedalus_agent capabilities       # log the format-schema + `ollama show` probe
../.venv/bin/python -m daedalus_agent run   --arm A3 --task dev-ecom-V1 --trial 1 --allow-placeholders
../.venv/bin/python -m daedalus_agent batch --arms A1,A2,A3,A3m --tasks dev-ecom-V1 --trials 1 \
    --allow-placeholders --cooldown 20 --resume
../.venv/bin/python -m daedalus_agent unload             # ollama stop <model>

../.venv/bin/python tools_cli/summarize_trace.py runs/A3/dev-ecom-V1/trial-1
../.venv/bin/python tools_cli/trace_to_html.py   runs/A3/dev-ecom-V1/trial-1
../.venv/bin/python tools_cli/runs_to_csv.py      runs
```

A checked-in FakeModel example (no model, no npm) is under
`agent-system/examples/run-A3-fake/`. The Ollama version is pinned to **0.40.15**; a mismatch stops
the run before the first call. Results are write-once; `--resume` renames a half-written run folder
to `<name>.incomplete-<timestamp>` rather than deleting it.

**Ollama build note (Stage 6):** the agent-system runs use Ollama **0.40.15**. The earlier baseline
experiments ran on **0.40.8** (`results-sys`) and **0.40.11** (`results-sys-domain`, after the
mid-experiment upgrade). Comparing any agent-system number against those earlier baseline numbers is
therefore **not valid without re-running the baseline arms on the same 0.40.15 build**. The pin is
kept at the installed version; the version is recorded in every run's `run_start` event.

**Stage 7 (content + simplified protocol).** Playbooks v1 and stage prompts v1 are installed
(Appendices A/B of the Stage-7 brief); the old prompts are kept as `config/stages/*.v0.md`. Two
defaults changed: `use_brief=false` (the Brief stage is off; the planner takes the raw request) and
`tools_enabled` excludes `edit_file` (a disabled tool returns `tool_disabled`). Mechanics runs are
labelled `set=smoke` via `--set smoke` and are kept out of analysis. New helper scripts:

```bash
cd agent-system
../.venv/bin/python tools_cli/playbook_sizes.py            # playbook + injected-block token estimates
../.venv/bin/python tools_cli/planner_capability.py        # planner alone, 5 dev tasks x 3 seeds
../.venv/bin/python -m daedalus_agent batch --arms A2,A3 --tasks dev-ecom-V1 --trials 1 \
    --set smoke --cooldown 20
../.venv/bin/python ../evaluation_agent/contrast_check.py  # WCAG contrast for the six presets
```

**Stage 8 (controller-driven repair).** A3/A3m no longer drive a tool loop. `generation_mode`
(`config/agent_config.json`) is `oneshot` by default: the site is generated in one shot using the
exact A2 path, then the **controller** runs `check()` + `smoke_v2` and drives a bounded repair loop
(≤3 rounds) with code-written problem reports, guarded file application, snapshots and rollback.
`check()`/`run_smoke()` are controller functions now, and smoke failure gates PASS. The old loop is
kept as `generation_mode=tool_loop` (unmaintained). A3 keeps one conversation; A3m repairs in a fresh
context per round. Compare Stage 8 A3/A3m only with each other — earlier A3/A3m runs used a different
mechanism.

**Stage 9a (baseline arms, measurement smoke, pause, freeze).** Two baseline arms are available:
**B** (no system prompt) and **D** (the stored `sys-domain` prompt from `config/system_prompts.json`)
— both using the baseline harness path; **D** is e-commerce only, **B** runs on every site type
(Stage 10). Every run now writes a uniform `valid`
field and smoke numbers; for B/D/A1/A2 the smoke is measurement-only. The batch can be paused with
`agent-system/STOP` or `--max-minutes N` (it finishes the current run, logs a `paused` event to
`runs/paused.jsonl`, unloads the model and exits 0); `--resume` continues. Test-set tasks are refused
in code until `agent-system/FROZEN.json` exists (write it with `tools_cli/make_frozen.py` after
tuning). The dev sweep plan is frozen at `evaluation_agent/dev-sweep-plan.md` (+ `.sha256`).
The stored baseline rescore lives in `evaluation_agent/rescore/` (0.40.8 / 0.40.11 sources,
reference only).

**Stage 9b (repair path fixed; A3/A3m still did not repair).** The A3/A3m repair round now selects
the files by evidence (the identifiers in the crash message, the S3 offending classes plus the
stylesheet, the price-formatting lines), writes a specific report with exact numbers, and uses a
distinct seed per round (`trial + 1000*round`). An answer that leaves the source tree byte-identical
logs `repair_no_change` and the next message **begins** with "Your previous answer changed nothing,
so the problem is still there."

```bash
cd agent-system
../.venv/bin/python tools_cli/repair_diag.py runs/A3/dev-ecom-V1/trial-1   # per-round repair report
../.venv/bin/python -m daedalus_agent batch --arms A3,A3m --tasks dev-ecom-V1 --trials 1 \
    --set smoke --cooldown 20
```

**Stage 9c (copy-through check, best-of-n upper bound, line_patch).** Read-only tooling plus one
last repair attempt. `repair_mode` (`config/agent_config.json`) is `file_rewrite` by default;
`line_patch` localizes the exact span in code and asks the model for only that span (overridable per
run with `--repair-mode`). The verification run used `line_patch`, failed, and **A3/A3m were retired
from the sweep** (see addendum 2 and `agent-system/STAGE9C-RESULTS.md`).

```bash
cd agent-system
../.venv/bin/python tools_cli/copy_through.py runs/A3/dev-ecom-V1/trial-1.stage9b
../.venv/bin/python -m daedalus_agent batch --arms A3 --tasks dev-ecom-V1 --trials 1 \
    --set smoke --repair-mode line_patch
../.venv/bin/python ../evaluation_agent/rescore/best_of_n.py
```

**Stage 10 (the reduced dev sweep + A4).** A3/A3m are gone; the sweep is **arms B, D, A1, A2** over
**dev-ecom-V1/V2/V3, dev-portfolio-1, dev-landing-1**, **3 trials** (seeds 1, 2, 3) = **54 runs**
(15 B + 9 D + 15 A1 + 15 A2). **D is e-commerce only**; **B now runs on every site type**. Cells are
interleaved by task and trial so a pause leaves balanced data. The version pin is **0.40.15**.

**Stage 10b (addendum 4 — the sweep finished at 46 runs).** After the first 23 runs,
`evaluation_agent/a2-diagnosis.md` showed A2 costs ×4.2 input tokens / ×2.6 wall time and fails from
plan-induced multi-file contracts, so **8 A2 cells were cut** (decided before they ran) and the
remaining A2 cells reduced to `dev-portfolio-1/t1` and `dev-landing-1/t1`
(`evaluation_agent/dev-sweep-plan-addendum-4.md`). 54 − 8 = **46 runs**, all complete. Because
`batch` takes one `--arms/--tasks/--trials` set, the tail ran as two `--resume` invocations (no code
change):

```bash
cd agent-system
# 21 cells: B, D, A1 over the remaining tasks, interleaved by task and trial
../.venv/bin/python -m daedalus_agent batch --arms B,D,A1 \
    --tasks dev-ecom-V3,dev-portfolio-1,dev-landing-1 --trials 1,2,3 \
    --set dev --cooldown 20 --max-minutes 120 --resume
# 2 cells: the reduced A2 arm (run FIRST so the arm completes even if the long one pauses)
../.venv/bin/python -m daedalus_agent batch --arms A2 \
    --tasks dev-portfolio-1,dev-landing-1 --trials 1 \
    --set dev --cooldown 20 --max-minutes 120 --resume

# analysis (no model):
../.venv/bin/python ../evaluation_agent/dev_sweep_report.py    # per-run CSV + summary tables
../.venv/bin/python ../evaluation_agent/a4_best_of_3.py        # A4 best-of-3 (upper bound)

# the sweep gallery: static cards (arm/task/trial, valid, smoke_fraction, screenshot)
../.venv/bin/python tools_cli/gallery.py                       # rebuild cards + shots (playwright)
../.venv/bin/python tools_cli/serve_apps.py                    # gallery :8099, an app per port 8100+
#   open http://127.0.0.1:8099/ and click "open app"
```

The gallery's "open app" links need that server: a Vite build references `/assets/…`
absolutely, so each app is served with **its own `final/dist` as the root** (one server per app,
on `8100 + index`); under a single shared root the browser gets 404 for the bundle and the page
is blank. `tools_cli/app_server.py` owns the run order and the port mapping, so a card's port and
the server's port always agree — re-run `gallery.py` after a resume, when new runs shift the
ports. Details: `agent-system/tools_cli/README.md`.

**Stage 11 (Knowledge Pack v1, arm K1 — tuning iteration 1 of 2).** K1 = A1 + six always-on rule
files in `config/playbooks_k1/` (`R-assets`, `R-imports`, `R-safety`, `R-state`, `R-responsive`,
`R-format`), appended to the system prompt. The rule text was authored by Claude (Sonnet 5.5) from
`evaluation_agent/error-catalog.md` + `a2-diagnosis.md`; the harness copies it verbatim and only
fills two placeholders. A1's config and `config/playbooks/*` are untouched, so A1/B/D/A2 prompts are
unchanged. Pre-registered in `evaluation_agent/dev-sweep-plan-addendum-5.md` (+`.sha256`).

```bash
cd agent-system
# the snippet proof for every rulebook code snippet (build + lint, no model):
../.venv/bin/python -m pytest tests/test_stage11.py -q        # pack wiring + "K1 only" tests
cat ../logs/knowledge-pack-snippet-tests.txt                  # npm run build + npm run lint, exit 0
# the K1 run (15 cells, pauses at its budget; resume with --resume):
../.venv/bin/python -m daedalus_agent batch --arms K1 \
    --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,dev-portfolio-1,dev-landing-1 \
    --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120
# analysis (no model) — the report and A4 tables now include K1:
../.venv/bin/python ../evaluation_agent/dev_sweep_report.py
../.venv/bin/python ../evaluation_agent/a4_best_of_3.py
```

K1 is compared with the **existing** A1 runs (same harness, same build — A1 is not re-run). Results
and the signature-level comparison: `agent-system/STAGE11-RESULTS.md`.

**Stage 12 (hosted condition `hosted-deepseek-v4.1-flash` — a SEPARATE condition, never pooled).**
24 runs on `deepseek/deepseek-v4.1-flash` through OpenRouter (arms B, A1, A2, K1 × dev-ecom-V1,
dev-ecom-V2, dev-portfolio-1 × trials 1-2), same prompts/router/playbooks/K1 pack/checks/smoke/repair.
Results go to `agent-system/runs-hosted/<model>/`, a **sibling** of `runs/`, so nothing pools them.
The key is read only from the environment:

```bash
cd agent-system
# the key must be in the environment of THIS shell — never in a file, never in a command line
export OPENROUTER_API_KEY=...                 # (read-only use; nothing writes it anywhere)
../.venv/bin/python -m daedalus_agent batch --backend openrouter \
    --model deepseek/deepseek-v4.1-flash \
    --arms B,A1,A2,K1 --tasks dev-ecom-V1,dev-ecom-V2,dev-portfolio-1 --trials 1,2 \
    --set dev --max-usd 3                    # stops gracefully before exceeding the cap
../.venv/bin/python ../evaluation_agent/stage12_hosted_report.py    # tables + CSV (hosted only)
../.venv/bin/python tools_cli/gallery.py --include-hosted           # gallery, hosted section labelled
```

Notes that matter for reproducing it: the endpoint's default **reasoning effort is `high`** and
reasoning counts against `max_tokens` — at the default, every answer was truncated, so the condition
runs with `reasoning: {"effort": "none"}` and the 16,000 `max_tokens` floor (see addendum 6's
pre-run correction). The Ollama version pin does not apply on this path; the serving provider and
model string are logged per call and a provider change raises a warning. `calls/*-request.json`
holds the JSON body only — no headers — and two unit tests fail if the key prefix appears anywhere
in the repo or the evidence zip. Full write-up: `evaluation_agent/STAGE12-HOSTED.md`.

**Stage 13 (second hosted model, `hosted-moonshotai-kimi-k3`).** Same protocol, one model changed:

```bash
cd agent-system
export OPENROUTER_API_KEY=...
../.venv/bin/python -m daedalus_agent batch --backend openrouter \
    --model moonshotai/kimi-k3 --condition hosted-moonshotai-kimi-k3 \
    --arms B,A1,A2,K1 --tasks dev-ecom-V1,dev-ecom-V2,dev-portfolio-1 --trials 1,2 \
    --set dev --max-usd 3 --resume
../.venv/bin/python ../evaluation_agent/stage12_hosted_report.py --root agent-system/runs-hosted/kimi-k3
```

Only **6 of 24** cells completed there: the **API key's own $1.00 account limit** was hit (HTTP 403,
non-resetting) long before the harness's `$3` cap, so the remaining 18 are unrun and preserved as
`trial-N.crashed-keylimit/` — raise the key limit and re-run the command with `--resume`. A hosted
401/402/403 now stops the batch gracefully instead of failing every remaining cell. The condition
label is derived from the model, because those six runs inherited the previous model's label
(write-once: left as recorded, explained in `runs-hosted/kimi-k3/CONDITION-LABEL-NOTE.md`).
Write-up: `evaluation_agent/STAGE13-HOSTED-KIMI.md`.

**Stage 16 (arm T, fixed template / kit) — pre-registered, blocked before any run.**

```bash
cd agent-system
../.venv/bin/python -m pytest tests/test_stage16.py -q                     # kit overlay, tamper, prompts
../.venv/bin/python ../evaluation_agent/validate_kit_fixtures.py           # the pre-run fixture gate
```

The gate reports **4/5** — `examples/tasks` fails C3 and `examples/lms` loses C3+C4 as NOT_FOUND,
both because `smoke_crud` assumes a plain-HTML DOM (`li`/`article` rows, "3 seats left" word order)
while the kit renders `div`s. Per the stage's own rule the sweep therefore stops before any model
run; see `agent-system/STAGE16-RESULTS.md`. The pre-registered sweep (33 runs) is in
`evaluation_agent/dev-sweep-plan-addendum-9.md` and was **not** executed.

**Stage 17 (arm A5, deterministic fixers) — completed; A1 kept.**

```bash
cd agent-system
../.venv/bin/python -m pytest tests/test_stage17.py -q               # fixers, prompt invariance, key grep
../.venv/bin/python ../evaluation_agent/fixer_fixtures.py --run-fixtures   # real artifacts, before/after
../.venv/bin/python ../evaluation_agent/check_fixer_harm.py --arms A1      # non-harm gate (must be 0)
../.venv/bin/python -m daedalus_agent batch --arms A5 --set dev \
    --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,dev-portfolio-1,dev-landing-1,dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --cooldown 20 --max-minutes 120
../.venv/bin/python ../evaluation_agent/replay_fixers.py             # offline replay (descriptive)
../.venv/bin/python ../evaluation_agent/stage17_report.py            # every table in the report
```

Result: A5 21/21 valid, mean 0.8667 vs A1 0.8512 (+0.0155 — short of the pre-registered +0.03), 0
fixer harm, so **A1 remains the arm for the test phase**. See `agent-system/STAGE17-RESULTS.md`.

**Stage 16 (arm T, fixed template/kit) — completed; A1 chosen.**

```bash
cd agent-system
../.venv/bin/python -m pytest tests/test_stage16.py -q              # overlay, tamper, prompts, v2
../.venv/bin/python ../evaluation_agent/validate_crud_fixtures.py --version v2   # 8/8
../.venv/bin/python ../evaluation_agent/validate_kit_fixtures.py --crud-version v2  # 5/5 (pre-run gate)
../.venv/bin/python ../evaluation_agent/rescore_crud_v2.py          # Stage-15 cells under v2
../.venv/bin/python -m daedalus_agent batch --arms T --set dev \
    --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,dev-portfolio-1,dev-landing-1,dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --cooldown 20 --max-minutes 120
../.venv/bin/python -m daedalus_agent batch --arms T0 --set dev \
    --tasks dev-ecom-V2,dev-portfolio-1,dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --cooldown 20 --max-minutes 120 --resume
../.venv/bin/python ../evaluation_agent/kit_metrics.py --arms T,T0  # similarity, tamper, imports
../.venv/bin/python ../evaluation_agent/stage16_report.py            # every table in the report
```

Result: T 21/21 (16 valid, mean 0.7167), T0 10/12 (2 valid, mean 0.1232); all three decision
conditions fail, so **A1 remains the arm for the test phase**. See `agent-system/STAGE16-RESULTS.md`.

**Stage 15 (K2 pack + two harder dev tasks — tuning iteration 2 of 2, the last).** K2 = A1 + five
rule files in `config/playbooks_k2/`; `dev-tasks-1` and `dev-lms-1` are new dev tasks that fall back
to `site-generic`, scored by the new `smoke_crud` template (C1-C5, validated on fixtures first).

```bash
cd agent-system
../.venv/bin/python -m pytest tests/test_stage15.py -q       # pack, tasks, checker wiring
../.venv/bin/python ../evaluation_agent/validate_crud_fixtures.py   # 8/8 cases (pre-run proof)
# P1 (K2 e-commerce 1-5, then A1 4-5), P2 (B, A1, K2 on the new tasks), P3 (K2 regression)
../.venv/bin/python -m daedalus_agent batch --arms K2 --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3 \
    --trials 1,2,3,4,5 --set dev --cooldown 20 --max-minutes 120
../.venv/bin/python -m daedalus_agent batch --arms A1 --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3 \
    --trials 4,5 --set dev --cooldown 20 --max-minutes 120 --resume
../.venv/bin/python -m daedalus_agent batch --arms B,A1,K2 --tasks dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120 --resume
../.venv/bin/python -m daedalus_agent batch --arms K2 --tasks dev-landing-1,dev-portfolio-1 \
    --trials 1,2,3 --set dev --cooldown 20 --max-minutes 120 --resume
```

Result and the pre-registered decision rule (A1 was chosen):
`agent-system/STAGE15-RESULTS.md`.

The pre-sweep trial-1 runs from earlier stages are kept as `trial-1.pre-sweep/` and are never
overwritten. A4 selects, per arm and task, one of the three existing trials (highest valid, then
highest `smoke_fraction`, then fewest check errors, then lowest trial); it selects and scores on the
same metric, so it is an **upper bound** (`evaluation_agent/dev-sweep-a4.csv`).

