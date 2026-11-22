# Source notes — Glassy Dashboard

## Verification of the recovered original

| item | value |
|---|---|
| recovered path | `daedalus_glassy_dashboard_complete_source/comp/glassy-dashboard/glassy-dashboard.tsx` (identical copy in `daedalus_codex_resume_2026-11-22/incoming/user-supplied/glassy-dashboard/source/`) |
| component sha256 | `e961ffbe7defd2f978a6b7237f2de26bcc5cda1c70f7aaf6e36c0d4c0d42e8ce` — matches the expected hash |
| lines / ending | 1353 lines; final line `export default GlassyDashboard;` |
| preserved paste sha256 | `b5470076584a93ddb161d19f3ada0ca9f7c5861b6cf1587b6ff2d06c04e5386f` (`original-paste.txt`, 1429 lines) — matches `original-intake.json.source_sha256` |
| copies | the two recovered copies are byte-identical |

The truncated chat paste was **not** used to reconstruct anything.

## Source defect found in the recovered original (and its fix)

Line 1073 of the recovered file contains a chat-rendering artifact: the CSV row separator escape
`"\r\n"` was expanded into a literal line break inside the string literal, which is invalid
TypeScript (`TS1002 Unterminated string literal`):

```
).join("\r
");
```

This is in the *recovered original* (the preserved paste has the same bytes). The adapted canonical
restores the escape `"\r\n"` — a one-token repair of a transcription artifact, not a design change.
The original is preserved verbatim in `source/` and in the release's `original/`.

## Adaptations (complete list; everything else is byte-identical)

1. `"use client"` directive removed (framework-agnostic foundation).
2. `studioPhoto` default changed from the remote `cdn.21st.dev` photo to the local, provenance-recorded
   `/media/hero-dining.svg`.
3. The default `backgroundCredit` (an Unsplash link for that remote photo) is now `undefined`, since the
   backdrop is a repository asset.
4. The CSV separator escape repaired as described above.

Verified by diff against the original (normalised for the removed directive): exactly these hunks.
