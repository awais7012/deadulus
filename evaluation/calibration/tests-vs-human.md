# Test calibration -- todo tests (T1-T4) vs the operator's P1 CRUD verdicts

_Generated 2026-10-23T00:34:51+00:00._

FAIL = control found and used, effect did not happen. NOT_FOUND = control could not
be located; never counted as FAIL. 'undecided' = no human verdict for that trial yet.

| model | trial | feature | test | human | counts? |
|---|---|---|---|---|---|
| deepseek-coder-6.7b | 1 | T1 create | PASS | yes | agree |
| deepseek-coder-6.7b | 1 | T2 read | PASS | yes | agree |
| deepseek-coder-6.7b | 1 | T3 update | FAIL | no | agree |
| deepseek-coder-6.7b | 1 | T4 delete | PASS | no | **DIFFER** |
| deepseek-coder-6.7b | 2 | T1 create | NOT_FOUND | None | undecided |
| deepseek-coder-6.7b | 2 | T2 read | NOT_FOUND | None | undecided |
| deepseek-coder-6.7b | 2 | T3 update | NOT_FOUND | None | undecided |
| deepseek-coder-6.7b | 2 | T4 delete | NOT_FOUND | None | undecided |
| deepseek-coder-6.7b | 3 | T1 create | PASS | None | undecided |
| deepseek-coder-6.7b | 3 | T2 read | PASS | None | undecided |
| deepseek-coder-6.7b | 3 | T3 update | FAIL | None | undecided |
| deepseek-coder-6.7b | 3 | T4 delete | FAIL | None | undecided |
| llama3.1-8b | 1 | T1 create | PASS | yes | agree |
| llama3.1-8b | 1 | T2 read | PASS | yes | agree |
| llama3.1-8b | 1 | T3 update | PASS | yes | agree |
| llama3.1-8b | 1 | T4 delete | PASS | yes | agree |
| llama3.1-8b | 2 | T1 create | PASS | None | undecided |
| llama3.1-8b | 2 | T2 read | PASS | None | undecided |
| llama3.1-8b | 2 | T3 update | FAIL | None | undecided |
| llama3.1-8b | 2 | T4 delete | PASS | None | undecided |
| llama3.1-8b | 3 | T1 create | PASS | None | undecided |
| llama3.1-8b | 3 | T2 read | PASS | None | undecided |
| llama3.1-8b | 3 | T3 update | FAIL | None | undecided |
| llama3.1-8b | 3 | T4 delete | FAIL | None | undecided |
| qwen2.5-coder-7b | 1 | T1 create | PASS | yes | agree |
| qwen2.5-coder-7b | 1 | T2 read | PASS | yes | agree |
| qwen2.5-coder-7b | 1 | T3 update | FAIL | no | agree |
| qwen2.5-coder-7b | 1 | T4 delete | PASS | yes | agree |
| qwen2.5-coder-7b | 2 | T1 create | PASS | None | undecided |
| qwen2.5-coder-7b | 2 | T2 read | PASS | None | undecided |
| qwen2.5-coder-7b | 2 | T3 update | FAIL | None | undecided |
| qwen2.5-coder-7b | 2 | T4 delete | PASS | None | undecided |
| qwen2.5-coder-7b | 3 | T1 create | PASS | None | undecided |
| qwen2.5-coder-7b | 3 | T2 read | PASS | None | undecided |
| qwen2.5-coder-7b | 3 | T3 update | FAIL | None | undecided |
| qwen2.5-coder-7b | 3 | T4 delete | PASS | None | undecided |
| qwen3-8b | 1 | T1 create | NOT_FOUND | no | not counted |
| qwen3-8b | 1 | T2 read | NOT_FOUND | no | not counted |
| qwen3-8b | 1 | T3 update | NOT_FOUND | no | not counted |
| qwen3-8b | 1 | T4 delete | NOT_FOUND | no | not counted |
| qwen3-8b | 2 | T1 create | PASS | None | undecided |
| qwen3-8b | 2 | T2 read | PASS | None | undecided |
| qwen3-8b | 2 | T3 update | PASS | None | undecided |
| qwen3-8b | 2 | T4 delete | PASS | None | undecided |
| qwen3-8b | 3 | T1 create | PASS | None | undecided |
| qwen3-8b | 3 | T2 read | PASS | None | undecided |
| qwen3-8b | 3 | T3 update | PASS | None | undecided |
| qwen3-8b | 3 | T4 delete | PASS | None | undecided |

## Numbers

- decided cases: **12** (agreed 11)
- agreement on decided cases: **91.7%** (acceptance: >= 85%)
- NOT_FOUND: **8/48 = 16.7%** (acceptance: <= 20%)

## Disagreements

- deepseek-coder-6.7b trial 1: `T4 delete` test=PASS human=no - 'zzqone' removed and the other 2 items remain

## P1 artifacts still lacking a human verdict (operator must score these)

- `results/deepseek-coder-6.7b/p1-todo-vanilla/trial-2`
- `results/deepseek-coder-6.7b/p1-todo-vanilla/trial-3`
- `results/llama3.1-8b/p1-todo-vanilla/trial-2`
- `results/llama3.1-8b/p1-todo-vanilla/trial-3`
- `results/qwen2.5-coder-7b/p1-todo-vanilla/trial-2`
- `results/qwen2.5-coder-7b/p1-todo-vanilla/trial-3`
- `results/qwen3-8b/p1-todo-vanilla/trial-2`
- `results/qwen3-8b/p1-todo-vanilla/trial-3`
