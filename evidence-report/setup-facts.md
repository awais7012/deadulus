# Setup facts

## Hardware and runtime

- Machine: 16 GB RAM, macOS (arm64), Apple GPU via Ollama.
- Node v24.14.1, npm 11.11.0.
- Python: venv Python 3.11.15, system Python 3.14.4.
- Ollama server version: {"version":"0.40.8"} (the CLI self-reports ollama version is 0.40.8
Warning: client version is 0.21.1).

## Local models

| name | digest | size |
|---|---|---|
| llama3.1:8b | `46e0c10c039e` | 4.9 GB |
| qwen3:8b | `500a1f067a9f` | 5.2 GB |
| qwen2.5-coder:7b | `dae161e27b0e` | 4.7 GB |
| deepseek-coder:6.7b | `ce298d984115` | 3.8 GB |

Quantisation is not in the manifest; `qwen2.5-coder:7b`, `qwen3:8b` and `llama3.1:8b` are Q4_K_M and `deepseek-coder:6.7b` is Q4_0 (as reported by `ollama ps` during the pre-flight).

## Profiles (identical for every model within a stage)

| profile | temperature | num_ctx | num_predict | seed | used by |
|---|---|---|---|---|---|
| p1 | 0.2 | 8192 | 4096 | trial number | P1 and the qwen3-nothink P1 runs |
| react | 0.2 | 12288 | 8192 | trial number | React prompts |

## Paid models

- OpenRouter model IDs actually returned: anthropic/claude-opus-5.5, openai/gpt-6-luna.
- Sent parameters (both paid runners): temperature 0.2, max_tokens 8192 for the matched condition and 32768 for the supplementary row, seed = trial number, no system prompt, one HumanMessage. The API did not echo the seed and returned no `system_fingerprint`, so seed honouring is **unknown**.
- Opus runs additionally record `thinking_flag` in their metas.

## Scaffold

- `npm create vite@latest -- --template react`, kept as clean source (no node_modules).
- Versions at scaffold time: Vite 8.3.x, React 19.3.x; builds run on Node 24 / npm 11.

## Extractor rules

- React: each fenced block is a file; the path comes from a `// filepath:`-style comment on the block's FIRST line or on the line immediately BEFORE the fence; markdown decoration (`**`, `###`, backticks) is stripped; a trailing `(comment)` is stripped. The first line is removed only when the label was INSIDE the block. An unterminated fence is read to EOF and flagged TRUNCATED.
- Vanilla: the HTML block becomes `index.html`, written verbatim.

## Gate rules (TEMPLATE_DEFAULT)

- Fails an artifact when (a) `src/App.jsx` is byte-identical to the pristine template, or (b) model-written sources exist and none is reachable from `src/main.jsx` via relative imports.

## Test suites

- Frozen v1 `evaluation/tests/` + manifest: 0 files.
- Frozen v2 `evaluation/v2/` + manifest: 0 files.
- Hashes are in `run-manifest.json` under `sha256.frozen_tests`.
