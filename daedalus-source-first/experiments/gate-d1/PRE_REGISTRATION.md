# PRE-REGISTRATION — Gate D.1: constrained TSX composition

**Experiment ID: `gate-d1`.** Frozen before any implementation or run. Base commit `ff20b3f`
(Gate D). Gate D results and commits `0d43dce` / `ff20b3f` are preserved unchanged and **not**
rescored; the generation interface has changed, so Gate D and D.1 are never pooled.

## Objective

Determine whether removing import/syntax freedom — the two causes diagnosed in Gate D — lets
Qwen 2.5-coder 7B author **usable TSX** that composes our verified components and renders a
working, MySQL-backed restaurant page.

## Intervention (the single changed variable)

The controller deterministically owns **file path, imports, module resolution, export signature,
page routing and protected code**. Qwen authors **only the JSX body** of one page, referencing
declared bindings. This is genuine model-authored TSX composition; deterministic import assembly is
declared shared scaffolding. No trusted page is substituted if the model output is invalid.

## Arms (frozen)

Both arms share the identical wrapper, body contract, prompt, model, budget and evaluator. The only
difference is whether the verified component retrieval is enabled.

- **D1-A — constrained baseline:** shared prelude only (frozen primitives + typed data hook).
- **D1-B — constrained source-first:** shared prelude **plus** `ProductCatalogue` and
  `MagneticButton` imports (retrieved from the registry).

### Shared prelude (controller-owned, identical in both arms)

```tsx
import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useProductCatalogue } from "@/lib/blocks/hooks";
import { toast } from "sonner";

export default function Generated() {
  const catalogue = useProductCatalogue();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      {/* QWEN_BODY_START */}
      {/* QWEN_BODY_END */}
    </main>
  );
}
```

### D1-B additional imports (controller-owned)

```tsx
import { ProductCatalogue } from "@/components/blocks/product-catalogue";
import { MagneticButton } from "@/components/blocks/magnetic-button";
```

The controller assembles `prelude + QWEN_BODY + close`. Qwen never writes imports, the export or the
`<main>` element.

## Prompt (frozen)

User request (identical to Gate D):

> Build a premium responsive restaurant website with a beautiful product menu, animated
> call-to-action, clean navigation, product descriptions and a working MySQL-backed catalogue API.

Controller-added body contract (identical in both arms except the two extra D1-B bindings):

```
Write ONLY the JSX body that goes where the QWEN_BODY markers are.
Do not write imports, an export, or a function declaration.

Available bindings:
- `catalogue`: { items: Product[]; status: "loading" | "ready" | "error"; error: string | null; reload: () => void }
- Product: { id: number; name: string; description: string; category: string; price: number; currency: string; imageUrl: string | null }
- `toast(message: string)`
- Link, Button, Badge, Input, Skeleton, Alert/AlertTitle/AlertDescription, Card/CardHeader/CardTitle/CardContent/CardFooter
- (D1-B only) `<ProductCatalogue items status error onAdd onRetry />`, `<MagneticButton onClick>...</MagneticButton>`
Return the body inside a single ```tsx code fence.
```

ChatML envelope (raw), as in Gate D.

## Model configuration (frozen)

`qwen2.5-coder:7b` digest `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`;
temperature 0, seed 1, num_ctx 6144, **num_predict 2048**, stop `["<|im_end|>"]`.

## Validation before building

1. Body extracted; reject if it contains `import`, `export`, or `function Generated`.
2. Assembled file parsed with the TypeScript compiler (syntax diagnostics) and type-checked
   (`tsc --noEmit`); unknown symbols / missing imports are rejected.
3. `check_imports.mjs` confirms every `@/` import resolves; protected files must be unchanged.

Syntax success is a **diagnostic**, never evidence of a working application.

## Repair budget (frozen)

Maximum **two** evidence-driven repairs (≤3 model calls total). First-attempt result is recorded
**before** any repair. Repeated-output detection stops the loop; rollback keeps the earliest output.
No silent auto-correction of Qwen's JSX and no rewriting its body with a stronger model.

## Evaluator (frozen; identical across arms)

`scripts/verify_generated.py` against `/generated` through Chromium → Express → MySQL:

- page renders content
- catalogue API used (GET /api/products 2xx)
- product menu shows catalogue items (names loaded from MySQL)
- navigation present (2+ links)
- call-to-action button present
- product descriptions present
- no horizontal overflow at 375 / 768 / 1280
- no uncaught browser/console errors

**Acceptance (both must hold):** the project builds AND the page renders AND the catalogue API is used
AND catalogue items are shown AND there are no console errors. Coverage (passed/total) is reported
separately.

## Metrics (reported separately)

Build success · functional success · visual/responsive quality · user-requirement coverage · model
calls · output tokens · wall time · repairs used. **First-attempt and post-repair results are
separate columns.** Requirement coverage was unmeasurable in Gate D (no page built); it is measurable
here only if a page builds.

## Success criteria

Primary: **at least one arm produces a buildable, browser-rendered page whose `/generated` body is
Qwen-authored** (not the inert default). Secondary: which requirements pass, coverage, cost, repairs.

## Decision rule

If both arms fail, this is reported as a **negative result** under `gate-d1`; the prompts and
criteria are **not** altered and re-run under the same ID.

## Non-goals / scope restriction

No registry expansion, no new agents, no database migration, no knowledge-graph rewrite. Gate D
artifacts and all historical D3–D6 results remain untouched.
