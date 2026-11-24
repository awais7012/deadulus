#!/usr/bin/env python3
"""Part 5 — render both content sets and measure the six criteria. No model, no external network.
Data path: a local stub /api/products for BOTH pages (identical path, so the comparison is valid);
criterion (d) is therefore reported as "not measured in stub environment".
"""
import hashlib, json, os, shutil, signal, subprocess, sys, tempfile, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "foundation/web"
SCHEMA = json.loads((ROOT / "registry/slots/block.sneaker-product-hero.json").read_text())
INDEX = json.loads((ROOT / "assets/library/index.json").read_text())
ASSETS = {a["id"]: a for a in INDEX["assets"] if a["status"] == "downloaded"}
NODE = shutil.which("node"); NPM = shutil.which("npm")
TSC = WEB / "node_modules/.bin/tsc"; VITE = WEB / "node_modules/.bin/vite"
DIAGNOSTICS = ["block.sneaker", "component source", "express", "mysql", "inventory is unknown",
               "not available in this source", "pottery", "scoped controller stylesheet", "seed-footwear", "test data"]
OUT = ROOT / "evidence/part5-shots-r2"; OUT.mkdir(parents=True, exist_ok=True)
RESULT = ROOT / "docs/part5-results-r2.json"
LIB_IDS = sorted(ASSETS)

def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def search_assets(request, want):
    """Asset ids chosen by scripts/lib/asset-search.mjs — never hand-picked."""
    js = (f'import("{ROOT}/scripts/lib/asset-search.mjs").then(m=>{{'
          f'const lib=m.loadLibrary("{ROOT}");'
          f'const r=m.search({json.dumps(request)},{{library:lib,limit:6}});'
          f'console.log(JSON.stringify(r.candidates.map(c=>c.id)));}})')
    out = subprocess.run([NODE, "-e", js], capture_output=True, text=True, cwd=str(ROOT))
    ids = json.loads(out.stdout.strip().splitlines()[-1]) if out.stdout.strip() else []
    picked = [i for i in ids if ASSETS[i]["category"] == want][:3]
    return picked, {"query": request, "candidates": ids, "chosen": picked}

def content_for(kind):
    if kind == "sneaker":
        req = "Build a premium sneaker product website with a large animated product hero, product colourway selection, pricing, details and responsive layout."
        want = "footwear"
        obj = {"domain": "footwear", "brand": "Kestrel", "eyebrow": "Footwear",
               "heading": "Kestrel Vapor Pace 3", "intro": "A daily trainer with a calm, grounded ride.",
               "note": "Demonstration catalogue; sizes and stock are not shown.", "story": "Built for easy miles.",
               "storyHeading": "Story", "currency": "$",
               "details": [{"label": "Category", "value": "Footwear"}, {"label": "Price", "value": "$250"}]}
    else:
        req = "Make an e-commerce website for a shirt shop."
        want = "shirts"
        obj = {"domain": "shirts", "brand": "XYZ", "eyebrow": "Shirts",
               "heading": "Everyday Oxford", "intro": "Crisp cotton shirts for work and weekends.",
               "note": "Demonstration catalogue; no live stock or checkout.", "story": "Cut from mid-weight cotton.",
               "storyHeading": "Story", "currency": "$",
               "details": [{"label": "Fabric", "value": "Cotton"}, {"label": "Price", "value": "$59"}]}
    ids, audit = search_assets(req, want)
    if not ids:
        raise SystemExit(f"asset-search returned no {want} asset for {kind}: {audit}")
    names = [("Everyday Oxford", 59), ("Weekend Tee", 29), ("Field Shirt", 45)] if kind in ("shirt", "shirts") \
        else [("Kestrel Vapor Pace 3", 250), ("Kestrel Vapor Pace 3 Onyx", 265), ("Kestrel Trail", 220)]
    obj["products"] = [{"name": names[i][0], "price": names[i][1], "copy": "Demonstration product",
                        "assetId": ids[i % len(ids)]} for i in range(3)]
    return obj, audit

def make_copy(kind):
    tmp = Path(tempfile.mkdtemp(prefix=f"part5-{kind}-"))
    dest = tmp / "foundation/web"; dest.parent.mkdir(parents=True, exist_ok=True); shutil.copytree(WEB, dest,
        ignore=shutil.ignore_patterns("node_modules", "dist", ".vite", "*.log"))
    (dest / "node_modules").symlink_to(WEB / "node_modules")
    return tmp, dest

def fill(dest, content):
    """Run the Part 3 filler through node against the temp copy, and hash the template files around it."""
    payload = json.dumps({"root": str(dest.parents[1]), "content": content})
    js = (f'import("{ROOT}/scripts/lib/slot-fill.mjs").then(m=>{{const p=JSON.parse(process.argv[1]);'
          f'const s=m.loadSlotSchema("{ROOT}");const before=m.hashTemplate(p.root,s);'
          f'const lib=m.loadLibrary("{ROOT}");const f=m.fill(p.root,s,p.content,lib);'
          f'const applied=m.applyWrites(p.root,s,f.writable);'
          f'const id=m.verifyIdentity(p.root,s,before,{{strictBaseline:true}});'
          f'console.log(JSON.stringify({{applied,identity:id,props:f.props,plan:f.assetPlan}}));}})')
    out = subprocess.run([NODE, "-e", js, payload], capture_output=True, text=True, cwd=str(ROOT))
    if out.returncode != 0:
        raise SystemExit("filler failed:\n" + out.stdout + out.stderr)
    return json.loads(out.stdout.strip().splitlines()[-1])

def run(cmd, cwd):
    p = subprocess.run(cmd, cwd=str(cwd), capture_output=True, text=True)
    return p.returncode, (p.stdout + p.stderr)

class Handler(SimpleHTTPRequestHandler):
    rows = []
    def __init__(self, *a, **k): super().__init__(*a, directory=str(k.pop("directory")), **k)
    def send_head(self):
        from os.path import exists
        path = self.translate_path(self.path)
        if not exists(path) or (path.endswith("/") and not exists(path + "index.html")):
            self.path = "/index.html"      # SPA fallback: /generated-product has no file of its own
        return super().send_head()
    def do_GET(self):
        if self.path.startswith("/api/products"):
            body = json.dumps(self.rows).encode()
            self.send_response(200); self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body); return
        if self.path.startswith("/api/"):
            body = b'{}'; self.send_response(200); self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body); return
        return super().do_GET()
    def log_message(self, *a): pass

def serve(dist, rows):
    handler = type("H", (Handler,), {"rows": rows})
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), lambda *a, **k: handler(*a, directory=dist, **k))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]

def measure(url, tag, screenshot):
    from playwright.sync_api import sync_playwright
    out = {"url": url, "screenshots": []}
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--disable-gpu"])
        for w in (375, 1280):
            page = b.new_context(viewport={"width": w, "height": 900}).new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)[:200]))
            page.goto(url, wait_until="load"); page.wait_for_timeout(2500)
            shot = OUT / f"{tag}-{w}.png"; page.screenshot(path=str(shot), full_page=True)
            out["screenshots"].append(str(shot.relative_to(ROOT)))
            if w == 1280:
                out["text"] = page.evaluate("() => document.body ? document.body.innerText : ''")[:4000]
                out["textHead"] = out["text"][:220].replace("\n", " ")
                out["diagnostics_found"] = [d for d in DIAGNOSTICS if d in out["text"].lower()]
                out["images"] = page.evaluate("""() => { const u=[];
                  for (const i of document.images) u.push(i.currentSrc || i.src);
                  for (const e of document.querySelectorAll('*')) { const bg=getComputedStyle(e).backgroundImage;
                    if (bg && bg !== 'none' && bg.includes('url(')) u.push(bg.replace(/^url\\(["']?|["']?\\)$/g,''));
                  } return u; }""")
                out["type"] = page.evaluate("""() => {
                  const all=[...document.querySelectorAll('body *')].filter(e=>e.innerText && e.innerText.trim().length>1 && e.children.length===0);
                  const sizes=all.map(e=>parseFloat(getComputedStyle(e).fontSize)).filter(n=>n>0);
                  const h1=document.querySelector('h1'); const title=document.querySelector('[class*="snp-"] h1, [class*="snp-title"], [class*="snp"] h2');
                  return {body: parseFloat(getComputedStyle(document.body).fontSize),
                          minText: Math.min(...sizes), h1: h1?parseFloat(getComputedStyle(h1).fontSize):null,
                          title: (() => { const nodes=[...document.querySelectorAll('[class*="snp"] *')]
                            .filter(e=>e.children.length===0 && e.innerText && e.innerText.trim().length>3);
                            const sizes=nodes.map(e=>parseFloat(getComputedStyle(e).fontSize)).filter(n=>n>0);
                            return sizes.length ? Math.max(...sizes) : null; })(),
                          heroTitleNodes: [...document.querySelectorAll('[class*="snp"] h1,[class*="snp"] h2,[class*="snp"] [class*="title"]')].length}; }""")
            out.setdefault("overflow", {})[w] = page.evaluate("document.documentElement.scrollWidth > innerWidth + 2")
            out.setdefault("errors", {})[w] = errors
            page.close()
        b.close()
    return out

def main():
    results = {"dataPath": "stub /api/products for BOTH pages (identical path; criterion (d) not measured)",
               "pages": {}}
    for kind in ("sneaker", "shirt"):
        print(f"\n=== {kind} ===")
        content, audit = content_for(kind)
        tmp, dest = make_copy(kind)
        try:
            filled = fill(dest, content)
            print("  identity:", filled["identity"]["ok"], "| changed:", filled["identity"]["changed"],
                  "| drift:", filled["identity"]["baselineDrift"])
            code, out = run([str(TSC), "-p", "tsconfig.json", "--noEmit"], dest)
            print("  tsc:", "clean" if code == 0 else "ERRORS")
            if code != 0: print(out[:2500])
            code2, out2 = run([str(VITE), "build"], dest)
            print("  vite:", "ok" if code2 == 0 else "FAILED")
            if code2 != 0: print(out2[:2500])
            if code2 != 0:
                results["pages"][kind] = {"tsc": code, "tscOutput": out[:4000], "vite": code2,
                                          "viteOutput": out2[:4000], "audit": audit}
                continue
            rows = [{"id": 900 + i, "name": p["name"], "description": p["copy"], "price": p["price"],
                     "currency": "USD", "category": "apparel",
                     "imageUrl": (f"/media/library/{p['assetId']}." + ASSETS[p["assetId"]]["card"].split(".")[-1]) if p["assetId"] else None,
                     "image_url": (f"/media/library/{p['assetId']}." + ASSETS[p["assetId"]]["card"].split(".")[-1]) if p["assetId"] else None}
                    for i, p in enumerate(content["products"])]
            httpd, port = serve(dest / "dist", rows)
            try:
                m = measure(f"http://127.0.0.1:{port}/generated-product", kind, True)
            finally:
                httpd.shutdown()
            used = []
            for u in m.get("images", []):
                for aid, a in ASSETS.items():
                    if f"/media/library/{aid}." in u and aid not in used: used.append(aid)
            cats = {aid: ASSETS[aid]["category"] for aid in used}
            m.update(assetIds=used, assetCategories=cats,
                     shirtPhotos=sum(1 for c in cats.values() if c == "shirts"),
                     nonShirtPhotos=sum(1 for c in cats.values() if c != "shirts"),
                     silhouettes=sum(1 for u in m.get("images", []) if "silhouette" in u),
                     identity=filled["identity"], tsc=code, vite=code2, audit=audit)
            results["pages"][kind] = m
            print("  text head:", m.get("textHead"))
            print(f"  diagnostics={len(m.get('diagnostics_found',[]))} shirt={m['shirtPhotos']} "
                  f"non-shirt={m['nonShirtPhotos']} silhouettes={m['silhouettes']} type={m.get('type')}")
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    RESULT.write_text(json.dumps(results, indent=1) + "\n")
    print("\nwrote", RESULT.relative_to(ROOT))
    for kind, p in results["pages"].items():
        print(f"  {kind}: screenshots={p.get('screenshots')}")

if __name__ == "__main__":
    main()
