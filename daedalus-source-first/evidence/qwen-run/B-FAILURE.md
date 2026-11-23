# Deliverable B — model run succeeded, render FAILED (exact blocker)

## What the model did (real execution)

- Model: **`qwen2.5-coder:7b`** via Ollama `POST /api/generate` (temperature 0, seed 1, num_ctx 6144).
- Duration **27.1 s**, **133 output tokens**, `done_reason: stop`.
- Input: `evidence/qwen-run/prompt.txt` — the Astra Studio request, the retrieved Tailark composition's
  **exact current literals** (16 verified edit targets across hero, banner, nav, CTA, stats), the file
  allowlist, and layout-preservation / anti-fabrication constraints.
- Output: one compact JSON object (`evidence/qwen-run/response.json`).

## Validated edit plan applied to the isolated copy

`evidence/qwen-run/edit-plan-applied.json` — **17 replacements across 10 project-copy files**:

| field | file | from → to |
| --- | --- | --- |
| brand / hero h1 | `blocks/hero-section/one/hero-section.tsx` | “Customer universe, beautifully connected” → **“Astra Studio”** |
| hero sub | `blocks/hero-section/one/hero-section.tsx` | “Every account, signal, …” → **“Develop AI with ease in a unified workspace.”** |
| banner | `blocks/hero-section/one/hero-section.tsx` | “Introducing the living customer graph” → **“Effortless AI development”** |
| CTA label | `blocks/call-to-action/{one,two}.tsx` | “Get Started” → **“Try for Free”** |
| stats 1 / 2 | `blocks/stats/one.tsx` | “21k” → **“30+ languages”**, “22m” → **“100+ workflows”** |
| nav labels | header/footer/pricing copies | unchanged (model kept them) |

Validation outcomes: **1 value rejected** — `stats_3: "24/7 support"` (a support promise the brief forbids);
**2 literals skipped** as ambiguous in their file (`Pricing` ×2 in `landing-page.tsx`, `Get Started` ×3 in
`pricing/two.tsx`). No `any`, no `ts-ignore`; the corpus and the baseline were not modified.

## The blocker

- `tsc --noEmit` in `generated-projects/ai-landing-qwen`: **0 errors**.
- `vite build`: **succeeds** (2–3 s).
- Runtime: **blank page**. `#root` stays empty and Chromium reports
  `pageerror: Cannot read properties of null (reading 'useState')` — both before and after a client-side
  route change, and with **no failed network requests** (all assets 200).
- The **identical harness on the baseline A renders** 9 sections, so this is specific to the B project copy,
  not to the model's output or the harness.
- Evidence gathered: `node_modules/react` is complete and byte-identical to A's (17 `cjs` files), no
  duplicate second React, `npm install` reports “up to date”, and `npm ci` was not needed per that probe.
  The failure is therefore inside the B project copy's dependency/resolution state (the tree was created
  with `cp -Rc`, an APFS clone), **not** in the six text edits, which `tsc` and the bundler both accept.

## Bounded repair attempts (1 permitted + 1 diagnostic)

1. `npm install` in the B copy (no change).
2. Diagnostic probe of the React package tree + a full rebuild (no change).

## Status

The experiment **did not produce a rendered Qwen-customized website**. It produced: a real model call, a
validated model-authored edit plan, a compiling project, and a precise runtime blocker. Model-authored
customization is therefore **bounded content substitution**, not autonomous visual design — and it is
**not** demonstrated end-to-end until B renders.
