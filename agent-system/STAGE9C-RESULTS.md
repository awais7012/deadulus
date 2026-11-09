# Stage 9c — copy-through check, best-of-n upper bound, and one line-patch attempt

No sweep, no test tasks, no paid models. Addendum 2 committed before any code change:
`evaluation_agent/dev-sweep-plan-addendum-2.md`
(sha256 `7b3a28febe8aa2d482410b616a4951b86f13afd5db5ad4a990db92b4ec37b9fd`);
`dev-sweep-plan.md` unchanged.

## 1. Copy-through check (no model run)

`tools_cli/copy_through.py` extracts every file the model returned in each repair round and
byte-compares it with (a) the file as sent that round and (b) the previous round's returned file.

| run | round | files returned | returned == sent? | returned == previous round? |
|---|---|---|---|---|
| A3 | 1 | App.jsx, CartPanel.jsx, ProductCard.jsx | **YES** (all 3) | n/a |
| A3 | 2 | same 3 | **YES** | **YES** |
| A3 | 3 | same 3 | **YES** | **YES** |
| A3m | 1 | same 3 | **YES** | n/a |
| A3m | 2 | same 3 | **YES** | **YES** |
| A3m | 3 | same 3 | **YES** | **YES** |

**The model returned its input unchanged (copy-through) in every round of both arms.** The only
difference from the sent text is the final newline (sent 891 B no trailing `\n`; returned 892 B with
one); line-for-line the content is identical, and the returned bytes are identical across rounds.

## 2. Free best-of-n analysis (no model run)

`evaluation_agent/rescore/best_of_n.py` → `best-of-n.csv`; interpretation in
`README-best-of-n.md`. `mean` is over the 3 trials with an invalid/missing trial as 0; `best-of-3` is
the max.

| variant/condition | valid n | mean | best-of-3 | difference |
|---|---|---|---|---|
| V1/B | 3 | 0.625 | 0.625 | 0.000 |
| V1/D | 3 | 0.833 | 1.000 | 0.167 |
| V2/B | 2 | 0.458 | 0.750 | 0.292 |
| V2/D | 3 | 0.750 | 0.875 | 0.125 |
| V3/B | 3 | 0.542 | 0.625 | 0.083 |
| V3/D | 3 | 0.750 | 0.750 | 0.000 |
| V4/B | 2 | 0.500 | 0.875 | 0.375 |
| V4/D | 3 | 0.917 | 1.000 | 0.083 |
| V5/B | 2 | 0.458 | 0.750 | 0.292 |
| V5/D | 3 | 0.750 | 0.750 | 0.000 |

| scope | valid n | mean | best-of-3 | difference |
|---|---|---|---|---|
| condition B | 12 | 0.517 | 0.725 | 0.208 |
| condition D | 15 | 0.800 | 0.875 | 0.075 |
| set V1-V3 (Ollama 0.40.8) | 17 | 0.660 | 0.771 | 0.111 |
| set V4-V5 (Ollama 0.40.11) | 10 | 0.656 | 0.844 | 0.188 |

**Selecting and scoring on the same metric inflates the number: this is an upper bound, and human
scores are needed.** The inflation is largest exactly where runs are noisiest (V2/B, V4/B, V5/B).

## 3. Line-level patching (`repair_mode = "line_patch"`)

`repair_mode` is a config switch; the default stays `file_rewrite`, so no other behaviour changes.
Runs can override it with `--repair-mode`.

Per round and per problem (max 3): the controller localizes the exact span **in code** (the line with
the crashing identifier; the CSS rule / layout line for S3; the price-formatting line for S5/E-c; the
line a check error names), shows it numbered with 3 lines of context, and makes **one small model
call** for only that span. The reply is applied through `Toolbox.apply_patch` — the same guards as
`write_file` (path, protected files, extension, size) plus: the span must still match, the
replacement must not be identical, must not exceed 3x the original, and must pass the esbuild syntax
check. `seed = trial + 1000*round + patch index`. `check()` and `smoke_v2` re-run after the round;
budgets, snapshots, rollback and the best-snapshot rule are unchanged. New events `patch_request`
(file, line range, original) and `patch_result` (accepted/refused, reason, replacement).

## 4. Verification (`set=smoke`, excluded from analysis)

Arm A3, `dev-ecom-V1`, trial 1, `repair_mode=line_patch`, `ollama stop` at the end.

<!--VERIFY-->

**Result: FAIL.** Status `FAIL`, 8 model calls, 3 repair rounds, final smoke **3/8**, 6.0 min.
The final artifact is the best snapshot (`snap-1`, the pre-repair state): it builds, and it fails
smoke. (`trial.json.failure_stage` says `build` because the last round's build failure was carried
into the summary; the final artifact itself **builds** — the gate that fails it is smoke.)

| round | patches proposed | accepted | refused (reason) | smoke before → after | pointed-at code changed? |
|---|---|---|---|---|---|
| 1 | 3 | 2 | 1 × `no_exact_match` (the file changed since planning) | 3/8 → **build broke** → rolled back to `snap-1` | transiently yes, then rolled back |
| 2 | 0 | 0 | — (the build error names no file/line, so nothing localized) | 3/8 (after rollback) → 3/8 | no |
| 3 | 3 | 2 | 1 × `no_exact_match` | 3/8 → **build broke** → rolled back to `snap-1` | transiently yes, then rolled back |

Patch calls used seeds **1002 / 1003 / 1004** (round 1) and **3002 / 3003 / 3004** (round 3) =
`trial + 1000*round + index`.

### Accepted patch before → after (round 1)

`src/CartPanel.jsx:11` — the `toFixed` crash (S4):

```
- {item.name} - ${item.price.toFixed(2)} x {item.qty}
+ 11:               {item.name} - ${item.price ? item.price.toFixed(2) : '0.00'} x {item.qty}
```

`src/index.css:32-37` — the `header` rule behind the overflow (S3):

```
- .header {
-   grid-area: header; display: flex; justify-content: space-between; align-items: center;
- }
+    32: .header {
+    33:   grid-area: header;
+    34:   display: flex;
+    35:   justify-content: space-between;
+    36:   align-items: center;
+    37:   max-width: 100%;
+    38: }
```

Refused: `src/index.css:151-155` (`.roast-filter`) — refused with `no_exact_match` because the
earlier patch in the same round had already changed the file; the planned span no longer matched.

### What went wrong (reported, not changed)

* The model again **echoed its input**: it copied the numbered context block, including the
  **line-number gutter** (`11:`, `   32:`) into the replacement. That is why the second accepted
  patch produced invalid CSS and the build failed with
  `SyntaxError: [lightningcss minify] Invalid empty selector` — the replacement contains `32: .header {`.
* The **esbuild syntax guard did not catch it**: with `--loader=jsx` the string `11: …` parses (a
  numeric label), and esbuild's CSS loader accepted the numbered block, while lightningcss (used at
  `vite build`) rejected it. So the guard that was meant to reject a bad replacement passed it.
* The rollback rule worked as designed: each broken build was rolled back to `snap-1`, which is why
  the final artifact still builds.
* Because the CSS patch and the `toFixed` patch were applied in the same round, the rollback also
  discarded the accepted `toFixed` fix — no defect survived in the final artifact.
* Round 2 proposed **no** patches: the build error (`lightningcss … Invalid empty selector`) names
  no `src/…:line`, so the controller had nothing to localize.

Per the task, nothing was changed to make this pass and the run was not repeated.

## 5. Decision rule (pre-registered in addendum 2)

The rule: if line_patch **raises the smoke fraction above 3/8** *or* **removes at least one of the
three reported defects** (S3 overflow, S4 `toFixed` crash, E-c prices), repair stays with line_patch;
otherwise **A3 and A3m are retired from the sweep**.

Applied to the run above:

* final smoke fraction = **3/8**, never above 3/8 in any round that produced a smoke result → **not raised**;
* final smoke results **S3 FAIL, S4 FAIL, E-c FAIL** — none of the three defects removed → **not removed**.

**Branch taken: the ELSE branch. A3 and A3m are RETIRED from the sweep.** The sweep will be reduced
by a further addendum to arms **B, D, A1, A2**, with **A4** (best-of-n selection among trials)
computed from the outputs that already exist (the upper bound in
`evaluation_agent/rescore/best-of-n.csv`). Per the pre-registered text, that reduction — and the
exact new arm/task matrix — is written in a further addendum *before* the sweep runs.

This is a mechanics gate from **one run** (arm A3, `dev-ecom-V1`, trial 1, seed 1), not a claim about
line-level patching in general.

## STOP

No sweep, no test tasks, no paid models. Stage 9c is complete.
