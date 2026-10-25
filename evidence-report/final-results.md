# Final results — valid results only

One row per model × prompt. `final` = passed on its last attempt; `a1` = passed on attempt 1; `frozen` = v1 suite (E1–E6 for p3, T1–T4 for p2, n/a for P1); `v2` = e-commerce only; `E7` = e-commerce only.

| model | prompt | trials | final | a1 | failure stages seen | frozen | v2 | E7 |
|---|---|---|---|---|---|---|---|---|
| deepseek-coder-6.7b | p1 | 3 | 3 | 3 | — | — | n/a | — |
| llama3.1-8b | p1 | 3 | 3 | 3 | — | — | n/a | — |
| qwen2.5-coder-7b | p1 | 3 | 3 | 3 | — | — | n/a | — |
| qwen3-8b | p1 | 3 | 3 | 0 | extract | — | n/a | — |
| qwen3-8b-nothink | p1 | 3 | 3 | 3 | — | — | n/a | — |
| deepseek-coder-6.7b | p2 | 3 | 3 | 3 | — | 3/4 | n/a | — |
| llama3.1-8b | p2 | 3 | 1 | 0 | build, extract, runtime | 0/4 / — | n/a | — |
| qwen2.5-coder-7b | p2 | 3 | 2 | 0 | runtime | 0/4 | n/a | — |
| qwen3-8b | p2 | 3 | 1 | 1 | extract | 4/4 / — | n/a | — |
| qwen3-8b-nothink | p2 | 3 | 0 | 0 | extract | — | n/a | — |
| deepseek-coder-6.7b | p3 | 3 | 2 | 0 | extract, runtime | 0/6 / — | n/a | — |
| llama3.1-8b | p3 | 3 | 3 | 3 | — | 1/6 | 4/6 | NOT_FOUND |
| qwen2.5-coder-7b | p3 | 3 | 3 | 3 | — | 3/6 / 5/6 / 6/6 | 3/6 / 4/6 / 6/6 | NOT_FOUND / PASS |
| qwen3-8b | p3 | 3 | 2 | 0 | extract | 5/6 / 6/6 / — | 6/6 / n/a | PASS / — |
| qwen3-8b-nothink | p3 | 3 | 0 | 0 | extract | — | n/a | — |
| openai-gpt-6-luna | p2 | 3 | 3 | 2 | build, template_default | 0/4 / 4/4 | n/a | — |
| openai-gpt-6-luna | p3 | 4 | 4 | 3 | build, template_default | 1/6 / 2/6 / 3/6 / 4/6 | 6/6 / n/a | NOT_FOUND |
| anthropic-claude-opus-5.5 | p3 | 2 | 1 | 1 | build, template_default | 0/6 / 2/6 | n/a | NOT_FOUND / NOT_RUNNABLE |

## INVALID / superseded, and why

| item | status | why |
|---|---|---|
| `results/{llama3.1-8b,qwen2.5-coder-7b,qwen3-8b,qwen3-8b-nothink}/p2-todo-react/*` | INVALID | extractor deleted the first code line when the label sat before the fence; 22 dirs carry `INVALID.json`; superseded by `results-fixed/` |
| the same configs on `p3-storefront/*` | INVALID | same bug; superseded by `results-fixed/` |
| attempts 2–3 of every invalidated trial | INVALID | driven by a false build error; regenerated in `results-fixed/` |
| five `passed` trials whose build is the starter page | FAIL (template default) | deepseek p3 t1,t2; llama3.1 p2 t3; qwen2.5 p2 t1,t2 — `App.jsx` identical to the scaffold; re-run in `results-gated/` |
| `judge/` (top level) | SUPERSEDED | early calibration scaffolding, replaced by `evaluation/` |
| `tests/` (top level) | SUPERSEDED | replaced by the frozen `evaluation/tests/` |
