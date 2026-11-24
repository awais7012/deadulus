#!/usr/bin/env python3
"""Stage 7a — 12 behaviour-only checks (C01-C12), one mutant each, applied only to a temp copy.
Absent feature = NOT_FOUND; checker crash = INFRA; a mutation must change the served bundle hash."""
import hashlib, importlib.util, json, re, shutil, subprocess, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT / "foundation/web"
spec = importlib.util.spec_from_file_location("r3", ROOT/"scripts/r3-content-runs.py"); r3 = importlib.util.module_from_spec(spec); spec.loader.exec_module(r3)
BANNED = ["kestrel", "vapor", "aperture", "shutter speed", "sneaker", "iso 400"]

def go(p, url, path="/store/shop"):
    p.goto(url + path, wait_until="load"); p.wait_for_timeout(250)
def cards(p): return p.locator("[data-card]")
def names(p): return p.evaluate("() => [...document.querySelectorAll('[data-card]')].map(c => (c.querySelector('h3,h2')?.innerText||'').trim())")
def cart_count(p):
    nav = p.locator("nav, header, [role=banner]")
    t = nav.first.inner_text() if nav.count() else p.evaluate("() => document.body.innerText")
    m = re.search(r"cart[^0-9]{0,30}(\d+)", t, re.I)
    return int(m.group(1)) if m else None

def C01(b): return ("PASS", {"build_exit": 0}) if b["ok"] else ("FAIL", {"build_exit": b["exit"], "log": b["log_tail"][-200:]})
def C02(p, url):
    go(p, url); t = p.evaluate("() => document.body.innerText")
    vis = [h for h in p.locator("h1").all() if h.is_visible()]
    if re.search(r"something went wrong|error boundary", t, re.I): return "FAIL", {"reason": "error text"}
    return ("PASS", {"chars": len(t), "page_headings": len(vis)}) if vis and len(t) > 200 else ("FAIL", {"chars": len(t), "page_headings": len(vis)})
def C03(p, url):
    go(p, url); n = cards(p).count()
    srcs = cards(p).evaluate_all("els => els.map(e => e.querySelector('img')?.getAttribute('src') || '')")
    distinct = len({s for s in srcs if s})
    if n == 0: return "NOT_FOUND", {"cards": 0}
    return ("PASS", {"cards": n, "distinct_images": distinct}) if n >= 8 and distinct >= n else ("FAIL", {"cards": n, "distinct_images": distinct})
def C04(p, url):
    failed = []
    p.on("response", lambda r: failed.append((r.url, r.status)) if r.request.resource_type == "image" and r.status >= 400 else None)
    go(p, url); p.wait_for_timeout(500)
    imgs = p.evaluate("() => [...document.images].map(i => ({src: i.currentSrc || i.src, w: i.naturalWidth}))")
    if not imgs: return "NOT_FOUND", {"images": 0}
    broken = [i for i in imgs if i["w"] == 0]
    return ("PASS", {"images": len(imgs)}) if not broken and not failed else ("FAIL", {"broken": broken[:2], "failed_requests": failed[:2]})
def C05(p, url):
    go(p, url)
    if cards(p).count() == 0: return "NOT_FOUND", {"cards": 0}
    btn = cards(p).first.get_by_role("button", name=re.compile("add", re.I))
    if btn.count() == 0: return "NOT_FOUND", {"add_control": False}
    before = cart_count(p); btn.first.click(); p.wait_for_timeout(400); after = cart_count(p)
    if before is None or after is None: return "NOT_FOUND", {"cart_count_visible": False}
    return ("PASS", {"before": before, "after": after}) if after > before else ("FAIL", {"before": before, "after": after})
def C06(p, url):
    go(p, url)
    btn = cards(p).first.get_by_role("button", name=re.compile("add", re.I))
    if btn.count() == 0: return "NOT_FOUND", {"add_control": False}
    btn.first.click(); p.wait_for_timeout(400); before = cart_count(p)
    if not before: return "NOT_FOUND", {"reason": "no cart state to persist (see C05)"}
    p.reload(wait_until="load"); p.wait_for_timeout(400); after = cart_count(p)
    return ("PASS", {"before_reload": before, "after_reload": after}) if after == before else ("FAIL", {"before_reload": before, "after_reload": after})
def C07(p, url):
    go(p, url)
    btn = cards(p).first.get_by_role("button", name=re.compile("add", re.I))
    if btn.count() == 0: return "NOT_FOUND", {"add_control": False}
    btn.first.click(); p.wait_for_timeout(350)
    p.get_by_role("link", name=re.compile("cart", re.I)).first.click(); p.wait_for_timeout(450)
    line = p.locator("[data-line]").count()
    qty = p.get_by_role("button", name=re.compile("increase|\\+", re.I)).count()
    tot = p.locator("[data-total]")
    total_visible = False; amount = None
    if tot.count():
        total_visible = tot.first.is_visible()
        if total_visible:
            m = re.search(r"[$€£]\s?\d+[.,]\d{2}", tot.first.inner_text())
            amount = m.group(0) if m else None
    if line == 0: return "NOT_FOUND", {"lines": 0, "qty_controls": qty}
    ok = qty > 0 and total_visible and bool(amount)
    return ("PASS", {"lines": line, "qty_controls": qty, "total": amount}) if ok else ("FAIL", {"lines": line, "qty_controls": qty, "total_visible": total_visible, "total": amount})
def C08(p, url):
    go(p, url); before = cards(p).count(); nm = names(p)
    if before == 0: return "NOT_FOUND", {"cards": 0}
    search = p.locator("input[type=search], input[placeholder*='earch' i], input[aria-label*='earch' i]")
    words = [w for w in re.split(r"[^A-Za-z]+", nm[0] if nm else "") if len(w) >= 4]
    query = next((w for w in words if sum(1 for x in nm if w.lower() in x.lower()) < len(nm)), None)
    if search.count() == 0: return "NOT_FOUND", {"search": False}
    if query is None: return "NOT_FOUND", {"usable_query": None}
    search.first.fill(query); p.wait_for_timeout(450)
    after = cards(p).count(); after_names = names(p)
    ok = after < before and any(query.lower() in n.lower() for n in after_names)
    return ("PASS", {"before": before, "after": after, "query": query}) if ok else ("FAIL", {"before": before, "after": after, "query": query})
def C09(p, url):
    go(p, url)
    if cards(p).count() == 0: return "NOT_FOUND", {"cards": 0}
    link = cards(p).first.locator("a")
    if link.count() == 0: return "NOT_FOUND", {"product_link": False}
    nm = names(p)[0]; link.first.click(); p.wait_for_timeout(500)
    left_grid = p.locator("[data-grid]").count() == 0
    vis = [h for h in p.get_by_role("heading").all() if h.is_visible()]
    shown = bool(nm) and any(nm.split()[0].lower() in h.inner_text().lower() for h in vis)
    return ("PASS", {"left_shop_view": left_grid, "product_heading": shown}) if left_grid and shown else ("FAIL", {"left_shop_view": left_grid, "product_heading": shown})
def C10(p, url):
    errs = []; p.on("console", lambda m: errs.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    p.on("pageerror", lambda e: errs.append(str(e)))
    go(p, url); p.wait_for_timeout(500)
    return ("PASS", {"errors": 0}) if not errs else ("FAIL", {"errors": errs[:2]})
def C11(p, url):
    out = {}
    for w in (375, 1280):
        p.set_viewport_size({"width": w, "height": 900})
        p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(400)
        doc = p.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        els = p.evaluate("""() => [...document.querySelectorAll('*')].filter(e => {
            let a = e.parentElement, clipped = false;
            while (a) { if (['hidden','clip','auto','scroll'].includes(getComputedStyle(a).overflowX)) { clipped = true; break } a = a.parentElement }
            return !clipped && e.scrollWidth - e.clientWidth > 1 }).map(e => e.tagName).slice(0,4)""")
        out[w] = {"doc_overflow": doc, "elements": els}
    bad = any(v["doc_overflow"] > 1 or v["elements"] for v in out.values())
    return ("FAIL", out) if bad else ("PASS", out)
def C12(p, url):
    go(p, url); t = p.evaluate("() => document.body.innerText").lower()
    hits = [b for b in BANNED if b in t]
    return ("PASS", {"hits": 0}) if not hits else ("FAIL", {"hits": hits})

CHECKS = [("C02",C02),("C03",C03),("C04",C04),("C05",C05),("C06",C06),("C07",C07),("C08",C08),("C09",C09),("C10",C10),("C11",C11),("C12",C12)]

def rep(path, old, new):
    def f(root):
        p = root/path; s = p.read_text()
        if old not in s: raise RuntimeError(f"anchor missing: {path} :: {old[:40]}")
        p.write_text(s.replace(old, new, 1))
    return f
GRID = "src/pages/shop/ShopGridPage.tsx"; CARD = "src/components/blocks/product-card.tsx"; CART = "src/lib/cart.tsx"; CART_PAGE = "src/pages/shop/ShopCartPage.tsx"
MUT = {
 "M01_build":   ("C01", rep(GRID, "export function ShopGridPage() {", "export function ShopGridPage() { const broken = ;")),
 "M02_heading": ("C02", rep(GRID, '<h1 className="text-2xl font-semibold">Shop</h1>', '<h1 className="text-2xl font-semibold" style={{display:"none"}}>Shop</h1>')),
 "M03_six":     ("C03", "content6"),
 "M04_img":     ("C04", "asset_break"),
 "M05_noadd":   ("C05", rep(CARD, "onClick={onAdd}", "onClick={() => {}}")),
 "M06_nostore": ("C06", rep(CART, "useEffect(() => { saveCart(target, lines); }, [target, lines]);", "useEffect(() => { void target; void lines; }, [target, lines]);")),
 "M07_nototal": ("C07", rep(CART_PAGE, '<p data-total="true"', '<p hidden data-total="true"')),
 "M08_search":  ("C08", rep(GRID, "const inText = !q ||", "const inText = true ||")),
 "M09_nolink":  ("C09", rep(GRID, "href={`/store/product/${product.id}`}", 'href={"#"}')),
 "M10_console": ("C10", rep(GRID, "const cart = useCart();", 'const cart = useCart(); console.error("mutant console error");')),
 "M11_wide":    ("C11", rep(GRID, '<div data-grid="true" className=', '<div data-grid="true" style={{width:1500}} className=')),
 "M12_banned":  ("C12", rep(GRID, ">Shop</h1>", ">Shop Kestrel</h1>")),
}
def content_variant(which, base):
    import copy
    c = copy.deepcopy(base)
    if which == "content6": c["products"] = c["products"][:6]
    if which == "broken_image":
        p0 = c["products"][0]
        for k in ("assetId", "image", "asset_id"):
            if k in p0: p0[k] = "shirts-99-broken"
    return c
def bundle_hash(dist):
    js = sorted(dist.glob("assets/index-*.js"))
    return hashlib.sha256(js[0].read_bytes()).hexdigest()[:16] if js else None
def check_dist(browser, dist, build_ok, build_exit=0, build_log=""):
    """Run C01-C12 against an already-built dist (used by the ladder runner)."""
    res = {"C01": ("PASS", {"build_exit": 0}) if build_ok else ("FAIL", {"build_exit": build_exit, "log": build_log[-200:]})}
    if not build_ok:
        for c, _ in CHECKS: res[c] = ("INFRA", {"reason": "build failed; browser checks not run"})
        return res
    h, url = serve(dist)
    pg = browser.new_context(viewport={"width": 1280, "height": 900}).new_page()
    for name, fn in CHECKS:
        try: res[name] = fn(pg, url)
        except Exception as exc: res[name] = ("INFRA", {"error": f"{type(exc).__name__}: {str(exc)[:160]}"})
    pg.close(); h.shutdown(); return res


def build_variant(content, mutate):
    tmp = Path("/tmp/lc"); shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(WEB, tmp, ignore=shutil.ignore_patterns("node_modules","dist",".vite"))
    (tmp/"node_modules").symlink_to(WEB/"node_modules")
    if content is not None: (tmp/"src/lib/shop/fixture.ts").write_text(r3.fixture_module(content))
    kind = MUT[mutate][1] if mutate else None
    if callable(kind):
        try: kind(tmp)
        except Exception as exc: return {"ok": False, "exit": -1, "log_tail": f"mutation error: {exc}", "dist": None}
    pr = subprocess.run([str(WEB/"node_modules/.bin/vite"), "build"], cwd=str(tmp), capture_output=True, text=True)
    media = tmp/"dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    for x in (ROOT/"assets/library/shirts/card").glob("*.webp"): shutil.copyfile(x, media/x.name)
    return {"ok": pr.returncode == 0, "exit": pr.returncode, "log_tail": (pr.stdout + pr.stderr)[-400:], "dist": tmp/"dist"}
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
def run(browser, content, mutate=None, baseline_hash=None):
    kind = MUT[mutate][1] if mutate else None
    build_content = content_variant(kind, content) if (mutate and isinstance(kind, str) and content) else content
    b = build_variant(build_content, mutate)
    res = {"C01": C01(b)}
    if not b["ok"]:
        for c, _ in CHECKS: res[c] = ("INFRA", {"reason": "build failed; browser checks not run"})
        return res, None, b
    h, url = serve(b["dist"]); bh = bundle_hash(b["dist"])
    delivery = "bundle hash changed"
    if mutate == "M04_img":
        removed = []
        for f in sorted((b["dist"]/"media/library").glob("shirts-01.*")):
            f.unlink(); removed.append(f.name)
        delivery = f"asset removed from served dist: {removed}"
        if not removed:
            for c, _ in CHECKS: res[c] = ("INFRA", {"reason": "asset-break mutation not delivered (no file removed)"})
            h.shutdown(); return res, bh, b
    if mutate and mutate != "M04_img" and baseline_hash and bh == baseline_hash:
        for c, _ in CHECKS: res[c] = ("INFRA", {"reason": "mutation did not reach the served bundle"})
        h.shutdown(); return res, bh, b
    pg = browser.new_context(viewport={"width":1280,"height":900}).new_page()
    for name, fn in CHECKS:
        try: res[name] = fn(pg, url)
        except Exception as exc: res[name] = ("INFRA", {"error": f"{type(exc).__name__}: {str(exc)[:160]}"})
    pg.close(); h.shutdown(); return res, bh, b

def main():
    out = {"passes": 2, "runs": {}}
    try:
        a = json.loads((ROOT/"evidence/ladder-runs/r3b-content-A/content.json").read_text())
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--disable-gpu"])
            for pno in (1, 2):
                for tag, content in (("baseline-fixture", None), ("baseline-r3bA", a)):
                    res, bh, _ = run(browser, content)
                    out["runs"][f"p{pno}-{tag}"] = {"checks": res, "bundle": bh}
                    print(f"p{pno} {tag:16s}", {k: v[0] for k, v in res.items()})
                bh_a = out["runs"][f"p{pno}-baseline-r3bA"]["bundle"]
                for m, (target, kind) in MUT.items():
                    res, bh, _ = run(browser, a, mutate=m, baseline_hash=bh_a)
                    _delivery = ("asset removed from served dist" if m == "M04_img" else ("bundle hash changed" if bh != bh_a else "NOT DELIVERED"))
                    fails = sorted(k for k, v in res.items() if v[0] == "FAIL")
                    out["runs"][f"p{pno}-{m}"] = {"target": target, "fails": fails,
                        "non_target_fails": [f for f in fails if f != target],
                        "isolated": fails == [target], "bundle_changed": bh != bh_a, "delivery": _delivery,
                        "infra": sorted(k for k, v in res.items() if v[0] == "INFRA"), "checks": res}
                    print(f"p{pno} {m:14s} target={target} fails={fails} isolated={fails == [target]} delivery={_delivery}")
            browser.close()
    finally:
        (ROOT/"evidence/ladder-checks/results.json").write_text(json.dumps(out, indent=1) + "\n")
        print("wrote evidence/ladder-checks/results.json")


if __name__ == "__main__":
    main()
