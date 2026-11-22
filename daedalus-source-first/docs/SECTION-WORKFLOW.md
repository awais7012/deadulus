# Section workflow — registering complete page sections from supplied designs (Phase 3)

The registry currently holds atoms and widgets (see `docs/VISUAL-CAPABILITY-AUDIT.md`). This workflow
registers **complete, multi-file page sections** adapted from designs the user supplies, so that
layout becomes a controller responsibility instead of something a 7B model improvises.

Nothing here generates a website. It prepares the pipeline that runs in small batches.

## 0. What counts as a section

A section is a complete, responsive page region that owns its layout, rhythm, theme surface and
slots — e.g. a hero, a navigation bar, an editorial band, a gallery, a menu showcase, a CTA band, a
footer. It is more than a component: it includes its own spacing, breakpoints and content slots.

Directory: `foundation/web/src/sections/<slug>/` (components + `section.json`).
Registry: `registry/sections/<slug>/<version>/` (preserved originals, adapted source, contract, docs).
Types: `foundation/web/src/sections/types.ts` (`SectionSlots`, `SectionDefinition`, `defineSection`,
`SECTION_THEME`, `SECTION_RHYTHM`, `SECTION_SHELL`). Template: `src/sections/_template/`.

## 1. Per supplied design

| step | action | output |
|---|---|---|
| 1. Receive | put the supplied files (screenshots, HTML/TSX, CSS, assets) in `registry/sections/<slug>/original/` **unchanged**, with a SHA-256 inventory | `original.sha256` |
| 2. Inspect | identify layout regions, breakpoints, typography scale, palette, image treatment, motion; record the *reference screenshots* next to the originals | `README.md` notes |
| 3. Adapt | port to the frozen foundation: React 19 + TS + Tailwind v4 tokens, `container-shell`, existing primitives. Never modify `components/ui/**` (hash-checked) | `foundation/web/src/sections/<slug>/*` |
| 4. Contracts | extract exact TypeScript prop types per exported component with `foundation/web/tools/component-contract.mjs` | `contract.json` |
| 5. Slots | declare which of the standard slots the section consumes (content / branding / images / theme / events) and any layout variants | `section.json` + `integration.md` |
| 6. Verify | Chromium at 375/768/1280, interactions, reduced motion, asset loading, no overflow, no console errors; compare side-by-side with the supplied reference at the same widths | `evidence/sections/<slug>/` report + screenshots |
| 7. Register | only after 6 passes: copy to `registry/sections/<slug>/<version>/` with hashes, provenance and the report pointer | release dir |

Validate at any point with:

```
node scripts/check_section.mjs foundation/web/src/sections/<slug>
```

## 2. Fidelity checklist (required before a section is accepted)

- [ ] Layout proportions match the reference at 375/768/1280 (grid/column counts, content widths).
- [ ] Visual hierarchy preserved (heading sizes/weights, eyebrow, lede, action prominence).
- [ ] Typography scale and letter-spacing reproduce the reference, using the token layer.
- [ ] Palette expressed in theme tokens only (no raw palette classes; no hardcoded restaurant colours).
- [ ] Image placement, aspect ratio, crop/focal point and overlays match the reference.
- [ ] Responsive behaviour matches (what collapses, what reorders, what becomes a drawer).
- [ ] Motion matches, and is disabled under `prefers-reduced-motion`.
- [ ] Section spacing rhythm comes from `SECTION_RHYTHM`, not ad-hoc margins.
- [ ] All copy, images, links and events come from **slots** — nothing is hardcoded to one restaurant.

## 3. Slot taxonomy (how a section stays reusable)

| slot | purpose | notes |
|---|---|---|
| `eyebrow`, `heading`, `lede`, `body` | content | copy is supplied per site; `body` takes arbitrary composed nodes |
| `branding` | identity | `{ name, tagline?, mark? }` — wordmark lives here, not in the layout |
| `media` | art direction | `{ src, alt, credit?, focal? }`; **local `/media` paths only**, validated |
| `theme` | surface | `default | muted | card | primary`; sections must be legible on all of them |
| `links` | navigation/footer | `{ label, href }[]` with real routes/anchors |
| `actions` | CTAs | the controller passes verified components (e.g. `MagneticButton`, `WebShotButton`) |
| `events` | behaviour | `onPrimary`, `onSecondary`, `onLink(href)` wired to typed app callbacks |

## 4. Provenance rules (strict)

1. Supplied source is preserved verbatim under `original/` with hashes. It is **copied source**, never
   described as model-authored.
2. Adapted section code is controller/engineer-authored and labelled as adapted in `section.json`
   (`attribution` names the source; `original.sha256` proves fidelity).
3. Qwen's later role is limited to: choosing which sections to place, filling content slots, and
   connecting the provided typed events. If Qwen writes TSX at all, that TSX is recorded as
   model-authored and scored as such.
4. External image URLs are rejected; every `/media` path must exist (`scripts/check_section.mjs`).

## 5. How the controller uses sections afterwards

The controller owns section selection, verified imports, slot bindings, data and application
structure. The model receives a contract that lists the selected sections and their exact slot types,
and its remaining job is small and testable: content, wording, and event wiring. This is the same
responsibility split that already works for the component mounts (`ctaElement` / `menuElement` /
`detailElement`), extended from widgets to layout.

## 6. Status

- Types, template section, validator: implemented and green (`tsc`, `vite build`, protection PASS).
- Registry sections: **none yet** — awaiting the reference designs from Phase 5 sign-off.
