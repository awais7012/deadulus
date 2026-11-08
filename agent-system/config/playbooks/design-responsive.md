---
name: design-responsive
version: v1
tokens_estimate: 153
---

Responsive rules. Build mobile first.
- Breakpoints: 640, 768, 1024 px, using min-width media queries.
- Grids use repeat(auto-fill, minmax(240px, 1fr)). Do not hard-code column counts.
- Below 768 px the navigation becomes a menu button that opens and closes a list (state in React).
- Every image-like block and card uses max-width: 100%. Long words and totals use overflow-wrap: anywhere.
- No element may be wider than the screen: never set a pixel width larger than the viewport; test mentally at 375 px and at 1280 px.
- Tap targets are at least 40 px high. Drawers and panels use width: min(420px, 100vw).
