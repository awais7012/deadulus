# Gate D — first Qwen TSX composition experiment

**Result: NEGATIVE. Neither arm produced a buildable page in 3 attempts (0/2 builds).**
The failure is preserved and diagnosed below; nothing was hand-authored to mask it.

## Setup (frozen)

- Commit: `0d43dce43f35d85121f8feb3b9af538f5f46ebf4`
- Model: `qwen2.5-coder:7b`, digest `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`
- Sampling: raw ChatML, temperature 0, seed 1, num_ctx 6144, num_predict 4096
- Frozen prompt:
  "Build a premium responsive restaurant website with a beautiful product menu, animated
  call-to-action, clean navigation, product descriptions and a working MySQL-backed catalogue API."
- Allowed model-authored file: `src/components/generated/Generated.tsx`
- Two arms, same prompt and tests:
  - **source-first** — injects the retrieved verified component catalogue (imports, capabilities, typed
    contracts) + the `@/lib/blocks/hooks` helpers. Retrieved: `block.magnetic-button`,
    `block.product-catalogue`, `block.analytics-metrics`.
  - **baseline** — no catalogue, no hooks; only the frozen primitives + `@/lib/api`.

## Results

| Arm | Attempts | First-attempt build | Final build | Distinctive failure |
|---|---|---|---|---|
| source-first | 3 | failed | failed | malformed JSX + hallucinated imports |
| baseline | 3 | failed | failed | one error per attempt, different each time |

`evidence/gate-d/report.json`, per-arm `summary.json`, and per-attempt
`response.json` + `Generated.tsx` + `build.log` + `prompt.txt` are preserved.

## Diagnosis — source-first

Attempts 1–2 emitted **syntactically invalid JSX** (tsc: `TS17008 JSX element 'main' has no
corresponding closing tag`, `TS1382 Unexpected token`, `TS1003 Identifier expected`,
`TS17002 Expected corresponding JSX closing tag for 'motion.div'`). It also **hallucinated module
boundaries**:

```
import { block } from '@/components/ui';          // no index module exists
import { block as blocks } from '@/components/blocks';  // no index module exists
import { toCatalogue, toMetrics } from '@/lib/adapters'; // real path is @/lib/blocks/adapters
```

and misused `lucide-react` (`LucideIcon name="Menu"`). Attempt 3 was **byte-identical** to attempt 2,
so the bounded repair stopped with `repeated identical output` (attempt 3 was not built).

**The retrieval arm produced *worse* output than baseline.** The richer import surface (three blocks,
two adapters, the hooks module) did not constrain the 7B; it gave it more paths to invent.

## Diagnosis — baseline

The baseline was **one error away** on every attempt, and the error changed each time:

```
attempt-01  TS2304 Cannot find name 'api'            (used api.products() without importing `api`)
attempt-02  TS2613 '@/lib/api' has no default export (used `import api from '@/lib/api'`)
attempt-03  TS18046 'response' is of type 'unknown'  (api.products() returns unknown; no narrowing)
```

Its imports of the frozen primitives (`@/components/ui/card`, `button`, `input`, `badge`, `table`,
`alert`, `skeleton`) were correct — the page structure was plausible, but it could not close the last
gap, and repair oscillated between different single errors instead of converging.

## Why repair did not converge

- Source-first: identical regenerations (no new information used) → stopped by repeated-patch
  detection after 2 distinct outputs.
- Baseline: the feedback loop produced *different* small mistakes each round rather than fixing the
  same one; three attempts were not enough.
- **The browser/API/DB-driven repair stage never ran**, because no attempt produced a build. Repair
  was driven by real `tsc` build errors only.

## What the evidence shows

1. Under this contract, **Qwen 7B cannot author a buildable ~4 KB TSX page** in three attempts.
2. **Injecting the verified component catalogue did not help** — and plausibly hurt: it increased the
   (hallucinated) import surface. This is consistent with the earlier Daedalus finding that more
   context/components did not improve this model.
3. The failure is the **model's**, not the harness's: `tsc` reported precise, real errors; the frozen
   primitives resolved; the scaffold built without the generated file; `api.products()` exists.

## Measurement validity / limits

- Requirement coverage, visual quality and MySQL persistence **could not be measured** — there was no
  buildable page. Per the floor-effect rule, the headline is **builds (0/2)**, not per-feature rates.
- One contributing factor (a harness property, not a prompt change): the low-level client
  `api.products()` returns `Promise<unknown>` by design (adapters narrow it). Calling it directly is a
  type error, which tripped baseline attempt-03.

## Not done (deliberately)

- No hand-authored page was substituted.
- The prompt was **not** re-tuned after seeing results.
- The historical D5.1/D5.2 and D6 results were not touched.

## Next-iteration harness improvements (not applied to this frozen run)

1. **Pre-build import validation** (`check_imports.mjs`) so hallucinated imports are reported back to
   the model before `tsc`, with the exact allowed specifiers.
2. **An explicit forbidden-import list** in the file contract ("never import an index like
   `@/components/ui` or `@/components/blocks`").
3. **Type the client return** (or point the model only at adapters/hooks) to remove the `unknown` trap.
4. **A syntax gate** that rejects unbalanced-JSX output before build and feeds the parser error back.
5. Consider a **smaller, single-file task** (one component, not a whole page) to match the 7B's
   demonstrated output size.

## Evidence

```
evidence/gate-d/report.json
evidence/gate-d/restaurant-source-first/{summary.json,install.log,attempt-0{1,2,3}/{prompt.txt,response.json,Generated.tsx,build.log}}
evidence/gate-d/restaurant-baseline/{summary.json,install.log,attempt-0{1,2,3}/{prompt.txt,response.json,Generated.tsx,build.log}}
```

Full buildable projects live under `generated-projects/` (git-ignored).
