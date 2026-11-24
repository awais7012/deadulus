#!/usr/bin/env python3
"""Stage 3b checks: cart page (lines, qty, remove, total, empty) and the admin cart demo.
Each check has a broken-variant mutation, verified by a bundle-hash change. No model, no network."""
import hashlib, json, re, shutil, subprocess, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT / "foundation/web"
VITE = WEB / "node_modules/.bin/vite"; OUT = ROOT / "evidence/shop-stage3b"; OUT.mkdir(parents=True, exist_ok=True)
KEY = "daedalus.shirt-shop.cart.v1"

def bundle_hash():
    h = hashlib.sha256()
    for f in sorted((WEB / "dist/assets").glob("*")):
        h.update(f.name.encode()); h.update(f.read_bytes())
    return h.hexdigest()

def build():
    pr = subprocess.run([str(VITE), "build"], cwd=str(WEB), capture_output=True, text=True)
    if pr.returncode != 0: print("BUILD FAILED\n", (pr.stdout + pr.stderr)[-2000:]); raise SystemExit(2)
    media = WEB / "dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    for f in (ROOT / "assets/library/shirts/card").glob("*.webp"): shutil.copyfile(f, media / f.name)

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        p = self.path.split("?")[0]; t = WEB / "dist" / p.lstrip("/")
        if not t.is_file(): t = WEB / "dist/index.html"
        d = t.read_bytes(); self.send_response(200)
        ct = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp"}.get(t.suffix,"application/octet-stream")
        self.send_header("content-type", ct); self.send_header("content-length", str(len(d))); self.end_headers(); self.wfile.write(d)
    def do_GET(self): return self.send_head()

httpd = ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{httpd.server_address[1]}"

def checks(b):
    out = {}
    def guard(name, fn):
        try:
            ok, detail = fn(); out[name] = {"pass": bool(ok), "detail": detail}
        except Exception as exc:
            out[name] = {"pass": False, "error": str(exc)[:300]}
    def page():
        return b.new_context(viewport={"width": 1280, "height": 900}).new_page()
    def seed(p):
        p.goto(URL + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
        p.locator("[data-card]").first.get_by_role("button", name=re.compile("add to cart", re.I)).click()
        p.wait_for_timeout(400)
    def c10():
        p = page(); seed(p); p.goto(URL + "/store/cart", wait_until="load"); p.wait_for_timeout(600)
        text = p.evaluate("() => document.body.innerText")
        return ("Everyday Oxford" in text and "Total $59.00" in text,
                {"lines": p.locator("[data-line]").count(), "text": text[:200]})
    guard("10_cart_page", c10)
    def c11():
        p = page(); seed(p); p.goto(URL + "/store/cart", wait_until="load"); p.wait_for_timeout(600)
        p.get_by_label(re.compile("increase Everyday Oxford")).click(); p.wait_for_timeout(300)
        up = "Total $118.00" in p.evaluate("() => document.body.innerText")
        p.get_by_label(re.compile("decrease Everyday Oxford")).click(); p.wait_for_timeout(300)
        down = "Total $59.00" in p.evaluate("() => document.body.innerText")
        p.get_by_label(re.compile("remove Everyday Oxford")).click(); p.wait_for_timeout(300)
        gone = "Your cart is empty" in p.evaluate("() => document.body.innerText")
        return up and down and gone, {"up": up, "down": down, "removed": gone}
    guard("11_quantity_and_remove", c11)
    def c12():
        p = page(); p.goto(URL + "/store/cart", wait_until="load")
        p.evaluate("() => localStorage.clear()"); p.reload(wait_until="load"); p.wait_for_timeout(600)
        return "Your cart is empty" in p.evaluate("() => document.body.innerText"), {}
    guard("12_empty_state", c12)
    def c13():
        p = page(); seed(p); p.goto(URL + "/store/admin/cart", wait_until="load"); p.wait_for_timeout(600)
        text = p.evaluate("() => document.body.innerText")
        return ("demo, same browser only" in text and "Everyday Oxford" in text and "Total $59.00" in text,
                {"rows": p.locator("[data-admin-line]").count(), "text": text[:200]})
    guard("13_admin_demo", c13)
    return out

MUT = [
 ("10_cart_page", "foundation/web/src/pages/shop/ShopCartPage.tsx",
  "if (cart.lines.length === 0) {", "if (true) {"),
 ("11_quantity_and_remove", "foundation/web/src/pages/shop/ShopCartPage.tsx",
  "onClick={() => cart.setQuantity(line.id, line.size, line.qty + 1)}", "onClick={() => {}}"),
 ("12_empty_state", "foundation/web/src/pages/shop/ShopCartPage.tsx",
  "Your cart is empty.", "Nothing here."),
 ("13_admin_demo", "foundation/web/src/pages/shop/ShopAdminCartPage.tsx",
  "demo, same browser only; a real admin view needs a backend", "admin"),
]

def main():
    build(); from playwright.sync_api import sync_playwright
    res = {"baseline": {}, "mutations": {}}
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--disable-gpu"]); res["baseline"] = checks(b); b.close()
    print("BASELINE:", json.dumps({k: v["pass"] for k, v in res["baseline"].items()}))
    for name, rel, old, new in MUT:
        path = ROOT / rel; original = path.read_text(); before = bundle_hash()
        try:
            assert old in original, f"anchor missing: {name}"
            path.write_text(original.replace(old, new, 1)); build()
            after = bundle_hash()
            with sync_playwright() as pw:
                b = pw.chromium.launch(args=["--disable-gpu"]); got = checks(b); b.close()
            res["mutations"][name] = {"target_failed": not got[name]["pass"], "bundle_changed": after != before,
                                      "detail": got[name].get("detail"), "error": got[name].get("error")}
            print(f"  {name}: failed={not got[name]['pass']} bundle_changed={after != before}")
        finally:
            path.write_text(original); build()
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--disable-gpu"])
        for name, path in (("cart", "/store/cart"), ("admin", "/store/admin/cart")):
            for w in (1280, 375):
                p = b.new_context(viewport={"width": w, "height": 900}).new_page()
                p.goto(URL + "/store/shop", wait_until="load"); p.wait_for_timeout(500)
                p.locator("[data-card]").first.get_by_role("button", name=re.compile("add to cart", re.I)).click(); p.wait_for_timeout(400)
                p.goto(URL + path, wait_until="load"); p.wait_for_timeout(600)
                p.screenshot(path=str(OUT / f"{name}-{w}.png"), full_page=True); p.close()
        b.close()
    (OUT / "acceptance.json").write_text(json.dumps(res, indent=1) + "\n")
    print(f"BASELINE {sum(v['pass'] for v in res['baseline'].values())}/4 | proofs {sum(v['target_failed'] for v in res['mutations'].values())}/4")
    httpd.shutdown()

main()
