#!/usr/bin/env python3
"""Verify the Sneaker Product Hero intake.

fixture mode (/sneaker?mode=fixture): the component's documented sample content — colourway swap,
size re-pricing with count-up, sold-out size, low-stock warning, gallery viewer (open/step/zoom/close),
hold-to-loupe, like burst + pill, add-to-cart busy->done + toast, both typed callbacks, idle float,
reduced motion, console.

live mode (/sneaker): one real catalogue row — real name/description/price/currency, bundled neutral
silhouette (image_url is NULL), the explicit unsupported list, the correctly disabled add-to-cart, and
the loading / error+retry / empty states.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BLOCK = "foundation/web/src/components/blocks/sneaker-product-hero"
ROOT = Path(__file__).resolve().parents[1]


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def canonical_files():
    return {f"{BLOCK}/{name.name}": sha(name) for name in sorted((ROOT / BLOCK).glob("*")) if name.is_file()}


def overflow(page):
    return page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--mode", choices=["fixture", "live"], required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)
    fixture = args.mode == "fixture"
    url = args.base_url + ("/sneaker?mode=fixture" if fixture else "/sneaker?inspect=1")

    checks, shots, errors = [], [], []
    req = {}

    def ok(name, passed, note=""):
        checks.append({"name": name, "passed": bool(passed), "note": str(note)[:300]})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        page.goto(url)
        page.wait_for_selector("[data-state='ready']", timeout=10000)
        page.wait_for_timeout(1200)
        req["renders"] = page.locator(".snp-root").count() == 1
        ok("hero section mounts exactly once", req["renders"])

        box = page.locator(".snp-root").bounding_box()
        req["full_viewport"] = bool(box and box["height"] >= 800)
        ok("section fills the viewport (100svh)", req["full_viewport"], box and round(box["height"]))

        title = page.locator(".snp-title").inner_text().strip()
        title_px = float(page.evaluate("parseFloat(getComputedStyle(document.querySelector('.snp-title')).fontSize)"))
        req["oversized_typography"] = title_px >= 24
        ok("title uses oversized typography", req["oversized_typography"], f"{title_px}px")

        shoe_px = page.locator(".snp-shoe").first.bounding_box()
        req["floating_product"] = bool(shoe_px and shoe_px["width"] > 300 and shoe_px["height"] > 150)
        ok("product image is large and centred", req["floating_product"], shoe_px and [round(shoe_px["width"]), round(shoe_px["height"])])

        # idle float: the transform must move over time
        t1 = page.evaluate("getComputedStyle(document.querySelector('.snp-float')).transform")
        page.wait_for_timeout(500)
        t2 = page.evaluate("getComputedStyle(document.querySelector('.snp-float')).transform")
        req["idle_float"] = t1 != t2
        ok("shoe idles on a live float animation", req["idle_float"], f"{t1[:28]} -> {t2[:28]}")

        if fixture:
            ok("fixture copy is the component's documented sample", title == "Kestrel Vapor Pace 3", title)

            price0 = page.locator(".snp-price").inner_text().strip()
            sizes = page.locator(".snp-size")
            sold_out = page.locator(".snp-size[disabled]").count()
            req["size_selection"] = sizes.count() == 4 and sold_out == 1 and price0 == "$240"
            ok("sizes render, one sold out, first free size priced", req["size_selection"], f"n={sizes.count()} disabled={sold_out} price={price0}")

            page.get_by_role("button", name="Size 37", exact=True).click()
            page.wait_for_timeout(900)
            price1 = page.locator(".snp-price").inner_text().strip()
            stock = page.locator(".snp-stock").inner_text().strip()
            req["size_repricing"] = price1 == "$250" and stock == "Only 3 left in size 37"
            ok("choosing a size re-prices and warns on low stock", req["size_repricing"], f"{price1} / {stock}")

            page.locator(".snp-swatch").nth(1).click()
            page.wait_for_timeout(1200)
            word = page.evaluate("""() => [...document.querySelectorAll('.snp-word')]
                 .filter(el => getComputedStyle(el).visibility === 'visible').map(el => el.textContent.trim()).join()""")
            stage_src = page.evaluate("""() => [...document.querySelectorAll('.snp-float .snp-shoe')]
                 .filter(el => getComputedStyle(el).visibility === 'visible').map(el => el.getAttribute('src')).join()""")
            req["colourway_swap"] = word == "Terracotta" and "sneaker-silhouette-b" in stage_src
            ok("swatch swaps the colourway (word + image)", req["colourway_swap"], f"{word} / {stage_src}")

            page.locator(".snp-thumb").first.click()
            page.wait_for_selector(".snp-viewer")
            started = page.locator(".snp-viewer").count() == 1
            page.locator(".snp-nav-r").click()
            page.wait_for_timeout(400)
            stepped = page.locator(".snp-vbar span").inner_text().strip()
            page.locator(".snp-frame").click(position={"x": 30, "y": 30})
            page.wait_for_timeout(300)
            zoomed = page.locator(".snp-frame").get_attribute("data-zoom")
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            closed = page.locator(".snp-viewer").count() == 0
            req["gallery"] = started and stepped.startswith("2 /") and zoomed == "true" and closed
            ok("gallery opens, steps, zooms and closes", req["gallery"], f"{stepped} zoom={zoomed} closed={closed}")

            stage = page.locator(".snp-stage").bounding_box()
            page.mouse.move(stage["x"] + stage["width"] / 2, stage["y"] + stage["height"] / 2)
            page.mouse.down()
            page.wait_for_timeout(500)
            loupe = page.evaluate("() => { const el = document.querySelector('.snp-loupe'); const s = getComputedStyle(el); return { v: s.visibility, o: s.opacity }; }")
            page.mouse.up()
            page.wait_for_timeout(300)
            loupe_off = page.evaluate("getComputedStyle(document.querySelector('.snp-loupe')).visibility")
            req["loupe"] = loupe["v"] == "visible" and float(loupe["o"]) > 0.5 and loupe_off == "hidden"
            ok("holding the pointer opens the magnifying loupe", req["loupe"], f"{loupe} then {loupe_off}")

            page.locator(".snp-like").click()
            page.wait_for_timeout(600)
            pressed = page.locator(".snp-like").get_attribute("aria-pressed")
            pill = page.locator(".snp-pill").inner_text().strip()
            pill_alpha = page.evaluate("getComputedStyle(document.querySelector('.snp-pill')).opacity")
            aside_like = page.locator("[data-like-state]").get_attribute("data-like-state")
            req["like"] = pressed == "true" and "Saved to favourites" in pill and aside_like == "liked" and float(pill_alpha) > 0.5
            ok("like toggles, animates the pill and calls onLikeChange", req["like"], f"{pressed} {pill!r} aside={aside_like}")

            page.locator(".snp-cta").click()
            page.wait_for_timeout(200)
            busy = page.locator(".snp-cta").get_attribute("data-state")
            page.wait_for_timeout(900)
            done = page.locator(".snp-cta").get_attribute("data-state")
            toast = page.locator(".snp-toast").inner_text().strip()
            events = page.locator("[data-cart-events]").get_attribute("data-cart-events")
            note = page.locator("[data-cart-events]").inner_text()
            req["add_to_cart"] = busy == "busy" and done == "done" and "Shopping Cart Updated" in toast and events == "1" and "Terracotta" in note and "37" in note
            ok("add-to-cart runs busy->done, toasts and fires the typed callback", req["add_to_cart"], f"{busy}->{done} {toast!r} events={events}")

            page.wait_for_timeout(1400)
            req["add_to_cart_resets"] = page.locator(".snp-cta").get_attribute("data-state") == "idle"
            ok("add-to-cart returns to idle", req["add_to_cart_resets"])
        else:
            rows = page.evaluate("""async () => await (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json()""")
            footwear = [row for row in rows if row["category"] == "Footwear"]
            primary = footwear[0] if footwear else None
            price = page.locator(".snp-price").inner_text().strip()
            eyebrow = page.locator(".snp-eyebrow").inner_text().strip()
            req["binds_footwear_row"] = bool(primary) and title == primary["name"]
            ok("live binding uses a footwear row, not a pottery row", req["binds_footwear_row"], f"{title!r} vs {primary and primary['name']!r}")
            req["real_price"] = bool(primary) and price == "$" + str(primary["price"])
            ok("price is the bound row's real price", req["real_price"], price)
            req["real_category"] = eyebrow == "Footwear"
            ok("eyebrow carries the bound row's real category", req["real_category"], eyebrow)

            swatches = page.locator(".snp-swatch").count()
            req["row_colourways"] = swatches == len(footwear) and swatches >= 2
            ok("each compatible row becomes one swatch", req["row_colourways"], f"{swatches} swatches for {len(footwear)} footwear rows")
            page.locator(".snp-swatch").nth(1).click()
            page.wait_for_timeout(1200)
            stage_src = page.evaluate("""() => [...document.querySelectorAll('.snp-float .snp-shoe')]
                 .filter(el => getComputedStyle(el).visibility === 'visible').map(el => el.getAttribute('src')).join()""")
            req["colourway_from_second_row"] = "sneaker-silhouette-b" in stage_src
            ok("swapping reads the second row's real image", req["colourway_from_second_row"], stage_src)

            req["test_data_marked"] = page.locator("[data-sneaker-test-data]").count() == 1
            ok("test data is clearly labelled on the page", req["test_data_marked"])
            source_line = page.locator("[data-sneaker-source]").first.inner_text()
            req["rows_named"] = bool(footwear) and all(f"#{row['id']}" in source_line for row in footwear)
            ok("the bound row ids are named", req["rows_named"], source_line.split("\n")[0][:100])

            unsupported = page.locator("[data-sneaker-unsupported]").inner_text()
            needed = ["colourways", "image-gallery", "sizes", "per-size-price", "per-size-stock", "inventory", "ratings", "reviews", "cart-persistence"]
            req["unsupported_listed"] = all(word in unsupported for word in needed)
            ok("every unsupported capability is named on the page", req["unsupported_listed"], unsupported[:120])

            req["no_sizes"] = page.locator(".snp-size").count() == 0 and page.locator(".snp-cta").is_disabled()
            ok("no size or stock columns -> add-to-cart stays disabled", req["no_sizes"])
            cart_note = page.locator("[data-cart-events]").inner_text()
            req["no_cart_write"] = "no cart table" in cart_note and "local-only" in cart_note
            ok("cart is described as local-only (not a backend feature)", req["no_cart_write"])

            reject_page = browser.new_page(viewport={"width": 1280, "height": 900})
            reject_page.goto(args.base_url + "/sneaker?product=1")
            reject_page.wait_for_selector("[data-state='incompatible']", timeout=9000)
            reason = reject_page.locator("[data-sneaker-reason]").inner_text()
            req["rejects_pottery"] = reject_page.locator(".snp-root").count() == 0 and "cannot represent" in reason and "Tableware" in reason
            ok("an incompatible (pottery) row is rejected instead of rendered as a shoe", req["rejects_pottery"], reason[:150])
            reject_page.close()

        overflow_map = {}
        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(600)
            name = f"{args.mode}-sneaker-product-hero-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow_map[width] = overflow(page)
        req["no_overflow"] = not any(overflow_map.values())
        ok("no horizontal overflow at 375/768/1280", req["no_overflow"], json.dumps(overflow_map))

        page.set_viewport_size({"width": 375, "height": 900})
        page.wait_for_timeout(500)
        eyebrow_box = page.locator(".snp-eyebrow").bounding_box()
        title_box = page.locator(".snp-title").bounding_box()
        stage_box = page.locator(".snp-stage").bounding_box()
        buy_box = page.locator(".snp-buy").bounding_box()
        order = [eyebrow_box["y"], title_box["y"], stage_box["y"], buy_box["y"]]
        req["mobile_stack"] = order == sorted(order) and stage_box["width"] > 300
        ok("mobile stacks copy, then stage, then buy column", req["mobile_stack"], [round(y) for y in order])
        normal_errors = list(errors)

        if fixture:
            p2 = browser.new_page(viewport={"width": 1280, "height": 900})
            p2.emulate_media(reduced_motion="reduce")
            p2.goto(url)
            p2.wait_for_selector("[data-state='ready']")
            p2.wait_for_timeout(1400)
            f1 = p2.evaluate("getComputedStyle(document.querySelector('.snp-float')).transform")
            p2.wait_for_timeout(700)
            f2 = p2.evaluate("getComputedStyle(document.querySelector('.snp-float')).transform")
            p2.locator(".snp-swatch").nth(1).click()
            p2.wait_for_timeout(700)
            word = p2.evaluate("""() => [...document.querySelectorAll('.snp-word')]
                 .filter(el => getComputedStyle(el).visibility === 'visible').map(el => el.textContent.trim()).join()""")
            p2.locator(".snp-cta").click()
            p2.wait_for_timeout(400)
            done = p2.locator(".snp-cta").get_attribute("data-state")
            req["reduced_motion"] = f1 == f2 and word == "Terracotta" and done == "done"
            ok("reduced motion: no float, changes still apply", req["reduced_motion"], f"float_equal={f1 == f2} word={word} cta={done}")
            p2.close()
        else:
            p3 = browser.new_page(viewport={"width": 1280, "height": 900})
            p3.route("**/api/products", lambda route: None)
            p3.goto(args.base_url + "/sneaker", wait_until="commit")
            p3.wait_for_timeout(700)
            req["loading"] = p3.locator("[data-state='loading']").count() == 1
            ok("loading state is explicit", req["loading"])
            p3.close()

            p4 = browser.new_page(viewport={"width": 1280, "height": 900})
            p4.route("**/api/products", lambda route: route.fulfill(status=500, content_type="application/json", body='{"error":"boom"}'))
            p4.goto(args.base_url + "/sneaker")
            p4.wait_for_selector("[data-state='error']", timeout=8000)
            retry = p4.get_by_role("button", name="Retry")
            req["error_retry"] = p4.locator("[role='alert']").count() == 1 and retry.count() == 1
            ok("error state shows an alert and Retry", req["error_retry"])
            p4.unroute("**/api/products")
            retry.click()
            p4.wait_for_selector("[data-state='ready']", timeout=10000)
            ok("retry recovers the hero", True)
            p4.close()

            p5 = browser.new_page(viewport={"width": 1280, "height": 900})
            p5.route("**/api/products", lambda route: route.fulfill(status=200, content_type="application/json", body="[]"))
            p5.goto(args.base_url + "/sneaker")
            p5.wait_for_selector("[data-state='empty']", timeout=8000)
            req["empty"] = "No catalogue rows yet" in p5.locator("[data-state='empty']").inner_text()
            ok("empty catalogue renders an explicit empty state", req["empty"])
            p5.close()

        req["console"] = len(errors) == 0
        ok("no console errors", req["console"], str(errors[:3]))
        version = browser.version
        browser.close()

    passed = sum(1 for value in req.values() if value)
    report = {
        "mode": args.mode,
        "component": "sneaker-product-hero",
        "browser": version,
        "url": url,
        "checks": checks,
        "requirements": req,
        "requirementCoverage": f"{passed}/{len(req)}",
        "screenshots": shots,
        "canonicalFiles": canonical_files(),
        "databaseVerified": not fixture,
        "unsupported": ["colourways", "image-gallery", "sizes", "per-size-price", "per-size-stock", "inventory", "ratings", "reviews", "cart-persistence"],
    }
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"{args.mode}: {passed}/{len(req)} requirements, {len(shots)} screenshots")
    failed = [c["name"] for c in checks if not c["passed"]]
    if failed:
        print("FAILED:", failed)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
