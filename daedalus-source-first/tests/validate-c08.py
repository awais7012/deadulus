#!/usr/bin/env python3
"""Validate the data-driven C08 on: fixture shop, r3b-A shop, and a 'search ignored' mutant."""
import importlib.util, json, shutil, subprocess, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT / "foundation/web"
spec = importlib.util.spec_from_file_location("r3", ROOT/"scripts/r3-content-runs.py"); r3 = importlib.util.module_from_spec(spec); spec.loader.exec_module(r3)
r3.MODEL = "stub"   # no model is called anywhere in this script

def serve(dist):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def send_head(self):
            f = dist / self.path.split("?")[0].lstrip("/")
            if not f.is_file(): f = dist / "index.html"
            d = f.read_bytes(); self.send_response(200)
            ct = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp"}.get(f.suffix,"application/octet-stream")
            self.send_header("content-type", ct); self.send_header("content-length", str(len(d))); self.end_headers(); self.wfile.write(d)
        def do_GET(self): return self.send_head()
    h = ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=h.serve_forever, daemon=True).start()
    return h, f"http://127.0.0.1:{h.server_address[1]}"

def build(content=None, mutate=False):
    tmp = Path("/tmp/c08-check"); shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(WEB, tmp, ignore=shutil.ignore_patterns("node_modules","dist",".vite"))
    (tmp/"node_modules").symlink_to(WEB/"node_modules")
    if content is not None: (tmp/"src/lib/shop/fixture.ts").write_text(r3.fixture_module(content))
    if mutate:
        f = tmp/"src/pages/shop/ShopGridPage.tsx"; s = f.read_text()
        s = s.replace('const inText = !q || `${p.name} ${p.category} ${p.copy}`.toLowerCase().includes(q);', 'const inText = true;', 1)
        f.write_text(s)
    pr = subprocess.run([str(WEB/"node_modules/.bin/vite"), "build"], cwd=str(tmp), capture_output=True, text=True)
    media = tmp/"dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    for x in (ROOT/"assets/library/shirts/card").glob("*.webp"): shutil.copyfile(x, media/x.name)
    return pr.returncode, tmp/"dist"

with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-gpu"])
    cases = [("fixture", None, False), ("r3b-A content", json.loads((ROOT/"evidence/ladder-runs/r3b-content-A/content.json").read_text()), False),
             ("mutant: search ignored", None, True)]
    out = {}
    for label, content, mutate in cases:
        code, dist = build(content, mutate); h, url = serve(dist)
        p = b.new_context(viewport={"width":1280,"height":900}).new_page()
        ok, detail = (lambda p, url: None)(p, url) or (None, None)
        # call the fixed C08 exactly as written in the runner's check body
        p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
        names = p.evaluate("() => [...document.querySelectorAll('[data-card] h3')].map(h => h.innerText.trim())")
        before = p.locator("[data-card]").count()
        words = [w for w in [x for x in "".join(c if c.isalnum() else " " for c in (names[0] if names else "")).split()] if len(w) >= 4]
        import re as _re
        words = [w for w in _re.split(r"[^A-Za-z]+", names[0] if names else "") if len(w) >= 4]
        query = next((w for w in words if sum(1 for n in names if w.lower() in n.lower()) < len(names)), words[0] if words else None)
        p.get_by_label("Search").fill(query or ""); p.wait_for_timeout(400)
        after_names = p.evaluate("() => [...document.querySelectorAll('[data-card] h3')].map(h => h.innerText.trim())")
        ok = bool(query) and len(after_names) < before and any(query.lower() in n.lower() for n in after_names)
        out[label] = {"pass": ok, "query": query, "before": before, "after": len(after_names)}
        print(f"  {'PASS' if ok else 'FAIL'}  {label}: {json.dumps(out[label])}")
        p.close(); h.shutdown()
    b.close()
Path(ROOT/"evidence/r3b-c08.json").write_text(json.dumps(out, indent=1) + "\n")
