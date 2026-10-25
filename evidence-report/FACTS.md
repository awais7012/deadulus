# FACTS — evidence summary

_Generated from the saved records; no result was re-run or altered._

## Scope
- **83 trial records** across `results/`, `results-fixed/`, `results-gated/`, `results-paid/`.
- Local models: qwen2.5-coder:7b, qwen3:8b, qwen3-8b-nothink, llama3.1:8b, deepseek-coder:6.7b.
- Paid models: `openai/gpt-6-luna`, `anthropic/claude-opus-5.5` (p3 only).

## Prompt identity
- One frozen p3 prompt in `config/prompts.json`; `p3-storefront` (local) and `p3-ecommerce-react`
  (paid) are **the same text byte-for-byte**. Same for p2. No diff exists.
- The prompt string is not duplicated into results; the sent text is the config text, and the
  config file hash recorded during the study matches the current file.

## Counts and costs
- 83 trials · 183 attempts · 183 generations.
- Tokens (where recorded): **169,410 input / 147,775 output**.
- Wall time (where recorded): **17,507 s**.
- Paid cost: **$1.109750** (`gpt-6-luna` $0.046182, `opus` $1.063568).
- Calendar span: 2026-10-22T19:07:09 → 2026-10-23T20:37:42 UTC.
- "not recorded" applies to the rebuilt/gated trials that predate token capture.

## Images
- Only **one external URL** appears anywhere: a Google Fonts stylesheet (HTTP 200), not an image.
- Product imagery is **emoji**, **inline SVG**, or **local files the model created**; the pristine
  scaffold already ships `public/favicon.svg`, `public/icons.svg`, `src/assets/{hero.png,vite.svg,react.svg}`.
- Therefore the apps render their products **without internet**; only the font falls back.

## Method facts
- Extractor: label inside the block or on the line before the fence; markdown decoration and
  trailing parenthetical stripped; first line removed only when the label was inside; unterminated
  fences read to EOF and flagged TRUNCATED.
- Gate: fails an artifact when `src/App.jsx` is byte-identical to the scaffold, or when no
  model-written file is reachable from `src/main.jsx`.
- Suites: frozen v1 (`evaluation/tests/`) and frozen v2 (`evaluation/v2/`), each with its own
  SHA-256 manifest; hashes also in `run-manifest.json`.
- Parameters: temperature 0.2 everywhere; local `num_ctx/num_predict` 8192/4096 (P1) and
  12288/8192 (React); paid `max_tokens` 8192 matched and 32768 supplementary; seed = trial number.

## What is not valid
- The React trials for llama3.1 / qwen2.5 / both qwen3 variants in `results/` are INVALID
  (extractor bug) and superseded by `results-fixed/`.
- Five template-default "passes" are shown as FAIL (template default); their gated re-runs are in
  `results-gated/`.
- The top-level `judge/` and `tests/` folders are superseded.

## Human input
- Raw notes saved verbatim in `human-notes-2026-10-25.md`.
- Explicit UI/UX numbers only in `human-scores.csv`; conflicts between the 2026-10-22 reply and
  the 2026-10-25 notes are flagged per row rather than resolved.

## Files in this folder
`prompt-identity.md`, `image-provenance.md`, `counts-and-costs.md` (+ `.json`), `setup-facts.md`,
`final-results.md`, `human-notes-2026-10-25.md`, `human-scores.csv`, `FACTS.md`.
