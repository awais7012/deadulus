# AMENDMENT 1 to SHIRT-TEST-SPEC — cross-contamination criterion (g)

Date 2026-11-24, written **before** any fix. `docs/SHIRT-TEST-SPEC.md` is unchanged.

## Added criterion (g)

**On the rendered DOM text, a page must not contain the other content set's strings.**

- Shirt page forbidden strings (sneaker set + built-in seed catalogue defaults):
  `Kestrel`, `Vapor Pace`, `KESTREL`, `Onyx`, `Trail`, `250`, `265`, `220`, and the component-default
  phrases `springy foam core`, `featherweight knit`.
- Sneaker page forbidden strings (shirt set): `XYZ`, `Everyday Oxford`, `Weekend Tee`, `Field Shirt`,
  `59`, `29`, `45`.
- Measurement: same DOM text captured for criteria (b)-(c) at 1280 px; **any hit = FAIL**; the matched
  strings are listed in the evidence file.

Rationale: the Part 5 diagnosis showed a page can pass (b) and (c) while carrying the other product's copy.
This criterion makes that leak a first-class, measurable failure.

## Result on the EXISTING Part 5 output (before any fix)

Run by `tests/leak-check.py` against `docs/part5-results.json`; written to
`docs/leak-check-results.json`.

| page | forbidden strings found | verdict |
| --- | --- | --- |
| shirt | `Kestrel`, `Vapor Pace`, `KESTREL`, `250`, `springy foam core` (in the hero) | **FAIL** |
| sneaker | none | pass |

This is the expected result given the (iii) diagnosis: the template's built-in copy is the source of the
leak, and no deterministic fix exists inside this task's rules. The criterion is recorded so that a future
template release can be measured against it.
