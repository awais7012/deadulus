# Gate D.1 — constrained TSX composition (report)

**Result: NEGATIVE on the frozen success criterion — 0/2 arms accepted (neither built).**
The failure is preserved and diagnosed; the prompt and criteria were **not** altered and the
experiment was **not** re-run under `gate-d1`.

- Pre-registration (frozen): `experiments/gate-d1/PRE_REGISTRATION.md`, sha256
  `8ee31374297a8d8e9dd529770830b62643b18649657c53706484f1063908aee0`
- Base commit: `ff20b3f` (Gate D). Gate D artifacts untouched; `0d43dce` / `ff20b3f` not rescored.
- Model: `qwen2.5-coder:7b`, digest `dae161e2…`; temp 0, seed 1, num_ctx 6144, num_predict 2048.

## What changed vs Gate D (the intervention)

The controller now owns imports, module resolution, file path, export signature and routing. Qwen
authors **only the JSX body** of one page, referencing declared bindings; the controller assembles
`prelude + body + close`. A validated, typed catalogue contract (`@/lib/contracts/products`) replaced
the `unknown`-returning client. Validation uses `tsc` (parser + compiler) before any bundle build.

## Results

| Arm | Model calls | First-attempt build | Final | Blocking errors |
|---|---|---|---|---|
| D1-A (baseline) | 2 | failed (**type**, not syntax) | failed — repair byte-identical, stopped | `<QWEN_BODY>` element; MUI props (`variant="rectangular"`, `severity="error"`, `variant="contained"`), `CardSubtitle` |
| D1-B (source-first) | 2 | failed (**type**, not syntax) | failed — repair byte-identical, stopped | `<QWEN_BODY>` element; `Skeleton count={4}`; `Alert severity="error"` |

Both arms: 1 repair attempt each, output ~337–443 tokens per call; no browser/DB stage ran (no build).

## Diagnosis

1. **Syntax failure eliminated.** Gate D's `TS1xxx` malformed-JSX errors are gone — both bodies are
   syntactically valid JSX. All remaining errors are `TS2xxx` type errors. The scope reduction worked.
2. **Contract-marker artifact.** Both arms wrapped their output in a literal `<QWEN_BODY>` element,
   because the contract said "write only the JSX body that goes where the **QWEN_BODY** markers are".
   The model interpreted "QWEN_BODY" as a tag name. This is a defect in the harness contract wording,
   not the model's composition.
3. **Unlisted primitive props.** The contract named the permitted primitives but not their **prop
   signatures**, so the model guessed Material-UI idioms (`Skeleton variant="rectangular"`,
   `Alert severity="error"`, `Button variant="contained"`, `CardSubtitle`).
4. **D1-B composed the verified components correctly.** It used
   `<ProductCatalogue items status error onAdd onRetry />` and `<MagneticButton onClick>` with the
   exact props listed in the contract, and handled `loading` / `error` / `ready` states. Its blocks
   usage was correct; it failed only on the marker artifact and two primitive props.

## What the evidence suggests

The constrained interface **did** achieve the research goal at the composition level: the 7B used our
existing verified components with correct contracts (D1-B). The remaining blockers are
**contract-interface defects** (marker wording; primitive props not given), not a demonstration that
the model cannot compose. Because the frozen criterion (a buildable, rendered page) was **not** met,
this is reported as a negative result — not as a success.

## Measurement validity / limits

- Build success is the headline (**0/2**). Requirement coverage, visual quality and MySQL persistence
  are **unmeasurable** (no build) — reported as not-recorded, never as zero-scored features.
- Two runs per arm with identical repair output; the repair loop's repeated-output detector fired
  correctly both times.
- Sample size is one prompt, one model, one seed.

## Provenance

- Model-authored: the `/generated` **body** only (preserved per attempt in `evidence/gate-d1/**/attempt-*/body.txt`).
- Shared scaffolding (declared): prelude imports, wrapper, export, route.
- Deterministic: assembly + the validated API contract.
- Coding-agent intervention: **none** — no hand-authored page and no stronger-model rewrite.

## Rule compliance

The frozen prompt and evaluator were not changed and `gate-d1` was not re-run. Per §7, a fix is a
**new** experiment, not a re-run.

## Proposed follow-up (new pre-registration, not run)

`gate-d1b`, same prompt/model/budget/evaluator, with two interface fixes:
1. Remove the "QWEN_BODY" wording — instruct: "Output the JSX that belongs directly inside `<main>`."
   Do not emit a `<QWEN_BODY>` element.
2. List the **exact prop signatures** of every permitted primitive (Button variants/sizes, Alert
   `variant="destructive"`, Skeleton `className`, Card parts) — the same treatment the blocks already
   received.

## Evidence

```
experiments/gate-d1/PRE_REGISTRATION.md (+ .sha256), DIAGNOSIS.md
evidence/gate-d1/report.json
evidence/gate-d1/d1-a/{summary.json,install.log,attempt-0{1,2}/{prompt.txt,response.json,body.txt,assembled.tsx,tsc.log}}
evidence/gate-d1/d1-b/{summary.json,install.log,attempt-0{1,2}/{prompt.txt,response.json,body.txt,assembled.tsx,tsc.log}}
```

Full buildable projects live under `generated-projects/` (git-ignored).
