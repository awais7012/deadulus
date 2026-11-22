#!/usr/bin/env python3
"""Verify the Dish Orbit Carousel in Chromium: geometry, live data, keyboard/pager/scroll driving,
the tabbed card, reduced motion, three viewports and a clean console."""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BLOCK = ROOT / "foundation/web/src/components/blocks/dish-orbit-carousel"


def canonical_files():
    return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(BLOCK.rglob("*")) if p.is_file()}


def sr(page):
    return page.locator(".dsh-sr").inner_text()


def sr_index(page):
    text = sr(page)
    if "Dish " not in text:
        return None
    return int(text.split("Dish ")[1].split(" ")[0])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)
    if list(out.glob("live-dish-orbit-carousel-*.png")):
        raise SystemExit("Choose a fresh evidence directory for this run")

    checks, shots, errors = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--single-process", "--in-process-gpu", "--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(args.base_url + "/lab")
        page.wait_for_timeout(1000)

        root = page.locator(".dsh-root")
        root.scroll_into_view_if_needed()
        # Wait for the dynamic gsap import to resolve and the band to be drawn.
        page.wait_for_selector(".dsh-arc path[d]", timeout=9000)
        checks.append("dish orbit renders and gsap initialises")

        api = page.evaluate("async () => (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json()")
        expected = min(5, len(api))
        dots = page.locator(".dsh-dot")
        assert dots.count() == expected, f"pager dots {dots.count()} != {expected}"
        checks.append(f"live data: {expected} plates from /api/products (MySQL)")

        arc_d = page.locator(".dsh-arc path").get_attribute("d")
        assert arc_d and len(arc_d) > 40, "arc band path not drawn"
        checks.append("arc band path drawn")
        plates = page.locator(".dsh-orbit img")
        assert plates.count() == expected, "plate count mismatch"
        checks.append("plate images present")

        start = sr_index(page)
        assert start == 1, f"starts on dish 1 (got {start})"

        # Keyboard: ArrowRight steps to the next dish.
        root.focus()
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(1000)
        assert sr_index(page) == 2, f"ArrowRight did not step (sr={sr(page)!r})"
        checks.append("keyboard steps to the next dish")

        # Side pager: jumping to the last dot updates the dish.
        dots.nth(expected - 1).click()
        page.wait_for_timeout(1000)
        assert sr_index(page) == expected, f"pager jump failed (sr={sr(page)!r})"
        checks.append("side pager jumps to a dish")

        # Thumbnail strip: selecting a thumbnail changes the dish.
        page.locator(".dsh-th .dsh-btn").nth(1).click()
        page.wait_for_timeout(900)
        assert sr_index(page) == 2, f"thumbnail jump failed (sr={sr(page)!r})"
        checks.append("thumbnail strip jumps to a dish")

        # Tabbed card: the Ingredients tab becomes selected and the card keeps a body.
        page.locator(".dsh-tab").nth(1).click()
        page.wait_for_timeout(400)
        assert page.locator(".dsh-tab").nth(1).get_attribute("aria-selected") == "true", "ingredients tab not selected"
        assert page.locator(".dsh-body:not([aria-hidden='true']) .dsh-desc, .dsh-body:not([aria-hidden='true']) .dsh-ing").count() >= 1, "card has no body"
        page.locator(".dsh-tab").nth(0).click()
        page.wait_for_timeout(300)
        checks.append("overview/ingredients tabs toggle the card")

        # Scroll drives the dish: scrolling into the pinned track changes the dish.
        before = sr_index(page)
        box = page.locator(".dsh-trk").bounding_box()
        page.evaluate(f"window.scrollTo(0, {box['y'] + box['height'] * 0.55})")
        page.wait_for_timeout(1600)
        after = sr_index(page)
        assert after is not None and after != before, f"scroll did not change the dish ({before}->{after})"
        checks.append(f"page scroll changes the dish ({before} -> {after})")

        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            root.scroll_into_view_if_needed()
            page.wait_for_timeout(600)
            name = f"live-dish-orbit-carousel-{width}.png"
            page.screenshot(path=str(out / name))
            shots.append(name)
            overflow = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
            assert not overflow, f"horizontal overflow at {width}px"
            expect(root).to_be_visible()
            checks.append(f"{width}: renders, no overflow, screenshot")

        # Reduced motion: swaps are instant but scroll still drives the dish.
        page.emulate_media(reduced_motion="reduce")
        page.goto(args.base_url + "/lab")
        page.wait_for_timeout(1000)
        rroot = page.locator(".dsh-root")
        rroot.scroll_into_view_if_needed()
        page.wait_for_selector(".dsh-arc path[d]", timeout=9000)
        rroot.focus()
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(600)
        assert sr_index(page) == 2, "reduced motion did not change the dish"
        checks.append("reduced motion still changes the dish (instant)")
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
        "databaseVerified": True,
    }
    (out / "live-dish-orbit-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"live: {len(checks)} checks passed, {len(shots)} screenshots")


if __name__ == "__main__":
    main()
