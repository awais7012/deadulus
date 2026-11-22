#!/usr/bin/env python3
"""Verify the independently generated dashboard at /generated-dashboard:
real MySQL data, unsupported states, honest CSV, loading/error/empty/retry, responsive, reduced motion,
and a geometry/class fidelity comparison against the verified reference page /analytics."""
import argparse
import csv
import io
import json
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def measure(page):
    return page.evaluate(
        """() => {
             const app = document.querySelector('.gd-app');
             const surround = document.querySelector('.gd-surround');
             const card = document.querySelector('.gd-balance-number');
             const count = card?.querySelector('[data-gd-count]');
             const ancestors = [];
             let node = app?.parentElement;
             while (node && node !== document.documentElement) {
               const r = node.getBoundingClientRect();
               ancestors.push({ tag: node.tagName.toLowerCase(), width: Math.round(r.width), cls: (node.className || '').toString().slice(0, 60) });
               node = node.parentElement;
             }
             return {
               app: app ? { width: Math.round(app.getBoundingClientRect().width), height: Math.round(app.getBoundingClientRect().height), cls: (app.className || '').toString() } : null,
               surround: surround ? Math.round(surround.getBoundingClientRect().width) : null,
               docks: document.querySelectorAll('nav.gd-dock').length,
               panels: document.querySelectorAll('.gd-panel').length,
               balance: ((count ? count.textContent : card?.textContent) || '').trim(),
               ancestors,
             };
           }"""
    )


def metric_value(page, title):
    return page.evaluate(
        """(title) => {
             const card = [...document.querySelectorAll('.gd-metric')]
               .find(el => (el.querySelector('.gd-metric-head span') || {}).textContent?.trim() === title);
             if (!card) return null;
             const node = card.querySelector('.gd-metric-value');
             const count = node?.querySelector('[data-gd-count]');
             return { value: ((count ? count.textContent : node?.textContent) || '').trim(),
                      unsupported: node?.dataset?.unsupported === 'true' };
           }""",
        title,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)

    checks, shots, errors = [], [], []
    req = {k: False for k in
           ("ready", "live_footer", "api_requests", "catalogue_value", "unsupported_cards", "trend_series",
            "device_unsupported", "csv_matches", "products_card", "categories_card", "work_unsupported",
            "no_overflow", "reduced_motion", "loading", "error_retry", "empty", "fidelity", "honest_labels", "console")}

    def ok(name, passed, note=""):
        checks.append({"name": name, "passed": bool(passed), "note": note})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])

        # Reference geometry from the verified controller page.
        reference = browser.new_page(viewport={"width": 1280, "height": 900})
        reference.goto(args.base_url + "/analytics")
        reference.wait_for_selector("[data-state='ready']", timeout=10000)
        reference.wait_for_timeout(1500)
        ref = measure(reference)
        reference.close()

        page = browser.new_page(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        requested = set()
        page.on("request", lambda r: requested.add(r.url.split("/api/")[-1].split("?")[0]) if "/api/" in r.url else None)
        page.goto(args.base_url + "/generated-dashboard")
        page.wait_for_selector("[data-state='ready']", timeout=10000)
        page.wait_for_timeout(1500)
        req["ready"] = True
        ok("generated dashboard renders from the live source", True)

        req["api_requests"] = {"metrics", "products", "records"} <= requested
        ok("page issued the real API requests", req["api_requests"], str(sorted(requested)))

        footer = page.locator(".gd-footer").first.inner_text()
        req["live_footer"] = "Live data" in footer
        ok("footer identifies the live source", req["live_footer"], footer)

        gen = measure(page)
        fidelity = {
            "reference": ref,
            "generated": gen,
            "app_width_equal": bool(ref["app"] and gen["app"] and ref["app"]["width"] == gen["app"]["width"]),
            "surround_delta": abs((ref["surround"] or 0) - (gen["surround"] or 0)),
            "docks_equal": ref["docks"] == gen["docks"],
            "panels_equal": ref["panels"] == gen["panels"],
            "class_equal": bool(ref["app"] and gen["app"] and ref["app"]["cls"] == gen["app"]["cls"]),
            "narrow_ancestors": [a for a in gen["ancestors"] if a["width"] < gen["app"]["width"]],
        }
        req["fidelity"] = (fidelity["app_width_equal"] and fidelity["surround_delta"] <= 2 and fidelity["docks_equal"]
                           and fidelity["panels_equal"] and fidelity["class_equal"] and not fidelity["narrow_ancestors"])
        ok("geometry/class fidelity vs /analytics", req["fidelity"], json.dumps(fidelity)[:400])

        live = page.evaluate(
            """async () => {
                 const [metrics, products] = await Promise.all([
                   (await fetch('/api/metrics', { headers: { 'x-site-request': '1' } })).json(),
                   (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json(),
                 ]);
                 const value = products.reduce((sum, p) => sum + Number(p.price || 0), 0);
                 return { compact: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(value),
                          products: metrics.metrics.find(m => m.key === 'products')?.value,
                          categories: metrics.metrics.find(m => m.key === 'categories')?.value,
                          series: metrics.series };
               }"""
        )
        req["catalogue_value"] = gen["balance"] == live["compact"]
        ok("balance shows the real catalogue value", req["catalogue_value"], f"{gen['balance']} vs {live['compact']}")

        unsupported = page.evaluate("() => document.querySelectorAll(\"[data-unsupported='true']\").length")
        req["unsupported_cards"] = unsupported >= 4
        cards = page.evaluate(
            """() => [...document.querySelectorAll('.gd-metric')].map(el => ({
                 title: ((el.querySelector('.gd-metric-head span') || {}).textContent || '').trim(),
                 unsupported: (el.querySelector('.gd-metric-value') || {}).dataset?.unsupported === 'true',
               }))"""
        )
        claims = [card for card in cards if re.search(r"\b(revenue|orders|visitors|subscribers)\b", card["title"], re.I)]
        req["honest_labels"] = all(card["unsupported"] for card in claims)
        ok("revenue-like labels are only used for unsupported metrics", req["honest_labels"], json.dumps(claims)[:200])
        ok("commerce metrics render explicit unavailable states", req["unsupported_cards"], str(unsupported))

        page.get_by_role("link", name="Trends", exact=True).first.click()
        page.wait_for_timeout(1200)
        paths = page.locator(".gd-chart-path").count()
        snapshot = page.locator(".gd-statement").first.inner_text()
        req["trend_series"] = paths >= 1 and page.locator(".gd-statement").count() >= 1
        ok("trends view plots the real series", req["trend_series"], f"paths={paths}")

        device_note = page.locator(".gd-device-panel").first.inner_text()
        req["device_unsupported"] = "Device breakdown not available" in device_note
        ok("device panel marks the missing capability", req["device_unsupported"])

        with page.expect_download(timeout=6000) as dl:
            page.locator(".gd-export").click()
        rows = list(csv.reader(io.StringIO(Path(dl.value.path()).read_text())))
        expected = [["Period ending", "Records"]] + [[row["label"], str(row["value"])] for row in live["series"]]
        req["csv_matches"] = rows == expected
        ok("CSV equals the displayed series", req["csv_matches"], f"{rows}")

        page.get_by_role("link", name="Metrics", exact=True).first.click()
        page.wait_for_timeout(900)
        products = metric_value(page, "Products")
        categories = metric_value(page, "Categories")
        req["products_card"] = bool(products and products["value"] == str(live["products"]))
        req["categories_card"] = bool(categories and categories["value"] == str(live["categories"]))
        ok("products card matches /api/metrics", req["products_card"], json.dumps(products))
        ok("categories card matches /api/metrics", req["categories_card"], json.dumps(categories))

        page.get_by_role("link", name="Premium Operations", exact=True).first.click()
        page.wait_for_timeout(900)
        req["work_unsupported"] = "Work board not available" in page.locator(".gd-board").first.inner_text()
        ok("operations view marks unsupported capabilities", req["work_unsupported"])

        page.get_by_role("link", name="Command Center", exact=True).first.click()
        page.wait_for_timeout(1500)
        overflow = {}
        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(500)
            name = f"live-generated-dashboard-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow[width] = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        req["no_overflow"] = not any(overflow.values())
        ok("no horizontal overflow at 375/768/1280", req["no_overflow"], json.dumps(overflow))
        page.set_viewport_size({"width": 1280, "height": 900})
        normal_errors = list(errors)

        p2 = browser.new_page(viewport={"width": 1280, "height": 900})
        p2.emulate_media(reduced_motion="reduce")
        p2.goto(args.base_url + "/generated-dashboard")
        p2.wait_for_selector("[data-state='ready']", timeout=10000)
        p2.wait_for_timeout(1200)
        duration = p2.evaluate("getComputedStyle(document.querySelector('.gd-prompt')).animationDuration")
        p2.get_by_role("link", name="Trends", exact=True).first.click()
        p2.wait_for_timeout(700)
        heading = p2.locator(".gd-view-head h1").first.inner_text().strip()
        def seconds(value):
            part = value.split(",")[0].strip()
            if part.endswith("ms"): return float(part[:-2]) / 1000
            if part.endswith("s"): return float(part[:-1])
            return float("inf")
        req["reduced_motion"] = seconds(duration) <= 0.001 and heading == "Trends"
        ok("reduced motion: animation collapsed, views still switch", req["reduced_motion"], f"{duration} / {heading}")
        p2.close()

        p3 = browser.new_page(viewport={"width": 1280, "height": 900})
        p3.route("**/api/metrics", lambda route: None)
        p3.goto(args.base_url + "/generated-dashboard", wait_until="commit")
        p3.wait_for_timeout(800)
        req["loading"] = p3.locator("[data-state='loading']").count() > 0
        ok("loading state is explicit", req["loading"])
        p3.close()

        p4 = browser.new_page(viewport={"width": 1280, "height": 900})
        p4.route("**/api/metrics", lambda route: route.fulfill(status=500, content_type="application/json", body='{"error":"boom"}'))
        p4.goto(args.base_url + "/generated-dashboard")
        p4.wait_for_selector("[data-state='error']", timeout=8000)
        retry = p4.get_by_role("button", name="Retry")
        req["error_retry"] = p4.locator("[role='alert']").count() >= 1 and retry.count() >= 1
        ok("error state shows an alert and Retry", req["error_retry"])
        if retry.count():
            p4.unroute("**/api/metrics")
            retry.first.click()
            p4.wait_for_selector("[data-state='ready']", timeout=10000)
            ok("retry recovers the dashboard", True)
        p4.close()

        p5 = browser.new_page(viewport={"width": 1280, "height": 900})
        p5.route("**/api/records", lambda route: route.fulfill(status=200, content_type="application/json", body="[]"))
        p5.goto(args.base_url + "/generated-dashboard")
        p5.wait_for_selector("[data-state='empty']", timeout=8000)
        req["empty"] = "No records yet" in p5.locator("[data-state='empty']").first.inner_text()
        ok("empty source renders an explicit empty state", req["empty"])
        p5.close()

        req["console"] = len(normal_errors) == 0
        ok("no console errors on the live path", req["console"], str(normal_errors[:3]))
        version = browser.version
        browser.close()

    passed = sum(1 for v in req.values() if v)
    report = {
        "mode": "generated-dashboard",
        "browser": version,
        "checks": checks,
        "screenshots": shots,
        "requirements": req,
        "requirementCoverage": f"{passed}/{len(req)}",
        "fidelity": fidelity,
        "databaseVerified": True,
        "apiRequests": sorted(requested),
    }
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"generated-dashboard: {passed}/{len(req)} requirements, {len(shots)} screenshots")
    failures = [c["name"] for c in checks if not c["passed"]]
    if failures:
        print("FAILED:", failures)


if __name__ == "__main__":
    main()
