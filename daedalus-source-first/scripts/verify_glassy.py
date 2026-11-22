#!/usr/bin/env python3
"""Verify the Glassy Dashboard at /glassy in Chromium: rendering, backdrop asset, dock navigation,
period switching, search/notification dialogs, theme toggle, CSV export, reduced motion, responsive
layout, console and canonical hashes. Writes report.json + screenshots."""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BLOCK = ROOT / "foundation/web/src/components/blocks/glassy-dashboard"


def canonical_files():
    return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(BLOCK.rglob("*")) if p.is_file()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)

    checks, shots, errors = [], [], []
    req = {k: False for k in
           ("renders", "backdrop", "dock_nav", "period", "search_dialog", "notifications",
            "theme_toggle", "csv_export", "reduced_motion", "no_overflow", "console")}

    def ok(name, passed, note=""):
        checks.append({"name": name, "passed": bool(passed), "note": note})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        page.goto(args.base_url + "/glassy")
        page.wait_for_timeout(1800)

        expect(page.locator(".gd-app")).to_be_visible()
        heading = page.locator(".gd-view-head h1").first.inner_text().strip()
        req["renders"] = heading == "Command Center"
        ok("dashboard renders (Command Center)", req["renders"], heading)

        backdrop = page.evaluate(
            """() => { const img = document.querySelector('img.gd-background');
                 return img ? { src: img.currentSrc || img.src, loaded: img.complete && img.naturalWidth > 0 } : null; }"""
        )
        req["backdrop"] = bool(backdrop and backdrop["loaded"] and "/media/hero-dining.svg" in backdrop["src"])
        ok("local backdrop asset loads", req["backdrop"], json.dumps(backdrop))

        page.get_by_role("link", name="Trends", exact=True).first.click()
        page.wait_for_timeout(900)
        trends = page.locator(".gd-view-head h1").first.inner_text().strip()
        req["dock_nav"] = trends == "Trends" and page.evaluate("location.hash") == "#trends"
        ok("dock navigation switches views + hash", req["dock_nav"], f"{trends} / {page.evaluate('location.hash')}")

        page.get_by_role("link", name="Command Center", exact=True).first.click()
        page.wait_for_timeout(800)
        before = page.locator(".gd-balance-number").first.inner_text().strip()
        page.get_by_role("button", name="90 days", exact=True).click()
        page.wait_for_timeout(1200)
        after = page.locator(".gd-balance-number").first.inner_text().strip()
        req["period"] = before != after
        ok("period switch re-prices the dashboard", req["period"], f"{before} -> {after}")

        page.locator(".gd-ask").click()
        page.wait_for_timeout(600)
        expect(page.locator("dialog.gd-dialog")).to_be_visible()
        req["search_dialog"] = "Search" in page.locator("dialog.gd-dialog h2").first.inner_text()
        ok("search dialog opens", req["search_dialog"])
        page.locator("dialog.gd-dialog [aria-label='Close dialog']").click()
        page.wait_for_timeout(500)

        page.locator(".gd-notices").click()
        page.wait_for_timeout(600)
        expect(page.locator("dialog.gd-dialog")).to_be_visible()
        req["notifications"] = "Notifications" in page.locator("dialog.gd-dialog h2").first.inner_text()
        ok("notifications dialog opens", req["notifications"])
        page.keyboard.press("Escape")
        page.wait_for_timeout(500)

        page.get_by_role("button", name="Switch to dark theme").click()
        page.wait_for_timeout(500)
        req["theme_toggle"] = page.evaluate("document.querySelector('.gd-app').dataset.theme") == "dark"
        ok("theme toggle switches to dark", req["theme_toggle"])

        page.get_by_role("link", name="Trends", exact=True).first.click()
        page.wait_for_timeout(900)
        try:
            with page.expect_download(timeout=6000) as dl:
                page.locator(".gd-export").click()
            req["csv_export"] = dl.value.suggested_filename.startswith("atlas-trends-")
            ok("CSV export downloads", req["csv_export"], dl.value.suggested_filename)
        except Exception as cause:  # noqa: BLE001
            ok("CSV export downloads", False, str(cause))

        overflow = {}
        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(600)
            name = f"live-glassy-dashboard-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow[width] = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
            expect(page.locator(".gd-app")).to_be_visible()
        req["no_overflow"] = not any(overflow.values())
        ok("no horizontal overflow at 375/768/1280", req["no_overflow"], json.dumps(overflow))
        page.set_viewport_size({"width": 1280, "height": 900})

        normal_errors = list(errors)

        # Reduced motion: CSS animations collapse and the dashboard still works.
        p2 = browser.new_page(viewport={"width": 1280, "height": 900})
        p2.emulate_media(reduced_motion="reduce")
        p2.goto(args.base_url + "/glassy")
        p2.wait_for_timeout(1500)
        duration = p2.evaluate("getComputedStyle(document.querySelector('.gd-prompt')).animationDuration")
        p2.get_by_role("link", name="Metrics", exact=True).first.click()
        p2.wait_for_timeout(700)
        metrics = p2.locator(".gd-view-head h1").first.inner_text().strip()
        def seconds(value):
            parts = [v.strip() for v in value.split(",") if v.strip()]
            def one(v):
                if v.endswith("ms"):
                    return float(v[:-2]) / 1000
                if v.endswith("s"):
                    return float(v[:-1])
                return float("inf")
            return min(one(v) for v in parts) if parts else float("inf")
        req["reduced_motion"] = seconds(duration) <= 0.001 and metrics == "Metrics"
        ok("reduced motion disables the prompt animation, views still switch", req["reduced_motion"],
           f"animationDuration={duration} view={metrics}")
        p2.close()

        req["console"] = len(normal_errors) == 0
        ok("no console errors on the normal path", req["console"], str(normal_errors[:3]))
        version = browser.version
        browser.close()

    passed = sum(1 for v in req.values() if v)
    report = {
        "mode": "live",
        "browser": version,
        "checks": checks,
        "screenshots": shots,
        "requirements": req,
        "requirementCoverage": f"{passed}/{len(req)}",
        "canonicalFiles": canonical_files(),
        "databaseVerified": False,
        "errors": [c["name"] for c in checks if not c["passed"]],
    }
    (out / "live-glassy-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"glassy: {passed}/{len(req)} requirements, {len(shots)} screenshots")
    failures = [c["name"] for c in checks if not c["passed"]]
    if failures:
        print("FAILED:", failures)


if __name__ == "__main__":
    main()
