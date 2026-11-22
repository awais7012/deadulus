# Sneaker Product Hero — how this source was recovered

Recovered from two independent chat pastes in the Daedalus session transcript
(`~/.commandcode/projects/users-apple-coding-fyp-research/6c068e3b-….jsonl`, messages 697 and 1218).
Both pastes carried the component byte-for-byte identically:

- `sneaker-product-hero.tsx` — 1029 lines, sha256 `937b3df1884289815a39c1f93f6e00788121cd1432c25164cfca726a6f95edd8`
  begins `"use client"`, imports only `react` and `gsap`, balanced braces/parens, ends with `export default`.
- `demo.tsx` — **incomplete**: the paste is cut inside the first inline image. The captured head is
  preserved verbatim here; the remaining `CLOUD` base64 payload and the `COBALT`/`ONYX` colourways
  (plus the rest of the demo body) never arrived.

Missing, therefore:
1. the three inline WebP colourway images (`CLOUD`, `COBALT`, `ONYX`) that the demo inlines as `data:` URIs;
2. the remainder of `demo.tsx` after the first `base64,`;

Nothing else is missing: the component implementation itself is complete.
