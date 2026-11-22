#!/usr/bin/env python3
"""Verify the controller integration fixture (/fixture): verified components are installed, rendered
in a suitable layout with their canonical content props, keep their interactions, load their assets,
and the semantic gate rejects the live pottery rows for food-bound components. No model involved.
"""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

SUSHI = "[data-slot='sushi-conveyor-menu']"
ORBIT = ".dsh-root"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)

    checks, shots, errors = [], [], []
    req = {
        "nav": False, "sushi_mounted": False, "sushi_content_props": False, "sushi_plates": False,
        "sushi_assets": False, "sushi_interaction": False, "detail_flow": False, "orbit_mounted": False,
        "orbit_assets": False, "orbit_interaction": False, "gate_rejects": False, "gate_accepts": False,
        "no_overflow": False, "no_console_errors": False,
    }

    def ok(name, passed, note=""):
        checks.append({"name": name, "passed": bool(passed), "note": note})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(9000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(args.base_url + "/fixture")
        page.wait_for_timeout(1800)

        req["nav"] = page.locator("[data-fixture='nav'] a").count() >= 3
        ok("controller nav renders real links", req["nav"])

        expect(page.locator(SUSHI)).to_be_visible()
        req["sushi_mounted"] = True

        # Canonical content props survive the mount (this is what M2-B lost).
        heading = page.locator(f"{SUSHI} h2").first.inner_text().strip() if page.locator(f"{SUSHI} h2").count() else ""
        caption = page.locator(f"{SUSHI} [data-caption]").first.inner_text().strip() if page.locator(f"{SUSHI} [data-caption]").count() else ""
        req["sushi_content_props"] = "Five plates on the belt" in heading and len(caption) > 10
        ok("sushi keeps heading + caption props", req["sushi_content_props"], f"{heading!r} / {caption[:40]!r}")

        plates = page.locator(f"{SUSHI} [data-dish]").count()
        req["sushi_plates"] = plates == 5
        ok("sushi renders the 5 compatible plates", req["sushi_plates"], str(plates))

        images = page.evaluate(
            """() => { const root = document.querySelector("[data-slot='sushi-conveyor-menu']");
                 const imgs = root ? [...root.querySelectorAll('img')] : [];
                 return { total: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length }; }"""
        )
        req["sushi_assets"] = images["total"] > 0 and images["loaded"] == images["total"]
        ok("sushi assets load", req["sushi_assets"], str(images))

        page.locator(f"{SUSHI} [data-dish][tabindex='0']").first.focus()
        page.keyboard.press("Enter")
        page.wait_for_timeout(800)
        dialog = page.locator("[data-dish-dialog]")
        req["sushi_interaction"] = dialog.count() > 0
        ok("plate opens the dish dialog", req["sushi_interaction"])
        if dialog.count():
            dialog.locator("[data-add]").first.click()
            page.wait_for_timeout(1200)
            panel = page.locator(".ds-product-detail")
            req["detail_flow"] = panel.count() > 0
            ok("add opens ProductDetail with the dish", req["detail_flow"])
            page.keyboard.press("Escape")
            page.wait_for_timeout(500)

        # Orbit: mounted with compatible dishes, assets loaded, keyboard steps.
        page.locator(ORBIT).first.scroll_into_view_if_needed()
        page.wait_for_timeout(1400)
        req["orbit_mounted"] = page.locator(ORBIT).count() > 0 and page.locator(".dsh-arc path[d]").count() > 0
        ok("dish orbit mounts and draws", req["orbit_mounted"])
        orbit_images = page.evaluate(
            """() => { const imgs = [...document.querySelectorAll('.dsh-orbit img, .dsh-th img')];
                 return { total: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length }; }"""
        )
        req["orbit_assets"] = orbit_images["total"] > 0 and orbit_images["loaded"] == orbit_images["total"]
        ok("orbit assets load", req["orbit_assets"], str(orbit_images))
        page.locator(ORBIT).first.focus()
        before = page.locator(".dsh-sr").first.inner_text()
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(900)
        after = page.locator(".dsh-sr").first.inner_text()
        req["orbit_interaction"] = before != after
        ok("orbit keyboard stepping works", req["orbit_interaction"], f"{before[:28]} -> {after[:28]}")

        # Semantic gate against the LIVE pottery rows.
        page.locator("[data-fixture='gate']").scroll_into_view_if_needed()
        page.wait_for_timeout(800)
        gate = page.evaluate(
            """() => {
                 const read = (key) => { const el = document.querySelector(`[data-gate-result='${key}']`);
                   return el ? { ok: el.getAttribute('data-gate-ok') === 'true', text: el.innerText.replace(/\\n/g, ' | ').slice(0, 160) } : null; };
                 return { sushi: read('sushi'), orbit: read('orbit'), catalogue: read('catalogue'),
                          status: (document.querySelector('[data-catalogue-status]') || {}).textContent || null };
               }"""
        )
        req["gate_rejects"] = bool(gate["sushi"] and not gate["sushi"]["ok"] and gate["orbit"] and not gate["orbit"]["ok"])
        ok("gate rejects pottery rows for food components", req["gate_rejects"], json.dumps(gate["sushi"])[:100])
        req["gate_accepts"] = bool(gate["catalogue"] and gate["catalogue"]["ok"])
        ok("gate accepts pottery rows for the generic grid", req["gate_accepts"], json.dumps(gate["catalogue"])[:100])

        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(500)
            name = f"fixture-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
            if overflow:
                req["no_overflow"] = False
                ok(f"{width}: no overflow", False)
            elif width == 1280:
                req["no_overflow"] = True
            expect(page.locator(SUSHI)).to_be_visible()

        req["no_console_errors"] = len(errors) == 0
        ok("no console errors", req["no_console_errors"], str(errors[:3]))
        version = browser.version
        browser.close()

    passed = sum(1 for v in req.values() if v)
    report = {
        "mode": "controller-fixture",
        "browser": version,
        "checks": checks,
        "screenshots": shots,
        "requirements": req,
        "requirementCoverage": f"{passed}/{len(req)}",
        "modelCalls": 0,
        "provenance": "controller-authored fixture; verified registry components; fixture dataset documented",
    }
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"fixture: {passed}/{len(req)} requirements, {len(shots)} screenshots")
    failures = [c["name"] for c in checks if not c["passed"]]
    if failures:
        print("FAILED:", failures)


if __name__ == "__main__":
    main()
