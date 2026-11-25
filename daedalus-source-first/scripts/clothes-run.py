#!/usr/bin/env python3
"""One clothes-shop prompt through the harness, end to end: model writes content, code picks images and assembles."""
import hashlib, importlib.util, json, os, shutil, subprocess, time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT/"foundation/web"
def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
r3 = load("r3", ROOT/"scripts/r3-content-runs.py")
r3b = load("r3b", ROOT/"scripts/r3b-content-runs.py")
lc = load("lc", ROOT/"tests/ladder-checks.py")
WORDING = os.environ.get("CLOTHES_PROMPT", "Build me an e-commerce website for a clothes shop; add some clothes and an add-to-cart option.")
CATS = ["shirts","pants","footwear","accessories","shirts","pants","footwear","accessories","shirts","pants","shirts","footwear"]
META_SYS = "You are a content writer for an online clothes shop. Reply with ONE JSON object only, no prose, no markdown fences."
META = 'Return exactly {"brand": string, "headline": string, "footer_tagline": string} for a clothes shop.\nRules: brand <= 24 chars; headline <= 60; footer_tagline <= 80; no reviews, stock, shipping or discounts.'
INTRO = 'Return exactly {"intro": string} — 20 to 40 words introducing a clothes shop.'
PROD = ('Product {i} of 12. Category to use: "{cat}". Names already used (must not repeat): {used}.\n'
        'Return exactly {{"name": string, "price": number, "copy": string, "category": "{cat}"}}.\n'
        'Rules: name <= 40 chars and not in the used list; price is a number in USD > 0 (no symbol); copy <= 90 chars; '
        'category must be "{cat}"; no reviews, stock, shipping or discounts.')
SIZES = {"footwear": ["40","41","42","43"], "accessories": ["One size"]}

def fixture_module(brand, tagline, products):
    prods = [{"id": f"item-{i+1:02d}", "name": p["name"], "category": p["category"], "price": p["price"],
              "copy": p["copy"], "assetId": p["assetId"], "sizes": SIZES.get(p["category"], ["S","M","L","XL"])}
             for i, p in enumerate(products)]
    return ("// MODEL-GENERATED CONTENT (clothes run): text only. Ids, images and sizes are assigned by code.\n"
            "export interface FixtureProduct { id: string; name: string; category: string; price: number; copy: string; assetId: string; sizes: string[] }\n"
            "export const FIXTURE_PRODUCTS: FixtureProduct[] = " + json.dumps(prods, indent=2) + ";\n"
            "export const FIXTURE_CATEGORIES = [...new Set(FIXTURE_PRODUCTS.map((p) => p.category))].sort();\n"
            "export const fixtureImage = (product: FixtureProduct, ext = \"webp\"): string => `/media/library/${product.assetId}.${ext}`;\n"
            f"export const MODEL_BRAND = {json.dumps(brand)};\n"
            f"export const MODEL_FOOTER_TAGLINE = {json.dumps(tagline)};\n")

def main():
    run_dir = ROOT/"evidence/clothes-run"; shutil.rmtree(run_dir, ignore_errors=True); run_dir.mkdir(parents=True)
    trace = {"run": "clothes-run", "rung": "R3b-content (clothes wording)", "arm": "code-assembled shop",
             "wording": "user", "request": WORDING, "request_sha256": hashlib.sha256(WORDING.encode()).hexdigest()[:16],
             "model": r3.MODEL, "stub": False, "started_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
             "stages": [], "checks": [], "tamper": [], "classification": []}
    def stage(name, mode, inp, out, raw=None, tokens=None, ms=None, extraction=None, build=None):
        s = {"id": f"stage-{len(trace['stages'])+1:03d}", "name": name, "mode": mode, "input": inp, "output": out,
             "raw_text": raw, "tokens": tokens, "duration_ms": ms, "extraction": extraction, "build": build, "repairs": []}
        trace["stages"].append(s); return s
    stage("prompt.build", "code", {"source": "user prompt, verbatim"}, {"prompt_bytes": len(WORDING)}, raw=WORDING)
    meta, a1 = r3b.piece("meta", META + "\n\nREQUEST: " + WORDING, r3b.v_meta, r3.call, trace)
    intro, a2 = r3b.piece("intro", INTRO + "\n\nREQUEST: " + WORDING, r3b.v_intro, r3.call, trace)
    products, used = [], set()
    if meta and intro:
        for i, cat in enumerate(CATS, start=1):
            p, a = r3b.piece(f"product.{i:02d}", PROD.format(i=i, cat=cat, used=", ".join(sorted(used)) or "(none)"),
                             r3b.v_product(cat, used), r3.call, trace)
            if not p: break
            used.add(p["name"].strip().lower()); products.append(p)
    if not (meta and intro) or len(products) != 12:
        trace["label"] = "REJECTED"; trace["classification"] = ["format/extraction"]
        (run_dir/"trace.json").write_text(json.dumps(trace, indent=1) + "\n"); print("REJECTED — content not accepted"); return
    # code picks the images: one deterministic search per product, ids excluded as they are taken
    picked, taken = [], []
    for p in products:
        req = [{"query": f"{p['name']} {p['category']} {p['copy']}", "category": p["category"], "exclude": taken}]
        r = json.loads(subprocess.run(["node", "scripts/asset-pick.mjs", json.dumps(req)], cwd=str(ROOT),
                                      capture_output=True, text=True).stdout)[0]
        picked.append(r)
        if r["id"]: taken.append(r["id"])
    stage("assets.select", "code", {"queries": [r["query"] for r in picked], "library": 46},
          {"chosen": [{k: r[k] for k in ("category", "id", "score", "no_match")} for r in picked]})
    for p, r in zip(products, picked): p["assetId"] = r["id"]
    if any(not p["assetId"] for p in products):
        trace["label"] = "REJECTED"; trace["classification"] = ["data/assets"]
        (run_dir/"trace.json").write_text(json.dumps(trace, indent=1) + "\n"); print("REJECTED — no asset matched a product"); return
    # build the shop with the model's content in the frozen page set
    tmp = Path("/tmp/clothes-shop"); shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(WEB, tmp, ignore=shutil.ignore_patterns("node_modules","dist",".vite"))
    (tmp/"node_modules").symlink_to(WEB/"node_modules")
    (tmp/"src/lib/shop/fixture.ts").write_text(fixture_module(meta["brand"], meta["footer_tagline"], products))
    t0 = time.time()
    pr = subprocess.run([str(WEB/"node_modules/.bin/vite"), "build"], cwd=str(tmp), capture_output=True, text=True)
    media = tmp/"dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    lib = {a["id"]: a for a in json.loads((ROOT/"assets/library/index.json").read_text())["assets"]}
    for p in products: shutil.copyfile(ROOT/lib[p["assetId"]]["card"], media/(p["assetId"] + ".webp"))
    ok = pr.returncode == 0 and (tmp/"dist/index.html").is_file()
    stage("shop.build", "code", {"pages": "frozen shop page set", "content": "model text"},
          {"ok": ok, "exit": pr.returncode, "images_copied": len(products)}, ms=int((time.time()-t0)*1000),
          build={"ok": ok, "exit": pr.returncode, "log_head": (pr.stdout+pr.stderr)[:900], "log_tail": (pr.stdout+pr.stderr)[-900:]})
    if not ok:
        trace["label"] = "FAILED"; trace["classification"] = ["build"]
    else:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch(args=["--disable-gpu"]); res = lc.check_dist(b, tmp/"dist", True); b.close()
        trace["checks"] = [{"id": k, "pass": v[0], "detail": v[1]} for k, v in res.items()]
        trace["label"] = "OK" if all(c["pass"] == "PASS" for c in trace["checks"]) else "OK (with missing features)"
    (run_dir/"trace.json").write_text(json.dumps(trace, indent=1) + "\n")
    lr = load("lr", ROOT/"scripts/ladder-run.py")
    lr.write_viewer(run_dir)
    print("brand:", meta["brand"], "| products:", len(products), "| categories:", sorted({p["category"] for p in products}))
    print("images:", {p["name"][:18]: p["assetId"] for p in products})
    print("label:", trace["label"], "| checks:", {c["id"]: c["pass"] for c in trace["checks"]} if trace["checks"] else {})
main()
