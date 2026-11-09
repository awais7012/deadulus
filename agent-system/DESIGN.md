# DESIGN

Stage-0 design record. Written before code; updated to match what was built.

## What is reused from where (nothing copied, nothing in `runner/` modified)

| need | reused from | how |
|---|---|---|
| fresh project from the pristine Vite template | `runner/check.py::prepare_react_project` | imported, `copytree` excluding `node_modules/dist/.git` |
| npm install / build invocation | `runner/check.py::_run` (as `checks.run_cmd`) | imported; argument list + timeout + cwd |
| build + TEMPLATE_DEFAULT gate | `runner/check.py::check_react`, `template_default_gate` | A1/A2 call `check_react`; A3/A3m `check_project` calls `_run` + `template_default_gate` |
| headless 404 / console / page-error rule | `runner/check.py::playwright_findings`, `serve` | imported and called after the build |
| baseline output-format extraction | `runner/extract.py::extract` | imported (`checks.extract_text`); A1/A2 use it |
| verbatim-error repair prefix, 3-attempt cap | `runner/run.py::REPAIR_PREFIX`, `MAX_ATTEMPTS` | re-declared identically in `arms.py` (the constants, not the langchain loop) |
| template location | `runner/.cache/vite-react` | referenced by path (`checks.DEFAULT_TEMPLATE`) |

**Not reused:** `runner/run.py`'s LangChain client. A1/A2 drive the model through this
project's own HTTP client, which sends the same Ollama options. The output format, the
extractor, the build, the gate and the 3-attempt repair loop are the baseline's; only the
transport differs. This is the closest achievable match to "the same harness path".

**New adapter in `checks.py`:** a "forbidden-import" scan. The spec says `check()` does
"build + TEMPLATE_DEFAULT gate + forbidden imports + 404 check (reuse runner/check.py)",
but the baseline has no named forbidden-import check. We define it as: any bare module
specifier in `src/**` other than `react` / `react-dom` / `react/jsx-runtime` /
`react/jsx-dev-runtime` (relative and `#` imports are allowed). This matches the plan
rule "use only react and react-dom".

## Module list

| module | responsibility |
|---|---|
| `config.py` | load config/site-types/tasks; sha256 every config, stage prompt, playbook, schema, task, and the smoke file; closed lists; palette parser |
| `ollama_client.py` | HTTP client (`/api/version`, `/api/chat` stream=false); version pin; transport-only retries; response timing block |
| `trace.py` | the tracer (built first): append-only `trace.jsonl`, `run.log` mirror, summary builder, schema validation helper |
| `results.py` | write-once guard for every result file; `trial.json` builder (baseline superset) |
| `sandbox.py` | fresh project per run; shared `node_modules` cache; `src/` snapshots + rollback |
| `protocol.py` | the text action protocol: parser (strict then one tolerant pass) + the one canonical protocol text |
| `tools.py` | the 8 tools + all guards + reason codes |
| `checks.py` | adapters over `runner/check.py`; `check_project`; forbidden-import scan; smoke adapter |
| `context.py` | named-part context builder + trimmer with token accounting |
| `stages.py` | budgets, `ModelRunner` (call artifacts + timings), brief/plan calls, the tool loop |
| `arms.py` | A1/A2/A3/A3m orchestration + finalisation + summary |
| `router.py` | deterministic keyword router + playbook selection |
| `selector.py` | A4 stub: `select_best` by valid → smoke score → fewest check errors |
| `cli.py` | `run`, `batch` (cooldown, `--resume`), `unload`, `capabilities`, `version` |

## The failure taxonomy (closed list)

`format`, `truncated`, `context_overflow`, `build`, `gate`, `runtime`, `smoke`,
`guard_violation`, `budget`, `model_error`, `version_drift`.

`trial.json.failure_stage` uses this list; `summary.json.status` is one of
`PASS`, `FAIL`, `BUDGET_EXHAUSTED`, `REFUSED_PLACEHOLDER`.

## Open questions, and the default chosen (per "pick the more conservative option")

1. **A "turn" = one model call.** A turn is invalid if its output does not parse.
   3 invalid turns in a row → stage fails `format`. One format-help retry is sent after
   each parse failure (`protocol.format_help`), and a `format_retry` event is logged.
2. **A parse failure executes nothing.** Structural/field errors (missing PATH,
   unterminated `<<<BODY`, unknown action) fail the whole turn; the model
   re-sends. Conservative over partial execution. Tool *guard* refusals (protected file,
   etc.) are different: actions run in order and execution stops at the first refusal.
2b. **`>6` actions per turn:** changed in Stage 6. The parser now accepts any count; the loop
   executes the first 6, ignores the rest, tells the model in TOOL RESULTS, and logs
   `actions_truncated`. (Before: a parse failure. A whole turn is still rejected if any action in
   it is structurally malformed.)
3. **"Passed" = the final build+gate+runtime check passes and no file changed since the
   last passing check.** This matches the baseline's meaning of "passed" and makes the
   arms comparable. `finish` is the model's signal, but validity is decided by the check.
4. **Budget exhaustion** ends the run with `status=BUDGET_EXHAUSTED`; the artifact is the
   last passing snapshot if one exists (restored before the final check), otherwise the
   last state. The run is flagged.
5. **A3 shared context** is implemented as one context whose system is the code prompt;
   brief and plan instructions are delivered as user messages in the same history
   (`ctx-main`). **A3m** uses four contexts (`ctx-brief`, `ctx-plan`, `ctx-code`,
   `ctx-debug`); the code context receives the plan JSON (structured), never the brief
   role's messages. Only context separation differs; prompts and budgets are identical.
6. **`--allow-placeholders`** marks a run `MECHANICS_ONLY`; without it, a run whose
   router/planner selects a placeholder playbook is refused before any call.
7. **Role of `check` vs `finish`:** smoke does not gate `finish` (only `check` does), but
   the smoke score is recorded for analysis.
8. **`num_predict` per stage** lives in `config/agent_config.json` (brief 300, plan 2048, code 6144,
   repair 3072, debug 3072, single_shot 8192).

### Stage 7 changes (protocol simplification + content)

9. **Brief stage is OFF** (`use_brief=false`). The 7B model ignored the brief instruction and
   wrote `App.jsx`; a stage that is not "build the app" is better removed or framed in the user
   message. The planner receives the RAW user request. The brief code path is kept behind the flag
   for ablation.
10. **`edit_file` is OFF** (`tools_enabled`, default: write_file, read_file, list_files, check,
   run_smoke, get_playbook, finish). It remains implemented and tested. A disabled tool returns
   REFUSED `tool_disabled` plus the enabled list. The protocol block in the code/debug prompts is
   generated from `tools_enabled` (one source of truth); disabled tools are not mentioned.
11. **`<<<OLD` with no `<<<NEW`** is not a parse failure: the loop answers "Use write_file with the
   whole file instead" and logs `edit_redirect`.
12. **Plan schema requires `must_have`** (3-10 short strings); the planner call uses Ollama
   `format` when `plan_use_format` is true, logging the path (`plan_validation.via`).
13. **Playbook injection** is ONE `PLAYBOOKS` block (`context.playbooks_block`); `get_playbook`
   stays available (max 3 calls).

### Open items handed back

* The injected `PLAYBOOKS` block exceeds the 1,400-token flag for e-commerce (1,700), dashboard
  (1,541), portfolio (1,466) and landing (1,427) — see `STAGE7-RESULTS.md`. Not changed here.
* All six presets pass the WCAG contrast thresholds (no preset needs editing).

### Stage 8 changes (controller-driven feedback repair)

14. **The model-driven ACTION tool loop is retired** as the A3/A3m path. It failed mechanics in
    **5 of 5 runs** (A3 ×3, A3m ×2): the model wrote a subset of the planned files, repeated the
    same `App.jsx`, and kept calling `check` against a project whose imports were missing. The code
    is kept as `generation_mode=tool_loop` but is **unmaintained**.
15. **`generation_mode=oneshot` (default).** A3/A3m generate in ONE shot using the *exact* A2
    message construction (same system prompt, same user prompt, the frozen extractor).
16. **`check()` and `smoke_v2()` are controller functions, not model tools.** The controller runs
    them after generation and after every repair round, and turns failures into code-written
    problem reports (`checks.check_problem_report` / `checks.smoke_problem_report`; FAIL only,
    NOT_FOUND never counts).
17. **Repair turn:** the controller sends the report + the current content of the files involved
    (files named in the errors; for smoke, `src/App.jsx` + `src/index.css`; ≤3 files, ≤400 lines)
    and the model returns whole files in the baseline output format. Each file is applied through
    the **same guards as write_file** (`Toolbox.apply_file`); refusals are logged as
    `guard_refusal` + `apply_result`.
18. **Snapshots + rollback:** a snapshot is taken after every passing check; if a round makes things
    worse (build breaks after it had passed, or the smoke pass fraction drops) the controller rolls
    back to the best snapshot and says so in the next round. The final artifact is the best snapshot
    ranked by (build ok, gate ok, smoke fraction).
19. **smoke_v2 gates PASS** on this path: `passed` requires both a clean `check()` and a fully
    passing smoke.
20. **A3 vs A3m** differ only on runs that need repair: A3 keeps one conversation; A3m starts a
    fresh debug context per round (debug.md + plan JSON + report + files) with a `handoff` event.
21. **Plan paths are normalised** in code before schema validation (`// filepath:`, `filepath:`,
    `File:`, backticks, quotes), logged as `plan_path_normalised`.
22. `budgets.max_repair_rounds` is **3** on this path.

### Stage 9a changes (measurement + sweep preparation)

23. **Arms B and D** are thin wrappers over the baseline harness path: B = no system prompt,
    D = the stored `sys-domain` text. E-commerce only. They reuse `_single_shot` (single shot,
    `num_predict` 8192, frozen extractor, `check_react`, verbatim-error repair loop, max 3).
    A test compares `baseline_messages()` against the stored baseline `attempt-1.meta.json`.
24. **Uniform `valid`** (builds, gate ok, no 404) and **measurement-only smoke** for B, D, A1, A2
    (never gates). Every `trial.json` carries `valid`, `smoke_fraction`, `smoke_score`,
    `smoke_applicable`, `smoke_pass`, `smoke_not_found`; A3/A3m report the final artifact's numbers.
25. **Graceful pause**: `agent-system/STOP` or `--max-minutes N` pauses the batch (logs a `paused`
    event to `runs/paused.jsonl`, unloads the model, exits 0); `--resume` continues.
26. **Freeze marker**: `FROZEN.json` (written by `tools_cli/make_frozen.py` after tuning) gates
    test-set tasks in code (`require_frozen_for`).
27. **Dev sweep plan** frozen and hashed before any run: `evaluation_agent/dev-sweep-plan.md`
    (+ `.sha256`) — 52 runs, descriptive reporting only, at most two tuning iterations limited to
    playbook/plan-prompt/repair-prompt/smoke-template text.
28. **Repair diagnostics** (`tools_cli/repair_diag.py`, read-only) showed the Stage-8 repair loop was
    a no-op: A3 re-emitted byte-identical files every round, and the S4 `toFixed` crash lives in
    `CartPanel.jsx`/`ProductCard.jsx`, which the controller never sends. Not fixed in this stage.

### Stage 9b changes (repair-path bug fix — see `evaluation_agent/dev-sweep-plan-addendum-1.md`)

29. **File selection by evidence** (`repair.select_repair_files`): runtime identifiers from the
    S1/S4 messages (`reading 'X'`, `X is not defined`, `X is not a function`) → the src files
    containing them, ranked by match count; S3 → the files using the offending element's class/id
    plus `src/index.css`; S5/E-c → files ranked by price-formatting token weight (`toFixed` /
    `toLocaleString` / `Intl.NumberFormat` > `price`); a check error → the files it names; else
    App.jsx's imports by size. Cap ≤3 files / ≤400 lines, truncated files flagged. Logged as
    `repair_files_selected` with a reason per file.
30. **Specific reports**: S3 names the offending element with px numbers, S5 quotes the offending
    text, S1/S4 quote the full message, E-c shows the numbers seen; `smoke_v2` returns the offending
    elements (S3) and the NaN/undefined text snippets (S5). A failed build's excerpt now picks the
    informative lines instead of the vite banner (`checks.build_error_excerpt`).
31. **Distinct seed per repair round**: `seed = trial + 1000*round` (recorded per call).
32. **No repeated answers**: after each round the src tree hash is compared; an unchanged answer logs
    `repair_no_change` and the next round's message **begins** with "Your previous answer changed
    nothing, so the problem is still there."
33. Not a tuning iteration; the sweep plan is unchanged (addendum 1).

### Stage 9c changes (line-level patching — see `evaluation_agent/dev-sweep-plan-addendum-2.md`)

34. **`repair_mode`** (`config/agent_config.json`): `file_rewrite` (default) or `line_patch`. A run
    can override it with `--repair-mode`.
35. **`line_patch`**: the controller localizes the exact code in code (the identifier's line for a
    runtime crash; the CSS rule / layout line for S3; the price-formatting line for S5/E-c; the line
    a check error names), shows it with line numbers and 3 lines of context, and makes **one small
    model call per problem** (max 3/round) asking for only that span. The replacement is applied
    through the `apply_patch` guards (path, protected files, extension, line-range bounds, the
    original span must still match, not identical, not >3x, esbuild syntax check, size cap).
    `seed = trial + 1000*round + patch index`. Budgets, snapshots, rollback and the best-snapshot
    rule are unchanged; `check()`/`smoke_v2` re-run after each round.
36. New events `patch_request` / `patch_result` (file, line range, original, replacement,
    accepted/refused + reason); `repair_round_end` carries `mode`.
37. **Copy-through finding** (`tools_cli/copy_through.py`): the Stage 9b repairs returned their
    input unchanged (content, ignoring the final newline) in every round of both A3 and A3m.
38. **Best-of-n upper bound** (`evaluation_agent/rescore/best_of_n.py`): selecting and scoring on the
    same metric inflates it; the numbers are an upper bound and human scores are needed.

## Hashing / reproducibility

`config.py::manifest_hashes()` hashes every config file, stage prompt, playbook, schema,
task, and `evaluation_agent/smoke_v2.py`. Every run records these plus the Ollama version
in its `run_start` event, so a run is tied to the exact inputs that produced it.
`agent-system/MANIFEST.json` holds the current flat hash map.

## Ollama pin

Pinned to **0.40.15** (the version installed when this build was made). Every run calls
`/api/version` before its first call; a mismatch raises `VersionDriftError` and the run
stops (this guard exists because Ollama auto-updated twice in earlier work).
