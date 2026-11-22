"""Render the two preserved original designs in isolated Vite entry points for visual comparison."""
import argparse
import json
import mimetypes
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "foundation/web"
PHOTO = ROOT.parents[1] / "cozy-coffee-corner/src/assets/bean-caramel.jpg"
PRODUCT = {"id": "17", "name": "Caramel roast", "price": 18.50,
           "description": "Whole beans with notes of caramel and cocoa.", "imageUrl": "/roast.jpg"}


def render(slug, args, page):
    source = ROOT / f"registry/releases/block.{slug}/1.0.0/original"
    with tempfile.TemporaryDirectory(dir=WEB) as tmp:
        project = Path(tmp)
        src = project / "src"
        shutil.copytree(source, src)
        if slug == "product-detail":
            subprocess.run([str(args.tailwind3.resolve()), "-i", "src/index.css", "-o", "detail.css", "-c",
                            "src/tailwind.config.js"], cwd=project, check=True, stdout=subprocess.DEVNULL)
            imports = 'import Detail from "./src/ProductDetailModal"; import "./detail.css";'
            example = "<Detail isOpen product={" + json.dumps(PRODUCT) + "} onClose={() => {}} />"
        else:
            imports = 'import { SendButton } from "./src/SendButton"; import "./src/styles.css";'
            example = '<SendButton state="idle" />'
        (project / "main.tsx").write_text(
            'import React from "react"; import {createRoot} from "react-dom/client";\n' + imports +
            '\ncreateRoot(document.getElementById("root")!).render(' + example + ');')
        (project / "index.html").write_text('<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root" style="min-height:100vh;display:grid;place-items:center"></div><script type="module" src="/main.tsx"></script>')
        (project / "vite.config.mjs").write_text(
            'import react from "@vitejs/plugin-react"; import tailwind from "@tailwindcss/vite";\n'
            'export default {plugins:[react(),' + ('tailwind()' if slug == "send-button" else '') +
            '],resolve:{alias:{"@":' + json.dumps(str(src)) + '}}};\n')
        subprocess.run([str(WEB / "node_modules/.bin/vite"), "build"], cwd=project, check=True,
                       stdout=subprocess.DEVNULL)
        def serve(route):
            path = urlparse(route.request.url).path
            file = PHOTO if path == "/roast.jpg" else project / "dist" / (path.lstrip("/") or "index.html")
            route.fulfill(path=file, content_type=mimetypes.guess_type(str(file))[0])
        page.route("**/*", serve)
        page.goto("http://original.test/")
        element = page.get_by_role("dialog" if slug == "product-detail" else "button").first
        element.wait_for()
        if slug == "product-detail":
            page.wait_for_function("document.querySelector('img')?.naturalWidth > 0")
        page.wait_for_timeout(350)
        file = args.evidence / f"original-{slug}-768.png"
        page.screenshot(path=file)
        hit = element.evaluate("""el => {
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
        }""")
        page.unroute_all()
        return {"screenshot": file.name, "centerHitReachesComponent": hit}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tailwind3", type=Path, required=True, help="Tailwind 3 CLI for the original product design")
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    if any(args.evidence.glob("original*.png")) or (args.evidence / "originals.json").exists():
        parser.error("Choose a fresh evidence directory for this run")
    with sync_playwright() as pw:
        with pw.chromium.launch(args=["--single-process", "--in-process-gpu", "--disable-gpu"]) as browser:
            page = browser.new_page(viewport={"width": 768, "height": 820})
            results = {slug: render(slug, args, page) for slug in ("product-detail", "send-button")}
    (args.evidence / "originals.json").write_text(json.dumps(results, indent=2) + "\n")
