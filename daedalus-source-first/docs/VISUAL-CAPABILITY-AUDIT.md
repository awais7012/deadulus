# Visual-capability audit (pre-M3, read-only)

Why two full website milestones produced functionally complete but visually unfinished pages: the
registry contains **atoms and widgets, and not one complete page section**. Nothing below was changed
to produce this audit.

## 1. What the registry actually contains

| entry | kind | what it is | what it is not |
|---|---|---|---|
| 55 `components/ui/**` primitives | atom | shadcn/Radix building blocks (button, card, dialog, …) | no page structure, no layout, no composition |
| `block.magnetic-button` | atom/widget | one animated button | not a CTA *section* (no copy, no imagery, no spacing) |
| `block.send-button` | atom/widget | one animated submit button | — |
| `block.web-shot-button` | atom/widget | one glass CTA with pointer threads | — |
| `block.product-catalogue` | widget | grid of product cards + add/select | no heading, no editorial framing, not a section |
| `block.analytics-metrics` | widget | metric tiles + chart series | — |
| `block.chat-thread` | widget | message thread | not restaurant-relevant |
| `block.product-detail` | widget | modal dialog for one item | not a section |
| `block.sushi-conveyor` | widget | interactive belt menu (stage + plate dialog) | wide-layout legend floats free; no section framing |
| `block.dish-orbit-carousel` | widget (full-viewport) | scroll-pinned dish showcase | single-purpose, pins the *document* scroll, no slots |

**Complete page sections in the registry: 0.** Every entry is a component that must be *placed*; in
M1/M2 the model had to invent the surrounding page structure — which is exactly where every visual
failure occurred (no desktop nav row, flush content, orphaned legend, dead whitespace).

## 2. Capability matrix (the eight areas requested)

| capability | status | evidence |
|---|---|---|
| Full hero compositions | **missing** | no hero section exists; M1/M2 heroes were 100% model-authored and scored 2/5 |
| Complete responsive navigation | **missing** | no nav section; `App.tsx` has a dev nav only; M2-A shipped 0 desktop links |
| Editorial content sections | **missing** | no section with eyebrow/heading/lede/media slots |
| Image-gallery sections | **partial** | `dish-orbit-carousel` is a one-purpose plate gallery; no general gallery (grid/masonry + lightbox) |
| Professional footers | **missing** | no footer section; M1/M2 footers were model-authored one-liners |
| Section spacing & transitions | **missing** | `container-shell` (M2 Fix 1) is the only layout utility; no section rhythm, no dividers/transition primitives |
| Theme & typography coordination | **partial** | colour/radius/chart tokens exist; **no typographic scale** (fonts, sizes, leading, tracking tokens) — headings/body sizes were ad-hoc model choices |
| Image asset & art-direction integration | **partial** | `public/media/*` + provenance + local-only rule exist (M2 Fix 4); but only abstract SVG art, and no art-direction wrappers (overlay, duotone, aspect/figure, focal-point) |

## 3. Missing capabilities, concretely

To assemble a coherent premium restaurant page the controller needs reusable **sections**, each a
complete, responsive, slot-driven composition:

1. **Navigation section** — brand slot, link list, desktop row, mobile panel/drawer, sticky/scroll
   behaviour, optional CTA slot.
2. **Hero section** — variants (image band, split, editorial), slots for eyebrow/headline/lede, CTA
   slot, media slot with overlay/aspect control, and a guaranteed-contrast CTA surface.
3. **Editorial band** — eyebrow/heading/body + media slot, two- and three-column variants.
4. **Menu/showcase section** — section framing around a widget slot (heading, legend placement,
   grid/stage layout) so the conveyor's legend is contained rather than orphaned.
5. **Gallery section** — responsive grid + lightbox, image slots with focal point and captions.
6. **CTA / reservation band** — headline + button slot on a token surface.
7. **Footer section** — columns (identity, links, hours, contact, legal), social slot.
8. **Layout layer** — section rhythm tokens (vertical scale), divider/transition utilities, and a
   **typographic scale** in the token layer (family, size, leading, tracking) so headings and body
   text are consistent without the model guessing.

## 4. Consequence for the architecture

The controller already owns imports, components, typed bindings, data and evaluation. What it does
**not** own is *layout*: with no sections, layout falls to a 7B model, and layout is precisely what
it cannot produce. The fix is not a better prompt — it is to make sections first-class registry
artifacts (Phase 3), so the model's remaining job is the small one it demonstrably does well:
choosing content, filling typed slots, and wiring provided events.
