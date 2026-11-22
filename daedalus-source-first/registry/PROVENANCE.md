# Component provenance

Original sources are preserved byte-for-byte under `registry/incoming/<id>/source/`. Canonical,
verified adaptations live in `foundation/web/src/components/blocks/`. Hashes are computed from disk
by `foundation/api/scripts/registry.mjs seed` and stored in `daedalus_registry.component_files`.

| Component | Category | Original source (sha256) | Canonical (sha256) | Key adaptations |
|---|---|---|---|---|
| `block.magnetic-button` | animation | `cozy-coffee-corner …/magnetic-button.tsx` `83182c81…` | `blocks/magnetic-button.tsx` `afff71f6…` | `motion/react` → `framer-motion`; typed props interface; **magnetic transform disabled under `prefers-reduced-motion`**; focus ring retained |
| `block.chat-thread` | interaction | `bard-s-forge …/{ChatMessage,TypingIndicator}.tsx` `227dc10d…` `a448db79…` | `blocks/chat-thread.tsx` `2ae7590f…` | merged into one module; frozen `Button`/`Input` reused; typed `ChatThread` with `onSend`; `role="status"` on the typing indicator |
| `block.product-catalogue` | data-driven catalogue | `ai-project-db78324f …/{ProductGrid,ProductCard}.tsx` `0800a3d7…` `00418390…` | `blocks/product-catalogue.tsx` `1b8dc645…` | removed the hardcoded `fetch('/api/products')` (moved to an adapter); props-driven (`items/status/onRetry/onAdd/onSelect`); hardcoded `white`/`gray-*` → semantic tokens; frozen `Card`/`Badge`/`Button`/`Skeleton`/`Alert`; letter fallback for a missing image |
| `block.analytics-metrics` | data-visualisation | — (no suitable source was supplied) | `blocks/analytics-metrics.tsx` `ce43244a…` | **Daedalus-authored** on the frozen shadcn `chart` primitive + recharts; substitutes the missing "Analytics Bento"/"Glassy Dashboard" |

## Missing sources (reported, not invented)

The five components named in the Gate C brief have **no source anywhere in the workspace**:

- **Sushi Conveyor Menu** — not present (the pack zip contains documentation only).
- **Analytics Bento** — not present.
- **Glassy Dashboard** — not present.
- **Web Shot Button** — not present (the `MagneticButton` is used as the animated-button example).
- **Message Scroller** — not present (the `ChatMessage` + `TypingIndicator` components are used instead).

Per §3, gate C continued with the available user-supplied examples: the animation, interaction and
data-driven catalogue blocks above are genuinely adapted from supplied source; the data-visualisation
block is authored (and labelled as such, not claimed as an imported component).

## Licence / attribution

Sources were supplied by the workspace owner for research use. The canonical blocks reuse only
MIT-family packages already pinned in `foundation/web/package.json` (framer-motion, lucide-react,
recharts, shadcn/Radix). Package licences are recorded in the committed lockfile.
