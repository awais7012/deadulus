#!/usr/bin/env python3
"""Stage 3a-iv — the nine checks from docs/SHOP-SPEC.md, each with a broken-variant proof.
Builds foundation/web in place (dist is gitignored), serves it locally with the shape library copied in,
runs the checks in Chromium, then mutates one source at a time to show the matching check fail, restoring
after each. No model, no network."""
import hashlib, json, re, shutil, subprocess, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT / "foundation/web"
VITE = WEB / "node_modules/.bin/vite"; OUT = ROOT / "evidence/shop-stage3"; OUT.mkdir(parents=True, exist_ok=True)
KEY = "daedalus.shirt-shop.cart.v1"
BASE = "/store"

def bundle_hash():
    h = hashlib.sha256()
    for f in sorted((WEB / "dist/assets").glob("*")):
        h.update(f.name.encode()); h.update(f.read_bytes())
    return h.hexdigest()

def build():
    pr = subprocess.run([str(VITE), "build"], cwd=str(WEB), capture_output=True, text=True)
    if pr.returncode != 0:
        print("BUILD FAILED\n", (pr.stdout + pr.stderr)[-2000:]); raise SystemExit(2)
    media = WEB / "dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    for f in (ROOT / "assets/library/shirts/card").glob("*.webp"):
        shutil.copyfile(f, media / f.name)

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        p = self.path.split("?")[0]
        target = (WEB / "dist" / p.lstrip("/"))
        if not target.is_file(): target = WEB / "dist/index.html"
        data = target.read_bytes(); self.send_response(200)
        ctype = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2"}.get(target.suffix, "application/octet-stream")
        self.send_header("content-type", ctype); self.send_header("content-length", str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_GET(self): return self.send_head()

httpd = ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=httpd.serve_forever, daemon=True).start()
PORT = httpd.server_address[1]; URL = f"http://127.0.0.1:{PORT}"

def page_of(b):
    return b.new_context(viewport={"width": 1280, "height": 900}).new_page()

def checks(b):
    """Run the nine checks. A check that raises is recorded as FAILED with the DOM, never as a crash."""
    out = {}

    def fresh():
        p = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
        p.__dict__["_failed"] = []; p.__dict__["_errors"] = []
        p.on("requestfailed", lambda r: p.__dict__["_failed"].append(r.url))
        p.on("response", lambda r: p.__dict__["_failed"].append(f"{r.status} {r.url}") if r.status >= 400 else None)
        p.on("console", lambda m: p.__dict__["_errors"].append(m.text[:120]) if m.type == "error" else None)
        return p

    def go(p, path):
        p.goto(URL + path, wait_until="load"); p.wait_for_timeout(700)

    def guard(name, fn):
        try:
            ok, detail = fn()
            out[name] = {"pass": bool(ok), "detail": detail}
        except Exception as exc:
            try:
                dom = b.contexts[0].pages[0].evaluate("() => document.body.innerText")[:400]
            except Exception:
                dom = "(no page)"
            out[name] = {"pass": False, "error": str(exc)[:300], "dom": dom}

    def c1():
        p = fresh()
        go(p, BASE + "/")
        p.get_by_role("link", name="Shop", exact=True).first.click(); p.wait_for_timeout(500)
        nav1 = BASE + "/shop" in p.url and p.locator("h1").first.inner_text().strip() == "Shop"
        p.get_by_role("link", name=re.compile("Everyday Oxford")).first.click(); p.wait_for_timeout(700)
        nav2 = "/product/" in p.url and "Everyday Oxford" in p.evaluate("() => document.body.innerText")
        return nav1 and nav2, {"url": p.url, "nav1": nav1, "nav2": nav2}
    guard("1_navigation", c1)

    def c2():
        p = fresh(); go(p, BASE + "/shop")
        p.evaluate(f"localStorage.removeItem({json.dumps(KEY)})"); p.reload(wait_until="load"); p.wait_for_timeout(600)
        p.locator("[data-card]").first.get_by_role("button", name=re.compile("add to cart", re.I)).click(); p.wait_for_timeout(500)
        cart = json.loads(p.evaluate(f"() => localStorage.getItem({json.dumps(KEY)})") or "[]")
        return len(cart) == 1 and str(cart[0]["id"]).startswith("shirt-"), cart
    guard("2_add_from_grid", c2)

    def c3():
        p = fresh(); go(p, BASE + "/shop")
        p.get_by_role("link", name=re.compile("Everyday Oxford")).first.click(); p.wait_for_timeout(900)
        p.get_by_role("button", name=re.compile("add to cart", re.I)).first.click()
        p.wait_for_timeout(1500)   # the component runs its busy→done animation before calling onAddToCart
        cart = json.loads(p.evaluate(f"() => localStorage.getItem({json.dumps(KEY)})") or "[]")
        badge = p.locator("[data-cart-count]").first.inner_text().strip()
        return sum(l["qty"] for l in cart) == 1 and badge == "1", {"cart": cart, "badge": badge}
    guard("3_add_from_product", c3)

    def c4():
        p = fresh(); go(p, BASE + "/shop")
        p.evaluate(f"localStorage.clear()"); p.reload(wait_until="load"); p.wait_for_timeout(600)
        cards = p.locator("[data-card]")
        cards.nth(0).get_by_role("button", name=re.compile("add to cart", re.I)).click(); p.wait_for_timeout(300)
        cards.nth(1).get_by_role("button", name=re.compile("add to cart", re.I)).click(); p.wait_for_timeout(400)
        badge = p.locator("[data-cart-count]").first.inner_text().strip()
        cart = json.loads(p.evaluate(f"() => localStorage.getItem({json.dumps(KEY)})") or "[]")
        return badge == str(sum(l["qty"] for l in cart)) == "2", {"badge": badge, "lines": len(cart)}
    guard("4_badge_updates", c4)

    def c5():
        p = fresh(); go(p, BASE + "/shop")
        before = p.locator("[data-card]").count()
        p.get_by_label("Category").select_option("flannel"); p.wait_for_timeout(400)
        after = p.locator("[data-card]").count()
        return before == 12 and after == 2, {"before": before, "after": after}
    guard("5_filter", c5)

    def c6():
        p = fresh(); go(p, BASE + "/shop")
        before = p.locator("[data-card]").count()
        p.get_by_label("Search").fill("oxford"); p.wait_for_timeout(400)
        searched = p.locator("[data-card]").count()
        p.get_by_label("Search").fill(""); p.wait_for_timeout(400)
        restored = p.locator("[data-card]").count()
        return searched == 2 and restored == before, {"before": before, "searched": searched, "restored": restored}
    guard("6_search", c6)

    def c7():
        p = fresh(); res = {}
        for name, path in (("home", BASE + "/"), ("shop", BASE + "/shop"), ("product", BASE + "/product/shirt-02")):
            go(p, path)
            res[name] = {"imgs": p.evaluate("() => document.images.length"),
                         "broken": p.evaluate("() => [...document.images].filter(i => i.naturalWidth === 0).length"),
                         "failed": len(p.__dict__["_failed"])}
        return all(v["broken"] == 0 and v["failed"] == 0 and v["imgs"] > 0 for v in res.values()), res
    guard("7_images_load", c7)

    def c8():
        p = fresh(); res = {}
        for name, path in (("home", BASE + "/"), ("shop", BASE + "/shop"), ("product", BASE + "/product/shirt-02")):
            go(p, path); res[name] = p.__dict__["_errors"][:]
        return all(len(v) == 0 for v in res.values()), res
    guard("8_no_console_errors", c8)

    def c9():
        p = fresh(); res = {}
        for name, path in (("home", BASE + "/"), ("shop", BASE + "/shop"), ("product", BASE + "/product/shirt-02")):
            go(p, path); res[name] = {}
            for w in (1280, 375):
                p.set_viewport_size({"width": w, "height": 900}); p.wait_for_timeout(250)
                res[name][w] = p.evaluate("""() => {
                  const iw = innerWidth;
                  const de = document.documentElement, b = document.body;
                  // An element wider than the viewport only counts if no ancestor clips it; the hero's
                  // oversized colourway word is deliberately clipped and must not be a false positive.
                  const clipped = (el) => {
                    let cur = el.parentElement;
                    while (cur) {
                      if (getComputedStyle(cur).overflowX !== "visible") return true;
                      cur = cur.parentElement;
                    }
                    return false;
                  };
                  const wide = [...document.querySelectorAll('body *')].filter((e) => {
                    const r = e.getBoundingClientRect();
                    return r.width > 0 && r.right > iw + 2 && !clipped(e);
                  }).slice(0, 3).map((e) => `${e.tagName}.${String(e.className).slice(0, 30)}`);
                  const scroll = Math.max(de.scrollWidth, b ? b.scrollWidth : 0) > iw + 2;
                  return { overflow: scroll || wide.length > 0, wide, scroll };
                }""")
        return not any(v["overflow"] for page in res.values() for v in page.values()), res
    guard("9_no_overflow", c9)
    return out

MUTATIONS = [
 ("1_navigation", "foundation/web/src/components/blocks/shop-navbar.tsx",
  '<NavLink to={at("/shop")} className={linkClass}>Shop</NavLink>', '<span>Shop</span>'),
 ("2_add_from_grid", "foundation/web/src/pages/shop/ShopGridPage.tsx",
  'onAdd={() => cart.add({ id: product.id, name: product.name, price: product.price, size: "M" })}', 'onAdd={() => {}}'),
 ("3_add_from_product", "foundation/web/src/pages/shop/ShopHero.tsx",
  '<SneakerProductHero {...bound.props}', '<SneakerProductHero {...bound.props} onAddToCart={() => {}}'),
 ("4_badge_updates", "foundation/web/src/components/blocks/shop-navbar.tsx", '            {count}', '            {0}'),
 ("5_filter", "foundation/web/src/pages/shop/ShopGridPage.tsx",
  'const inCategory = category === "all" || p.category === category;', 'const inCategory = true;'),
 ("6_search", "foundation/web/src/pages/shop/ShopGridPage.tsx",
  'const inText = !q || `${p.name} ${p.category} ${p.copy}`.toLowerCase().includes(q);', 'const inText = true;'),
 ("7_images_load", None, None, None),
 ("8_no_console_errors", "foundation/web/src/pages/shop/ShopGridPage.tsx",
  'export function ShopGridPage() {', 'console.error("mutation: forced console error");\n\nexport function ShopGridPage() {'),
 ("9_no_overflow", "foundation/web/src/pages/shop/ShopHome.tsx",
  '<section className="mx-auto w-full max-w-6xl px-6 py-12">', '<section className="mx-auto w-full max-w-6xl px-6 py-12"><div style={{ width: 2000 }} />'),
]

def main():
    build()
    from playwright.sync_api import sync_playwright
    result = {"baseline": {}, "mutations": {}}
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--disable-gpu"])
        result["baseline"] = checks(b)
        b.close()
    print("BASELINE:", json.dumps({k: v["pass"] for k, v in result["baseline"].items()}))
    for name, rel, old, new in MUTATIONS:
        path = ROOT / rel if rel else None
        original = path.read_text() if path else None
        before_hash = bundle_hash()
        try:
            if name == "7_images_load":
                shutil.rmtree(WEB / "dist/media/library", ignore_errors=True)
            else:
                assert old in original, f"mutation anchor missing for {name}"
                path.write_text(original.replace(old, new, 1))
                build()
            with sync_playwright() as pw:
                b = pw.chromium.launch(args=["--disable-gpu"]); got = checks(b); b.close()
            after_hash = bundle_hash()
            result["mutations"][name] = {"target_failed": not got[name]["pass"],
                "bundle_changed": after_hash != before_hash,
                "bundle_before": before_hash[:16], "bundle_after": after_hash[:16],
                "detail": got[name].get("detail"), "error": got[name].get("error"), "dom": got[name].get("dom")}
            print(f"  mutation {name}: target_failed={not got[name]['pass']}")
        finally:
            if path: path.write_text(original)
            build()
    build()
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--disable-gpu"])
        for name, path in (("home", BASE + "/"), ("shop", BASE + "/shop"), ("product", BASE + "/product/shirt-02")):
            for w in (1280, 375):
                p = b.new_context(viewport={"width": w, "height": 900}).new_page()
                p.goto(URL + path, wait_until="load"); p.wait_for_timeout(900)
                p.screenshot(path=str(OUT / f"{name}-{w}.png"), full_page=True); p.close()
        b.close()
    (OUT / "acceptance.json").write_text(json.dumps(result, indent=1) + "\n")
    passed = sum(1 for v in result["baseline"].values() if v["pass"])
    proven = sum(1 for v in result["mutations"].values() if v["target_failed"])
    print(f"BASELINE {passed}/9 pass | broken-variant proofs {proven}/9")
    httpd.shutdown()

main()
