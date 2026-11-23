#!/usr/bin/env python3
"""Standardised evaluator for the A/B/C ablation: identical checks for every condition.
Screenshots: home at 375/768/1280 + the article page. Reports interactions, overflow, console."""
import argparse, json
from pathlib import Path
from playwright.sync_api import sync_playwright

def probe(page, out, tag):
    res = {"home": {}, "article": {}, "filters": [], "overflow": {}, "console": [], "pageerrors": []}
    page.goto(out["url"] + "/", wait_until="load"); page.wait_for_timeout(1500)
    res["home"] = page.evaluate("""() => ({
        title: document.title,
        h1: [...document.querySelectorAll('h1')].map(e => e.innerText.trim()).slice(0, 2),
        links: document.querySelectorAll('a').length,
        cards: document.querySelectorAll("a[href*='article'], a[href*='post'], article, [data-card]").length,
        text: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 220)})""")
    for w in (375, 768, 1280):
        page.set_viewport_size({"width": w, "height": 1000}); page.wait_for_timeout(400)
        res["overflow"][w] = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        page.screenshot(path=str(out["dir"] / f"{tag}-home-{w}.png"), full_page=True)
    page.set_viewport_size({"width": 1280, "height": 1000}); page.wait_for_timeout(300)
    art = page.locator("a[href*='article'], a[href*='post'], a[href*='story']").first
    if art.count():
        art.click(); page.wait_for_timeout(1000)
        res["article"] = page.evaluate("""() => ({url: location.pathname,
            h1: [...document.querySelectorAll('h1')].map(e => e.innerText.trim()).slice(0, 2),
            paragraphs: document.querySelectorAll('p').length})""")
        page.screenshot(path=str(out["dir"] / f"{tag}-article.png"), full_page=True)
    page.goto(out["url"] + "/", wait_until="load"); page.wait_for_timeout(900)
    buttons = page.locator("button")
    for i in range(min(buttons.count(), 4)):
        b = buttons.nth(i)
        try:
            label = b.inner_text().strip()
            before = page.evaluate("document.querySelectorAll(\"a[href*='article'], a[href*='post'], article, [data-card]\").length")
            b.click(); page.wait_for_timeout(700)
            after = page.evaluate("document.querySelectorAll(\"a[href*='article'], a[href*='post'], article, [data-card]\").length")
            res["filters"].append({"button": label, "before": before, "after": after})
        except Exception as exc:
            res["filters"].append({"button": "?", "error": str(exc)[:80]})
    return res

ap = argparse.ArgumentParser(); ap.add_argument("--sites", required=True); ap.add_argument("--out", required=True)
a = ap.parse_args(); sites = json.loads(Path(a.sites).read_text()); out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
report = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-gpu"])
    for tag, url in sites.items():
        d = out / tag; d.mkdir(exist_ok=True)
        page = b.new_page(viewport={"width": 1280, "height": 1000})
        page.on("console", lambda m, r=[]: None)
        errs = []; pageerrs = []
        page.on("console", lambda m: errs.append(m.text[:120]) if m.type == "error" else None)
        page.on("pageerror", lambda e: pageerrs.append(str(e)[:160]))
        r = probe(page, {"url": url, "dir": d}, tag)
        r["console"] = errs[:5]; r["pageerrors"] = pageerrs[:5]
        report[tag] = r
        page.close()
    b.close()
(out / "evaluation.json").write_text(json.dumps(report, indent=1) + "\n")
for tag, r in report.items():
    print(f"{tag}: h1={r['home'].get('h1')} cards={r['home'].get('cards')} article={r['article'].get('url')} "
          f"filters={[f.get('before') for f in r['filters']]}->{[f.get('after') for f in r['filters']]} "
          f"overflow={r['overflow']} console={len(r['console'])} pageerr={len(r['pageerrors'])}")
