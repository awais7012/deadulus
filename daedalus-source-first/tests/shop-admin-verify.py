#!/usr/bin/env python3
"""Verify the admin side: dashboard mounted, CRUD mutates storage and is visible in the shop, price filter works,
about/contact reachable, contact form stores locally. Criteria written before the run."""
import sys, time
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4160"
res = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-gpu"]); ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page()
    pg.goto(URL + "/store/admin", wait_until="load"); pg.wait_for_timeout(1200)
    res["admin dashboard mounted"] = pg.locator("[data-harness=admin-dashboard]").count() > 0
    res["admin page is not the cart page"] = pg.get_by_role("heading", name="Products").count() > 0
    # CRUD: add
    pg.get_by_label("New product name").fill("Test Harness Shirt")
    pg.get_by_label("New product price").fill("42")
    pg.get_by_label("New product copy").fill("Added by the verification test.")
    pg.get_by_role("button", name="Add product").click(); pg.wait_for_timeout(600)
    pg.goto(URL + "/store/shop", wait_until="load"); pg.wait_for_timeout(600)
    res["added product visible in the shop"] = "Test Harness Shirt" in pg.evaluate("() => document.body.innerText")
    # CRUD: delete it again
    pg.goto(URL + "/store/admin", wait_until="load"); pg.wait_for_timeout(800)
    rows = pg.locator("[data-admin-row]"); row = None
    for i in range(rows.count()):
        if rows.nth(i).locator("input").first.input_value() == "Test Harness Shirt": row = rows.nth(i); break
    if row is not None: row.get_by_role("button", name="Delete").click(); pg.wait_for_timeout(600)
    pg.goto(URL + "/store/shop", wait_until="load"); pg.wait_for_timeout(600)
    res["deleted product gone from the shop"] = "Test Harness Shirt" not in pg.evaluate("() => document.body.innerText")
    # price filter
    before = pg.locator("[data-card]").count()
    pg.get_by_label("Max price").fill("30"); pg.wait_for_timeout(600)
    after = pg.locator("[data-card]").count()
    res["price filter shrinks the grid"] = after < before and after > 0
    # about / contact
    pg.goto(URL + "/store/about", wait_until="load"); pg.wait_for_timeout(500)
    about = pg.evaluate("() => document.body.innerText")
    res["about page has substance"] = len(about) > 500
    pg.goto(URL + "/store/contact", wait_until="load"); pg.wait_for_timeout(500)
    pg.get_by_label("Your name").fill("Test"); pg.get_by_label("Your email").fill("t@example.com")
    pg.get_by_label("Your message").fill("Hello from the verification test.")
    pg.get_by_role("button", name="Send message").click(); pg.wait_for_timeout(600)
    res["contact form stores locally"] = pg.locator("[data-contactus=sent]").count() > 0 and pg.evaluate(
        '() => (localStorage.getItem("daedalus.shop.messages.v1") || "").includes("Hello from the verification test.")')
    b.close()
for k, v in res.items(): print(f"  {'PASS' if v else 'FAIL'}  {k}")
print("admin verification:", sum(1 for v in res.values() if v), "/", len(res))
