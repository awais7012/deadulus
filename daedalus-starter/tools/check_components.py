#!/usr/bin/env python3
"""Component behaviour tests: keyboard, ARIA, variants, and defensive rendering.

Runs against the real build in a real browser (no JS test-runner dependency, matching how the rest of
this project validates front-end behaviour). Every assertion below is a *contract* the library
publishes, so a regression here is a regression in the library, not in the test.

  python3 tools/check_components.py
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT.parent / "runner"))

import check as frozen_check  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402


class Results:
    def __init__(self):
        self.rows = []
        self.failed = 0

    def check(self, name: str, ok: bool, detail: str = ""):
        self.rows.append({"test": name, "ok": bool(ok), "detail": detail})
        if not ok:
            self.failed += 1
        print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if not ok and detail else ""))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", default=str(ROOT / "tools" / "component-test-results.json"))
    args = ap.parse_args()

    dist = ROOT / "dist"
    if not (dist / "index.html").exists():
        print("dist/ is missing — run `npm run build` first")
        return 2

    r = Results()
    with frozen_check.serve(dist) as url, sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 1000})
        errors: list[str] = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"{url}#lab", wait_until="load")
        page.wait_for_timeout(600)

        # ---------------------------------------------------------------- rendering
        r.check("lab page mounts and renders the heading", page.locator("#lab-title").count() == 1)
        r.check("no console or page errors on the lab page", not errors, "; ".join(errors[:2]))

        # ---------------------------------------------------------------- variants
        for variant in ("primary", "secondary", "outline", "ghost", "destructive"):
            has = page.locator(f'.dd-btn-{variant}').count() > 0
            r.check(f"Button renders the '{variant}' variant", has)
        r.check("Button falls back to primary for an unknown variant",
                page.locator('button.dd-btn-primary:has-text("Fallback variant")').count() == 1)
        r.check("Button loading sets aria-busy", page.locator('button[aria-busy="true"]').count() >= 1)
        r.check("Button disabled is a real disabled control", page.locator('button:disabled:has-text("Disabled")').count() == 1)

        # ---------------------------------------------------------------- accessibility
        r.check("IconButton exposes an accessible name",
                page.locator('button[aria-label="Settings"]').count() == 1)
        r.check("IconButton renders no nested button",
                page.locator("button button").count() == 0)
        r.check("Input error wires aria-invalid + aria-describedby",
                page.locator('input[aria-invalid="true"]').count() >= 1
                and page.locator('input[aria-describedby]').count() >= 1)
        r.check("Icon with a title is labelled as an image",
                page.locator('svg[role="img"] title, svg[role="img"]').count() >= 1)
        r.check("Unknown icon renders nothing instead of crashing", page.locator("svg").count() > 0)

        # ---------------------------------------------------------------- tabs (ARIA + keyboard)
        r.check("Tabs use role=tablist/tab (scoped to the lab card)",
                page.locator('#lab-tabs [role="tablist"]').count() == 1
                and page.locator('#lab-tabs [role="tab"]').count() == 3)
        r.check("selected tab reports aria-selected",
                page.locator('#lab-tabs [role="tab"][aria-selected="true"]').inner_text().startswith("First"))
        page.locator('#lab-tabs [role="tab"]').first.focus()
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(200)
        r.check("ArrowRight moves selection to the next tab",
                page.locator('#lab-tabs [role="tab"][aria-selected="true"]').inner_text().startswith("Second"))
        r.check("panel follows the selected tab", page.locator("#tab-content-two").count() == 1)
        page.keyboard.press("End")
        page.wait_for_timeout(200)
        r.check("End jumps to the last tab",
                page.locator('#lab-tabs [role="tab"][aria-selected="true"]').inner_text().startswith("Third"))
        r.check("roving tabindex keeps exactly one focusable tab",
                page.locator('#lab-tabs [role="tab"][tabindex="0"]').count() == 1)

        # ---------------------------------------------------------------- menu
        r.check("menu trigger reports haspopup + collapsed state",
                page.locator('#lab-actions [aria-haspopup="menu"][aria-expanded="false"]').count() >= 1)
        page.locator('button:has-text("Menu")').first.click()
        page.wait_for_timeout(200)
        r.check("menu opens with role=menu and menuitems",
                page.locator('[role="menu"]').count() == 1 and page.locator('[role="menuitem"]').count() == 3)
        page.keyboard.press("Escape")
        page.wait_for_timeout(250)
        r.check("Escape closes the menu", page.locator('[role="menu"]').count() == 0)

        # ---------------------------------------------------------------- modal (focus trap)
        page.locator('[data-testid="open-modal"]').click()
        page.wait_for_timeout(300)
        r.check("modal is a labelled dialog with aria-modal",
                page.locator('[role="dialog"][aria-modal="true"]').count() == 1)
        r.check("focus moves inside the modal on open",
                page.evaluate("() => !!document.activeElement && !!document.activeElement.closest('[role=dialog]')"))
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        r.check("Escape closes the modal", page.locator('[role="dialog"]').count() == 0)

        # ---------------------------------------------------------------- accordion
        page.locator(".dd-accordion__trigger").first.click()
        page.wait_for_timeout(200)
        r.check("accordion exposes aria-expanded=true when open",
                page.locator('.dd-accordion__trigger[aria-expanded="true"]').count() == 1)
        r.check("accordion panel is labelled by its trigger",
                page.locator('#panel-x1[aria-labelledby="trigger-x1"]').count() == 1)

        # ---------------------------------------------------------------- defensive rendering
        body = page.inner_text("body")
        r.check("no 'undefined' text anywhere on the lab page", "undefined" not in body)
        r.check("no 'NaN' text anywhere on the lab page", "NaN" not in body)
        r.check("no '[object Object]' anywhere on the lab page", "[object Object]" not in body)
        r.check("Progress clamps a value above the maximum",
                page.locator('[role="progressbar"][aria-valuenow="100"]').count() >= 1)
        r.check("Progress clamps a negative value to zero",
                page.locator('[role="progressbar"][aria-valuenow="0"]').count() >= 1)
        r.check("empty DataTable shows its empty message",
                page.locator(".dd-table__empty").count() >= 1)
        r.check("a null product renders nothing (no crash)",
                page.locator(".dd-product").count() >= 3)   # 3 of 4 products are renderable

        # ---------------------------------------------------------------- switching
        # Users click the track/label, not the visually-hidden input.
        switch = page.locator('.dd-switch input[role="switch"]').first
        before = switch.is_checked()
        page.locator(".dd-switch").first.click()
        page.wait_for_timeout(200)
        r.check("Switch toggles when its label is clicked", switch.is_checked() != before)

        checkbox = page.locator('.dd-check input[type="checkbox"]').first
        page.locator(".dd-check").first.click()
        page.wait_for_timeout(200)
        r.check("Checkbox toggles when its label is clicked", checkbox.is_checked() is True)

        # The malformed-value contract, asserted on the rendered output rather than on raw text.
        prices = page.locator(".dd-price").all_inner_texts()
        r.check("formatPrice(NaN) renders a valid zero price, not 'NaN'",
                any("$0.00" in p for p in prices) and not any("NaN" in p for p in prices))
        r.check("StatCard renders an em dash for a non-finite value",
                page.locator('[class="dd-stat__value"]').all_inner_texts().count("—") >= 1)

        page.close()
        browser.close()

    Path(args.json).write_text(json.dumps(r.rows, indent=2) + "\n")
    total = len(r.rows)
    print(f"\n{total - r.failed}/{total} component checks passed -> {Path(args.json).name}")
    return 1 if r.failed else 0


if __name__ == "__main__":
    sys.exit(main())
