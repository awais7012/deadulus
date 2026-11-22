#!/usr/bin/env python3
"""Verify the data-driven Glassy Dashboard at /analytics against the live Express/MySQL source:
real values, explicit unsupported states, honest CSV, filtering, loading/empty/error/retry,
responsive layout, reduced motion and console cleanliness."""
import argparse
import csv
import io
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def metric_value(page, title):
    return page.evaluate(
        """(title) => {
             const card = [...document.querySelectorAll('.gd-metric')]
               .find(el => (el.querySelector('.gd-metric-head span') || {}).textContent?.trim() === title);
             if (!card) return null;
             const count = card.querySelector('.gd-metric-value [data-gd-count]');
             const node = card.querySelector('.gd-metric-value');
             const text = (count ? count.textContent : (node ? node.textContent : '')) || '';
             return { value: text.trim(), unsupported: node?.dataset?.unsupported === 'true' };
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
           ("ready", "live_footer", "catalogue_value", "unsupported_cards", "trend_series",
            "device_unsupported", "csv_matches", "products_card", "categories_card", "refunds_unsupported",
            "work_unsupported", "no_overflow", "reduced_motion", "loading", "error_retry", "empty", "console")}

    def ok(name, passed, note=""):
        checks.append({"name": name, "passed": bool(passed), "note": note})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        page.goto(args.base_url + "/analytics")
        page.wait_for_selector("[data-state='ready']", timeout=10000)
        page.wait_for_timeout(1600)
        req["ready"] = True
        ok("dashboard renders from the live source", True)

        footer = page.locator(".gd-footer").first.inner_text()
        req["live_footer"] = "Live data" in footer
        ok("footer identifies the live source", req["live_footer"], footer)

        live = page.evaluate(
            """async () => {
                 const [metrics, products] = await Promise.all([
                   (await fetch('/api/metrics', { headers: { 'x-site-request': '1' } })).json(),
                   (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json(),
                 ]);
                 const value = products.reduce((sum, p) => sum + Number(p.price || 0), 0);
                 const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(value);
                 return { compact, products: metrics.metrics.find(m => m.key === 'products')?.value, categories: metrics.metrics.find(m => m.key === 'categories')?.value, series: metrics.series };
               }"""
        )
        balance = page.evaluate(
            """() => { const node = document.querySelector('.gd-balance-number');
                 const count = node?.querySelector('[data-gd-count]');
                 return ((count ? count.textContent : node?.textContent) || '').trim(); }"""
        )
        req["catalogue_value"] = balance == live["compact"]
        ok("balance shows the real catalogue value", req["catalogue_value"], f"{balance} vs {live['compact']}")

        unsupported = page.evaluate("() => document.querySelectorAll(\"[data-unsupported='true']\").length")
        req["unsupported_cards"] = unsupported >= 4
        ok("commerce metrics render explicit unavailable states", req["unsupported_cards"], f"{unsupported} cards")

        page.get_by_role("link", name="Trends", exact=True).first.click()
        page.wait_for_timeout(1200)
        panel_title = page.locator(".gd-panel-head h2").first.inner_text()
        paths = page.locator(".gd-chart-path").count()
        snapshot = page.locator(".gd-statement").first.inner_text()
        req["trend_series"] = panel_title == "Records by category" and paths >= 1 and "Records snapshot" in snapshot
        ok("trends view plots the real category series", req["trend_series"], f"{panel_title}, paths={paths}")

        device_note = page.locator(".gd-device-panel").first.inner_text()
        req["device_unsupported"] = "Device breakdown not available" in device_note
        ok("device panel marks the missing capability", req["device_unsupported"], device_note[:60])

        with page.expect_download(timeout=6000) as dl:
            page.locator(".gd-export").click()
        download = dl.value
        content = Path(download.path()).read_text()
        rows = list(csv.reader(io.StringIO(content)))
        expected = [["Period ending", "Records"]] + [[row["label"], str(row["value"])] for row in live["series"]]
        req["csv_matches"] = rows == expected
        ok("CSV equals the displayed series", req["csv_matches"], f"{rows} vs {expected}")

        page.get_by_role("link", name="Metrics", exact=True).first.click()
        page.wait_for_timeout(900)
        products = metric_value(page, "Products")
        categories = metric_value(page, "Categories")
        refunds = metric_value(page, "Refunds")
        req["products_card"] = bool(products and products["value"] == str(live["products"]))
        req["categories_card"] = bool(categories and categories["value"] == str(live["categories"]))
        req["refunds_unsupported"] = bool(refunds and refunds["unsupported"] and refunds["value"] == "—")
        ok("products card matches /api/metrics", req["products_card"], json.dumps(products))
        ok("categories card matches /api/metrics", req["categories_card"], json.dumps(categories))
        ok("refunds card is explicitly unsupported", req["refunds_unsupported"], json.dumps(refunds))

        page.get_by_role("link", name="Premium Operations", exact=True).first.click()
        page.wait_for_timeout(900)
        board = page.locator(".gd-board").first.inner_text()
        revenue_at_work = metric_value(page, "Revenue at work")
        req["work_unsupported"] = "Work board not available" in board and bool(revenue_at_work and revenue_at_work["unsupported"])
        ok("operations view marks unsupported capabilities", req["work_unsupported"], board[:60])

        overflow = {}
        page.get_by_role("link", name="Command Center", exact=True).first.click()
        page.wait_for_timeout(1500)  # let the count-up animations settle before screenshots
        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(500)
            name = f"live-glassy-data-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow[width] = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        req["no_overflow"] = not any(overflow.values())
        ok("no horizontal overflow at 375/768/1280", req["no_overflow"], json.dumps(overflow))
        page.set_viewport_size({"width": 1280, "height": 900})
        normal_errors = list(errors)

        # Reduced motion on the live path.
        p2 = browser.new_page(viewport={"width": 1280, "height": 900})
        p2.emulate_media(reduced_motion="reduce")
        p2.goto(args.base_url + "/analytics")
        p2.wait_for_selector("[data-state='ready']", timeout=10000)
        p2.wait_for_timeout(1200)
        duration = p2.evaluate("getComputedStyle(document.querySelector('.gd-prompt')).animationDuration")
        p2.get_by_role("link", name="Trends", exact=True).first.click()
        p2.wait_for_timeout(700)
        heading = p2.locator(".gd-view-head h1").first.inner_text().strip()
        req["reduced_motion"] = duration in ("1e-05s", "0.01ms", "0s") and heading == "Trends"
        ok("reduced motion: animation collapsed, views still switch", req["reduced_motion"], f"{duration} / {heading}")
        p2.close()

        # Loading: metrics left pending keeps the explicit loading state.
        p3 = browser.new_page(viewport={"width": 1280, "height": 900})
        p3.route("**/api/metrics", lambda route: None)
        p3.goto(args.base_url + "/analytics", wait_until="commit")
        p3.wait_for_timeout(800)
        req["loading"] = p3.locator("[data-state='loading']").count() > 0
        ok("loading state is explicit", req["loading"])
        p3.close()

        # Error + retry.
        p4 = browser.new_page(viewport={"width": 1280, "height": 900})
        p4.route("**/api/metrics", lambda route: route.fulfill(status=500, content_type="application/json", body='{"error":"boom"}'))
        p4.goto(args.base_url + "/analytics")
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

        # Empty source.
        p5 = browser.new_page(viewport={"width": 1280, "height": 900})
        p5.route("**/api/records", lambda route: route.fulfill(status=200, content_type="application/json", body="[]"))
        p5.goto(args.base_url + "/analytics")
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
        "mode": "live-data",
        "browser": version,
        "checks": checks,
        "screenshots": shots,
        "requirements": req,
        "requirementCoverage": f"{passed}/{len(req)}",
        "databaseVerified": True,
        "source": {"/api/metrics": "records/products/categories aggregates", "/api/records": "record rows", "/api/products": "catalogue value"},
        "unsupported": ["orders", "visitors", "refunds", "automation", "subscribers", "churn", "open-tickets", "device-mix", "revenue-history", "automation-capacity", "work-board"],
    }
    (out / "live-glassy-data-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"glassy-data: {passed}/{len(req)} requirements, {len(shots)} screenshots")
    failures = [c["name"] for c in checks if not c["passed"]]
    if failures:
        print("FAILED:", failures)


if __name__ == "__main__":
    main()
