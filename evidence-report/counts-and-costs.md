# Counts and costs

Every number below is summed from the saved `trial.json` / `attempt-*.meta.json`. `generations` counts every model call that produced output, repair attempts included.

| model | prompt | condition | trials | attempts | generations | input tok | output tok | wall s | cost USD |
|---|---|---|---|---|---|---|---|---|---|
| anthropic-claude-opus-5.5 | p3 | matched 8192 | 1 | 3 | 3 | not recorded | not recorded | 199.9 | 0.552368 |
| anthropic-claude-opus-5.5 | p3 | supplementary 32k | 1 | 1 | 1 | not recorded | not recorded | 180.0 | 0.511200 |
| deepseek-coder-6.7b | p1 | original | 3 | 3 | 3 | 468 | 2129 | 167.4 | — |
| deepseek-coder-6.7b | p2 | original | 3 | 3 | 3 | 594 | 2292 | 196.3 | — |
| deepseek-coder-6.7b | p3 | gated re-run | 3 | 9 | 9 | 13510 | 3108 | 390.3 | — |
| deepseek-coder-6.7b | p3 | original | 3 | 7 | 7 | 9002 | 7224 | 697.8 | — |
| llama3.1-8b | p1 | original | 3 | 3 | 3 | 261 | 3465 | 347.2 | — |
| llama3.1-8b | p2 | gated re-run | 2 | 6 | 6 | 10962 | 4771 | 554.9 | — |
| llama3.1-8b | p2 | original | 3 | 9 | 9 | 19531 | 7279 | 817.4 | — |
| llama3.1-8b | p2 | rebuilt after extractor fix | 3 | 8 | 8 | not recorded | not recorded | not recorded | — |
| llama3.1-8b | p3 | original | 3 | 9 | 9 | 19851 | 9380 | 1046.8 | — |
| llama3.1-8b | p3 | rebuilt after extractor fix | 3 | 3 | 3 | not recorded | not recorded | not recorded | — |
| openai-gpt-6-luna | p2 | matched 8192 | 3 | 5 | 5 | not recorded | not recorded | 274.1 | 0.020726 |
| openai-gpt-6-luna | p3 | matched 8192 | 3 | 5 | 5 | not recorded | not recorded | 276.0 | 0.020597 |
| openai-gpt-6-luna | p3 | supplementary 32k | 1 | 1 | 1 | not recorded | not recorded | 75.1 | 0.004859 |
| qwen2.5-coder-7b | p1 | original | 3 | 3 | 3 | 318 | 2429 | 205.5 | — |
| qwen2.5-coder-7b | p2 | gated re-run | 2 | 6 | 6 | 5781 | 2927 | 322.0 | — |
| qwen2.5-coder-7b | p2 | original | 3 | 9 | 9 | 17570 | 4594 | 453.6 | — |
| qwen2.5-coder-7b | p2 | rebuilt after extractor fix | 3 | 7 | 7 | not recorded | not recorded | not recorded | — |
| qwen2.5-coder-7b | p3 | original | 3 | 9 | 9 | 15997 | 6045 | 643.9 | — |
| qwen2.5-coder-7b | p3 | rebuilt after extractor fix | 3 | 3 | 3 | not recorded | not recorded | not recorded | — |
| qwen3-8b | p1 | original | 3 | 6 | 6 | 678 | 22355 | 2483.6 | — |
| qwen3-8b | p2 | original | 3 | 9 | 9 | 17310 | 25873 | 3134.1 | — |
| qwen3-8b | p2 | rebuilt after extractor fix | 3 | 7 | 7 | not recorded | not recorded | not recorded | — |
| qwen3-8b | p3 | original | 1 | 3 | 3 | 5436 | 12098 | 1483.4 | — |
| qwen3-8b | p3 | rebuilt after extractor fix | 3 | 7 | 7 | not recorded | not recorded | not recorded | — |
| qwen3-8b-nothink | p1 | original | 3 | 3 | 3 | 279 | 3376 | 325.9 | — |
| qwen3-8b-nothink | p2 | original | 3 | 9 | 9 | 14226 | 12618 | 1390.7 | — |
| qwen3-8b-nothink | p2 | rebuilt after extractor fix | 3 | 9 | 9 | not recorded | not recorded | not recorded | — |
| qwen3-8b-nothink | p3 | original | 3 | 9 | 9 | 17636 | 15812 | 1841.1 | — |
| qwen3-8b-nothink | p3 | rebuilt after extractor fix | 3 | 9 | 9 | not recorded | not recorded | not recorded | — |

**Grand totals:** 83 trials, 183 attempts, 183 generations, 169410 input + 147775 output tokens (where recorded), 17507.2 s wall time (where recorded), $1.109750 paid cost.

Elapsed calendar time, first run to last: **2026-10-22T19:07:09+00:00 → 2026-10-23T20:37:42+00:00** (2 distinct dates).
