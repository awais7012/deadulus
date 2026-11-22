#!/usr/bin/env python3
"""Behavioural verification of a structured page: hero slot, catalogue slot, motion CTA.

Single page/context (stable under --single-process). Requirement coverage is measured by what the
browser actually does, not by slot names in source.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "foundation" / "api"
ENV_PATH = ROOT / ".env"
TEST_DB = "daedalus_app_test"


def load_env(path):
    values = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key] = value
    return values


def node(script, env, *args):
    return subprocess.run(["node", str(script), *args], cwd=API, env=env, capture_output=True, text=True, check=True).stdout


def wait_health(base, timeout=30):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(base + "/api/health", timeout=2) as response:
                if response.status == 200:
                    return
        except (urllib.error.URLError, OSError):
            time.sleep(0.3)
    raise RuntimeError("API did not become healthy")


def transform_of(locator):
    return locator.evaluate("el => getComputedStyle(el).transform")


def measure_motion(page, cta):
    cta.scroll_into_view_if_needed()
    box = cta.bounding_box()
    if not box:
        return None, None
    before = transform_of(cta)
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.move(box["x"] + box["width"] / 2 + 60, box["y"] + box["height"] / 2 + 30, steps=10)
    page.wait_for_timeout(600)
    after = transform_of(cta)
    return before, after


def hero_cta(hero):
    buttons = hero.get_by_role("button")
    if buttons.count() > 0:
        return buttons.first
    links = hero.get_by_role("link")
    if links.count() > 0:
        return links.first
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, required=True)
    parser.add_argument("--port", type=int, default=4391)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()

    env = load_env(ENV_PATH)
    evidence = args.evidence
    evidence.mkdir(parents=True, exist_ok=True)
    project = args.project.resolve()
    dist = project / "dist"
    if not (dist / "index.html").is_file():
        print(f"no build at {dist}", file=sys.stderr)
        return 2

    test_env = {**os.environ, **env, "NODE_ENV": "test", "DB_NAME": TEST_DB, "API_PORT": str(args.port), "WEB_DIST": str(dist)}
    node(API / "scripts" / "reset-db.mjs", test_env)

    log = (evidence / "server.log").open("w")
    server = subprocess.Popen(["node", str(API / "dist" / "server.js")], cwd=API, env=test_env, stdout=log, stderr=subprocess.STDOUT)
    base = f"http://127.0.0.1:{args.port}"
    report = {"checks": [], "errors": [], "apiRequests": [], "imageFailures": [], "coverage": None}
    try:
        wait_health(base)
        products = json.loads(node(API / "scripts" / "db-query.mjs", test_env, "products"))
        product_names = [row["name"] for row in products]
        report["productNames"] = product_names

        def check(name, condition):
            report["checks"].append({"name": name, "passed": bool(condition)})
            print(("PASS  " if condition else "FAIL  ") + name)

        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(args=["--single-process", "--in-process-gpu", "--disable-gpu"])
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            page.set_default_timeout(7000)
            page.on("pageerror", lambda e: report["errors"].append(f"pageerror: {e}"))
            page.on("console", lambda m: report["errors"].append(f"console: {m.text}") if m.type == "error" else None)
            page.on(
                "response",
                lambda r: report["apiRequests"].append({"url": r.url, "status": r.status})
                if "/api/products" in r.url
                else (
                    report["imageFailures"].append({"url": r.url, "status": r.status})
                    if r.request.resource_type == "image" and r.status >= 400
                    else None
                ),
            )
            page.on("requestfailed", lambda r: report["imageFailures"].append({"url": r.url, "status": "failed"}) if r.resource_type == "image" else None)

            page.goto(base + "/generated")
            page.wait_for_timeout(1400)
            body = page.inner_text("body")
            check("page renders content", len(body.strip()) > 40)

            hero = page.locator('[data-slot="hero"]')
            hero_visible = hero.count() > 0
            heading_text = ""
            hero_copy = ""
            if hero_visible:
                heading = hero.locator("h1, h2").first
                if heading.count() > 0:
                    heading_text = heading.inner_text().strip()
                paragraphs = hero.locator("p")
                if paragraphs.count() > 0:
                    hero_copy = paragraphs.first.inner_text().strip()
            check("hero has a real heading", len(heading_text) >= 8)
            check("hero has supporting copy", len(hero_copy) >= 20)
            cta = hero_cta(hero) if hero_visible else None
            check("hero has a call-to-action", cta is not None)

            animated = False
            if cta is not None:
                try:
                    before, after = measure_motion(page, cta)
                    animated = before is not None and after is not None and before != after
                except Exception as error:  # noqa: BLE001
                    report["errors"].append(f"motion probe: {error}")
            check("animated CTA (motion on pointer move)", animated)

            reduced_ok = True
            if animated:
                try:
                    page.emulate_media(reduced_motion="reduce")
                    page.reload()
                    page.wait_for_timeout(900)
                    rhero = page.locator('[data-slot="hero"]')
                    rcta = hero_cta(rhero) if rhero.count() > 0 else None
                    if rcta is not None:
                        rbefore, rafter = measure_motion(page, rcta)
                        reduced_ok = rbefore == rafter
                except Exception as error:  # noqa: BLE001
                    reduced_ok = False
                    report["errors"].append(f"reduced-motion probe: {error}")
                finally:
                    page.emulate_media(reduced_motion="no-preference")
                    page.reload()
                    page.wait_for_timeout(900)
            check("animated CTA respects reduced motion", reduced_ok)

            check("navigation present (2+ links)", page.get_by_role("link").count() >= 2)

            catalogue = page.locator('[data-slot="catalogue"]')
            catalogue_text = catalogue.inner_text() if catalogue.count() > 0 else ""
            check("catalogue slot shows MySQL products", any(name in catalogue_text for name in product_names))
            api_used = any(row["status"] < 400 for row in report["apiRequests"])
            check("catalogue API used (GET /api/products 2xx)", api_used)
            check("product descriptions present", len(catalogue_text) > 60)

            for width in (375, 768, 1280):
                page.set_viewport_size({"width": width, "height": 900})
                overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
                check(f"no horizontal overflow at {width}px", not overflow)
                page.screenshot(path=str(evidence / f"generated-{width}.png"), full_page=True)
            page.set_viewport_size({"width": 1280, "height": 900})

            # Console errors are judged on the NORMAL phase; the failure/empty probes below
            # intentionally produce network errors and must not count against the page.
            normal_errors = list(report["errors"])
            report["normalPhaseErrors"] = normal_errors

            # API failure state (same page; abort then unroute)
            page.route("**/api/products", lambda route: route.abort())
            page.goto(base + "/generated")
            page.wait_for_timeout(1200)
            fcat = page.locator('[data-slot="catalogue"]')
            ftext = fcat.inner_text() if fcat.count() > 0 else page.inner_text("body")
            check("API failure state renders", bool(re.search(r"error|fail|unavailable|retry|problem|try again", ftext, re.I)))
            page.unroute("**/api/products")

            # Empty state (same page; truncate then reload)
            node(API / "scripts" / "db-exec.mjs", test_env, "truncate-products")
            page.goto(base + "/generated")
            page.wait_for_timeout(1200)
            ecat = page.locator('[data-slot="catalogue"]')
            etext = ecat.inner_text() if ecat.count() > 0 else ""
            empty_ok = bool(re.search(r"no products|no items|empty|nothing|no results|0 products", etext, re.I)) or (
                not any(name in etext for name in product_names) and len(etext.strip()) > 0
            )
            check("empty state renders", empty_ok)
            page.screenshot(path=str(evidence / "generated-empty.png"), full_page=True)

            context.close()
            browser.close()

        check("no uncaught browser errors", not report.get("normalPhaseErrors", report["errors"]))
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
        log.close()

    by_name = {c["name"]: c["passed"] for c in report["checks"]}
    requirements = {
        "hero": bool(by_name.get("hero has a real heading")) and bool(by_name.get("hero has supporting copy")),
        "animatedCta": bool(by_name.get("animated CTA (motion on pointer move)")),
        "navigation": bool(by_name.get("navigation present (2+ links)")),
        "catalogue": bool(by_name.get("catalogue slot shows MySQL products")),
        "catalogueApi": bool(by_name.get("catalogue API used (GET /api/products 2xx)")),
    }
    report["requirements"] = requirements
    report["requirementCoverage"] = f"{sum(1 for v in requirements.values() if v)}/5"
    report["coverage"] = {"passed": sum(1 for c in report["checks"] if c["passed"]), "total": len(report["checks"])}
    (evidence / "report.json").write_text(json.dumps(report, indent=2) + "\n")

    print(f"\n{report['coverage']['passed']}/{report['coverage']['total']} checks; requirement coverage {report['requirementCoverage']}")
    return 0 if report["coverage"]["passed"] == report["coverage"]["total"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
