# AMENDMENT 2 to SHIRT-TEST-SPEC — rendered-image criterion (h)

Date 2026-11-24. The frozen spec and amendment 1 are unchanged.

## Added criterion (h)

**Every product `<img>` on the page must have `naturalWidth > 0`, and the page must have no failed network
request** (any request that fails at the transport level, or any response with status ≥ 400).

Why: criteria (b) and (e) counted image **URLs** in the DOM, which is not evidence that an image loaded. The
served pages exposed this: URLs matched, pixels did not. A page whose imagery is broken must fail, whatever
the URL list says.

Measurement: Chromium at 375 px and 1280 px; collect `document.images` (`currentSrc`, `naturalWidth`) and
listen for `requestfailed` plus responses ≥ 400. Any zero-width image or any failed request fails (h).

## Scope of the re-measurement

All eight served pages (`/p1`–`/p6`, `/r-a`, `/r-b`) at both widths, 16 cells. The served-path → run-id
order stays in `evidence/part6-shots/serve-order.json`, which is not opened while scoring is blind.

## Previous screenshots

The screenshots produced in Part 5 r2 and Part 6 were taken by the same harness, which served `dist` without
ever copying `assets/library/**` into it and used root-absolute `/media/library/...` URLs. Those screenshots
therefore showed **broken product images**. They are kept as evidence of that defect; they are not evidence
of the rendered design. Criterion (h) is what makes this measurable from now on.
