# Stage 18 panel v3 — results (the component-sheet arms, measured for the first time)

**The 24 template-arm cells ran and were measured.** Under the pre-registered six conditions **no arm
passes, so A1 remains the configuration**. The sheet treatment is now *measurable* — and it **did not
help**: `D2_TEMPLATE_LITE` scored **0.674** against A1's **0.810**, and `D2_KB_TEMPLATE_LITE` **0.509**.

This is the last harness amendment. The result is reported; no further re-run is proposed.

---

## 1. What ran, and when

| item | value |
|---|---|
| freeze | `PANEL-FREEZE.json` **v3**, sha256 `3556338cf9c351a54436f05a1c57013ebde2e562a2805e9a67f4acac733eb779` (supersedes v2 `ff518ccb…`), 17/17 gates |
| cells | **24** = `D2_TEMPLATE_LITE` + `D2_KB_TEMPLATE_LITE` × 4 dev tasks × 3 trials, seed = trial |
| results root | `agent-system/runs/PANEL-V3` (new; panel v2's cells untouched) |
| window | a **later window** than panel v2 — 18 cells, a graceful pause at the 120-minute limit, then the last 6 after `--resume` |
| model | `qwen2.5-coder:7b`, Ollama 0.40.15, temperature 0.2, `num_ctx` 12288 |
| protocol | `--cooldown 20 --max-minutes 120 --resume`, **no mid-run fixes** |
| A1 baseline | **re-scored panel v2**, not re-run: `logs/panel-v2-rescored.json`, mean **0.8102**, 12/12 valid |

**A1 is rescored under the amended instrument.** Panel v2's cells were measured with a fixed 600 ms delay;
S2 (landmarks) was timing dependent, so the same 36 stored artifacts were re-measured with the deterministic
settle (amendment 16): **zero flips across two passes**. The comparison below therefore puts both sides on
the same instrument, even though the two sides come from different windows.

## 2. Results (24 cells)

| arm | n | valid | **mean** | by task (booking / dashboard / blog / quiz) |
|---|---|---|---|---|
| **A1** (re-scored, panel v2) | 12 | 12 | **0.8102** | 0.833 / 0.667 / 0.889 / 0.852 |
| `D2_TEMPLATE_LITE` | 12 | **11** | **0.6736** | 0.800 / 0.435 / 0.756 / 0.704 |
| `D2_KB_TEMPLATE_LITE` | 12 | 10 | **0.5095** | 0.222 / 0.579 / 0.570 / 0.667 |

`D2_TEMPLATE_LITE` is the first D2 arm to clear the **validity** condition (11 ≥ A1 − 1): the sheet arm now
builds and runs. It is still below A1 on **every** task — closest on booking (0.800 vs 0.833), blog (0.756
vs 0.889) and quiz (0.704 vs 0.852) — with its worst gap on **dashboard** (0.435 vs 0.667, −0.232). The
combined arm is lower still and collapses on **booking** (0.222 vs 0.833, −0.611).

## 3. The six conditions, unchanged

| arm | c1 mean ≥ A1+0.05 | c2 valid ≥ A1−1 | c3 no task < A1−0.10 | c4 discipline | c5 no infra failure | c6 ≥ A1 on 3/4 tasks | **passes** |
|---|---|---|---|---|---|---|---|
| `D2_TEMPLATE_LITE` | ✗ (0.6736 vs 0.8602) | **✓** (11 ≥ 11) | ✗ (dashboard −0.2315) | ✓ (0 tamper) | ✓ | ✗ (0 of 4) | **no** |
| `D2_KB_TEMPLATE_LITE` | ✗ (0.5095) | ✗ (10) | ✗ (booking −0.6111) | ✓ (0 tamper) | ✓ | ✗ (0 of 4) | **no** |

**Decision: A1 remains.** For reference, `D2_KB` (panel v2, re-scored) is 0.6007 — also below A1 on every
task except booking, where it is 0.792 (quiz is 0.222).

## 4. Failure taxonomy

| arm | valid | alias (checker) | missing import (model) | build | other |
|---|---|---|---|---|---|
| `D2_TEMPLATE_LITE` | 11 | **0** | 1 | 0 | 0 |
| `D2_KB_TEMPLATE_LITE` | 10 | **0** | 2 | 0 | 0 |

The alias artefact that made panel v2's template arms unmeasurable (13 cells) is **gone**: zero cells fail
on it. All three remaining failures are the model using a library component without importing it — a real
property of the treatment, not of the harness. No build failures and no unexplained infrastructure failures.

## 5. Old instrument vs new (the 36 re-scored cells)

| arm | old mean | new mean | delta | cells changed |
|---|---|---|---|---|
| A1 | 0.7789 | **0.8102** | +0.031 | 3 (all up) |
| `D2_KB` | 0.5521 | **0.6007** | +0.049 | 7 (5 up, 0 down) |
| `D2_KB_WEB` (exploratory) | 0.6644 | **0.6736** | +0.009 | 3 (2 up, 1 down) |

S2 itself, across those 36 cells: **10 FAIL→PASS**, **1 PASS→FAIL**, 2 → NOT_FOUND (cells whose stored
record had no S2 verdict). The correction is net positive but **not arm-specific** — A1 +0.031,
`D2_KB` +0.049, `D2_KB_WEB` +0.009 — and the v2 decision is unchanged (`D2_KB` still fails every condition
against the re-scored A1: 0.6007 vs 0.8102, worst task −0.630).

## 6. What this settles

1. **The component-sheet treatment does not improve output over A1.** Now that it can be measured, it is
   **0.137 below** A1 with comparable validity (11/12 vs 12/12); it is below A1 on every task, and its
   largest single loss is the dashboard task (−0.232).
2. **Combining it with retrieved knowledge is worse still** (0.509), consistent with the v2 finding that
   the knowledge arm alone (0.6007) was already below baseline.
3. **The instrument is now deterministic**: two passes over 36 cells, zero flips; the three S2 fixtures
   behave as specified (late landmarks PASS, absent FAIL, zero-box FAIL); the 20 fixtures still score 9/9
   on every arm; and a stubbed end-to-end `arms.run_arm` per template arm is valid at 9/9.

## 7. Limitations

1. The two sides come from **different windows** (A1 re-scored from panel v2's artifacts, the template
   arms run later). The instrument is identical and deterministic, and the model/settings are unchanged,
   but wall-clock conditions differed; per-cell noise is ≤ one check.
2. Three trials per task, one model, one machine; no inferential test was registered for this panel and
   none is added. The six conditions are the decision, and they were evaluated as registered.
3. The template treatment is *the sheet **plus** access to this library*, so the wording alone is not
   isolated (`docs/TEMPLATE_ARM_ENVIRONMENT_CORRECTION_AUDIT.md` §8).
4. `D2_KB_WEB` remains exploratory (n = 12) and is not part of this decision.

## 8. Blind visual pack

`logs/blind-packs/panel-v3/` — 48 screenshots (375 px and 1280 px) for the 24 runs, shuffled ids, private
`KEY.json`, gitignored. A presentation aid; not a decision input.

## 9. Reproduce

```bash
python3 evaluation_agent/panel_v3_analysis.py      # 24 cells vs the re-scored A1, six conditions
python3 evaluation_agent/amendment16_rescore.py    # stability (2 passes) + the re-score
python3 evaluation_agent/blind_pack.py --glob 'agent-system/runs/PANEL-V3/*/*/trial-*/final/dist' \
    --out logs/blind-packs/panel-v3
```
