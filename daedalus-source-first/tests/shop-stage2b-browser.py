#!/usr/bin/env python3
"""Stage 2B: verify the dark warm surface actually renders, with contrast, (h), cart and side-by-side.
No model, no network."""
import importlib.util, json, re, shutil, subprocess, sys, threading
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("p5", ROOT / "scripts/part5-render.py")
p5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p5)
KEY = "daedalus.shirt-shop.cart.v1"; OUT = ROOT / "evidence/shop-stage2b"; OUT.mkdir(parents=True, exist_ok=True)
TPL = {"1280": ROOT / "evidence/intake-sneaker-1.1.0-live/live-sneaker-product-hero-1280.png",
       "375": ROOT / "evidence/intake-sneaker-1.1.0-live/live-sneaker-product-hero-375.png"}

def main():
    content, _ = p5.content_for("shirt"); tmp, dest = p5.make_copy("shirt")
    try:
        p5.fill(dest, content)
        pr = subprocess.run([str(p5.VITE), "build"], cwd=str(dest), capture_output=True, text=True)
        if pr.returncode != 0:
            print("BUILD FAILED\n", (pr.stdout + pr.stderr)[-2500:]); return 2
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
                    pg = b.new_context(viewport={"width": w, "height": 900}).new_page()
                    failed = []
                    pg.on("requestfailed", lambda r: failed.append(r.url))
                    pg.goto(f"http://127.0.0.1:{port}/generated-product", wait_until="load"); pg.wait_for_timeout(2200)
                    info = pg.evaluate("""() => {
                      const el = document.querySelector('.shop-surface');
                      const cs = getComputedStyle(el);
                      const lum = (c) => { const m = c.match(/\\d+(\\.\\d+)?/g).slice(0,3).map(Number)
                        .map(v => { v/=255; return v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); });
                        return 0.2126*m[0] + 0.7152*m[1] + 0.0722*m[2]; };
                      const ratio = (a,b) => { const l1=lum(a), l2=lum(b); const hi=Math.max(l1,l2), lo=Math.min(l1,l2);
                        return (hi+0.05)/(lo+0.05); };
                      const price = [...document.querySelectorAll('*')].find(e => /^\\$?\\s*\\d+(\\.\\d{2})?$/.test((e.innerText||'').trim()) && e.children.length===0);
                      const priceColor = price ? getComputedStyle(price).color : cs.color;
                      const sheetRules = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules] } catch { return [] } })
                        .filter(r => r.selectorText && r.selectorText.includes('.shop-surface')).map(r => r.cssText.slice(0,120));
                      return { className: el.className, inline: el.getAttribute('style')?.slice(0, 180) ?? null,
                               bg: cs.backgroundColor, bgImage: cs.backgroundImage.slice(0, 60),
                               color: cs.color, priceColor,
                               contrastBody: +ratio(cs.color, cs.backgroundColor).toFixed(2),
                               contrastPrice: +ratio(priceColor, cs.backgroundColor).toFixed(2),
                               shopSurfaceRules: sheetRules,
                               imgs: document.images.length,
                               broken: [...document.images].filter(i => i.naturalWidth === 0).length };
                    }""")
                    info["failed"] = len(failed)
                    pg.screenshot(path=str(OUT / f"ours-{w}.png"), full_page=True)
                    if w == 1280:
                        pg.get_by_role("button", name=re.compile("add to cart", re.I)).first.click(); pg.wait_for_timeout(700)
                        info["cart"] = json.loads(pg.evaluate(f"() => localStorage.getItem({json.dumps(KEY)})") or "[]")
                        pg.screenshot(path=str(OUT / "ours-after-click-1280.png"), full_page=True)
                    res[str(w)] = info
                    pg.close()
                b.close()
            def rel(p): return p.relative_to(ROOT).as_posix()
            html = OUT / "side-by-side.html"
            html.write_text(f"""<!doctype html><meta charset="utf-8"><title>Template vs ours (stage 2B)</title>
<style>body{{margin:0;background:#101014;color:#e9e9ee;font:14px system-ui;padding:16px}}h2{{font-size:15px;margin:14px 0 8px}}
.row{{display:grid;grid-template-columns:1fr 1fr;gap:10px}}img{{width:100%;border:1px solid #333;border-radius:8px}}
figure{{margin:0}}figcaption{{color:#9aa;font-size:12px}}</style><h1>Template vs ours — stage 2B</h1>
<h2>1280 px</h2><div class="row"><figure><img src="{rel(TPL['1280'])}"><figcaption>template (saved)</figcaption></figure>
<figure><img src="{rel(OUT/'ours-1280.png')}"><figcaption>ours</figcaption></figure></div>
<h2>375 px</h2><div class="row"><figure><img src="{rel(TPL['375'])}"><figcaption>template (saved)</figcaption></figure>
<figure><img src="{rel(OUT/'ours-375.png')}"><figcaption>ours</figcaption></figure></div>""")
            with sync_playwright() as pw:
                b2 = pw.chromium.launch(args=["--disable-gpu"]); p2 = b2.new_page(viewport={"width": 1600, "height": 1000})
                p2.goto(html.resolve().as_uri(), wait_until="load"); p2.wait_for_timeout(1200)
                p2.screenshot(path=str(OUT / "side-by-side-1280.png"), full_page=True); b2.close()
            (OUT / "stage2b-measurements.json").write_text(json.dumps(res, indent=1) + "\n")
            print(json.dumps(res, indent=1))
            light = {"rgb(235, 222, 216)", "rgb(251, 252, 253)", "rgb(255, 255, 255)"}
            ok = (all(res[w]["bg"] not in light for w in ("1280", "375"))
                  and all(res[w]["contrastBody"] >= 4.5 and res[w]["contrastPrice"] >= 4.5 for w in ("1280", "375"))
                  and all(res[w]["broken"] == 0 and res[w]["failed"] == 0 for w in ("1280", "375"))
                  and res["1280"]["cart"] and res["1280"]["cart"][0]["id"] != res["1280"]["cart"][0]["name"])
            print("PASS" if ok else "FAIL"); return 0 if ok else 1
        finally:
            httpd.shutdown()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == "__main__":
    sys.exit(main())
