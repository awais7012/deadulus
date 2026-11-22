# PRE-REGISTRATION — Gate D.1b: constrained composition, interface fixed

**Experiment ID: `gate-d1b`.** Frozen before implementation. Base commit `be6245e` (Gate D.1).
Gate D (`ff20b3f`) and Gate D.1 (`be6245e`) results, source, scores, evidence and commits are
preserved unchanged. Because the generation interface changed, `gate-d1b` is **never pooled** with
`gate-d1`; the two are compared descriptively only.

## Objective

Same as D.1 — does constrained TSX composition let Qwen 2.5-coder 7B use our verified components to
build a working MySQL-backed restaurant page — with the two interface defects diagnosed in D.1 fixed.

## The only two changes vs D.1

**Fix A — remove the misleading marker.** D.1's contract said "where the QWEN_BODY markers are",
which made the model emit a literal `<QWEN_BODY>` element. The marker is removed entirely and the
assembled file contains **no marker** — the body is inserted directly between `<main …>` and
`</main>`. No new placeholder tag is introduced.

**Fix B — exact prop contracts from the TypeScript source.** D.1 named the primitives but not their
props, so the model guessed Material-UI idioms. The contract now states the exact supported props and
explicitly lists unsupported ones.

Nothing else changes: prompt, model, parameters, arms, evaluator, allowed path and repair budget are
identical to D.1.

## Prompt (frozen; website request unchanged)

> Build a premium responsive restaurant website with a beautiful product menu, animated
> call-to-action, clean navigation, product descriptions and a working MySQL-backed catalogue API.

Controller contract (exact text, both arms; D1b-B adds the two extra block lines):

```
The controller already owns the page shell: the file has the imports and an
`export default function Generated()` that returns
`<main className="mx-auto w-full max-w-6xl px-4 py-10"> … </main>`,
and `const catalogue = useProductCatalogue();` is already declared.

Return ONLY the JSX children that belong inside the existing main element.
Do not output a main element, placeholder tags, imports, exports, Markdown fences or explanatory text.

Bindings:
- catalogue: { items: Product[]; status: "loading" | "ready" | "error"; error: string | null; reload: () => void }
- Product: { id: number; name: string; description: string; category: string; price: number; currency: string; imageUrl: string | null }
- toast(message: string): void

Exact component prop contracts — use ONLY these props; anything not listed is unsupported:
- <Button variant="default"|"destructive"|"outline"|"secondary"|"ghost"|"link" size="default"|"sm"|"lg"|"icon" onClick disabled type className>…</Button>
  (no `color`; no `variant="contained"`)
- <Badge variant="default"|"secondary"|"destructive"|"outline">…</Badge>
- <Card className> <CardHeader className> <CardTitle className> <CardDescription className> <CardContent className> <CardFooter className>
  (these are divs: only HTML div attributes; no `count`; no custom props)
- <Input type value onChange placeholder disabled className />  (an <input>; no `variant`)
- <Skeleton className="h-40 w-full" />  (a div; no `count`; no `variant`; set size with className)
- <Alert variant="default"|"destructive"> <AlertTitle>…</AlertTitle> <AlertDescription>…</AlertDescription> </Alert>  (no `severity`)
- <Link to="/path" className>…</Link>
```
D1b-B additionally:
```
- <ProductCatalogue items={catalogue.items} status={catalogue.status} error={catalogue.error}
    onAdd={(product) => …} onSelect={(product) => …} onRetry={catalogue.reload} />
  (props exactly: items, status, error, onAdd, onSelect, onRetry, emptyLabel)
- <MagneticButton onClick={…} disabled className strength maxDistance>…</MagneticButton>
```

## Wrapper (controller-owned, identical to D.1 except no marker)

Same prelude as D.1 (React Router `Link`, the frozen primitives, `useProductCatalogue`, `toast`; D1b-B
adds `ProductCatalogue` and `MagneticButton`). The body is inserted directly inside `<main>`; there is
no marker tag in the assembled file.

## Arms (frozen)

- **D1b-A** — constrained baseline (no advanced component retrieval).
- **D1b-B** — constrained source-first (`ProductCatalogue`, `MagneticButton` injected).

## Model configuration (frozen)

`qwen2.5-coder:7b` digest `dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364`;
temperature 0, seed 1, num_ctx 6144, num_predict 2048, stop `["<|im_end|>"]`.

## Allowed file path (frozen)

`src/components/generated/Generated.tsx` only. Protected primitives, APIs and backend unchanged.

## Repair (frozen)

Maximum **two** evidence-driven repairs (≤3 model calls). First-attempt compilation recorded **before**
any repair. Repeated-output detection stops the loop. No silent JSX auto-correction; no stronger-model
rewrite.

## Evaluator (frozen; identical to D.1)

`scripts/verify_generated.py` against `/generated` through Chromium → Express → MySQL: page renders ·
catalogue API used (GET /api/products 2xx) · product menu shows catalogue items · navigation present ·
call-to-action button present · product descriptions present · no horizontal overflow at 375/768/1280 ·
no uncaught browser/console errors. **Acceptance**: build passes AND renders AND catalogue API used AND
catalogue items shown AND no console errors.

## Reported separately

First-attempt build success · final build success after repairs · correct component usage · browser
rendering · functional workflows · MySQL-backed data loading · requirement coverage · visual quality ·
Qwen-authored source contribution · model calls and tokens. **No claim of a working website unless the
generated TSX compiles and the browser executes it.**

## Success criteria

Primary: at least one arm produces a **buildable, browser-rendered** page whose `/generated` body is
Qwen-authored. If both fail, the negative result stands and the prompt/criteria are not changed and
re-run under `gate-d1b`.

## Non-goals

No registry expansion, no new agents, no database migration, no knowledge-graph rewrite, no change to
frozen UI primitives, APIs, application requirements or backend.
