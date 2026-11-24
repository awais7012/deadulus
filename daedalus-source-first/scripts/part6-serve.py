#!/usr/bin/env python3
"""Serve the six Part 6 pages and the two Part 5 r2 pages from ONE localhost server (127.0.0.1:4100).

Neutral paths (/p1../p6, /r-a, /r-b) in a fixed-seed shuffle; the order is written to
evidence/part6-shots/serve-order.json, which is not committed and which the student opens only after scoring.
Builds happen in temp copies of foundation/web (the tracked tree is never touched); built output lives under
/tmp and is not committed. Each page gets its OWN stub /api/products so its data matches its own content.

  python3 scripts/part6-serve.py            # prep + serve (foreground)
  python3 scripts/part6-serve.py --prep     # build only, then exit
"""
import importlib.util, json, os, random, shutil, subprocess, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("p5", ROOT / "scripts/part5-render.py")
p5 = importlib.util.module_from_spec(SPEC); SPEC.loader.exec_module(p5)
SPEC6 = importlib.util.spec_from_file_location("p6", ROOT / "scripts/part6-content-runs.py")
p6 = importlib.util.module_from_spec(SPEC6); SPEC6.loader.exec_module(p6)

OUTROOT = Path("/tmp/part6-serve")
PORT = 4100
ORDER = ROOT / "evidence/part6-shots/serve-order.json"

def content_of_run(run_dir):
    rec = json.loads((run_dir / "run.json").read_text())
    if rec.get("label") not in ("ACCEPTED", "ACCEPTED_AFTER_REPAIR"):
        return None, None
    parsed = {"brand": rec["model_fields"]["brand"], "headline": rec["model_fields"]["headline"],
              "intro": rec["model_fields"]["intro"], "products": rec["model_products"]}
    content = p6.content_object(parsed, run_dir.name.split("-seed")[0])
    ids = rec.get("assetIds") or []
    for i, p in enumerate(content["products"]):
        if i < len(ids): p["assetId"] = ids[i]
    rows = [{"id": 700 + i, "name": p["name"], "description": p["copy"], "price": p["price"],
             "currency": "USD", "category": "apparel",
             "imageUrl": f"/media/library/{p['assetId']}{ROOT.joinpath(p5.ASSETS[p['assetId']]['card']).suffix}",
             "image_url": f"/media/library/{p['assetId']}{ROOT.joinpath(p5.ASSETS[p['assetId']]['card']).suffix}"}
            for i, p in enumerate(content["products"])]
    return content, rows

def build(kind, content, base):
    tmp, dest = p5.make_copy(kind)
    try:
        p5.fill(dest, content)
        api = dest / "src/lib/api.ts"; s = api.read_text()
        assert "fetch(path" in s
        s = s.replace('fetch(path,', 'fetch(((window as any).__P6_BASE__ || "") + path,', 1)
        api.write_text(s)
        # The served page IS the product page: render it directly, with no router. Vite's `base`
        # rewrites asset URLs only, so mounting App under a base made every request fall through to the
        # shell's catch-all ("Page not found"), which is what the student saw.
        main = dest / "src/main.tsx"
        main.write_text(
            f'(window as any).__P6_BASE__ = {json.dumps(base)};\n'
            'import { StrictMode } from "react";\n'
            'import { createRoot } from "react-dom/client";\n'
            'import { GeneratedProductPage } from "@/pages/GeneratedProduct";\n'
            'import "@/styles.css";\n'
            'createRoot(document.getElementById("root")!).render(\n'
            '  <StrictMode><GeneratedProductPage /></StrictMode>,\n'
            ');\n')
        proc = subprocess.run([str(p5.VITE), "build", "--base", base + "/"], cwd=str(dest),
                              capture_output=True, text=True)
        if proc.returncode != 0:
            print("BUILD FAILED", base, proc.stdout[-1200:], proc.stderr[-1200:]); return None
        final = OUTROOT / base.strip("/")
        if final.exists(): shutil.rmtree(final)
        shutil.copytree(dest / "dist", final)
        # Criterion (h): the built app never contained the library, so /media/library/* was always a 404.
        media = final / "media/library"; media.mkdir(parents=True, exist_ok=True)
        for product in content.get("products", []):
            aid = product.get("assetId")
            if not aid: continue
            card = ROOT / p5.ASSETS[aid]["card"]
            if card.exists(): shutil.copyfile(card, media / f"{aid}{card.suffix}")
        print(f"  built {base} -> {final}  (+{len(list(media.iterdir()))} media files)")
        return final
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

class Handler(BaseHTTPRequestHandler):
    apps = {}
    def log_message(self, *a): pass
    def do_GET(self):
        return self.send_head()
    def _app(self):
        first = "/" + self.path.strip("/").split("/")[0]
        return self.apps.get(first)
    def send_head(self):
        app = self._app()
        if not app: self.send_error(404); return None
        rest = self.path[len("/" + self.path.strip("/").split("/")[0]):].split("?")[0]
        if rest.startswith("/api/"):
            body = json.dumps(app["rows"]).encode() if rest.startswith("/api/products") else b"{}"
            self.send_response(200); self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body); return None
        rel = unquote(rest.lstrip("/")) or "index.html"
        target = (app["dist"] / rel)
        if not target.is_file() or target.name.endswith("/"):
            target = app["dist"] / "index.html"          # SPA fallback (route is /generated-product)
        if not target.is_file(): self.send_error(404); return None
        data = target.read_bytes()
        self.send_response(200)
        ctype = {".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",
                 ".png":"image/png",".webp":"image/webp",".woff2":"font/woff2",".json":"application/json"}.get(target.suffix, "application/octet-stream")
        self.send_header("content-type", ctype); self.send_header("content-length", str(len(data)))
        self.end_headers(); self.wfile.write(data); return None

def main():
    OUTROOT.mkdir(parents=True, exist_ok=True)
    pages = {}
    for run_dir in sorted((ROOT / "evidence/part6-runs").iterdir()):
        content, rows = content_of_run(run_dir)
        if content: pages[run_dir.name] = (run_dir.name.split("-seed")[0], content, rows)
    for tag, kind in (("r-a", "sneaker"), ("r-b", "shirt")):
        content, audit = p5.content_for(kind)
        rows = [{"id": 900 + i, "name": p["name"], "description": p["copy"], "price": p["price"],
                 "currency": "USD", "category": "apparel",
                 "imageUrl": f"/media/library/{p['assetId']}{ROOT.joinpath(p5.ASSETS[p['assetId']]['card']).suffix}",
                     "image_url": f"/media/library/{p['assetId']}{ROOT.joinpath(p5.ASSETS[p['assetId']]['card']).suffix}"}
                for i, p in enumerate(content["products"])]
        pages[tag] = (kind, content, rows)
    # Part 6 runs get /p1../p6 in a fixed-seed shuffle; the two Part 5 r2 pages keep /r-a and /r-b.
    part6_keys = sorted(k for k in pages if k not in ("r-a", "r-b"))
    random.Random(20261124).shuffle(part6_keys)
    paths = {key: f"/p{i+1}" for i, key in enumerate(part6_keys)}
    paths["r-a"] = "/r-a"; paths["r-b"] = "/r-b"
    ORDER.write_text(json.dumps({"seed": 20261124, "paths": paths,
        "note": "served path -> run id (or r-a/r-b). Open only after blind scoring."}, indent=1) + "\n")
    apps = {}
    for key, path in paths.items():
        kind, content, rows = pages[key]
        dist = build(kind, content, path)
        if dist:
            rows = [{**r, "imageUrl": path + r["imageUrl"], "image_url": path + r["image_url"]} for r in rows]
            apps[path] = {"dist": dist, "rows": rows}
    if "--prep" in sys.argv:
        print("prep done:", sorted(apps)); return
    Handler.apps = apps
    httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print("SERVING", flush=True)
    for key, path in paths.items(): print(f"http://localhost:{PORT}{path}", flush=True)
    httpd.serve_forever()

if __name__ == "__main__":
    main()
