#!/usr/bin/env python3
"""Stage 7a — 12 behaviour-only checks (C01-C12) and one mutant each.
Checks assert what a user sees. The only structural hooks are the app's own data attributes (data-card, data-qty,
data-line) and roles/text; the shop's visible copy is never required. An absent feature is NOT_FOUND, never FAIL;
a checker crash is INFRA.
Mutations are verified to reach the served build by comparing the bundle hash against the baseline build."""
import hashlib, importlib.util, json, re, shutil, subprocess, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT / "foundation/web"
spec = importlib.util.spec_from_file_location("r3", ROOT/"scripts/r3-content-runs.py"); r3 = importlib.util.module_from_spec(spec); spec.loader.exec_module(r3)
PAIRS = [{"id": f"C{i:02d}", "status": None, "detail": None} for i in range(1, 13)]
BANNED = ["kestrel", "vapor", "aperture", "shutter speed", "sneaker", "iso 400"]
def bundle_hash(dist): 
    js = sorted(dist.glob("assets/index-*.js"))
    return hashlib.sha256(js[0].read_bytes()).hexdigest()[:16] if js else None

# ---------------- check implementations (return (status, detail)) ----------------
def visit(p, url, path="/store/shop"):
    p.goto(url + path, wait_until="load"); p.wait_for_timeout(250)
def cards(p): return p.locator("[data-card]")
def names(p): return p.evaluate("() => [...document.querySelectorAll('[data-card]')].map(c => (c.querySelector('h3,h2')?.innerText || '').trim())")
def cart_count(p):
    t = p.get_by_role("link", name=re.compile("cart", re.I)).first.inner_text()
    m = re.search(r"(\d+)", t); return int(m.group(1)) if m else 0

def C01(build): return ("PASS", {"build_exit": 0}) if build["ok"] else ("FAIL", {"build_exit": build["exit"]})
def C02(p, url):
    visit(p, url); t = p.evaluate("() => document.body.innerText")
    heads = p.locator("h1,h2").count()
    if re.search(r"something went wrong|error boundary", t, re.I): return "FAIL", {"reason": "error text shown"}
    return ("PASS", {"chars": len(t), "headings": heads}) if heads and len(t) > 200 else ("FAIL", {"chars": len(t), "headings": heads})
def C03(p, url):
    visit(p, url); n = cards(p).count()
    srcs = cards(p).evaluate_all("els => els.map(e => e.querySelector('img')?.getAttribute('src') || '')")
    distinct = len({s for s in srcs if s})
    if n == 0: return "NOT_FOUND", {"cards": 0}
    return ("PASS", {"cards": n, "distinct_images": distinct}) if n >= 8 and distinct >= n else ("FAIL", {"cards": n, "distinct_images": distinct})
def C04(p, url):
    failed = []; p.on("response", lambda r: failed.append((r.url, r.status)) if r.request.resource_type == "image" and r.status >= 400 else None)
    visit(p, url); p.wait_for_timeout(500)
    imgs = p.evaluate("() => [...document.images].map(i => ({src: i.currentSrc || i.src, w: i.naturalWidth}))")
    if not imgs: return "NOT_FOUND", {"images": 0}
    broken = [i for i in imgs if i["w"] == 0]
    return ("PASS", {"images": len(imgs)}) if not broken and not failed else ("FAIL", {"broken": broken[:3], "failed_requests": failed[:3]})
def C05(p, url):
    visit(p, url)
    if cards(p).count() == 0: return "NOT_FOUND", {"cards": 0}
    before = cart_count(p)
    btn = cards(p).first.get_by_role("button", name=re.compile("add", re.I))
    if btn.count() == 0: return "NOT_FOUND", {"add_control": False}
    btn.first.click(); p.wait_for_timeout(350); after = cart_count(p)
    return ("PASS", {"before": before, "after": after}) if after > before else ("FAIL", {"before": before, "after": after})
def C06(p, url):
    visit(p, url)
    btn = cards(p).first.get_by_role("button", name=re.compile("add", re.I))
    if btn.count() == 0: return "NOT_FOUND", {"add_control": False}
    btn.first.click(); p.wait_for_timeout(300); before = cart_count(p)
    p.reload(wait_until="load"); p.wait_for_timeout(350); after = cart_count(p)
    return ("PASS", {"before_reload": before, "after_reload": after}) if before > 0 and after == before else ("FAIL", {"before_reload": before, "after_reload": after})
def C07(p, url):
    visit(p, url)
    btn = cards(p).first.get_by_role("button", name=re.compile("add", re.I))
    if btn.count() == 0: return "NOT_FOUND", {"add_control": False}
    btn.first.click(); p.wait_for_timeout(300)
    bn = p.get_by_role("link", name=re.compile("cart", re.I)).first; bn.click(); p.wait_for_timeout(450)
    line = p.locator("[data-line]").count()
    qty = p.get_by_role("spinbutton").count() + p.get_by_role("button", name=re.compile("more|\\+|increase", re.I)).count()
    total = re.search(r"[$€£]\s?\d+[.,]\d{2}", p.evaluate("() => document.body.innerText"))
    if line == 0 and qty == 0: return "NOT_FOUND", {"lines": line, "qty_controls": qty}
    ok = line > 0 and qty > 0 and bool(total)
    return ("PASS", {"lines": line, "qty_controls": qty, "total": bool(total)}) if ok else ("FAIL", {"lines": line, "qty_controls": qty, "total": bool(total)})
def C08(p, url):
    visit(p, url); before = cards(p).count(); nm = names(p)
    if before == 0: return "NOT_FOUND", {"cards": 0}
    search = p.locator("input[type=search], input[placeholder*='earch' i], input[aria-label*='earch' i]")
    words = [w for w in re.split(r"[^A-Za-z]+", nm[0] if nm else "") if len(w) >= 4]
    query = next((w for w in words if sum(1 for x in nm if w.lower() in x.lower()) < len(nm)), None)
    if search.count() == 0:
        sel = p.locator("select")
        if sel.count() == 0 or query is None: return "NOT_FOUND", {"search": False, "select": sel.count()}
        opts = sel.first.locator("option")
        norm = p.evaluate("() => [...document.querySelectorAll('[data-card]')].map(c => (c.querySelector('h3,h2')?.innerText||'') + ' ' + c.innerText)")
        target = next((o.get_attribute("value") or o.inner_text() for i in range(opts.count())
                       for o in [opts.nth(i)] if sum(1 for x in norm if (o.inner_text() or '').lower() in x.lower()) not in (0, len(norm))), None)
        if target is None: return "NOT_FOUND", {"select_changeable": False}
        sel.first.select_option(value=target); p.wait_for_timeout(350)
    else:
        if query is None: return "NOT_FOUND", {"usable_query": None}
        search.first.fill(query); p.wait_for_timeout(400)
    after = cards(p).count(); after_names = names(p)
    ok = after < before and any((query or "").lower() in n.lower() for n in after_names)
    return ("PASS", {"before": before, "after": after, "query": query}) if ok else ("FAIL", {"before": before, "after": after, "query": query})
def C09(p, url):
    visit(p, url)
    if cards(p).count() == 0: return "NOT_FOUND", {"cards": 0}
    link = cards(p).first.locator("a")
    if link.count() == 0: return "NOT_FOUND", {"product_link": False}
    nm = names(p)[0]; link.first.click(); p.wait_for_timeout(500)
    url_after = p.url; t = p.evaluate("() => document.body.innerText")
    stayed = url_after.rstrip("/") == (url + "/store/shop").rstrip("/")
    shown = nm and nm.split()[0].lower() in t.lower()
    return ("PASS", {"url_changed": not stayed, "product_name_shown": bool(shown)}) if (not stayed and shown) else ("FAIL", {"url_changed": not stayed, "product_name_shown": bool(shown)})
def C10(p, url):
    errs = []; p.on("console", lambda m: errs.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    p.on("pageerror", lambda e: errs.append(str(e)))
    visit(p, url); p.wait_for_timeout(500)
    return ("PASS", {"errors": 0}) if not errs else ("FAIL", {"errors": errs[:3]})
def C11(p, url):
    out = {}
    for w in (375, 1280):
        pg = p.context.new_page() if hasattr(p, "context") else p
        pg.set_viewport_size({"width": w, "height": 900})
        pg.goto(url + "/store/shop", wait_until="load"); pg.wait_for_timeout(400)
        doc_over = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        over = pg.evaluate("""() => [...document.querySelectorAll('*')].filter(e => {
            let a = e.parentElement, clipped = false;
            while (a) { const o = getComputedStyle(a); if (['hidden','clip','auto','scroll'].includes(o.overflowX)) { clipped = true; break } a = a.parentElement }
            return !clipped && e.scrollWidth - e.clientWidth > 1 }) .map(e => e.tagName + '.' + (e.className||'').toString().slice(0,30)).slice(0,4)""")
        out[w] = {"doc_overflow": doc_over, "elements": over}
        if pg is not p: pg.close()
    bad = any(v["doc_overflow"] > 1 or v["elements"] for v in out.values())
    return ("FAIL", out) if bad else ("PASS", out)
def C12(p, url):
    visit(p, url); t = p.evaluate("() => document.body.innerText").lower()
    hits = [b for b in BANNED if b in t]
    return ("PASS", {"hits": 0}) if not hits else ("FAIL", {"hits": hits})

# ---------------- mutants: (name, target check, patch) ----------------
def patch(path, old, new):
    return lambda root: (lambda f: (f.write_text(f.read_text().replace(old, new, 1)) if old in f.read_text() else (_ for _ in ()).throw(RuntimeError(f"anchor missing in {path}"))))((root/path))
MUT = {
 "M01_build": ("C01", lambda r: (r/"src/App.tsx").write_text("export default function App() { return <div>boom</div>"), True),
 "M02_heading": ("C02", patch("src/pages/shop/ShopGridPage.tsx", "<h1", "<h1 style={{display:'none'}}"), False),
 "M03_six": ("C03", patch("src/lib/shop/fixture.ts", "FIXTURE_PRODUCTS: FixtureProduct[] = [", "FIXTURE_PRODUCTS: FixtureProduct[] = [].concat(["), False),
 "M04_img": ("C04", patch("src/lib/shop/fixture.ts", "\"image\":", "\"image\": \"/media/library/nope.webp\", \"image_broken\":"), False),
 "M05_noadd": ("C05", patch("src/components/blocks/product-card.tsx", "<button", "<button hidden"), False),
 "M06_nostore": ("C06", patch("src/lib/cart.tsx", "localStorage.setItem", "void 0 && localStorage.setItem"), False),
 "M07_nototal": ("C07", patch("src/pages/shop/ShopCartPage.tsx", "<p", "<p hidden"), False),
 "M08_search": ("C08", patch("src/pages/shop/ShopGridPage.tsx", "const inText =", "const inText = true ||"), False),
 "M09_nolink": ("C09", patch("src/components/blocks/product-card.tsx", "<a href", "<span data-href"), False),
 "M10_console": ("C10", patch("src/pages/shop/ShopGridPage.tsx", "export default", "console.error('mutant boom');\nexport default"), False),
 "M11_wide": ("C11", patch("src/pages/shop/ShopGridPage.tsx", "return (", "return (<div style={{width:1500}}>"), False),
 "M12_banned": ("C12", patch("src/pages/shop/ShopGridPage.tsx", "return (", "return (<div>Kestrel Vapor 250</div> || "), False),
}
def build(content=None, mutate=None):
    tmp = Path("/tmp/lc"); shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(WEB, tmp, ignore=shutil.ignore_patterns("node_modules","dist",".vite"))
    (tmp/"node_modules").symlink_to(WEB/"node_modules")
    if content is not None: (tmp/"src/lib/shop/fixture.ts").write_text(r3.fixture_module(content))
    if mutate: 
        try: MUT[mutate][1](tmp)
        except Exception as exc: return {"ok": False, "exit": -1, "log_tail": f"mutation failed: {exc}", "dist": None}, False
    pr = subprocess.run([str(WEB/"node_modules/.bin/vite"), "build"], cwd=str(tmp), capture_output=True, text=True)
    media = tmp/"dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    for x in (ROOT/"assets/library/shirts/card").glob("*.webp"): shutil.copyfile(x, media/x.name)
    return {"ok": pr.returncode == 0, "exit": pr.returncode, "log_tail": (pr.stdout + pr.stderr)[-600:], "dist": tmp/"dist"}, True
def serve(dist):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def send_head(self):
            f = dist / self.path.split("?")[0].lstrip("/")
            if not f.is_file(): f = dist / "index.html"
            d = f.read_bytes(); self.send_response(200)
            ct = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".jpg":"image/jpeg"}.get(f.suffix,"application/octet-stream")
            self.send_header("content-type", ct); self.send_header("content-length", str(len(d))); self.end_headers(); self.wfile.write(d)
        def do_GET(self): return self.send_head()
    h = ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=h.serve_forever, daemon=True).start()
    return h, f"http://127.0.0.1:{h.server_address[1]}"
BROWSER = None
def run_checks(content, mutate=None, baseline_hash=None):
    build_res, mutated = build(content, mutate)
    res = {"C01": C01(build_res)}
    if not build_res["ok"]:
        for c in [f"C{i:02d}" for i in range(2, 13)]: res[c] = ("INFRA", {"reason": "build failed; browser checks not run"})
        return res, build_res, None
    h, url = serve(build_res["dist"])
    bh = bundle_hash(build_res["dist"])
    if mutated and baseline_hash and bh == baseline_hash:
        for c in [f"C{i:02d}" for i in range(2, 13)]: res[c] = ("INFRA", {"reason": "mutation did not reach the served bundle"})
        h.shutdown(); return res, build_res, bh
    pg = BROWSER.new_context(viewport={"width":1280,"height":900}).new_page()
    for name, fn in [("C02",C02),("C03",C03),("C04",C04),("C05",C05),("C06",C06),("C07",C07),("C08",C08),("C09",C09),("C10",C10),("C11",C11),("C12",C12)]:
        try: res[name] = fn(pg, url)
        except Exception as exc: res[name] = ("INFRA", {"error": f"{type(exc).__name__}: {str(exc)[:160]}"})
    pg.close(); h.shutdown(); return res, build_res, bh

def main():
    global BROWSER
    passes = int(sys.argv[1]) if len(sys.argv) > 1 else 2
    a_content = json.loads((ROOT/"evidence/ladder-runs/r3b-content-A/content.json").read_text())
    out = {"passes": passes, "runs": {}}
    with sync_playwright() as pw:
        BROWSER = pw.chromium.launch(args=["--disable-gpu"])
        for pno in range(1, passes + 1):
            base_fixture, bd, bh_fx = run_checks(None)
            base_a, _, bh_a = run_checks(a_content)
            out["runs"][f"p{pno}-baseline-fixture"] = {"checks": base_fixture, "bundle": bh_fx}
            out["runs"][f"p{pno}-baseline-r3bA"] = {"checks": base_a, "bundle": bh_a}
            print(f"pass {pno} baseline fixture:", {k: v[0] for k, v in base_fixture.items()})
            print(f"pass {pno} baseline r3bA   :", {k: v[0] for k, v in base_a.items()})
            for m, (target, _fn, _brk) in MUT.items():
                res, br, bh = run_checks(a_content if m not in ("M03_six","M04_img","M11_wide","M12_banned") else a_content, mutate=m, baseline_hash=bh_a)
                fails = sorted(k for k, v in res.items() if v[0] == "FAIL")
                infra = sorted(k for k, v in res.items() if v[0] == "INFRA" and k != "C01")
                out["runs"][f"p{pno}-{m}"] = {"target": target, "checks": res, "fails": fails, "infra": infra, "bundle": bh, "bundle_changed": bh != bh_a}
                print(f"pass {pno} {m:14s} target={target} fails={fails} infra={infra} hash_changed={bh != bh_a}")
    (ROOT/"evidence/ladder-checks/results.json").write_text(json.dumps(out, indent=1) + "\n")
    print("wrote evidence/ladder-checks/results.json")
    BROWSER.close()
main()
