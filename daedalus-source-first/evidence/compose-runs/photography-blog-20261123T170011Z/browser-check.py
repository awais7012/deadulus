import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path(sys.argv[2]); BASE = "http://127.0.0.1:4790"
res = {"routes": {}, "console": [], "interactions": {}, "shots": [], "errors": []}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-gpu"]); p = b.new_page(viewport={"width": 1280, "height": 900})
    p.on("pageerror", lambda e: res["errors"].append(str(e)[:160]))
    p.on("console", lambda m: res["console"].append(m.text[:120]) if m.type == "error" else None)
    p.goto(BASE + "/", wait_until="load"); p.wait_for_timeout(1500)
    res["routes"]["/"] = {"title": p.title(), "h1": [h.inner_text().strip() for h in p.locator("h1").all()][:3], "links": p.locator("a").count()}
    res["routes"]["/"]["text"] = p.inner_text("body")[:400]
    p.screenshot(path=str(OUT / "home-1280.png"), full_page=True)
    # navigation: first internal nav link that changes the path
    before = p.url; nav = p.locator("a[href^='/']").first
    if nav.count():
        nav.click(); p.wait_for_timeout(900); res["interactions"]["nav_click"] = {"from": before, "to": p.url}
    # article open: first link matching /article|story|post
    art = p.locator("a[href*='article'], a[href*='post'], a[href*='story']").first
    if art.count():
        art.click(); p.wait_for_timeout(900)
        res["interactions"]["article_open"] = {"url": p.url, "h1": [h.inner_text().strip() for h in p.locator("h1").all()][:2], "paragraphs": p.locator("p").count()}
    # topic filter: click the first button that looks like a filter, compare card counts
    cards = lambda: p.locator("a[href*='article'], a[href*='post'], article, [data-card]").count()
    c0 = cards(); btn = p.locator("button").first
    if btn.count():
        label = btn.inner_text().strip(); btn.click(); p.wait_for_timeout(700)
        res["interactions"]["filter"] = {"button": label, "cards_before": c0, "cards_after": cards()}
    p.goto(BASE + "/", wait_until="load"); p.wait_for_timeout(800)
    for w in (375, 768, 1280):
        p.set_viewport_size({"width": w, "height": 1000}); p.wait_for_timeout(400)
        p.screenshot(path=str(OUT / f"home-{w}.png"), full_page=True); res["shots"].append(f"home-{w}.png")
        res["routes"][f"overflow-{w}"] = p.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
    b.close()
(OUT / "browser.json").write_text(json.dumps(res, indent=1))
print(json.dumps({"routes": list(res["routes"]), "interactions": list(res["interactions"]), "errors": res["errors"][:2]}))
