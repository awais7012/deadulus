#!/usr/bin/env python3
"""Part A step 3 — browser proof that the hero's ADD TO CART reaches the frozen cart.
Builds one fixture product page (temp copy), serves it locally, clicks the CTA, asserts the cart count and
the localStorage payload, reloads, asserts persistence, screenshots after the click. No model, no network."""
import importlib.util, json, re, shutil, subprocess, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("p5", ROOT / "scripts/part5-render.py")
p5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p5)
KEY = "daedalus.shirt-shop.cart.v1"
SHOTS = ROOT / "evidence/shop-stage1-cart"; SHOTS.mkdir(parents=True, exist_ok=True)

def main():
    content, audit = p5.content_for("shirt")
    tmp, dest = p5.make_copy("shirt")
    try:
        filled = p5.fill(dest, content)
        proc = subprocess.run([str(p5.VITE), "build"], cwd=str(dest), capture_output=True, text=True)
        if proc.returncode != 0:
            print("BUILD FAILED\n", (proc.stdout + proc.stderr)[-2500:]); return 2
        # FIXTURE data: sizes S/M/L/XL, NO stock (stock is never invented; the page's stock line is hidden).
        fixture_sizes = [{"label": "S"}, {"label": "M"}, {"label": "L"}, {"label": "XL"}]
        rows = [{"id": 700 + i, "name": p["name"], "description": p["copy"], "price": p["price"],
                 "currency": "USD", "category": "apparel", "sizes": fixture_sizes,
                 "imageUrl": f"/media/library/{p['assetId']}.webp", "image_url": f"/media/library/{p['assetId']}.webp"}
                for i, p in enumerate(content["products"])]
        media = dest / "dist/media/library"; media.mkdir(parents=True, exist_ok=True)
        for p in content["products"]:
            card = ROOT / p5.ASSETS[p["assetId"]]["card"]
            if card.exists(): shutil.copyfile(card, media / f"{p['assetId']}{card.suffix}")
        httpd, port = p5.serve(dest / "dist", rows)
        try:
            from playwright.sync_api import sync_playwright
            result = {"clicked": False, "stored_after_click": None, "qty": None, "persisted_after_reload": None,
                      "screenshot": None}
            with sync_playwright() as pw:
                b = pw.chromium.launch(args=["--disable-gpu"])
                page = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
                page.goto(f"http://127.0.0.1:{port}/generated-product", wait_until="load")
                page.wait_for_timeout(2500)
                # CSS uppercases the label; the accessible name keeps the source casing.
                buttons = page.get_by_role("button", name=re.compile("add to cart", re.I))
                if buttons.count() == 0:
                    buttons = page.locator("button", has_text=re.compile("add to cart", re.I))
                if buttons.count() == 0:
                    result["error"] = "no ADD TO CART button on the rendered page"
                else:
                    buttons.first.click(); page.wait_for_timeout(800)
                    result["clicked"] = True
                    shot = SHOTS / "after-click-1280.png"
                    page.screenshot(path=str(shot), full_page=True); result["screenshot"] = str(shot.relative_to(ROOT))
                raw = page.evaluate(f"() => localStorage.getItem({json.dumps(KEY)})")
                result["stored_after_click"] = raw
                if raw:
                    lines = json.loads(raw); result["qty"] = sum(l["qty"] for l in lines)
                page.reload(wait_until="load"); page.wait_for_timeout(2000)
                raw2 = page.evaluate(f"() => localStorage.getItem({json.dumps(KEY)})")
                result["persisted_after_reload"] = raw2
                b.close()
            ok = result["clicked"] and result["qty"] == 1 and result["persisted_after_reload"] == result["stored_after_click"]
            print(json.dumps({**result, "pass": ok}, indent=1))
            return 0 if ok else 1
        finally:
            httpd.shutdown()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == "__main__":
    sys.exit(main())
