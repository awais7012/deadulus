#!/usr/bin/env python3
"""Evaluate the generated shop page (/shop): navigation, hero, animated CTA, live MySQL catalogue,
product detail flow, story/footer, responsive layout, assets and console. Writes report.json."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)

    checks, shots, errors = [], [], []
    req = {k: False for k in ("nav", "hero", "cta", "catalogue_live", "detail_flow", "story", "footer", "gutters", "overflow", "images", "console")}

    def ok(name, passed, note=""):
        checks.append({"name": name, "passed": bool(passed), "note": note})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(args.base_url + "/shop")
        page.wait_for_timeout(1800)

        links = page.evaluate("() => [...document.querySelectorAll('header a')].filter(a => a.offsetParent !== null).length")
        req["nav"] = links >= 2
        ok("navigation has visible links", req["nav"], str(links))

        h1 = page.locator("h1").first
        expect(h1).to_be_visible()
        size = h1.evaluate("el => parseFloat(getComputedStyle(el).fontSize)")
        req["hero"] = len(h1.inner_text().strip()) > 4 and size >= 32
        ok("hero headline", req["hero"], f"{h1.inner_text()[:40]!r} {size}px")

        cta = page.get_by_role("button", name="Browse the collection")
        expect(cta.first).to_be_visible()
        # The button may sit below the fold: bring it into the viewport or the pointer never reaches it.
        cta.first.scroll_into_view_if_needed()
        page.wait_for_timeout(400)
        box = cta.first.bounding_box()
        before = cta.first.evaluate("el => getComputedStyle(el).transform")
        # Real pointer first (centre, then off-centre at mid-height); fall back to a dispatched event
        # at the element if the headless hit-test does not deliver it. The method is recorded.
        page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, steps=8)
        page.wait_for_timeout(150)
        page.mouse.move(box["x"] + box["width"] - 10, box["y"] + box["height"] / 2, steps=8)
        page.wait_for_timeout(600)
        after = cta.first.evaluate("el => getComputedStyle(el).transform")
        method = "pointer"
        if before == after:
            cta.first.evaluate(
                """el => { const r = el.getBoundingClientRect();
                     el.dispatchEvent(new MouseEvent('mousemove', { clientX: r.x + r.width - 8, clientY: r.y + 8, bubbles: true })); }"""
            )
            page.wait_for_timeout(800)
            after = cta.first.evaluate("el => getComputedStyle(el).transform")
            method = "dispatched"
        req["cta"] = before != after
        ok("animated CTA moves toward the pointer", req["cta"], f"{before} -> {after} ({method})")
        page.mouse.move(2, 2)

        api = page.evaluate("async () => (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json()")
        api_names = [row["name"] for row in api]
        page.locator("#catalogue").scroll_into_view_if_needed()
        page.wait_for_timeout(600)
        view_buttons = page.locator("#catalogue button[aria-label^='View ']")
        labels = [view_buttons.nth(i).get_attribute("aria-label") for i in range(view_buttons.count())]
        rendered = [label.replace("View ", "") for label in labels]
        req["catalogue_live"] = sorted(rendered) == sorted(api_names)
        ok("catalogue equals /api/products", req["catalogue_live"], f"{len(rendered)} vs {len(api_names)}")

        if view_buttons.count():
            first_name = rendered[0]
            view_buttons.first.click()
            page.wait_for_timeout(900)
            panel = page.locator(".ds-product-detail")
            expect(panel.first).to_be_visible()
            title = panel.locator("h2").first.inner_text().strip()
            req["detail_flow"] = title == first_name
            ok("product detail opens with the chosen product", req["detail_flow"], f"{title!r}")
            page.keyboard.press("Escape")
            page.wait_for_timeout(600)

        req["story"] = page.locator("#story h2").count() >= 1
        ok("story section has a heading", req["story"])
        footer_text = page.locator("footer").first.inner_text().strip()
        req["footer"] = len(footer_text) > 10
        ok("footer has content", req["footer"], footer_text[:40])

        gutters = {}
        overflow_ok = True
        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(500)
            name = f"shop-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"):
                overflow_ok = False
            gutters[width] = page.evaluate(
                """() => { const h = document.querySelector('h1'); if (!h) return null;
                     const r = h.getBoundingClientRect(); return Math.min(Math.round(r.left), Math.round(innerWidth - r.right)); }"""
            )
        req["overflow"] = overflow_ok
        ok("no horizontal overflow at 375/768/1280", overflow_ok)
        req["gutters"] = all((g or 0) >= 12 for g in gutters.values())
        ok("content is not flush to the edge", req["gutters"], json.dumps(gutters))

        broken = page.evaluate(
            """() => [...document.images].filter(i => i.offsetParent !== null && i.complete && i.naturalWidth === 0).map(i => i.currentSrc || i.src)"""
        )
        req["images"] = len(broken) == 0
        ok("no failed images", req["images"], str(broken[:3]))

        req["console"] = len(errors) == 0
        ok("no console errors", req["console"], str(errors[:3]))
        version = browser.version
        browser.close()

    passed = sum(1 for v in req.values() if v)
    report = {"mode": "generated-shop", "browser": version, "checks": checks, "screenshots": shots, "requirements": req, "requirementCoverage": f"{passed}/{len(req)}", "consoleErrors": errors[:6]}
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"shop: {passed}/{len(req)} requirements, {len(shots)} screenshots")
    failures = [c["name"] for c in checks if not c["passed"]]
    if failures:
        print("FAILED:", failures)


if __name__ == "__main__":
    main()
