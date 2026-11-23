# Tailark landing page — running source baseline (Command Code port, NOT Qwen)

Project: `generated-projects/ai-landing/` (isolated copy of the React 19 / Vite / Tailwind v4 / shadcn
foundation; gitignored, preserved on disk).
Source: `tailark` @ `8139698115c1…`, entry `registry/bases/base/dusk/pages/landing/one/landing-page.tsx`,
copied byte-exact into `src/corpus/tailark/` together with its resolved dependency closure.

## Launch

```bash
cd generated-projects/ai-landing
npm run dev            # dev server on :4320  ->  http://127.0.0.1:4320/ai-landing
# or: ./node_modules/.bin/vite build && ./node_modules/.bin/vite preview --host 127.0.0.1 --port 4510
```

## Verified state

| check | result |
| --- | --- |
| `tsc --noEmit` | **0 errors** |
| `vite build` | succeeds (~2 s, only chunk-size/dynamic-import warnings) |
| sections rendered | **9 `<section>`** covering all eight Tailark sections |
| landmarks | 2 × `h1` (hero, pricing), 5 × `h2` (three feature blocks, testimonials, CTA), 1 `header`, 1 `footer` |
| media | 1/1 images load (`/mail2.png`); 4 public assets copied from the clone (`mail2.png`, `payments.png`, `mail-back.png`, `mail-upper.png`) |
| responsive | no horizontal overflow at 375 / 768 / 1280; page height 6 935 px at 1280 |
| console | 2 residual 404s for a non-page resource (fonts/asset referenced by the source CSS) |

Screenshots: `evidence/tailark-baseline/baseline-{375,768,1280}.png`; section map `sections.json`.

## Porting fixes that were necessary (all in the project copy; corpus untouched)

1. **Vite alias order** — my first patch inserted a second `alias:` key inside `resolve`, so the
   foundation's generic `@ → ./src` won and Tailark's `@/registry/...` resolved to `src/registry/...`
   (`UNLOADABLE_DEPENDENCY`). Replaced with a single ordered array: `@/registry` (regex) first, then the
   `next/*` shims, then `@/`.
2. **Closure completion** — 29+30 modules were missing (blocks' own `ui/*` primitives, `core/ui/svgs/*`);
   copied by iterating real `tsc` "Cannot find module" errors with tsconfig `paths` fixed to
   `@/registry/* → src/corpus/tailark/registry/*` (the earlier exact key had no wildcard, so nothing matched).
3. **React 19 generics** — 13 SVG files used bare `SVGProps`; project copies now use `SVGProps<SVGSVGElement>`.
4. **`testimonials/two.tsx`** — the record typed `Logo: ComponentType` and the call site passes
   `className`; typed as `ComponentType<{ className?: string }>` (no `any`, no `@ts-ignore`).
5. **Copy-boundary adapters** — `src/shims/next-image.tsx` (fill → absolute inset + object-fit,
   dimensions, `sizes`, `priority` → eager, `alt`) and `src/shims/next-link.tsx` (react-router `Link`
   internally, `<a>` for external/`#`).
6. **Missing media** — four public assets referenced by the composition existed in the clone under
   `public/` and were copied into the project; no placeholder substitution was used.

## Not done

Qwen adaptation (step 5), the generated-vs-baseline comparison, and the separate visual verdict were not
executed. This baseline is Command Code engineering and is explicitly **not** model-generated output.
