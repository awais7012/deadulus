# Part 6 screenshots — v2 (valid) and what v1 was

**v2 (this folder)** was captured from the fixed local server (`127.0.0.1:4100`, page bases `/p1`–`/p6`)
**after** criterion (h) passed on every page at both widths: 6 images per page, all with
`naturalWidth > 0`, zero failed requests (`h-verification.json`). File names are hashes of the served path,
so they carry no run id; the shuffle is fixed by seed and embedded in `score.html`.

## v1 is INVALID for visual judgement

`../part6-shots/` (12 PNGs) and `../part5-shots-r2/` (4 PNGs) were captured by the earlier harness, which
never copied `assets/library/**` into the built page and used root-absolute `/media/library/...` URLs. In
both folders **every product image was broken** (measured pre-fix: 6 images, 0 loaded, 6 with width 0 per
page). They are kept as evidence of that defect, not as evidence of the design.

Criterion (h) — see `../docs/SHIRT-TEST-SPEC-AMENDMENT-2.md` — exists because of this: image URLs in the DOM
are not evidence that pixels loaded.
