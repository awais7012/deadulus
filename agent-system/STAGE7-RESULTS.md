# Stage 7 — install playbooks v1 + stage prompts v1, simplify the protocol, verify

Mechanics only; dev tasks only; no frozen file touched. No dev sweep. All content is the
text supplied in the Stage-7 brief (Appendices A–C), installed exactly.

## Part 1 — protocol and stage changes

1. **`tools_enabled`** added to `config/agent_config.json`: default
   `[write_file, read_file, list_files, check, run_smoke, get_playbook, finish]`.
   `edit_file` stays implemented and tested but is **OFF by default**; calling it returns
   REFUSED reason `tool_disabled` plus the enabled list. The protocol block in the code and
   debug prompts is **generated from `tools_enabled`** (`protocol.protocol_text`), so disabled
   tools are not mentioned. Tests: `test_tools_enabled_default_excludes_edit_file`,
   `test_protocol_text_excludes_disabled_tools`, `test_disabled_edit_file_returns_tool_disabled`,
   `test_disabled_tool_returns_tool_disabled`.
2. **Brief stage removed from A2/A3/A3m**, kept behind `use_brief` (default **false**). The
   planner now receives the **raw user request**. Tests: integration tests assert no `brief`
   stage runs; `test_brief_call_records_stop_sequences` opts back in to cover the path.
3. **`plan.schema.json` requires `must_have`** (array of 3–10 short strings). The planner call
   uses Ollama `format` (JSON schema) when `plan_use_format` is true, and logs the path
   (`plan_validation.via`). Test: `test_plan_uses_format_and_has_must_have`,
   `test_plan_schema_requires_must_have`.
4. **Planner capability test** — `tools_cli/planner_capability.py`, report below.
5. **Context injection** — the chosen playbooks are injected as ONE `PLAYBOOKS` block
   (`context.playbooks_block`); `get_playbook` stays available (max 3 calls). Test:
   `test_playbooks_block_is_one_block`.
6. **Unusable edit** — `<<<OLD` with no `<<<NEW` is answered with the controller message
   *"Use write_file with the whole file instead"* and logged as `edit_redirect` (not a format
   strike). Test: `test_edit_redirect_not_a_format_strike`.

## Part 2 — content installed

* **Playbooks v1** (Appendix B) replace the 12 placeholders in `config/playbooks/`. Front-matter
  is `name`, `version: v1`, `tokens_estimate` = round(chars/4) of the body. `design-colour.md`
  carries the preset block; the palette parser now accepts a plain ``` fence (not only ```` ```palette ````)
  and parses all six presets. Tests: `test_playbooks_are_v1_and_not_placeholders`,
  `test_palette_parser_all_six_presets`.
* **Stage prompts v1** (Appendix A) installed over `config/stages/{plan,code,repair,debug}.md`.
  The previous versions are kept as `{plan,code,repair,debug}.v0.md` (hashes below). The protocol
  block in `code.md`/`debug.md` is inserted by `protocol.py` at the marker
  `[protocol block generated from tools_enabled]`.
* **Tasks** (Appendix C): `tasks/dev-portfolio-1.json` and `tasks/dev-landing-1.json`
  (`set=dev`, `status=FINAL`), each request wrapped with the same p3 output-format section the
  e-commerce tasks use, with the prompt hash recorded. The two DRAFT entries were removed from
  `tasks/draft_new_tasks.json` (now empty). Hashes:

| task | prompt sha256 | chars |
|---|---|---|
| dev-portfolio-1 | `38138f62db63bf94…` | 632 |
| dev-landing-1 | `2a9716eccf481a29…` | 665 |

* **Colour contrast check** — `evaluation_agent/contrast_check.py` (WCAG; presets never edited):

```
preset          a white/primary   b text/bg  c text/surface   d muted/bg
----------------------------------------------------------------------
calm-indigo         6.29        17.06        17.85         4.55
warm-coffee         5.84        15.15        16.30         5.05
forest-green        5.04        15.30        16.34         4.76
slate-mono         15.17        16.03        17.49         4.40
sunset-coral        5.02        15.88        16.67         4.43
ocean-teal          4.91        14.91        15.89         4.63
```

  Thresholds a/b/c 4.5, d 3.0. **All six presets pass; no preset needs editing.**

* **Size check** — `tools_cli/playbook_sizes.py`. Per-playbook estimates (chars/4):

| playbook | est | playbook | est |
|---|---|---|---|
| site-ecommerce | 319 | design-layout | 157 |
| site-portfolio | 233 | design-typography | 102 |
| site-landing | 195 | design-responsive | 154 |
| site-dashboard | 160 | **design-colour** | **405** |
| site-generic | 132 | behaviour-state | 222 |
| behaviour-forms | 114 | behaviour-states | 142 |

  Largest injected block per site type (`site-*` + `design-*` + `behaviour-*` from
  `config/site_types.json`, plus the palette CSS):

| site type | playbooks | block tok | +palette | flag (>1400) |
|---|---|---|---|---|
| ecommerce | 8 | 1657 | 1700 | **OVER** |
| dashboard | 8 | 1498 | 1541 | **OVER** |
| portfolio | 7 | 1423 | 1466 | **OVER** |
| landing | 7 | 1384 | 1427 | **OVER** |
| blog | 6 | 1202 | 1245 | ok |
| other | 6 | 1202 | 1245 | ok |

  **Flagged (over 1,400 tokens): ecommerce, dashboard, portfolio, landing.** The driver is the
  plan prompt always adding four `design-*` and `behaviour-*` playbooks; `design-colour` alone is
  405 tokens. The brief's size note said "3 design-*"; `config/site_types.json` lists **four**
  design playbooks, and the v1 plan prompt names four, so the block uses four. Reported, not
  changed.

## Part 3 — verification

* **Tests: 109 passed** (was 95). Includes the trace-completeness test.
* `MANIFEST.json` refreshed; new stage-prompt and playbook hashes recorded in every run's
  `run_start`.

### Planner capability (mechanics, plan prompt v1, temp 0.2, seeds 1–3, 5 dev tasks)

<!--PLANNER-SUMMARY-->

Plan prompt v1, temperature 0.2, seeds 1–3, 5 dev tasks = 15 samples per path.

| path | n | JSON valid | schema valid | playbooks in list | palette in list | files include src/App.jsx | median s |
|---|---|---|---|---|---|---|---|
| **ENFORCED** (`format` = schema) | 15 | 15/15 | 12/15 | 15/15 | 15/15 | 12/15 | 73.5 |
| **TEXT** (no `format`) | 15 | 15/15 | 12/15 | 15/15 | 15/15 | 15/15 | 81.3 |

Both paths produced valid JSON every time; **schema** enforcement did **not** raise the
schema-valid count (12/15 on both), but it changed *which* constraints failed:

* **TEXT** failures (3): `site_type` came back as `"site-landing"` (the playbook name) instead of
  `"landing"` — an **enum** violation. Enforcement removed these (Ollama constrains the tokens).
* **ENFORCED** failures (3): the model wrote the file paths as
  `"// filepath: src/App.jsx"`, copying the A1/A2 output-format label `// filepath:` into the plan's
  `path` field — a **`pattern`/`contains` violation** that `format` did **not** prevent. `files
  include src/App.jsx` was 12/15 enforced vs 15/15 text for this reason.

So `format` enforces `enum`/type but not string `pattern`s on this Ollama build. `playbooks` and
`palette` were in the closed lists in **all 30** samples. Reported, not fixed.

### Mechanics smoke (set=smoke, kept out of analysis)

dev-ecom-V1, trial 1, arms A2 and A3 only, 20 s cooldown, `ollama stop` afterwards. These runs
are marked `set=smoke` in `trial.json` and are not analysis data.

<!--SMOKE-TABLE-->

| arm | status | failure | calls | tok in/out | tools | refusals | roll | min |
|---|---|---|---|---|---|---|---|---|
| **A2** | PASS | — | 2 | 4,347 / 3,042 | 0 | {} | 0 | 6.0 |
| **A3** | FAIL | build | 9 | 45,049 / 6,406 | 14 | `{bad_args: 8}` | 0 | 13.7 |

| arm | planner path | playbooks chosen | palette | files planned → written | check rounds | smoke_v2 |
|---|---|---|---|---|---|---|
| A2 | `format` (schema_ok) | site-ecommerce, design-layout, design-typography, design-responsive, design-colour, behaviour-state, behaviour-forms | warm-coffee | 7 → 7 | 2 | n/a (A2 has no tools) |
| A3 | `format` (schema_ok) | same 7 | warm-coffee | 7 → **3** | 9 | not run (no passing check) |

* Both planners used the **`format`** path and produced a **schema-valid** plan, choosing the
  expected 7 playbooks and `warm-coffee`, with a sensible `must_have`.
* **A2 passed** on the first code attempt with the real playbooks (2 calls, 6.0 min) and wrote all
  7 planned files.
* **A3 failed at `build`**: it wrote only **3 of the 7** planned files (`src/data.js`,
  `src/index.css`, `src/App.jsx`) and never wrote the component files its `App.jsx` imports, so the
  build failed and `check` was retried 8 times (`bad_args: 8`, 9 check rounds). It ran out of turns
  (9 calls / 14 tool actions) before recovering. *Reported, not fixed — Stage 7 is a mechanics
  check.*
* Both runs are `set=smoke` and `mechanics_only=false` (real playbooks); they are kept out of
  analysis.

## STOP

No dev sweep, no other tasks, no paid models. Stage 7 is complete.
