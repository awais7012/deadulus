#!/usr/bin/env python3
"""Stage 2 proof: render one fixture page with the warm tokens + framed photo, then measure:
computed background of the surface, image naturalWidth (criterion h), the cart line's id vs name,
screenshots at 1280/375, and a side-by-side with the available template render. No model, no network."""
import importlib.util, json, re, shutil, subprocess, sys, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("p5", ROOT / "scripts/part5-render.py")
p5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p5)
KEY = "daedalus.shirt-shop.cart.v1"; OUT = ROOT / "evidence/shop-stage2"; OUT.mkdir(parents=True, exist_ok=True)
TEMPLATE = ROOT / "evidence/intake-sneaker-1.1.0-live/live-sneaker-product-hero-1280.png"

def main():
    content, audit = p5.content_for("shirt")
    tmp, dest = p5.make_copy("shirt")
    try:
        p5.fill(dest, content)
        proc = subprocess.run([str(p5.VITE), "build"], cwd=str(dest), capture_output=True, text=True)
        if proc.returncode != 0:
            print("BUILD FAILED\n", (proc.stdout + proc.stderr)[-2500:]); return 2
        sizes = [{"label": s} for s in ("S", "M", "L", "XL")]
        rows = [{"id": 700 + i, "name": p["name"], "description": p["copy"], "price": p["price"],
                 "currency": "USD", "category": "apparel", "sizes": sizes,
                 "imageUrl": f"/media/library/{p['assetId']}.webp", "image_url": f"/media/library/{p['assetId']}.webp"}
                for i, p in enumerate(content["products"])]
        media = dest / "dist/media/library"; media.mkdir(parents=True, exist_ok=True)
        for p in content["products"]:
            card = ROOT / p5.ASSETS[p["assetId"]]["card"]
            if card.exists(): shutil.copyfile(card, media / f"{p['assetId']}{card.suffix}")
        httpd, port = p5.serve(dest / "dist", rows)
        try:
            from playwright.sync_api import sync_playwright
            res = {}
            with sync_playwright() as pw:
                b = pw.chromium.launch(args=["--disable-gpu"])
                for w in (1280, 375):
                    page = b.new_context(viewport={"width": w, "height": 900}).new_page()
                    failed = []
                    page.on("requestfailed", lambda r: failed.append(r.url))
                    page.goto(f"http://127.0.0.1:{port}/generated-product", wait_until="load"); page.wait_for_timeout(2500)
                    res[f"h_{w}"] = {"imgs": page.evaluate("() => document.images.length"),
                                     "broken": page.evaluate("() => [...document.images].filter(i=>i.naturalWidth===0).length"),
                                     "failed": len(failed)}
                    res[f"bg_{w}"] = page.evaluate("() => getComputedStyle(document.querySelector('.shop-surface')).backgroundColor")
                    page.screenshot(path=str(OUT / f"ours-{w}.png"), full_page=True)
                    if w == 1280:
                        btn = page.get_by_role("button", name=re.compile("add to cart", re.I)).first
                        btn.click(); page.wait_for_timeout(700)
                        res["cart"] = json.loads(page.evaluate(f"() => localStorage.getItem({json.dumps(KEY)})") or "[]")
                        res["frame_label"] = page.locator("[data-asset-treatment='framed-photo']").count()
                        page.screenshot(path=str(OUT / "ours-after-click-1280.png"), full_page=True)
                    page.close()
                b.close()
            line = res["cart"][0] if res.get("cart") else {}
            res["id_differs_from_name"] = bool(line) and line.get("id") != line.get("name")
            html = OUT / "side-by-side.html"
            tpl = TEMPLATE.relative_to(ROOT).as_posix() if TEMPLATE.exists() else ""
            def rel(p): return p.relative_to(ROOT).as_posix()
            html.write_text(f"""<!doctype html><meta charset="utf-8"><title>Template vs ours</title>
<style>body{{margin:0;background:#101014;color:#e9e9ee;font:14px system-ui;padding:16px}}
h2{{font-size:15px;margin:18px 0 8px}}.row{{display:grid;grid-template-columns:1fr 1fr;gap:10px}}
img{{width:100%;border:1px solid #333;border-radius:8px}}figcaption{{color:#9aa;font-size:12px}}</style>
<h1>Template vs ours</h1>
<h2>1280 px</h2><div class="row">
<figure><img src="{tpl}"><figcaption>template render (saved)</figcaption></figure>
<figure><img src="{rel(OUT / 'ours-1280.png')}"><figcaption>ours (warm tokens, framed photo)</figcaption></figure></div>
<h2>375 px</h2><div class="row">
<figure><img src="{rel(OUT / 'ours-375.png')}"><figcaption>ours at 375 px (no template 375 render was saved in this folder)</figcaption></figure></div>
""")
            with sync_playwright() as pw:
                b = pw.chromium.launch(args=["--disable-gpu"]); p = b.new_page(viewport={"width": 1600, "height": 1000})
                p.goto(html.resolve().as_uri(), wait_until="load"); p.wait_for_timeout(1200)
                p.screenshot(path=str(OUT / "side-by-side-1280.png"), full_page=True); b.close()
            (OUT / "stage2-measurements.json").write_text(json.dumps(res, indent=1) + "\n")
            print(json.dumps(res, indent=1))
            ok = all(res[f"h_{w}"]["broken"] == 0 and res[f"h_{w}"]["failed"] == 0 for w in (1280, 375)) and res["id_differs_from_name"]
            print("PASS" if ok else "FAIL")
            return 0 if ok else 1
        finally:
            httpd.shutdown()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == "__main__":
    sys.exit(main())
