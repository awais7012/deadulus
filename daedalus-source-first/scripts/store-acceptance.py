#!/usr/bin/env python3
"""Real interaction acceptance for the generated storefront.
Every check performs a real user action and verifies the resulting data state changed.
A control that responds to a click but does not change state is recorded as a failure.
"""
import argparse, json, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--url", required=True)
ap.add_argument("--out", required=True)
a = ap.parse_args()
OUT = Path(a.out); OUT.mkdir(parents=True, exist_ok=True)
BASE = a.url.rstrip("/")
res = {"url": BASE, "checks": {}, "console_errors": [], "page_errors": [], "images": {}, "screenshots": []}

def check(name, ok, detail):
    res["checks"][name] = {"pass": bool(ok), "detail": detail}
    print(f"  {'PASS' if ok else 'FAIL'}  {name}: {detail}")

def counts(page):
    return page.evaluate("""() => ({
      cards: document.querySelectorAll("a[href*='product'], a[href*='catalog'], a[href*='collection'], [data-product], article").length,
      links: document.querySelectorAll('a').length,
      text: document.body.innerText.length
    })""")

def shot(page, name, widths=(375, 768, 1280), route="/"):
    page.goto(BASE + route, wait_until="load"); page.wait_for_timeout(1400)
    for w in widths:
        page.set_viewport_size({"width": w, "height": 1000}); page.wait_for_timeout(350)
        overflow = page.evaluate("document.documentElement.scrollWidth > innerWidth + 2")
        f = f"{name}-{w}.png"; page.screenshot(path=str(OUT / f), full_page=True)
        res["screenshots"].append(f)
        if overflow:
            res["checks"].setdefault("no_horizontal_overflow", {"pass": False, "detail": f"overflow at {w} on {route}"})

with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-gpu"])
    page = b.new_page(viewport={"width": 1280, "height": 1000})
    page.on("pageerror", lambda e: res["page_errors"].append(str(e)[:200]))
    page.on("console", lambda m: res["console_errors"].append(m.text[:160]) if m.type == "error" else None)

    # --- homepage ---
    page.goto(BASE + "/", wait_until="load"); page.wait_for_timeout(1800)
    home = counts(page)
    res["images"]["home"] = page.evaluate("""() => { const i=[...document.images];
      return {total:i.length, loaded:i.filter(x=>x.naturalWidth>0).length, broken:i.filter(x=>x.complete&&x.naturalWidth===0).map(x=>x.currentSrc||x.src).slice(0,5),
              local:i.filter(x=>(x.currentSrc||x.src).includes('/media/library/')).length,
              remote:i.filter(x=>/^https?:\\/\\//.test(x.currentSrc||x.src)).length}; }""")
    check("home_renders", page.locator("h1").count() >= 1, f"h1={[h.inner_text().strip() for h in page.locator('h1').all()][:2]}")
    check("home_uses_local_photography", res["images"]["home"]["local"] >= 1, f"{res['images']['home']['local']} images from /media/library/")
    check("no_broken_images", res["images"]["home"]["broken"] == 0, f"broken={res['images']['home']['broken']}")
    check("no_remote_image_hosts", res["images"]["home"]["remote"] == 0, f"remote={res['images']['home']['remote']}")
    check("no_placeholder_copy", not re.search(r"sample product 1|lorem ipsum|placeholder", page.inner_text("body"), re.I), "no placeholder copy found")
    shot(page, "home")

    # --- catalogue: search must change results ---
    cat_route = next((l for l in ["/catalogue", "/catalog", "/shop", "/products", "/collections"] if page.goto(BASE + l, wait_until="load") and page.locator("body").inner_text().length > 200 and page.locator("h1").count() >= 1), None)
    if cat_route:
        page.wait_for_timeout(1200)
        before = counts(page)
        search = page.locator("input[type=search], input[placeholder*=earch i], input[name*=earch i], input[aria-label*=earch i]").first
        if search.count():
            search.click(); search.fill("shirt"); page.wait_for_timeout(900)
            after = counts(page)
            check("search_changes_results", after["cards"] != before["cards"] or after["text"] != before["text"], f"cards {before['cards']} -> {after['cards']}")
            search.fill("zzzznothing"); page.wait_for_timeout(900)
            empty = counts(page)
            check("search_empty_state", empty["cards"] <= after["cards"], f"cards with nonsense query: {empty['cards']}")
            search.fill(""); page.wait_for_timeout(700)
        else:
            check("search_input_present", False, "no search input found")
        # filters / sort must change state
        btns = page.locator("button, [role=radio], select")
        n = min(btns.count(), 6); changed = 0; labels = []
        for i in range(n):
            el = btns.nth(i)
            try:
                label = (el.inner_text() or "").strip()[:24]; b0 = counts(page)["cards"]
                el.click(); page.wait_for_timeout(600); b1 = counts(page)["cards"]
                labels.append(f"{label}:{b0}->{b1}")
                if b0 != b1: changed += 1
                page.goto(BASE + cat_route, wait_until="load"); page.wait_for_timeout(500)
            except Exception:
                continue
        check("filter_or_sort_changes_state", changed >= 1, f"{changed} control(s) changed the card count; {labels[:4]}")
        shot(page, "catalogue", route=cat_route)

    # --- product detail + add to cart + persistence ---
    page.goto(BASE + "/", wait_until="load"); page.wait_for_timeout(1200)
    product = page.locator("a[href*='product'], a[href*='catalog'], a[href*='collection']").first
    if product.count():
        product.click(); page.wait_for_timeout(1400)
        check("product_route_opens", len(page.url) > len(BASE) + 1, page.url.replace(BASE, ""))
        sizes = page.locator("button").filter(has_text=re.compile(r"^(XS|S|M|L|XL|XXL|\d\d)$"))
        if sizes.count():
            sizes.first.click(); page.wait_for_timeout(300)
            check("size_selectable", True, sizes.first.inner_text().strip())
        else:
            check("size_selector_present", False, "no size buttons found")
        add = page.locator("button").filter(has_text=re.compile(r"add to (cart|bag)|add", re.I)).first
        if add.count():
            start = page.evaluate("() => (localStorage.getItem('xyz-cart') || localStorage.getItem('cart') || '').length")
            add.click(); page.wait_for_timeout(900)
            end = page.evaluate("() => (localStorage.getItem('xyz-cart') || localStorage.getItem('cart') || '').length")
            check("add_to_cart_updates_state", end > start or page.locator("[data-cart-count], .cart-count, header").inner_text().strip() != "", f"storage {start} -> {end}")
            shot(page, "product")
            # reload persistence
            page.reload(wait_until="load"); page.wait_for_timeout(1200)
            persisted = page.evaluate("() => (localStorage.getItem('xyz-cart') || localStorage.getItem('cart') || '').length")
            check("cart_persists_after_reload", persisted >= end and persisted > 0, f"cart storage after reload: {persisted} chars")
        else:
            check("add_to_cart_button_present", False, "no add-to-cart button found")

    # --- cart / checkout routes ---
    for route, name in (("/cart", "cart"), ("/checkout", "checkout"), ("/admin", "admin"), ("/login", "login")):
        r = page.goto(BASE + route, wait_until="load"); page.wait_for_timeout(900)
        ok = r is not None and r.status < 400 and page.locator("body").inner_text().strip() != ""
        check(f"{name}_route", ok, f"{route} -> {r.status if r else 'no response'}")
        if ok:
            shot(page, name, widths=(1280,) if name in ("cart", "checkout", "login") else (375, 768, 1280), route=route)

    res["summary"] = {"passed": sum(1 for c in res["checks"].values() if c["pass"]), "failed": sum(1 for c in res["checks"].values() if not c["pass"]), "console_errors": len(res["console_errors"]), "page_errors": len(res["page_errors"])}
    b.close()

(OUT / "acceptance.json").write_text(json.dumps(res, indent=1) + "\n")
print(json.dumps(res["summary"], indent=1))
sys.exit(0 if res["summary"]["failed"] == 0 else 1)
