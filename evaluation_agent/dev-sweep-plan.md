# Dev sweep plan (Stage 9a)

**Status: FROZEN PLAN — written and hashed BEFORE any sweep run. Do not edit after the
sweep starts.** `dev-sweep-plan.md.sha256` holds the sha256 of this file.

Everything below is decided in advance. The sweep itself is a *descriptive* measurement; it
does not select a winner and does not use "helpful"/"harmful" labels.

## 1. What will run

| item | value |
|---|---|
| arms | **B, D** (e-commerce tasks only — they refuse other site types), **A1, A2, A3, A3m** |
| tasks | `dev-ecom-V1`, `dev-ecom-V2`, `dev-ecom-V3`, `dev-portfolio-1`, `dev-landing-1` |
| trials | 2 (seeds 1 and 2) |
| model | `qwen2.5-coder:7b`, temperature 0.2, seed = trial, num_ctx 12288, num_predict 8192 |
| harness | `python -m daedalus_agent batch --arms ... --tasks ... --trials 1,2 --set dev-sweep --cooldown 20 --max-minutes N` |

Arm coverage per task:

* e-commerce tasks (`dev-ecom-V1..V3`): **6 arms** (B, D, A1, A2, A3, A3m).
* `dev-portfolio-1`, `dev-landing-1`: **4 arms** (A1, A2, A3, A3m) — B/D are e-commerce only.

### Run count

| task | arms | cells | × trials | runs |
|---|---|---|---|---|
| dev-ecom-V1 | 6 | 6 | 2 | 12 |
| dev-ecom-V2 | 6 | 6 | 2 | 12 |
| dev-ecom-V3 | 6 | 6 | 2 | 12 |
| dev-portfolio-1 | 4 | 4 | 2 | 8 |
| dev-landing-1 | 4 | 4 | 2 | 8 |
| **total** | | **26** | | **52 runs** |

### Interleaving (so a pause leaves balanced data)

Iterate **trial → task → arm**:

```
for trial in (1, 2):
    for task in (dev-ecom-V1, dev-ecom-V2, dev-ecom-V3, dev-portfolio-1, dev-landing-1):
        for arm in arms_of(task):
            run(arm, task, trial)
```

Trial 1 completes across every task before trial 2 starts, and within a trial each task is
completed (all its arms) before the next task begins. A pause at any point leaves whole
(task, trial) blocks, never a half-covered task.

## 2. Estimated duration

Measured per-arm minutes come from the Stage 8 mechanics smoke (dev-ecom-V1 and dev-landing-1,
trial 1, real playbooks). B and D have no measurement yet — their estimates are proxies.

| arm | measured min (source) | estimate used |
|---|---|---|
| A1 | 3.1 (Stage 5, dev-ecom-V1) | **3.1** |
| A2 | 5.9 / 5.8 (Stage 8) | **5.9** |
| A3 | 18.3 (3 repairs) / 7.1 (0 repairs) | **12.7** (mean) |
| A3m | 15.1 (3 repairs) / 5.8 (0 repairs) | **10.5** (mean) |
| B | — (proxy: A2 without the plan call, up to 2 repair attempts) | **6.0** |
| D | — (proxy: B + the sys-domain prompt) | **6.5** |

Per trial:

* e-commerce task: B 6.0 + D 6.5 + A1 3.1 + A2 5.9 + A3 12.7 + A3m 10.5 = **44.7 min** × 3 tasks = **134.1 min**
* portfolio / landing: A1 3.1 + A2 5.9 + A3 12.7 + A3m 10.5 = **32.2 min** × 2 tasks = **64.4 min**
* per trial ≈ **198.5 min**; **two trials ≈ 397 min ≈ 6 h 37 min**
* plus cooldowns: 52 × 20 s ≈ **17 min** → **≈ 6 h 54 min** total

**Plan on ~7 hours of wall clock.** The estimate is dominated by A3/A3m, whose time swings with
the number of repair rounds and with thermal throttling; treat it as ±50 %. Run with
`--max-minutes` so it can be paused and resumed.

## 3. Metrics recorded per run

Every run writes these into `trial.json` (so they are machine-readable) and `runs.csv`:

* `valid` — builds, passes the gate and has no 404 (the uniform cross-arm definition).
* `smoke_fraction` — smoke_v2 PASS over applicable checks (measurement for B, D, A1, A2;
  gating for A3/A3m), plus `smoke_score`, `smoke_applicable`, `smoke_pass`, `smoke_not_found`.
* `repair_rounds` — controller repair rounds used.
* `model_calls`, `tokens.in`, `tokens.out`, `wall_seconds` (minutes).
* `status` / `failure_stage` per arm's own semantics (kept, not overwritten).

## 4. Reporting rules

* Reporting is **descriptive only**: counts, per-arm tables, fractions, the distribution of
  failure stages. No run is labelled "good", "bad", "helpful" or "harmful"; no arm is declared a
  winner. Where a difference exists, report the numbers and the co-varying factors.
* A2 vs A3 differ only by the code-driven feedback loop; A3 vs A3m differ only on runs that need
  repair. State this wherever A3/A3m are compared.
* B/D are the frozen baseline conditions; their stored originals ran on Ollama 0.40.8/0.40.11 and
  are **reference only** (see `evaluation_agent/rescore/README.md`).

## 5. Tuning rule (after the sweep)

* The sweep is **iteration 0**. After it, at most **TWO** tuning iterations are allowed.
* An iteration may change **only**: the playbook texts (`config/playbooks/*.md`), the plan prompt
  (`config/stages/plan.md`), the repair instruction (`config/stages/repair.md` and the repair
  message wording) and the smoke problem-report templates (`daedalus_agent/checks.py`).
* It may **never** change: tools, guards, budgets, the smoke checks themselves
  (`evaluation_agent/smoke_v2.py`), the schemas, the loop control flow, or the tasks.
* Each iteration is re-run on **dev tasks only**, arms **A2 and A3**, **1 trial per task**
  (10 runs per iteration: 2 arms × 5 dev tasks).
* Each iteration gets a **version tag** (`tune-1`, `tune-2`) and the hashes of every changed file
  are recorded in `logs/methodology-changes.md`; its runs are written under `runs/<arm>/...` with
  `set=tune-1` / `set=tune-2` and are never pooled with the sweep.

## 6. Freeze

After tuning (or immediately after the sweep if no tuning is done) run:

```
python agent-system/tools_cli/make_frozen.py
```

which writes **`agent-system/FROZEN.json`** with the sha256 of every config, stage prompt,
playbook, task and the smoke suite (`evaluation_agent/smoke_v2.py`), plus a `frozen_at`
timestamp. From then on:

* **test-set tasks (`set=test`) must not run until `FROZEN.json` exists.** This is enforced in
  code: `daedalus_agent.config.require_frozen_for(...)`, called from `arms.run_arm` and
  `cli.cmd_batch`. Running a test task without the freeze marker raises before any model call.
* After the freeze, no file listed in `FROZEN.json` may change without a new stage and a new
  freeze; a drifted hash is a stop condition.

## 7. Pause / resume

* `agent-system/STOP` present → the batch starts nothing new, writes a `paused` event to
  `runs/paused.jsonl`, unloads the model and exits 0.
* `--max-minutes N` → the current run finishes, then the batch pauses the same way.
* `--resume` → cells that already have `trial.json` are skipped and half-written cells are
  quarantined (`*.incomplete-<ts>`), never overwritten.
