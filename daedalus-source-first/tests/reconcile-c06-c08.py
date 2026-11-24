#!/usr/bin/env python3
"""Reconcile C06/C08: run the SAME check code from scripts/r3-content-runs.py against the fixture shop and the
r3b-content-A shop, and print the DOM/state when a check fails."""
import json, re, sys
from playwright.sync_api import sync_playwright

SHOPS = {"fixture (foundation/web/dist)": sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4120",
         "r3b-content-A (/tmp/r3b-shop)": sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:4130"}

def c06(p, url):
    p.goto(url + "/store/cart", wait_until="load"); p.wait_for_timeout(600)
    t = p.evaluate("() => document.body.innerText")
    return ("Total" in t and p.locator("[data-qty]").count() > 0), {"lines": p.locator("[data-line]").count(),
            "dom": t[:160].replace("\n", " | ")}

def c08(p, url):
    p.goto(url + "/store/shop", wait_until="load"); p.wait_for_timeout(600)
    before = p.locator("[data-card]").count()
    p.get_by_label("Search").fill("a"); p.wait_for_timeout(400)
    after = p.locator("[data-card]").count()
    names = p.evaluate("() => [...document.querySelectorAll('[data-card] h3')].map(h => h.innerText.trim())")
    return after != before, {"before": before, "after": after, "names": names[:12]}

out = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-gpu"])
    for label, url in SHOPS.items():
        res = {}
        for name, fn in (("C06_cart_lines_total", c06), ("C08_search_changes", c08)):
            p = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
            try:
                ok, detail = fn(p, url); res[name] = {"pass": ok, "detail": detail}
            except Exception as exc:
                res[name] = {"pass": False, "error": str(exc)[:200]}
            p.close()
        out[label] = res
        print(f"\n=== {label} ===")
        for k, v in res.items():
            print(f"  {'PASS' if v['pass'] else 'FAIL'}  {k}: {json.dumps(v.get('detail') or v.get('error'))[:320]}")
    b.close()
open("evidence/r3b-reconcile.json", "w").write(json.dumps(out, indent=1) + "\n")
print("\nwrote evidence/r3b-reconcile.json")
