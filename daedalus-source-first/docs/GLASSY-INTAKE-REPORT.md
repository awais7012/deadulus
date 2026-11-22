# Glassy Dashboard intake — verified release report

**Result: `block.glassy-dashboard 1.0.0` is active (scope `presentation`), verified live at
375/768/1280.** Original preserved verbatim; the recovered source contained one transcription defect,
which is repaired only in the adapted canonical and documented below.

## 1. Source recovery and verification

| item | value |
|---|---|
| where it actually is | `daedalus_glassy_dashboard_complete_source/comp/glassy-dashboard/` (the stated `comp/glassy-dashboard/` path did not exist) and an identical copy at `daedalus_codex_resume_2026-11-22/incoming/user-supplied/glassy-dashboard/` |
| component sha256 | `e961ffbe7defd2f978a6b7237f2de26bcc5cda1c70f7aaf6e36c0d4c0d42e8ce` — **matches the expected hash** |
| size | 1,353 lines / 74,060 bytes; final line `export default GlassyDashboard;` |
| preserved paste | `original-paste.txt`, sha256 `b5470076584a93ddb161d19f3ada0ca9f7c5861b6cf1587b6ff2d06c04e5386f` — matches `original-intake.json.source_sha256` |
| copies | the two recovered copies are byte-identical |
| truncated chat paste | **not used** to reconstruct anything |

## 2. Source defect found in the recovered original (and the repair)

Line 1073 contains a chat-rendering artifact: the CSV row-separator escape `"\r\n"` was expanded into
a real line break inside the string literal, so the recovered file does not compile
(`TS1002 Unterminated string literal`). The preserved paste has the same bytes.

```
).join("\r
");          ← recovered original
).join("\r\n");   ← adapted canonical (one-token repair)
```

The original stays verbatim in `source/` and in the release's `original/`. The repair is recorded in
`registry/incoming/block.glassy-dashboard/SOURCE-NOTES.md` and in the knowledge graph
(`K-SOURCE-ARTIFACT`).

## 3. Adaptations — complete list (diff-verified, exactly four changes)

1. `"use client"` directive removed.
2. `studioPhoto` default: remote `cdn.21st.dev` photo → local `/media/hero-dining.svg` (provenance:
   controller-authored asset, `public/media/PROVENANCE.md`).
3. Default `backgroundCredit` (Unsplash link for that remote photo) → `undefined`.
4. CSV separator escape repaired (above).

Everything else is byte-identical to the recovered original.

## 4. Contract (compiler-extracted)

`GlassyDashboard` from `@/components/blocks/glassy-dashboard/glassy-dashboard`; props:
`backgroundImage?`, `backgroundCredit?`, `workspaceName?`, `panelFrost?`, `initialTheme?`;
11 declarations; dependencies `@fontsource-variable/manrope@5.3.0`, `@gsap/react@2.1.2`,
`gsap@3.15.1`, `lucide-react@0.575.0`, `react@19.2.0`.

## 5. Browser verification (Chromium, live, `/glassy`)

**11/11 requirements**, 3 full-page screenshots:

- dashboard renders (Command Center); local backdrop loads (`/media/hero-dining.svg`);
- dock navigation switches views and updates the hash (`#trends`);
- period switch re-prices the dashboard ($126.1K at 90 days);
- search dialog and notifications dialog open and close;
- theme toggle switches to dark;
- CSV export downloads `atlas-trends-*.csv`;
- reduced motion: prompt animation = `1e-05s`, views still switch;
- no horizontal overflow at 375/768/1280; no console errors.

Evidence: `evidence/intake-v6-glassy/live-glassy-report.json` and
`live-glassy-dashboard-{375,768,1280}.png`. Visual read of the 1280 shot: glass toolbar, side and
bottom docks, Trends heading, teal KPI card, revenue/cost line chart, device donut, reporting
snapshot — coherent, nothing broken or unstyled.

## 6. Promotion and registry

- Active pointer `registry/active/block.glassy-dashboard.json` (release `197f39b1…`, scope
  `presentation`); `intake.py verify` passes.
- Retrieval index re-seeded: **10 components, 269 edges, audit PASS**; the query
  “glassy analytics dashboard with charts and operations board” ranks `block.glassy-dashboard` first
  (28.43).
- Schema defect fixed: `components.attribution` was `VARCHAR(300)` and rejected the provenance string.
  It is now `TEXT` (schema + `registry.mjs migrate()` widening, mirroring the existing
  `component_props.type` migration).
- Build note: adding a static `gsap` import via `@gsap/react` means gsap can no longer be split out of
  the entry chunk, so `dish-orbit-carousel`'s dynamic import no longer isolates it (Vite
  `INEFFECTIVE_DYNAMIC_IMPORT`). Recorded as a real bundle trade-off, not hidden.

## 7. The other two components

- **Dish Orbit Carousel** — no `dish-orbit-carousel/` folder exists under `comp/` or the recovered
  bundle, so the pasted variant could not be preserved as a file. The verified
  `block.dish-orbit-carousel 1.0.0` is **untouched**; nothing was duplicated or overwritten. If you
  want the variant recorded, drop `dish-orbit-carousel.tsx` + `demo.tsx` on disk and I will diff it
  against 1.0.0 and register it as 1.1.0 or as an alternative source.
- **Sneaker Product Hero** — no source on disk; not invented from the screenshot. Awaiting the
  complete files.

No website-generation experiment was run. No push.
