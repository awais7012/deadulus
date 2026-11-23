# Tailark landing page → port manifest (real, from the source graph)

The retrieved complete composition is **27 files** and needs only **two framework shims**. This is the
whole adaptation cost — it is engineering work by Command Code, not Qwen.

Source: `tailark` @ `8139698115c1…`, entry
`registry/bases/base/dusk/pages/landing/one/landing-page.tsx`, alias config `baseUrl: "./"`,
`paths: {"@/*": ["./*"]}` (so `@/registry/...` → repo root).

## Sections (all 8 resolved from real files)

| section | files | entry | shims needed | local imports |
| --- | --- | --- | --- | --- |
| hero-section/one | 2 | `hero-section.tsx` (+`header.tsx`) | `next/image`, `next/link` | own `ui/button`, `registry/core/ui/svgs/*` |
| features/one | 7 | `features/one.tsx` | `next/image` | own `ui/*` |
| features/two | 7 | `features/two.tsx` | `next/image` | own `ui/*` |
| stats/one | 2 | `stats/one.tsx` | — | own `ui/*` |
| pricing/one | 2 | `pricing/one.tsx` | `next/link` | own `ui/*` |
| testimonials/one | 2 | `testimonials/one.tsx` | — | own `ui/*` |
| call-to-action/one | 2 | `call-to-action/one.tsx` | `next/link` | own `ui/*` |
| footer/one | 2 | `footer/one.tsx` | `next/link` | own `ui/*` |

Exact paths, per-file SHA-256 prefixes, per-section shim lists and local-import lists:
`evidence/corpus/closures/tailark-port-manifest.json`.

## Adaptation required

1. **`next/image` → a shim component** that preserves `src`, `width`, `height`, `fill` (absolute inset
   with `object-fit` from `className`), `sizes`, `priority`→`loading="eager"`, and `alt` — not a bare
   `<img>`, and not a `tsc`-silencing `any`.
2. **`next/link` → the foundation's router `Link`** (react-router is already installed) or an `<a>` when
   the target is external; keep `href`, `className`, `prefetch` dropped.
3. **Tailwind v4 theme + fonts**: tailark ships its own `globals.css`, `components.json` and font wiring
   (next/font). Map its CSS variables onto the foundation token layer; keep the section spacing/typography.
4. **Deps to install in the isolated project** (16): `motion`, `@radix-ui/react-{accordion,avatar,hover-card,label,select,separator,slot,toggle,toggle-group}`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `dotted-map`, `@base-ui/react`.
5. **Registry-manifest check**: `components.json` / `registry.json` in the clone declare the installable
   item graph; use it to confirm each block's own `registryDependencies` rather than guessing.

No server-only API is required by these 8 sections: the only Next interfaces are `image`, `link`, and
(next/font through the app shell, which the Vite foundation replaces with its own font stack).
`next-themes` is a dependency of other tailark blocks, not of this page.

## Resolver status

Fixed this pass: an alias specifier that fails to resolve is now reported as *unresolved* instead of
being counted as an npm package (this is what surfaced the true structure). Still open: for this entry my
plumbing reports the eight `@/registry/...` specifiers as unresolved even though the files exist and the
`paths` mapping is correct — the remaining bug is in the nearest-tsconfig/alias wiring, and the manifest
above was therefore built by resolving the same specifiers directly. Fixing it is required before the
resolver can be trusted to emit closures unattended.

## Not delivered

The isolated project, the port, the baseline screenshots, the Qwen customization run and the browser
verification (375/768/1280) are **not** done. No website was generated in this pass and none is claimed.
