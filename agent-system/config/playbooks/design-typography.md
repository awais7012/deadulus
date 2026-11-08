---
name: design-typography
version: v1
tokens_estimate: 101
---

Typography rules.
- font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif.
- Body 16 px with line-height 1.6; small text 14 px; headings with line-height 1.2.
- h1: clamp(2rem, 5vw, 3.25rem). h2: clamp(1.5rem, 3vw, 2rem). h3: 1.125rem.
- Weights 400, 600 and 700 only. Paragraphs no wider than 65ch.
- Prices and numbers: font-variant-numeric: tabular-nums.
- Muted text uses var(--muted).
