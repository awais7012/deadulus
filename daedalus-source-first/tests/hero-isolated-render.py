#!/usr/bin/env python3
"""Isolated render of sneaker-product-hero with EXPLICIT props. Decides whether the component honours
its props or shows built-in copy. No model, no network (existing node_modules reused).

  python3 tests/hero-isolated-render.py
"""
import json, shutil, subprocess, sys, tempfile, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "foundation/web"
VITE = WEB / "node_modules/.bin/vite"
OUT = ROOT / "docs/hero-isolated-render.json"
PROPS = {
    "title": "TEST SHIRT NAME",
    "description": "PROBE DESCRIPTION TEXT",
    "eyebrow": "PROBE EYEBROW",
    "price": 49,
    "currency": "$",
    "variants": [
        {"name": "Test Shirt Blue", "swatch": "#2244aa", "src": "/media/library/shirts-01.webp"},
        {"name": "Test Shirt Red", "swatch": "#aa3322", "src": "/media/library/shirts-02.webp"},
    ],
    "sizes": [{"label": "S"}, {"label": "M"}],
    "defaultVariant": 0,
}
MAIN = """import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import SneakerProductHero from "@/components/blocks/sneaker-product-hero/sneaker-product-hero";
import "@/styles.css";

const props = %s;

createRoot(document.getElementById("root")!).render(
  <StrictMode><SneakerProductHero {...props} /></StrictMode>,
);
""" % json.dumps(PROPS)

def main():
    tmp = Path(tempfile.mkdtemp(prefix="hero-probe-"))
    dest = tmp / "web"
    try:
        shutil.copytree(WEB, dest, ignore=shutil.ignore_patterns("node_modules", "dist", ".vite"))
        (dest / "node_modules").symlink_to(WEB / "node_modules")
        (dest / "src/main.tsx").write_text(MAIN)
        proc = subprocess.run([str(VITE), "build"], cwd=str(dest), capture_output=True, text=True)
        code, out = proc.returncode, proc.stdout + proc.stderr
        if code != 0:
            print("BUILD FAILED\n", out[-3000:]); return 2
        class H(SimpleHTTPRequestHandler):
            def __init__(self, *a, **k): super().__init__(*a, directory=str(dest / "dist"), **k)
            def log_message(self, *a): pass
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch(args=["--disable-gpu"])
            page = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
            page.goto(f"http://127.0.0.1:{httpd.server_address[1]}/", wait_until="load")
            page.wait_for_timeout(2500)
            text = page.evaluate("() => document.body ? document.body.innerText : ''")
            html = page.content()
            b.close()
        httpd.shutdown()
        probe = {
            "props_sent": PROPS,
            "dom_text": text[:4000],
            "fields": {
                "headline_prop_present": "TEST SHIRT NAME" in text,
                "headline_builtin_present": "Kestrel" in text or "KESTREL" in text,
                "description_prop_present": "PROBE DESCRIPTION TEXT" in text,
                "description_builtin_present": "springy foam core" in text,
                "price_prop_present": "$49" in text,
                "price_builtin_present": "$250" in text or "$240" in text or "$265" in text,
                "eyebrow_prop_present": "PROBE EYEBROW" in text or "probe eyebrow" in text.lower(),
                "variant_names_present": [n for n in ("Test Shirt Blue", "Test Shirt Red") if n in text],
                "variant_names_builtin": [n for n in ("Onyx", "Trail", "Cloud", "Cobalt") if n in text],
                "size_labels_prop_present": [s for s in ("S", "M") if s in text],
                "size_labels_builtin_present": [s for s in ("36", "37", "38", "39", "40") if s in text],
            },
            "images": [i for i in page.evaluate("() => [...document.images].map(i=>i.currentSrc||i.src)")] if False else [],
        }
        OUT.write_text(json.dumps(probe, indent=1) + "\n")
        for k, v in probe["fields"].items(): print(f"  {k:34s} {v}")
        print("\n  dom text head:", text[:260].replace("\n", " "))
        return 0 if probe["fields"]["headline_prop_present"] else 1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == "__main__":
    sys.exit(main())
