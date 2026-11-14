# Component usage

Everything in `src/components/ui` is **protected**. Import it, compose it, pass documented props —
never rewrite it.

```jsx
import { Button, Card, ProductGrid, useCart } from '@/components/ui'
import { AppShell } from '@/components/shared/layouts.jsx'
```

## The three zones

| zone | path | who owns it |
|---|---|---|
| **protected** | `src/components/ui/**`, `src/styles/tokens.css` | the library; hash-verified by `tools/verify_protection.py` |
| **controlled** | `src/components/shared/**` | shared hooks/layouts/helpers — import freely; changes are reviewed, not generated |
| **model-owned** | `src/components/generated/**` | the application; create and edit anything here |

## Rules

1. **Import, don't copy.** If a page needs a Button, import `Button`. Copying a protected component
   into `generated/` to change it is the one thing this architecture forbids.
2. **Use documented props.** Every prop a component reads is listed in `COMPONENT-LIBRARY.md`. An
   undocumented prop is ignored, not honoured — pass it and nothing happens.
3. **Variants are the styling API.** `variant="outline"`, `size="sm"`, `tone="warning"` — not custom
   class names. Unknown values fall back to the default (the component never renders unstyled).
4. **One primary action per view.** Use `variant="primary"` for the action you want taken, and
   `secondary`/`outline`/`ghost` for everything else.
5. **Tokens, not literals.** Colours, spacing and radii come from `var(--…)`. A hard-coded hex or
   pixel value breaks every theme, including dark mode.
6. **Never fetch.** These are static applications: no network calls, no external images. Use `<Art>`
   or an emoji for imagery, and `src/data/*.js` for content.
7. **Errors are shown, never swallowed.** Wrap async work in `useAsync` (event-handler and promise
   errors are *not* caught by error boundaries) and render `ErrorState` with a friendly message plus
   an optional technical detail.
8. **Validate on submit, announce the error** — `FormField` + `validators`, so the message is bound
   with `aria-describedby` and a screen reader hears it.

## Extending the library

If a genuinely missing primitive blocks the task:

1. Compose what exists first — most requests are satisfied by `Stack`/`Grid`/`Card` plus a token.
2. If not, build it in `generated/` and import it from there. That is allowed and expected.
3. Record the requirement (component, props, why the library could not express it) so it can be
   promoted into the library deliberately — with a manifest entry, tests and documentation.

Never modify a protected file to make a page work: `tools/verify_protection.py` will fail, and the run
is invalid.

## Verified examples

Every example in `COMPONENT-LIBRARY.md` is a real usage of a documented prop set. The five reference
applications under `src/demos/` are the worked examples — a storefront, a SaaS landing page, an admin
dashboard, a task manager and an editorial portfolio — and `tools/check_demos.py` builds them and
asserts their behaviour at 375, 768 and 1280 px.
