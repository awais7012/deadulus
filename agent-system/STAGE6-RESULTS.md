# Stage 6 — protocol-robustness fixes (mechanics only, dev-ecom-V1 only)

No prompt tuning for quality. These are format-robustness fixes for problems found in
the Stage 5 smoke. Everything new/edited is inside `agent-system/`; no frozen file was
touched. All numbers below are `MECHANICS_ONLY` (placeholder playbooks).

## 1. Too many actions (was a parse failure)

* **Before:** more than 6 ACTION blocks in a turn was a parse error → format retry.
  A3m did exactly this three times in Stage 5 (`too many actions (8)`, `(7)`).
* **Now:** the parser returns every action; the loop **executes the first 6, ignores the
  rest**, appends `"N further actions were ignored; send them in your next turn."` to the
  TOOL RESULTS, and logs an `actions_truncated` event (`count`, `kept`, `total`).
* Code: `protocol.parse` no longer caps; `stages.run_tool_loop` truncates and logs.
* Tests: `test_more_than_six_actions_is_not_a_parse_error`,
  `test_actions_truncated_keeps_first_six`.

## 2. Unterminated `<<<…` blocks (tolerant parsing)

* **Rule (a):** an `<<<OLD` block with no `OLD>>>` is terminated by the next `<<<NEW` line.
* **Rule (b):** an `<<<NEW` or `<<<BODY` with no terminator is accepted **only if
  `done_reason=stop`** (never on `length`) and ends at the end of the message.
* Both fire only in the tolerant pass; each logs a `tolerant_terminator` event naming the
  rule (`old_terminated_by_new`, `new_ends_at_message_end`, `body_ends_at_message_end`).
* A `length` turn that leaves a block open is still rejected and still takes the
  `truncated_turn` path.
* Code: `protocol._scan` / `parse(text, done_reason=…)`; `stages` passes `resp.done_reason`.
* Tests: `test_tolerant_old_terminated_by_new`, `test_tolerant_body_ends_at_end_only_when_stop`,
  `test_tolerant_new_ends_at_end_only_when_stop`, `test_tolerant_terminator_logged_and_edit_executed`.

## 3. Stale OLD text

* **Now:** when `edit_file` returns `no_exact_match`, the refusal text sent back in TOOL
  RESULTS includes **the 8 lines of the current file that best match `old`** (difflib
  `SequenceMatcher` over line windows), **with line numbers**, plus the hint
  "If `<file>` is under 150 lines, rewrite the whole file with write_file instead."
* `read_file` already returned `N: line` numbering; that is **display only** and is never
  written back into the file (asserted by `test_read_file_numbers_display_only`).
* `config/stages/code.md` and `repair.md` gained one rule (v0.1 draft, new hashes):
  *"If a file is under 150 lines, fix it by rewriting the whole file with write_file. Use
  edit_file only for small changes."*
* Code: `tools.Toolbox._closest_block`; `stages.run_tool_loop` appends the block to the
  TOOL RESULTS line for this specific refusal.
* Tests: `test_edit_file_no_match_includes_closest_lines`.

## 4. Brief runaway — cause and fix

**Cause (found by opening the Stage 5 brief responses).** The brief call produced **no
brief at all**: for A2/A3/A3m the "brief" response was a full `src/App.jsx` component
(`import React… const App = () => {…}`), 2,597–2,665 chars, cut off by the 768-token cap
mid-expression (`out=768, done_reason=length`). It is **not** repetition, rambling, or the
example being copied: the small model followed the *user* message ("make me an e-commerce
storefront … return the full contents of every file") and ignored the *system* message
("restate the request as a short brief"). The 768 cap then truncated that code.

**Fix (mechanics, not prompt tuning for quality):**
* `num_predict.brief` lowered **768 → 300** (`config/agent_config.json`).
* Brief call now sends Ollama **stop sequences** `["```", "\n\n"]` (config
  `brief_stop_sequences`) so generation stops as soon as the model leaves the brief block
  (a code fence or a blank line). Recorded on the `model_call_start` event and in the
  request artifact.
* `stages.normalize_brief` makes the parser tolerant of trailing text: it strips fenced
  code blocks and keeps only the `SITE_TYPE … STYLE` block if present, else the first 12
  non-empty lines. The stage records `raw_chars` vs `chars`.
* Tests: `test_normalize_brief_keeps_structured_block`, `test_normalize_brief_strips_runaway_code`,
  `test_brief_call_records_stop_sequences`.

**Measured after the fix (Stage 6 A3 run):** the brief call now returns `out=8, done_reason=stop`
and a **25-byte** response (`// filepath: src/App.jsx`) instead of `out=768, done_reason=length` and
~2.6 KB of code. The runaway is **bounded** (8 tokens, not 768). Note though: the model *still*
ignores the brief instruction and starts writing code — the stop sequence simply cuts it off. Producing
an actual brief is a model-capability / prompt-quality matter, which is out of scope for Stage 6 (no
prompt tuning for quality). The planner still produced a schema-valid plan from the short text.

## 5. Baseline compatibility (A1 vs the sys-domain/B harness path)

Diffed A1's prompt construction against the baseline `sys-domain` condition-B path
(`runner/run_sysdomain.py` → `runner/run.py::run_trial`):

| item | baseline sys-domain/B | A1 before | verdict |
|---|---|---|---|
| user prompt text | `V1` text, byte-for-byte | `task.prompt`, identical (sha `77ba9e71…`) | same |
| output-format section | inside the `V1` text | inside the same text | same |
| messages | one `HumanMessage`, no system | `SystemMessage` + `HumanMessage` | **intended** (A1 = the system-prompt arm) |
| temperature / num_ctx / seed | 0.2 / 12288 / trial | 0.2 / 12288 / trial | same |
| **num_predict** | **8192** (react profile) | **6144** | **DIFFERENT → fixed to 8192** |
| extractor | `runner/extract.extract` | same | same |
| build/check | `runner/check.check_react` | same | same |
| repair loop | `REPAIR_PREFIX` + verbatim error, max 3, append-only | identical string + max 3 | same |
| transport | LangChain `ChatOllama` | own HTTP client (same options) | noted, not fixable |

The one real difference was **num_predict**; fixed by adding `num_predict.single_shot = 8192`
(used by A1/A2). The extra `SystemMessage` is the point of A1, not a bug.
Test: `test_single_shot_uses_baseline_num_predict`.

## 6. Ollama version

Ollama is **0.40.15** now. Earlier trees ran on **0.40.8** (`results-sys`) and **0.40.11**
(`results-sys-domain`, after the mid-experiment upgrade). The pin stays at the installed
version (`ollama_version_pin = 0.40.15`). A note was added to `REPRODUCE.md`: **any
comparison with the earlier baseline numbers requires re-running the baseline arms on the
same 0.40.15 build.**

## 7. Re-run: A3 and A3m (dev-ecom-V1, trial 1, Stage 6)

The Stage 5 A3/A3m runs were preserved by renaming their folders to
`trial-1.stage5/` (never deleted) before the re-run, per the write-once rule.

<!--RERUN-TABLE-->

| run | status | failure stage | calls | tok in | tok out | tools | refusals | roll | min | fmt retries | actions_truncated |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **A3 S5** | FAIL | gate | 10 | 34,223 | 4,584 | 8 | `{bad_args:1, no_exact_match:4}` | 0 | 9.9 | 0 | 0 |
| **A3 S6** | FAIL | format | 7 | 21,562 | 4,034 | 7 | `{bad_args:1}` | 0 | 6.7 | 3 | 4 (1 turn) |
| **A3m S5** | FAIL | format | 14 | 28,607 | 7,624 | 3 | `{no_build:1, bad_args:1}` | 0 | 16.8 | 10 | 0 |
| **A3m S6** | BUDGET_EXHAUSTED | format | 14 | 44,377 | 5,324 | 11 | `{no_build:1, bad_args:1, no_exact_match:3}` | 0 | 9.9 | 4 | 0 |

### What the fixes changed

* **Truncation works.** A3 S6's first code turn emitted **10 actions**; the loop executed the
  first 6 and logged `actions_truncated ignored=4 (kept 6)`. In S5 an 8/7-action turn was a format
  retry; in S6 those turns execute. A3m's tool actions rose **3 → 11** for the same reason.
* **Tolerant terminators fired.** A3m S6 logged **3** `tolerant_terminator` events (rules (a)/(b)),
  and its format retries fell **10 → 4**. A3 logged none.
* **Wall time fell**: A3 9.9 → 6.7 min, A3m 16.8 → 9.9 min (fewer wasted retry turns).
* **No `no_exact_match` storm in A3** (4 → 0): it failed earlier, on format, before it could retry
  stale edits. A3m still hit `no_exact_match` 3× (the closest-lines block was returned to the model).

### Remaining gap (reported, not silently fixed)

A3 S6 still fails `format`, and the reason is **not covered by the specified tolerant rules**: on
three consecutive turns the model emitted

```
ACTION: edit_file
PATH: src/App.jsx
<<<OLD
<the whole current App.jsx …>
```

with `done_reason=stop` — `<<<OLD` opened, **no `OLD>>>`, and no `<<<NEW` at all**. Rule (a) needs a
following `<<<NEW` and rule (b) covers only `<<<NEW`/`<<<BODY`. This is left as a format failure on
purpose: an `edit_file` with an open OLD **and no NEW is unusable** (there is no replacement text),
so accepting it would only move the failure to `missing <<<NEW`. A3m likewise ended
`BUDGET_EXHAUSTED` at the 14-call cap with `failure_stage=format` for the same class of turn.
Recommendation for a later stage: if an `<<<OLD` is open at message end with no NEW, tell the model
to **use `write_file` for the whole file** rather than retrying the same edit format.

## STOP

No sweeps, no other tasks, no paid models. Stage 6 is complete.
