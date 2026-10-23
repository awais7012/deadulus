# Test validation -- P1/P2 todo checks vs human CRUD verdicts

_Generated 2026-10-22T21:18:59+00:00. Test logic may be changed during this step only; every change is logged._

| model | trial | feature check | test result | human verdict | agree? |
|---|---|---|---|---|---|
| deepseek-coder-6.7b | 1 | create: add a new todo | PASS | yes | yes |
| deepseek-coder-6.7b | 1 | read: added items visible | PASS | yes | yes |
| deepseek-coder-6.7b | 1 | update: edit a todo's text | FAIL | no | yes |
| deepseek-coder-6.7b | 1 | delete: remove a todo | PASS | no | **NO** |
| deepseek-coder-6.7b | 1 | empty add: no crash | PASS | - | - |
| deepseek-coder-6.7b | 2 | create: add a new todo | INCONCLUSIVE | None | n/a (no verdict) |
| deepseek-coder-6.7b | 2 | read: added items visible | INCONCLUSIVE | None | n/a (no verdict) |
| deepseek-coder-6.7b | 2 | update: edit a todo's text | INCONCLUSIVE | None | n/a (no verdict) |
| deepseek-coder-6.7b | 2 | delete: remove a todo | INCONCLUSIVE | None | n/a (no verdict) |
| deepseek-coder-6.7b | 2 | empty add: no crash | INCONCLUSIVE | - | - |
| deepseek-coder-6.7b | 3 | create: add a new todo | PASS | None | n/a (no verdict) |
| deepseek-coder-6.7b | 3 | read: added items visible | PASS | None | n/a (no verdict) |
| deepseek-coder-6.7b | 3 | update: edit a todo's text | FAIL | None | n/a (no verdict) |
| deepseek-coder-6.7b | 3 | delete: remove a todo | FAIL | None | n/a (no verdict) |
| deepseek-coder-6.7b | 3 | empty add: no crash | PASS | - | - |
| llama3.1-8b | 1 | create: add a new todo | PASS | yes | yes |
| llama3.1-8b | 1 | read: added items visible | PASS | yes | yes |
| llama3.1-8b | 1 | update: edit a todo's text | PASS | yes | yes |
| llama3.1-8b | 1 | delete: remove a todo | PASS | yes | yes |
| llama3.1-8b | 1 | empty add: no crash | PASS | - | - |
| llama3.1-8b | 2 | create: add a new todo | PASS | None | n/a (no verdict) |
| llama3.1-8b | 2 | read: added items visible | PASS | None | n/a (no verdict) |
| llama3.1-8b | 2 | update: edit a todo's text | FAIL | None | n/a (no verdict) |
| llama3.1-8b | 2 | delete: remove a todo | FAIL | None | n/a (no verdict) |
| llama3.1-8b | 2 | empty add: no crash | PASS | - | - |
| llama3.1-8b | 3 | create: add a new todo | PASS | None | n/a (no verdict) |
| llama3.1-8b | 3 | read: added items visible | PASS | None | n/a (no verdict) |
| llama3.1-8b | 3 | update: edit a todo's text | FAIL | None | n/a (no verdict) |
| llama3.1-8b | 3 | delete: remove a todo | FAIL | None | n/a (no verdict) |
| llama3.1-8b | 3 | empty add: no crash | PASS | - | - |
| qwen2.5-coder-7b | 1 | create: add a new todo | PASS | yes | yes |
| qwen2.5-coder-7b | 1 | read: added items visible | PASS | yes | yes |
| qwen2.5-coder-7b | 1 | update: edit a todo's text | FAIL | no | yes |
| qwen2.5-coder-7b | 1 | delete: remove a todo | PASS | yes | yes |
| qwen2.5-coder-7b | 1 | empty add: no crash | PASS | - | - |
| qwen2.5-coder-7b | 2 | create: add a new todo | PASS | None | n/a (no verdict) |
| qwen2.5-coder-7b | 2 | read: added items visible | PASS | None | n/a (no verdict) |
| qwen2.5-coder-7b | 2 | update: edit a todo's text | FAIL | None | n/a (no verdict) |
| qwen2.5-coder-7b | 2 | delete: remove a todo | PASS | None | n/a (no verdict) |
| qwen2.5-coder-7b | 2 | empty add: no crash | PASS | - | - |
| qwen2.5-coder-7b | 3 | create: add a new todo | PASS | None | n/a (no verdict) |
| qwen2.5-coder-7b | 3 | read: added items visible | PASS | None | n/a (no verdict) |
| qwen2.5-coder-7b | 3 | update: edit a todo's text | FAIL | None | n/a (no verdict) |
| qwen2.5-coder-7b | 3 | delete: remove a todo | PASS | None | n/a (no verdict) |
| qwen2.5-coder-7b | 3 | empty add: no crash | PASS | - | - |
| qwen3-8b | 1 | create: add a new todo | INCONCLUSIVE | no | INCONCLUSIVE (not counted) |
| qwen3-8b | 1 | read: added items visible | INCONCLUSIVE | no | INCONCLUSIVE (not counted) |
| qwen3-8b | 1 | update: edit a todo's text | INCONCLUSIVE | no | INCONCLUSIVE (not counted) |
| qwen3-8b | 1 | delete: remove a todo | INCONCLUSIVE | no | INCONCLUSIVE (not counted) |
| qwen3-8b | 1 | empty add: no crash | INCONCLUSIVE | - | - |
| qwen3-8b | 2 | create: add a new todo | PASS | None | n/a (no verdict) |
| qwen3-8b | 2 | read: added items visible | PASS | None | n/a (no verdict) |
| qwen3-8b | 2 | update: edit a todo's text | PASS | None | n/a (no verdict) |
| qwen3-8b | 2 | delete: remove a todo | PASS | None | n/a (no verdict) |
| qwen3-8b | 2 | empty add: no crash | PASS | - | - |
| qwen3-8b | 3 | create: add a new todo | PASS | None | n/a (no verdict) |
| qwen3-8b | 3 | read: added items visible | PASS | None | n/a (no verdict) |
| qwen3-8b | 3 | update: edit a todo's text | PASS | None | n/a (no verdict) |
| qwen3-8b | 3 | delete: remove a todo | PASS | None | n/a (no verdict) |
| qwen3-8b | 3 | empty add: no crash | PASS | - | - |

## Disagreements

- deepseek-coder-6.7b trial 1: `delete: remove a todo` test=PASS human=no
