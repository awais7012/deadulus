# Registry — sections

Sections are complete, multi-file page regions (hero, navigation, editorial band, gallery, menu
showcase, CTA band, footer). They are registered separately from components/blocks because they own
layout, spacing, theme surface and responsive behaviour, not just a widget's internals.

Layout per registered section:

```
registry/sections/<slug>/<version>/
  original/             # the supplied design, verbatim (HTML/TSX/CSS/assets), never edited
  original.sha256       # hash inventory proving fidelity
  adapted/              # copy of foundation/web/src/sections/<slug>/ (the adapted source)
  section.json          # manifest: slug, kind, version, license, attribution, slots, entry, symbol
  contract.json         # exact TS prop types per exported component
  README.md             # what it is, variants, slots, customisation, limitations
  integration.md        # how to place it, bind slots, wire events
  evidence.md           # pointer to the Chromium report + screenshots + reference comparison
```

Rules

- Nothing is promoted here before its Chromium verification passes (375/768/1280, interactions,
  reduced motion, assets, no overflow, no console errors) and matches the supplied reference.
- `original/` is copied source and is always labelled as such; adapted code is labelled adapted in
  `section.json`. Neither is presented as model-authored.
- Only local `/media/*` assets (validated to exist); external image URLs are rejected.
- `components/ui/**` (55 protected primitives) is never modified by a section adaptation.
- Validate with `node scripts/check_section.mjs foundation/web/src/sections/<slug>`.

Currently registered: none (awaiting user-approved reference designs).
