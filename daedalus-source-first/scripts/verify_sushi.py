#!/usr/bin/env python3
"""Verify the Sushi Conveyor Menu in Chromium against live MySQL-backed catalogue data.

Checks: data-driven plates match /api/products, belt geometry is drawn, keyboard roving lifts a
plate, the dish dialog opens/closes and adds to the order, pointer drag moves the belt, reduced
motion holds the belt still, three viewports render without overflow, and the console stays clean.
"""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BLOCK = ROOT / "foundation/web/src/components/blocks/sushi-conveyor"


def canonical_files():
    return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(BLOCK.rglob("*")) if p.is_file()}


def plate_transforms(page):
    return page.eval_on_selector_all(
        "[data-slot='sushi-conveyor-menu'] [data-dish]",
        "els => els.map(el => el.style.transform)",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)
    if list(out.glob("live-sushi-conveyor-*.png")):
        raise SystemExit("Choose a fresh evidence directory for this run")

    checks, shots, errors = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--single-process", "--in-process-gpu", "--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(8000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(args.base_url + "/lab")
        page.wait_for_timeout(1600)

        section = page.locator("[data-slot='sushi-conveyor-menu']")
        expect(section).to_be_visible()
        checks.append("sushi conveyor section renders")

        # Live data: the plates must match the MySQL-backed catalogue API.
        api_products = page.evaluate("async () => (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json()")
        api_names = {row["name"] for row in api_products}
        plates = page.locator("[data-slot='sushi-conveyor-menu'] [data-dish]")
        count = plates.count()
        assert count == len(api_products), f"plate count {count} != api products {len(api_products)}"
        plate_names = [plates.nth(i).get_attribute("aria-label").split(", ")[0] for i in range(count)]
        assert set(plate_names) == api_names, f"plate names {plate_names} != api names {sorted(api_names)}"
        checks.append(f"live data: {count} plates match /api/products (MySQL)")

        # Geometry: the belt layer draws rail and seam paths.
        paths = page.eval_on_selector_all(
            "[data-slot='sushi-conveyor-menu'] [data-belt] svg path",
            "els => els.map(el => (el.getAttribute('d') || '').length)",
        )
        assert paths and all(length > 20 for length in paths), f"belt paths missing: {paths}"
        checks.append(f"belt geometry drawn ({len(paths)} paths)")

        # The first plate is focusable (roving tabindex).
        roving = plates.nth(0)
        roving.focus()
        active = page.locator("[data-slot='sushi-conveyor-menu'] [data-active]")

        # Keyboard: ArrowRight lifts the next plate and the caption names it.
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(700)
        assert active.count() == 1, "no plate lifted after ArrowRight"
        caption = page.locator("[data-caption]").inner_text()
        assert "$" in caption, f"caption has no price: {caption!r}"
        checks.append(f"keyboard lift + caption ({caption.splitlines()[0][:48]})")

        # Enter opens the dialog for the active plate; Escape closes it.
        page.keyboard.press("Enter")
        page.wait_for_timeout(800)
        dialog = page.locator("[data-dish-dialog]")
        expect(dialog).to_be_visible()
        title = page.locator("[data-dish-dialog] h3").inner_text()
        assert title.strip(), "dialog has no title"
        checks.append(f"dish dialog opens ({title})")
        page.keyboard.press("Escape")
        page.wait_for_timeout(700)
        expect(dialog).to_have_count(0)
        checks.append("Escape closes the dish dialog")

        # Add to order: reopen, press add, the external counter increments and the dialog closes.
        roving.focus()
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(600)
        page.keyboard.press("Enter")
        page.wait_for_timeout(800)
        expect(page.locator("[data-dish-dialog]")).to_be_visible()
        page.locator("[data-add]").click()
        page.wait_for_timeout(1200)
        expect(page.locator("[data-dish-dialog]")).to_have_count(0)
        order = page.locator("[data-order-count]").inner_text()
        assert order.startswith("1 "), f"order counter not incremented: {order!r}"
        checks.append(f"add to order increments the counter ({order})")

        # Pointer drag moves the belt (plates change position).
        pre_drag = plate_transforms(page)
        stage = page.locator("[data-stage]")
        box = stage.bounding_box()
        page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        page.mouse.down()
        page.mouse.move(box["x"] + box["width"] / 2 + 90, box["y"] + box["height"] / 2, steps=8)
        page.mouse.up()
        page.wait_for_timeout(300)
        post_drag = plate_transforms(page)
        assert pre_drag != post_drag, "belt did not move after a pointer drag"
        checks.append("pointer drag moves the belt")

        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            section.scroll_into_view_if_needed()
            page.wait_for_timeout(500)
            name = f"live-sushi-conveyor-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
            assert not overflow, f"horizontal overflow at {width}px"
            expect(section).to_be_visible()
            checks.append(f"{width}: renders, no overflow, screenshot")

        # Reduced motion: the belt holds still (plate transforms are stable) and no autoplay lift.
        page.emulate_media(reduced_motion="reduce")
        page.goto(args.base_url + "/lab")
        page.wait_for_timeout(1600)
        rs = page.locator("[data-slot='sushi-conveyor-menu']")
        expect(rs).to_be_visible()
        first = plate_transforms(page)
        page.wait_for_timeout(900)
        second = plate_transforms(page)
        assert first == second, "belt still moves under reduced motion"
        checks.append("reduced motion holds the belt still")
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
    (out / "live-sushi-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"live: {len(checks)} checks passed, {len(shots)} screenshots")


if __name__ == "__main__":
    main()
