#!/usr/bin/env python3
"""Stage 6 — R3 content runs against local Ollama. Seed probe, 3 runs, validation, build + 13 checks, traces."""
import hashlib, json, re, shutil, subprocess, sys, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT / "foundation/web"
RUNS = ROOT / "evidence/ladder-runs"; RUNS.mkdir(parents=True, exist_ok=True)
OLLAMA = "http://127.0.0.1:11434/api/generate"; MODEL = "qwen2.5-coder:7b"
KEY = "daedalus.shirt-shop.cart.v1"
REQ_A = "Make an e-commerce website for a shirt shop."
WORDINGS = {"A": REQ_A, "B": "Build a front-end online store that sells shirts.",
            "C": "Create a shirt shop website with a home page, a shop grid, product pages and a cart."}
SYSTEM = "You are a content writer for an online shirt shop. Reply with ONE JSON object only, no prose, no markdown fences."
CATS = {"oxford","tee","flannel","poplin","chambray","linen","overshirt","henley","camp","knit"}
BANNED = ["kestrel","vapor pace","onyx","trail","cloud","cobalt","pottery","seed-footwear"]
USER = """Write the storefront content for this request:
{req}

Return exactly:
{{"brand": string, "headline": string, "intro": string, "footer_tagline": string,
 "products": [{{"name": string, "price": number, "copy": string, "category": string}}]}}

Rules:
- exactly 12 products; unique names; price is a number in USD (no symbol); copy <= 90 chars; category is one of
  oxford, tee, flannel, poplin, chambray, linen, overshirt, henley, camp, knit;
- brand <= 24 chars; headline <= 60; intro 20-40 words; footer_tagline <= 80;
- do not reuse: Kestrel, Vapor Pace, Onyx, Trail, Cloud, Cobalt, pottery, seed-footwear;
- no reviews, ratings, stock, shipping or discounts."""
IMAGES = json.loads((ROOT / "docs/ladder-image-ids.json").read_text())

def call(user, seed, num_predict=900):
    prompt = f"<|im_start|>system\n{SYSTEM}\n<|im_end|>\n<|im_start|>user\n{user}\n<|im_end|>\n<|im_start|>assistant\n"
    body = json.dumps({"model": MODEL, "prompt": prompt, "stream": False,
        "options": {"temperature": 0, "seed": seed, "num_ctx": 4096, "num_predict": num_predict}}).encode()
    t0 = time.time()
    req = urllib.request.Request(OLLAMA, data=body, headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=900) as r: d = json.loads(r.read())
    return {"prompt": prompt, "raw": d.get("response", ""), "tokens": d.get("eval_count"),
            "seconds": round(time.time() - t0, 1)}

def validate(raw):
    text = (raw or "").strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text
        text = text.rsplit("```", 1)[0]
    try: d = json.loads(text)
    except Exception as e: return None, f"not valid JSON: {e}"
    errs = []
    if set(d) != {"brand","headline","intro","footer_tagline","products"}: errs.append(f"top-level keys must be exactly brand/headline/intro/footer_tagline/products, got {sorted(d)}")
    for k, lim in (("brand",24),("headline",60),("footer_tagline",80)):
        v = d.get(k)
        if not isinstance(v, str) or not v.strip(): errs.append(f"{k} must be a non-empty string")
        elif len(v) > lim: errs.append(f"{k} exceeds {lim} characters")
    intro = d.get("intro")
    if not isinstance(intro, str) or len(intro.split()) < 20 or len(intro.split()) > 40: errs.append("intro must be 20-40 words")
    ps = d.get("products")
    if not isinstance(ps, list) or len(ps) != 12: errs.append("products must be an array of exactly 12 entries")
    else:
        names = [p.get("name") for p in ps if isinstance(p, dict)]
        if len(set(names)) != len(names): errs.append("product names must be unique")
        for i, p in enumerate(ps):
            if not isinstance(p, dict): errs.append(f"products[{i}] must be an object"); continue
            if set(p) != {"name","price","copy","category"}: errs.append(f"products[{i}] keys must be name/price/copy/category")
            if not isinstance(p.get("name"), str) or not p["name"].strip(): errs.append(f"products[{i}].name must be non-empty")
            if not isinstance(p.get("copy"), str) or not p["copy"].strip(): errs.append(f"products[{i}].copy must be non-empty")
            elif len(p["copy"]) > 90: errs.append(f"products[{i}].copy exceeds 90 characters")
            if p.get("category") not in CATS: errs.append(f"products[{i}].category must be one of {sorted(CATS)}")
            try: price = float(p.get("price"))
            except Exception: errs.append(f"products[{i}].price must be numeric"); continue
            if price <= 0: errs.append(f"products[{i}].price must be > 0")
            else: p["price"] = price
    blob = json.dumps(d).lower()
    hits = [b for b in BANNED if b in blob]
    if hits: errs.append(f"banned strings reused: {hits}")
    return (d if not errs else None), ("; ".join(errs) if errs else None)

def fixture_module(d):
    prods = [{"id": f"shirt-{i+1:02d}", "name": p["name"], "category": p["category"], "price": p["price"],
              "copy": p["copy"], "assetId": IMAGES[i], "sizes": ["S","M","L","XL"]} for i, p in enumerate(d["products"])]
    return ("// MODEL-GENERATED CONTENT (R3): brand/headline/intro/footer/products text only.\n"
            "// Ids, images and sizes are assigned by code.\n"
            "export interface FixtureProduct { id: string; name: string; category: string; price: number; copy: string; assetId: string; sizes: string[] }\n"
            "export const FIXTURE_PRODUCTS: FixtureProduct[] = " + json.dumps(prods, indent=2) + ";\n"
            "export const FIXTURE_CATEGORIES = [...new Set(FIXTURE_PRODUCTS.map((p) => p.category))].sort();\n"
            "export const fixtureImage = (p: FixtureProduct, ext = \"webp\") => `/media/library/${p.assetId}.${ext}`;\n"
            f"export const MODEL_BRAND = {json.dumps(d['brand'])};\n"
            f"export const MODEL_FOOTER_TAGLINE = {json.dumps(d['footer_tagline'])};\n")

def build_and_check(d, tag):
    tmp = Path(f"/tmp/r3-{tag}"); shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(WEB, tmp / "web", ignore=shutil.ignore_patterns("node_modules", "dist", ".vite"))
    (tmp / "web/node_modules").symlink_to(WEB / "node_modules")
    (tmp / "web/src/lib/shop/fixture.ts").write_text(fixture_module(d))
    t0 = time.time()
    pr = subprocess.run([str(WEB / "node_modules/.bin/vite"), "build"], cwd=str(tmp / "web"), capture_output=True, text=True)
    build = {"ok": pr.returncode == 0, "exit": pr.returncode, "duration_ms": int((time.time()-t0)*1000),
             "log_tail": (pr.stdout + pr.stderr)[-800:]}
    media = tmp / "web/dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    for f in (ROOT / "assets/library/shirts/card").glob("*.webp"): shutil.copyfile(f, media / f.name)
    checks = {}
    if build["ok"]:
        import threading
        from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
        class H(BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def send_head(self):
                p = self.path.split("?")[0]; f = tmp/"web/dist"/p.lstrip("/")
                if not f.is_file(): f = tmp/"web/dist/index.html"
                b = f.read_bytes(); self.send_response(200)
                ct = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp"}.get(f.suffix,"application/octet-stream")
                self.send_header("content-type", ct); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
            def do_GET(self): return self.send_head()
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=httpd.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{httpd.server_address[1]}"
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch(args=["--disable-gpu"])
            def page(): return b.new_context(viewport={"width":1280,"height":900}).new_page()
            def rec(name, fn):
                try:
                    ok, det = fn(); checks[name] = {"pass": bool(ok), "detail": det}
                except Exception as exc: checks[name] = {"pass": False, "error": str(exc)[:200]}
            def c01():
                p = page(); p.goto(url + "/store", wait_until="load"); p.wait_for_timeout(700)
                p.evaluate("() => localStorage.clear()"); p.reload(wait_until="load"); p.wait_for_timeout(600)
                return p.locator("h1").count() > 0, {"h1": p.locator("h1").first.inner_text()}
            rec("C01_renders", c01)
            def c02():
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(700)
                n = p.locator("[data-card]").count(); imgs = p.evaluate("() => [...document.querySelectorAll('[data-card] img')].map(i => i.src)")
                return n >= 8 and len(set(imgs)) == len(imgs), {"cards": n, "distinct_images": len(set(imgs))}
            rec("C02_cards_distinct_images", c02)
            def c03():
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(700)
                return p.evaluate("() => [...document.images].every(i => i.naturalWidth > 0)"), {}
            rec("C03_images_load", c03)
            def c04():
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
                before = p.locator("[data-cart-count]").first.inner_text().strip()
                p.locator("[data-card]").first.get_by_role("button", name=re.compile("add to cart", re.I)).click(); p.wait_for_timeout(400)
                after = p.locator("[data-cart-count]").first.inner_text().strip()
                return after == str(int(before) + 1), {"before": before, "after": after}
            rec("C04_add_updates_count", c04)
            def c05():
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
                p.locator("[data-card]").first.get_by_role("button", name=re.compile("add to cart", re.I)).click(); p.wait_for_timeout(300)
                p.reload(wait_until="load"); p.wait_for_timeout(600)
                return p.locator("[data-cart-count]").first.inner_text().strip() == "1", {}
            rec("C05_cart_survives_reload", c05)
            def c06():
                # AMENDMENT (2026-11-24): the check used to open an empty cart and demand lines; it failed on the
                # fixture shop too. It now SEEDS the cart first, which is what "cart lines show quantity and total"
                # requires. The assertion is unchanged.
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
                p.locator("[data-card]").first.get_by_role("button", name=re.compile("add to cart", re.I)).click()
                p.wait_for_timeout(400)
                p.goto(url + "/store/cart", wait_until="load"); p.wait_for_timeout(500)
                t = p.evaluate("() => document.body.innerText")
                return ("Total" in t and p.locator("[data-qty]").count() > 0), {"lines": p.locator("[data-line]").count(),
                                                                                 "seeded": True}
            rec("C06_cart_lines_total", c06)
            def c07():
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(500)
                before = p.locator("[data-card]").count()
                p.get_by_label("Category").select_option("flannel"); p.wait_for_timeout(400)
                after = p.locator("[data-card]").count()
                return after != before, {"before": before, "after": after}
            rec("C07_filter_changes", c07)
            def c08():
                # AMENDMENT 2026-11-24: the query was the literal "a", which is non-selective on some content.
                # It is now DERIVED from the first product's name: the first word of 4+ letters that does not
                # appear in every name. The assertion is the same idea, data-driven and content-agnostic.
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
                names = p.evaluate("() => [...document.querySelectorAll('[data-card] h3')].map(h => h.innerText.trim())")
                before = p.locator("[data-card]").count()
                words = [w for w in re.split(r"[^A-Za-z]+", names[0] if names else "") if len(w) >= 4]
                query = next((w for w in words if sum(1 for n in names if w.lower() in n.lower()) < len(names)),
                             words[0] if words else None)
                if not query:
                    return False, {"error": "no usable query word", "names": names[:3]}
                p.get_by_label("Search").fill(query); p.wait_for_timeout(400)
                after_names = p.evaluate("() => [...document.querySelectorAll('[data-card] h3')].map(h => h.innerText.trim())")
                after = len(after_names)
                return after < before and any(query.lower() in n.lower() for n in after_names), \
                    {"query": query, "before": before, "after": after, "kept": True}
            rec("C08_search_changes", c08)
            def c09():
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(500)
                p.locator("[data-card] a").first.click(); p.wait_for_timeout(700)
                return "/store/product/" in p.url, {"url": p.url}
            rec("C09_nav_to_product", c09)
            def c10():
                p = page(); errs = []
                p.on("console", lambda m: errs.append(m.text[:100]) if m.type == "error" else None)
                for path in ("/store", "/store/shop", "/store/product/shirt-02"):
                    p.goto(url + path, wait_until="load"); p.wait_for_timeout(500)
                return len(errs) == 0, errs[:3]
            rec("C10_no_console_errors", c10)
            def c11():
                p = page(); out = {}
                for path in ("/store", "/store/shop"):
                    p.goto(url + path, wait_until="load"); p.wait_for_timeout(400)
                    for w in (1280, 375):
                        p.set_viewport_size({"width": w, "height": 900}); p.wait_for_timeout(250)
                        out[f"{path}-{w}"] = p.evaluate("document.documentElement.scrollWidth > innerWidth + 2")
                return not any(out.values()), out
            rec("C11_no_overflow", c11)
            def c12():
                p = page(); p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
                t = p.evaluate("() => document.body.innerText").lower()
                hits = [b for b in BANNED if b in t]
                return not hits, hits
            rec("C12_no_leaked_strings", c12)
            def c13():
                p = page(); p.goto(url + "/store", wait_until="load"); p.wait_for_timeout(600)
                t = p.evaluate("() => document.body.innerText")
                return len(t.strip()) > 50 and p.locator("[data-shop-navbar]").count() > 0, {}
            rec("C13_shop_shell", c13)
            b.close()
        httpd.shutdown()
    shutil.rmtree(tmp, ignore_errors=True)
    return build, checks

def main():
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")
    probe = []
    for seed in (1, 2, 3):
        r = call(USER.format(req=REQ_A), seed, num_predict=120)
        probe.append({"seed": seed, "sha256": hashlib.sha256(r["raw"].encode()).hexdigest(), "tokens": r["tokens"],
                      "seconds": r["seconds"], "raw_head": r["raw"][:120]})
    distinct = len({p["sha256"] for p in probe}) > 1
    plan = [("A", REQ_A, 1), ("B", WORDINGS["B"], 1), ("C", WORDINGS["C"], 1)] if not distinct else \
           [("A", REQ_A, s) for s in (1, 2, 3)]
    summary = {"started": started, "probe": probe, "seeds_reach_output": distinct,
               "request_source": "request wordings A/B/C" if not distinct else "seeds 1..3", "runs": {}}
    for label, req, seed in plan:
        run_id = f"r3-model-{label}"; d = RUNS / run_id; d.mkdir(parents=True, exist_ok=True)
        user = USER.format(req=req)
        trace = {"run": run_id, "rung": "R3", "mode": "model content", "task": req, "model": MODEL,
                 "started_utc": started, "stages": [], "checks": [], "repairs": [], "seed": seed,
                 "request": req, "request_sha256": hashlib.sha256(req.encode()).hexdigest(),
                 "manifest_sha256": json.loads((ROOT/"docs/LADDER-PROTOCOL.sha256").read_text())["docs/ladder-manifest.json"]}
        parsed = None; err = None
        for attempt in (1, 2):
            text = user + ("" if attempt == 1 else "\n\nVALIDATION ERROR: " + err)
            r = call(text, seed)
            (d / f"attempt-{attempt}.prompt.txt").write_text(r["prompt"])
            (d / f"attempt-{attempt}.response.txt").write_text(r["raw"])
            parsed, err = validate(r["raw"])
            (d / f"attempt-{attempt}.validation.json").write_text(json.dumps({"valid": parsed is not None, "error": err}, indent=1) + "\n")
            trace["stages"].append({"id": f"stage-00{attempt}", "name": f"content.model (attempt {attempt})", "mode": "model",
                "input": {"prompt_sha256": hashlib.sha256(r["prompt"].encode()).hexdigest()[:16], "seed": seed,
                          "manifest_sha256": trace["manifest_sha256"][:16]},
                "output": {"valid": parsed is not None, "error": err}, "raw_text": r["raw"],
                "tokens": r["tokens"], "duration_ms": int(r["seconds"]*1000),
                "extraction": {"ok": parsed is not None}, "build": None, "repairs": []})
            if parsed: break
        label_out = "ACCEPTED" if parsed and len([s for s in trace["stages"]]) == 1 else ("ACCEPTED_AFTER_REPAIR" if parsed else "REJECTED")
        trace["label"] = label_out
        if parsed:
            build, checks = build_and_check(parsed, f"{label}-{seed}")
            (d / "content.json").write_text(json.dumps(parsed, indent=1) + "\n")
            trace["stages"].append({"id": "stage-010", "name": "shop.build", "mode": "code",
                "input": {"content": "content.json"}, "output": {"exit": build["exit"]}, "raw_text": build["log_tail"],
                "tokens": None, "duration_ms": build["duration_ms"], "extraction": None,
                "build": {"ok": build["ok"], "kind": "vite"}, "repairs": []})
            trace["checks"] = [{"id": k, "group": "R3", "pass": v["pass"], "detail": v.get("detail"), "error": v.get("error")} for k, v in checks.items()]
            trace["stages"].append({"id": "stage-011", "name": "shop.checks", "mode": "code",
                "input": {"checks": len(checks)}, "output": {"passed": sum(1 for v in checks.values() if v["pass"])},
                "raw_text": None, "tokens": None, "duration_ms": 0, "extraction": None, "build": None, "repairs": []})
        (d / "trace.json").write_text(json.dumps(trace, indent=1) + "\n")
        summary["runs"][run_id] = {"label": label_out, "seed": seed,
            "attempts": len([s for s in trace["stages"] if s["mode"] == "model"]),
            "tokens": sum((s["tokens"] or 0) for s in trace["stages"] if s["mode"] == "model"),
            "build_ok": (trace["stages"][-2]["build"]["ok"] if parsed and trace["stages"][-2]["name"] == "shop.build" else None),
            "checks_pass": sum(1 for c in trace["checks"] if c["pass"]), "checks_total": len(trace["checks"])}
        print(run_id, summary["runs"][run_id])
    (RUNS / "r3-summary.json").write_text(json.dumps(summary, indent=1) + "\n")
    print("SUMMARY", json.dumps({k: v for k, v in summary.items() if k != "probe"}, indent=1))

if __name__ == "__main__":
    main()
