#!/usr/bin/env python3
"""Verify the independently generated product page (/generated-product).

Checks: the controller mounted the verified Sneaker Product Hero (not a replacement), real footwear
data, colourway selection, pricing, the model-authored content module, inventory-unknown honesty
(no confirmed SOLD OUT, disabled purchase, explicit explanation), source fidelity against the same
binding without the override, component-hash equality with the active release, responsive layout,
reduced motion, loading/error/empty states and console cleanliness.
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
UNSUPPORTED = ["colourways", "image-gallery", "sizes", "per-size-price", "per-size-stock", "inventory", "ratings", "reviews", "cart-persistence"]


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def measure(page):
    return page.evaluate(
        """() => {
             const box = (sel) => { const el = document.querySelector(sel); if (!el) return null;
               const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
             return { root: box('.snp-root'), title: box('.snp-title'), stage: box('.snp-stage'),
                      rootClass: (document.querySelector('.snp-root') || {}).className || '',
                      swatches: document.querySelectorAll('.snp-swatch').length };
           }"""
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--base-url", required=True)
    ap.add_argument("--evidence", type=Path, required=True)
    args = ap.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)

    checks, shots, errors = [], [], []
    req = {}

    def ok(name, passed, note=""):
        checks.append({"name": name, "passed": bool(passed), "note": str(note)[:300]})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])

        reference = browser.new_page(viewport={"width": 1280, "height": 900})
        reference.goto(args.base_url + "/sneaker")
        reference.wait_for_selector("[data-state='ready']", timeout=10000)
        reference.wait_for_timeout(1200)
        ref = measure(reference)
        reference.close()

        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        requested = set()
        page.on("request", lambda r: requested.add(r.url.split("/api/")[-1].split("?")[0]) if "/api/" in r.url else None)
        page.goto(args.base_url + "/generated-product")
        page.wait_for_selector("[data-state='ready']", timeout=12000)
        page.wait_for_timeout(1500)

        rows = page.evaluate("""async () => await (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json()""")
        footwear = [row for row in rows if row["category"] == "Footwear"]
        primary = footwear[0] if footwear else None

        req["hero_mounted"] = page.locator(".snp-root").count() == 1
        ok("verified hero is mounted exactly once", req["hero_mounted"])
        leak_patterns = ["sha256", "block.sneaker", "schema", "test data", "unsupported in this source", "mysql",
                         "express", "component source", "hashes", "registry", "intake", "provenance", "pottery",
                         "seed-footwear", "inventory is unknown", "scoped controller stylesheet"]
        customer_text = page.locator("body").inner_text().lower()
        leaks = sorted({word for word in leak_patterns if word in customer_text})
        req["no_diagnostics_leak"] = len(leaks) == 0
        ok("customer view exposes no internal diagnostics", req["no_diagnostics_leak"], str(leaks))
        req["api_requests"] = "products" in requested
        ok("page read the real catalogue", req["api_requests"], str(sorted(requested)))

        title = page.locator(".snp-title").inner_text().strip()
        price = page.locator(".snp-price").inner_text().strip()
        req["real_product"] = bool(primary) and title == primary["name"] and price == "$" + str(primary["price"])
        ok("hero shows the real footwear row (name + price)", req["real_product"], f"{title!r} {price}")

        swatches = page.locator(".snp-swatch").count()
        req["colourway_selection"] = swatches == len(footwear) and swatches >= 2
        page.locator(".snp-swatch").nth(1).click()
        page.wait_for_timeout(1300)
        stage_src = page.evaluate("""() => [...document.querySelectorAll('.snp-float .snp-shoe')]
             .filter(el => getComputedStyle(el).visibility === 'visible').map(el => el.getAttribute('src')).join()""")
        req["colourway_selection"] = req["colourway_selection"] and "sneaker-silhouette-b" in stage_src
        ok("colourway selection swaps the real second-row image", req["colourway_selection"], f"{swatches} swatches / {stage_src}")

        story = page.locator("[data-generated-story]")
        details = page.locator("[data-generated-details] > *")
        heading = page.locator("h1").first.inner_text().strip()
        intro = page.locator("[data-generated-intro]").inner_text().strip()
        req["model_authored_content"] = (story.count() == 1 and len(story.first.inner_text().strip()) > 40
                                         and details.count() >= 1 and len(heading) > 3 and len(intro) > 30 and heading != title)
        ok("model-authored content module is rendered", req["model_authored_content"],
           f"story={len(story.first.inner_text())}ch details={details.count()} h1={heading!r}")

        stock_visibility = page.evaluate("getComputedStyle(document.querySelector('.snp-stock')).visibility")
        cta_after = page.evaluate("getComputedStyle(document.querySelector('.snp-cta'), '::after').content")
        cta_disabled = page.locator(".snp-cta").is_disabled()
        purchase_note = page.locator("[data-purchase-note]").inner_text()
        visible_body = page.locator("body").inner_text()
        cta_fits = page.evaluate("() => { const el = document.querySelector('.snp-cta'); return el.scrollWidth <= el.clientWidth + 2; }")
        req["inventory_unknown"] = (stock_visibility == "hidden" and "UNAVAILABLE" in cta_after and cta_fits
                                    and cta_disabled and re.search(r"not available|isn’t available", purchase_note, re.I) is not None
                                    and "Sold out in this colour" not in visible_body)
        ok("unknown stock is not presented as SOLD OUT and purchase is disabled", req["inventory_unknown"],
           f"stock={stock_visibility} cta={cta_after[:40]} fits={cta_fits} disabled={cta_disabled}")

        req["no_fabricated_numbers"] = page.locator(".snp-count").inner_text().strip() == "(0)"
        ok("no invented rating or review count", req["no_fabricated_numbers"])

        inspector = browser.new_page(viewport={"width": 1280, "height": 900})
        inspector.goto(args.base_url + "/generated-product?inspect=1")
        inspector.wait_for_selector("[data-inspector='true']", timeout=12000)
        inspector.wait_for_timeout(600)
        unsupported = inspector.locator("[data-unsupported]").inner_text()
        req["inspector_available"] = (inspector.locator("[data-backed-by]").count() >= 1
                                      and inspector.locator("[data-withheld] , [data-withheld-details]").count() >= 1)
        ok("development inspector carries the diagnostics and any withheld copy", req["inspector_available"])
        inspector.close()
        req["unsupported_listed"] = all(word in unsupported for word in UNSUPPORTED)
        ok("every unsupported capability is named", req["unsupported_listed"], unsupported[:110])

        gen = measure(page)

        def relative(box, root):
            """Position inside the hero (the generated page legitimately has copy above it) plus size."""
            if not box or not root:
                return None
            return [box[0] - root[0], box[1] - root[1], box[2], box[3]]

        fidelity = {
            "reference": ref, "generated": gen,
            "root_size_equal": ref["root"][2:] == gen["root"][2:] if ref["root"] and gen["root"] else False,
            "title_relative_delta": ([abs(a - b) for a, b in zip(relative(gen["title"], gen["root"]), relative(ref["title"], ref["root"]))]
                                     if gen["title"] and ref["title"] else None),
            "stage_relative_delta": ([abs(a - b) for a, b in zip(relative(gen["stage"], gen["root"]), relative(ref["stage"], ref["root"]))]
                                     if gen["stage"] and ref["stage"] else None),
            "swatches_equal": ref["swatches"] == gen["swatches"],
            "override_applied": "snp-inventory-unknown" in gen["rootClass"] and "snp-root" in gen["rootClass"],
        }
        req["source_fidelity"] = (fidelity["root_size_equal"] and fidelity["swatches_equal"] and fidelity["override_applied"]
                                 and all(delta <= 1 for delta in fidelity["title_relative_delta"] or [9])
                                 and all(delta <= 1 for delta in fidelity["stage_relative_delta"] or [9]))
        ok("component geometry matches the same binding without the override", req["source_fidelity"], json.dumps(fidelity)[:260])

        pointer = json.loads((ROOT / "registry" / "active" / "block.sneaker-product-hero.json").read_text())
        release_hashes = json.loads((ROOT / "registry" / "releases" / "block.sneaker-product-hero" / pointer["version"] / "hashes.json").read_text())
        app_component = ROOT / "foundation/web/src/components/blocks/sneaker-product-hero/sneaker-product-hero.tsx"
        req["component_unmodified"] = sha256(app_component) == release_hashes["canonical/sneaker-product-hero.tsx"]
        ok("mounted component source is byte-identical to the active release", req["component_unmodified"], sha256(app_component)[:16])

        overflow = {}
        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(500)
            name = f"generated-product-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow[width] = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        req["responsive"] = not any(overflow.values())
        ok("no horizontal overflow at 375/768/1280", req["responsive"], json.dumps(overflow))
        page.set_viewport_size({"width": 1280, "height": 900})
        live_errors = list(errors)

        p2 = browser.new_page(viewport={"width": 1280, "height": 900})
        p2.emulate_media(reduced_motion="reduce")
        p2.goto(args.base_url + "/generated-product")
        p2.wait_for_selector("[data-state='ready']", timeout=12000)
        p2.wait_for_timeout(1300)
        f1 = p2.evaluate("getComputedStyle(document.querySelector('.snp-float')).transform")
        p2.wait_for_timeout(600)
        f2 = p2.evaluate("getComputedStyle(document.querySelector('.snp-float')).transform")
        p2.locator(".snp-swatch").nth(1).click()
        p2.wait_for_timeout(800)
        word_ok = p2.evaluate("""() => [...document.querySelectorAll('.snp-word')]
             .filter(el => getComputedStyle(el).visibility === 'visible').map(el => el.textContent.trim()).join()""")
        req["reduced_motion"] = f1 == f2 and len(word_ok) > 0
        ok("reduced motion: no float, colourway still switches", req["reduced_motion"], f"{f1 == f2} / {word_ok}")
        p2.close()

        p3 = browser.new_page(viewport={"width": 1280, "height": 900})
        p3.route("**/api/products", lambda route: None)
        p3.goto(args.base_url + "/generated-product", wait_until="commit")
        p3.wait_for_timeout(800)
        req["loading"] = p3.locator("[data-state='loading']").count() == 1
        ok("loading state is explicit", req["loading"])
        p3.close()

        p4 = browser.new_page(viewport={"width": 1280, "height": 900})
        p4.route("**/api/products", lambda route: route.fulfill(status=500, content_type="application/json", body='{"error":"boom"}'))
        p4.goto(args.base_url + "/generated-product")
        p4.wait_for_selector("[data-state='error']", timeout=9000)
        retry = p4.get_by_role("button", name="Retry")
        req["error_retry"] = p4.locator("[role='alert']").count() == 1 and retry.count() == 1
        ok("error state shows an alert and Retry", req["error_retry"])
        p4.unroute("**/api/products")
        retry.click()
        p4.wait_for_selector("[data-state='ready']", timeout=12000)
        ok("retry recovers the page", True)
        p4.close()

        p5 = browser.new_page(viewport={"width": 1280, "height": 900})
        p5.route("**/api/products", lambda route: route.fulfill(status=200, content_type="application/json", body="[]"))
        p5.goto(args.base_url + "/generated-product")
        p5.wait_for_selector("[data-state='empty']", timeout=9000)
        req["empty"] = True
        ok("empty catalogue renders an explicit empty state", True)
        p5.close()

        req["console"] = len(live_errors) == 0
        ok("no console errors", req["console"], str(live_errors[:3]))
        version = browser.version
        browser.close()

    passed = sum(1 for value in req.values() if value)
    report = {
        "mode": "generated-product",
        "browser": version,
        "url": args.base_url + "/generated-product",
        "checks": checks,
        "requirements": req,
        "requirementCoverage": f"{passed}/{len(req)}",
        "screenshots": shots,
        "fidelity": fidelity,
        "assetDisclosure": "The component's original demo inlined three WebP colourway images that were never delivered; bundled neutral silhouettes are used and no pixel equivalence with those assets is claimed.",
        "databaseVerified": True,
    }
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"generated-product: {passed}/{len(req)} requirements, {len(shots)} screenshots")
    failed = [check["name"] for check in checks if not check["passed"]]
    if failed:
        print("FAILED:", failed)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
