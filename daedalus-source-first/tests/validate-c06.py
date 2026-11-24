#!/usr/bin/env python3
"""Validate the fixed C06 on the fixture shop and on its mutant (cart page forced empty)."""
import re, shutil, subprocess, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT / "foundation/web"

def serve(dist):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def send_head(self):
            p = self.path.split("?")[0]; f = dist / p.lstrip("/")
            if not f.is_file(): f = dist / "index.html"
            d = f.read_bytes(); self.send_response(200)
            ct = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp"}.get(f.suffix,"application/octet-stream")
            self.send_header("content-type", ct); self.send_header("content-length", str(len(d))); self.end_headers(); self.wfile.write(d)
        def do_GET(self): return self.send_head()
    h = ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=h.serve_forever, daemon=True).start()
    return h, f"http://127.0.0.1:{h.server_address[1]}"

def c06(p, url):
    p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
    p.locator("[data-card]").first.get_by_role("button", name=re.compile("add to cart", re.I)).click(); p.wait_for_timeout(400)
    p.goto(url + "/store/cart", wait_until="load"); p.wait_for_timeout(500)
    t = p.evaluate("() => document.body.innerText")
    return ("Total" in t and p.locator("[data-qty]").count() > 0), {"lines": p.locator("[data-line]").count()}

def build_copy(mutate=False):
    tmp = Path("/tmp/c06-check"); shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(WEB, tmp, ignore=shutil.ignore_patterns("node_modules","dist",".vite"))
    (tmp/"node_modules").symlink_to(WEB/"node_modules")
    if mutate:
        f = tmp/"src/pages/shop/ShopCartPage.tsx"; s = f.read_text()
        s = s.replace("if (cart.lines.length === 0) {", "if (true) {", 1); f.write_text(s)
    pr = subprocess.run([str(WEB/"node_modules/.bin/vite"), "build"], cwd=str(tmp), capture_output=True, text=True)
    media = tmp/"dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    for x in (ROOT/"assets/library/shirts/card").glob("*.webp"): shutil.copyfile(x, media/x.name)
    return pr.returncode, tmp/"dist"

with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-gpu"])
    for label, mutate in (("fixture (unmutated build)", False), ("mutant (cart page forced empty)", True)):
        code, dist = build_copy(mutate)
        h, url = serve(dist)
        p = b.new_context(viewport={"width":1280,"height":900}).new_page()
        ok, detail = c06(p, url)
        print(f"  {'PASS' if ok else 'FAIL'}  {label}: build={code} {detail}")
        p.close(); h.shutdown()
    b.close()
