# Gate D — precise diagnosis (evidence, no assumptions)

Source: `evidence/gate-d/**` (gate D run, commit `0d43dce`). All original responses preserved.

## Finish reason and token usage

| arm | attempt | done | done_reason | output tokens | chars | fence closed |
|---|---|---|---|---|---|---|
| source-first | 01 | true | stop | 902 | 3766 | yes |
| source-first | 02 | true | stop | 904 | 3771 | yes |
| source-first | 03 | true | stop | 904 | 3771 | yes |
| baseline | 01 | true | stop | 967 | 4283 | yes |
| baseline | 02 | true | stop | 974 | 4312 | yes |
| baseline | 03 | true | stop | 976 | 4316 | yes |

**Truncation and budget exhaustion are ruled out:** every generation ended with the end-of-turn
token (`done_reason=stop`) and a closed code fence, at ~900–976 tokens against a 4096 budget. The
responses are complete; they are simply malformed or type-incorrect.

## Source of malformed JSX (source-first)

tsc diagnostics are pure **syntax** errors, not type errors:

```
TS17008 JSX element 'main' has no corresponding closing tag
TS17002 Expected corresponding JSX closing tag for 'motion.div' / 'div'
TS1382 Unexpected token. Did you mean `{'>'}` or `&gt;`?
TS1003 Identifier expected.
TS1109 Expression expected.
```

The model mis-nested JSX at depth (a ~4 KB page with ~8 nested elements). This is a model
syntax/phrasing failure at the task's scope, not truncation.

## Hallucinated imports (classified separately)

The source-first prompt supplied exact specifiers, yet the model wrote:

```
import { block } from '@/components/ui'                 // index module does not exist
import { block as blocks } from '@/components/blocks'    // index module does not exist
import { toCatalogue, toMetrics } from '@/lib/adapters'  // real path @/lib/blocks/adapters
```

and used `lucide-react` as `<LucideIcon name="Menu" />` (invalid API). Classification: **invented
module boundaries and an invalid third-party API**, independent of the JSX-syntax errors.

## Baseline

Imports of the frozen primitives were correct (`@/components/ui/card`, `button`, `input`, `badge`,
`table`, `alert`, `skeleton`). The page structure was plausible. Failures were one **type** error per
attempt, different each time (`TS2304 Cannot find name 'api'` → `TS2613 no default export` →
`TS18046 'response' is of type 'unknown'`). Repair oscillated instead of converging.

## Conclusions (evidence-based)

1. **Cause:** model-authored syntax errors at page scale + invented import paths — **not** truncation,
   not budget, not bad context (context was correct and the prompt supplied the exact specifiers).
2. **Scope dominates:** a single ~4 KB file with deep JSX and free choice of imports is too much for
   the 7B in one shot.
3. **Retrieval did not help** and plausibly hurt by enlarging the import surface to invent.

## Implication for D.1

Remove the two failure modes by construction: the **controller owns imports, paths, symbols and the
export**; Qwen authors **only a bounded JSX body** referencing declared bindings. A TS parser then
rejects syntax errors and the compiler rejects unknown symbols before any build.
