# Curated local media assets (M2)

These assets exist so the model can compose imagery without inventing external URLs.

| file | content | provenance |
|---|---|---|
| `hero-dining.svg` | abstract warm dining-room scene (gradient, hanging lights, place settings) | authored for this project by the controller for the M2 milestone; original vector work, no third-party content, no external references. Workspace-owned; usable without restriction. |
| `texture-linen.svg` | subtle woven texture (SVG pattern) | same as above |

Rules enforced by the controller for M2:

- Only local `/media/*` paths may be referenced; `http://` and `https://` image URLs are rejected.
- Any referenced `/media/*` path must exist on disk before the attempt is compiled.
- Each `<img>` must carry an `alt` (empty is allowed only for decorative imagery).
- A failed asset must not break the layout (the verifier counts failed visible images as an error).
