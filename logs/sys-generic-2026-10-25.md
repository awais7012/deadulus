# sys-generic experiment -- problem log

Append-only. One entry per event. Never rewritten.

### 2026-10-25T20:05:08+00:00

stage start: models=['qwen2.5-coder-7b', 'qwen3-8b'] conditions=['sys-generic', 'baseline-extra'] prompt=p3 dry_run=True

### 2026-10-25T20:05:14+00:00

stage start: models=['qwen2.5-coder-7b', 'qwen3-8b'] conditions=['sys-generic', 'baseline-extra'] prompt=p3 dry_run=False

### 2026-10-26T06:10:00+00:00

Stage finished. 14/14 trials completed, 0 TIMEOUT, 0 infrastructure error, 0 version drift
(Ollama stayed 0.40.8), free disk always above 5 GB. No stop condition triggered.

Problems found and how they were handled:

1. `runner/sys_eval.py` and `runner/blind_ratings_sys.py` initially globbed
   `results-sys/*/trial-*/trial.json`, but the layout is
   `results-sys/<model>/<condition>/trial-<n>/`, so the first evaluation run found 0 artifacts.
   Both were corrected to `results-sys/*/*/trial-*/trial.json` and the evaluation was re-run.
   No result file was affected; the first run wrote nothing.
2. `runner/sys_report.py` resolved the baseline-extra trials with the wrong key, so their v2 and
   E7 rows were missing; the key is now derived from the trial path. Corrections were made to
   these three new scripts only.
3. Blind pack: the first version covered `results-sys/` only. It was extended to include the
   existing `results-fixed/` baseline trials 1-3 for the two models, so both conditions carry
   their full n=5 in the pack. 13 codes (S1..S13) were generated in one pass.

Frozen check: `evaluation/sys-generic-plan.sha256` and `config/system_prompts.json` unchanged
since freezing.
