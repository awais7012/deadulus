# Ollama capabilities probe -- 2026-11-08

- ollama /api/version: 0.40.15
- pinned version: 0.40.15
- using model: qwen2.5-coder:7b

## (a) `format` accepts a JSON schema?
- supported: **True**
- raw content: `'{"ok": true, "n": 3}'`
- done_reason: stop

(informational; native tool calling is NOT used by this build)

## (b) `ollama show` capabilities per model (informational)
- qwen2.5-coder:7b: ['Model', '    architecture        qwen2     ', '    parameters          7.6B      ', '    context length      32768     ', '    embedding length    3584      ', '    quantization        Q4_K_M    ', '', '  Capabilities', '    completion    ', '    tools         ', '    insert        ', '']
- qwen3:8b: ['Model', '    architecture        qwen3     ', '    parameters          8.2B      ', '    context length      40960     ', '    embedding length    4096      ', '    quantization        Q4_K_M    ', '', '  Capabilities', '    completion    ', '    tools         ', '    thinking      ', '']
- llama3.1:8b: ['Model', '    architecture        llama     ', '    parameters          8.0B      ', '    context length      131072    ', '    embedding length    4096      ', '    quantization        Q4_K_M    ', '', '  Capabilities', '    completion    ', '    tools         ', '', '  Parameters']
- deepseek-coder:6.7b: ['Model', '    architecture        llama    ', '    parameters          7B       ', '    context length      16384    ', '    embedding length    4096     ', '    quantization        Q4_0     ', '', '  Capabilities', '    completion    ', '', '  System', '    You are an AI programming assistant, utilizing the Deepseek Coder model, developed by Deepseek          ']
