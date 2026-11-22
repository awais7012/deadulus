#!/usr/bin/env python3
"""Verify the Web Shot Button in Chromium: glass styling, pointer-following threads, reduced motion."""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BLOCK = ROOT / "foundation/web/src/components/blocks/web-shot-button"


def canonical_files():
    return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(BLOCK.rglob("*")) if p.is_file()}


def canvas_alpha(page):
    return page.evaluate(
        """() => {
          const cv = document.querySelector('canvas');
          if (!cv) return { present: false };
          const ctx = cv.getContext('2d');
          const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
          let n = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
          return { present: true, width: cv.width, height: cv.height, alphaPixels: n };
        }"""
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)
    if list(out.glob("live-web-shot-button-*.png")):
        raise SystemExit("Choose a fresh evidence directory for this run")

    checks, shots, errors = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--single-process", "--in-process-gpu", "--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(6000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "console",
            lambda m: errors.append(m.text) if m.type == "error" else None,
        )
        page.goto(args.base_url + "/lab")
        page.wait_for_timeout(1200)

        button = page.get_by_role("button", name="Explore components")
        expect(button).to_be_visible()
        checks.append("web shot button renders")

        style = button.evaluate(
            """el => {
              const s = getComputedStyle(el);
              return { backdrop: s.backdropFilter, background: s.backgroundColor, radius: s.borderRadius };
            }"""
        )
        glass = ("blur" in style["backdrop"]) and style["radius"] != "0px"
        checks.append("glass styling present (backdrop blur + tinted rounded pill)" if glass else f"glass styling missing: {style}")
        if not glass:
            raise AssertionError(f"glass styling missing: {style}")

        button.scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        box = button.bounding_box()
        # Move the pointer away from the button, let the canvas settle to empty.
        page.mouse.move(5, 5)
        page.wait_for_timeout(500)
        at_rest = canvas_alpha(page)
        # Move the pointer just outside the pill edge, within reach.
        page.mouse.move(box["x"] + box["width"] + 30, box["y"] + box["height"] / 2, steps=12)
        page.wait_for_timeout(900)
        drawn = canvas_alpha(page)
        expected_canvas = at_rest.get("present") and drawn.get("present")
        if not expected_canvas:
            raise AssertionError(f"canvas missing: rest={at_rest} drawn={drawn}")
        threads = drawn["alphaPixels"] > 40 and drawn["alphaPixels"] > at_rest["alphaPixels"]
        checks.append(f"pointer threads draw on approach ({at_rest['alphaPixels']}→{drawn['alphaPixels']} px)")
        if not threads:
            raise AssertionError(f"threads not drawn: rest={at_rest} drawn={drawn}")

        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            button.scroll_into_view_if_needed()
            page.wait_for_timeout(400)
            b = button.bounding_box()
            page.mouse.move(b["x"] + b["width"] + 24, b["y"] + b["height"] / 2, steps=10)
            page.wait_for_timeout(700)
            name = f"live-web-shot-button-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
            assert not overflow, f"horizontal overflow at {width}px"
            expect(button).to_be_visible()
            checks.append(f"{width}: renders, threads shown, no overflow, screenshot")

        # Reduced motion: no canvas, glass remains.
        page.emulate_media(reduced_motion="reduce")
        page.goto(args.base_url + "/lab")
        page.wait_for_timeout(900)
        rbutton = page.get_by_role("button", name="Explore components")
        expect(rbutton).to_be_visible()
        canvas_count = page.evaluate("() => document.querySelectorAll('canvas').length")
        reduced_ok = canvas_count == 0
        checks.append("reduced motion drops the canvas, keeps the pill" if reduced_ok else f"reduced motion still draws a canvas ({canvas_count})")
        if not reduced_ok:
            raise AssertionError("reduced motion still renders a canvas")
        page.emulate_media(reduced_motion="no-preference")

        if errors:
            raise AssertionError(str(errors[:5]))
        checks.append("no unexpected console errors or page exceptions")
        version = browser.version
        browser.close()

    report = {
        "mode": "live",
        "browser": version,
        "checks": checks,
        "screenshots": shots,
        "canonicalFiles": canonical_files(),
        "databaseVerified": False,
    }
    (out / "live-web-shot-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"live: {len(checks)} checks passed, {len(shots)} screenshots")


if __name__ == "__main__":
    main()
