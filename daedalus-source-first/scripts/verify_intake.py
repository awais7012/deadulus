"""Exercise the built /lab page in Chromium. Fixture and live receipts have separate names."""
import argparse
import asyncio
import hashlib
import json
import mimetypes
import os
from pathlib import Path
import uuid
from urllib.parse import urlparse

from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / ".cache/intake-dist"
PHOTO = ROOT.parents[1] / "cozy-coffee-corner/src/assets/bean-caramel.jpg"
ITEM = {"id": 17, "name": "Caramel roast", "price": 18.50, "currency": "USD",
        "description": "Whole beans with notes of caramel and cocoa.", "category": "Coffee",
        "image_url": "/fixture/roast.jpg"}


async def db_rows(table):
    result = await asyncio.create_subprocess_exec(
        "node", "--env-file=../../.env", "scripts/db-query.mjs", table,
        cwd=ROOT / "foundation/api", env={**os.environ, "DB_NAME": "daedalus_app_test", "NODE_ENV": "test"},
        stdout=asyncio.subprocess.PIPE)
    out, _ = await result.communicate()
    if result.returncode:
        raise RuntimeError("MySQL verification failed")
    return json.loads(out)


def fixture_routes(controls):
    async def route_request(route):
        path = urlparse(route.request.url).path
        if path.startswith("/api/"):
            payload = {"/api/site": {"name": "Daedalus"}, "/api/session": None,
                       "/api/metrics": {"metrics": [], "series": []}, "/api/chat": []}
            if path == "/api/products":
                await asyncio.sleep(0.20)
                if controls["products"] == "error":
                    return await route.fulfill(status=503, json={"error": "Catalogue unavailable"})
                items = [] if controls["products"] == "empty" else [dict(ITEM)]
                if items and controls["products"] == "broken-image":
                    items[0]["image_url"] = "/fixture/broken.jpg"
                return await route.fulfill(json=items)
            if path == "/api/chat" and route.request.method == "POST":
                assert route.request.post_data_json == {"text": "Testing the send control"}
                await asyncio.sleep(1.15)
                if controls["chat"] == "error":
                    return await route.fulfill(status=503, json={"error": "Delivery failed"})
                return await route.fulfill(status=201, json=[{"id": 1, "role": "user", "content": "Testing the send control"}, {"id": 2, "role": "assistant", "content": "Message received"}])
            if path not in payload:
                raise ValueError("Unexpected API request " + path)
            return await route.fulfill(json=payload[path]) if payload[path] is not None else await route.fulfill(content_type="application/json", body="null")
        if path == "/fixture/broken.jpg":
            return await route.fulfill(content_type="image/jpeg", body=b"broken test image")
        file = PHOTO if path == "/fixture/roast.jpg" else (DIST / path.lstrip("/") if path.startswith("/assets/") else DIST / "index.html")
        return await route.fulfill(content_type=mimetypes.guess_type(str(file))[0] or "application/octet-stream", path=file)

    return route_request


async def run(args):
    live = bool(args.base_url)
    base = args.base_url or "http://intake.test"
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)
    mode = "live" if live else "fixture"
    if any(out.glob(mode + "-*")):
        raise ValueError("Choose a fresh evidence directory for this run")
    checks, shots, unexpected = [], [], []
    controls = {"products": "ready", "chat": "ok"}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=["--single-process", "--in-process-gpu", "--disable-gpu"])
        page = await browser.new_page()
        page.set_default_timeout(5500)
        page.on("pageerror", lambda error: unexpected.append(str(error)))
        def console(message):
            if message.type == "error" and not (message.text.startswith("Failed to load resource") and
                    (controls["products"] == "error" or controls["chat"] == "error") and "503" in message.text):
                unexpected.append(message.text)
        page.on("console", console)
        if not live:
            await page.route("**/*", fixture_routes(controls))
        for width in (375, 768, 1280):
            await page.set_viewport_size({"width": width, "height": 820})
            await page.goto(base + "/lab")
            opener = page.get_by_role("button", name="View ", exact=False).first
            await opener.focus()
            await opener.press("Enter")
            modal = page.get_by_role("dialog")
            await expect(modal).to_be_visible()
            if live:
                selected = await modal.get_by_role("heading").inner_text()
                rows = await db_rows("products")
                row = next(r for r in rows if r["name"] == selected)
                data = await page.evaluate("fetch('/api/products').then(r => r.json())")
                product = next(p for p in data if str(p["id"]) == str(row["id"]))
                assert round(product["price"] * 100) == row["price_cents"]
                price = await page.evaluate("p => new Intl.NumberFormat('en-US',{style:'currency',currency:p.currency}).format(p.price)", product)
                await expect(modal.get_by_text(price, exact=True).first).to_be_visible()
            else:
                await expect(modal.get_by_role("heading", name=ITEM["name"])).to_be_visible()
                await expect(modal.get_by_text("$18.50", exact=True)).to_be_visible()
                await expect(modal.get_by_role("img")).to_have_js_property("complete", True)
                assert await modal.get_by_role("img").evaluate("el => el.naturalWidth > 0")
            await page.evaluate("document.fonts.ready")
            bounds = await modal.bounding_box()
            assert bounds and bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width + 1
            await page.wait_for_timeout(260)
            name = f"{mode}-product-detail-{width}.png"
            await page.screenshot(path=out / name)
            shots.append(name)
            await page.keyboard.press("Escape")
            await expect(modal).to_have_count(0)
            await expect(opener).to_be_focused()
            checks.append(f"{width}: product details, price, modal bounds, Escape and focus return")

            form = page.locator("form").filter(has=page.locator("#intake-message"))
            field, button = form.get_by_role("textbox"), form.get_by_role("button")
            await expect(button).to_be_disabled()
            msg = f"Intake test {uuid.uuid4().hex[:12]}" if live else "Testing the send control"
            await field.fill(msg)
            await button.scroll_into_view_if_needed()
            name = f"{mode}-send-button-{width}.png"
            await form.screenshot(path=out / name)
            shots.append(name)
            async with page.expect_response(lambda r: "/api/chat" in r.url and r.request.method == "POST") as reply:
                await field.press("Enter")
                if not live:
                    await expect(button).to_have_attribute("data-state", "flying")
                    await expect(button).to_be_disabled()
                    assert await button.locator(".ds-fly").evaluate("e => getComputedStyle(e).animationName === 'ds-send-fly'")
                    await expect(button).to_have_attribute("data-state", "sending")
            response = await reply.value
            assert response.status == 201
            await expect(button).to_have_accessible_name("Sent")
            await expect(form.get_by_role("status")).to_be_visible()
            if live:
                added = next(r for r in await response.json() if r["role"] == "user" and r["content"] == msg)
                assert any(str(r["id"]) == str(added["id"]) and r["role"] == "user" for r in await db_rows("messages"))
            assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            checks.append(f"{width}: submit, confirmation, disabled states and page bounds")
        if not live:
            await page.emulate_media(reduced_motion="reduce")
            controls["chat"] = "error"
            await field.fill("Testing the send control")
            await field.press("Enter")
            await expect(button).to_have_attribute("data-state", "flying")
            assert await button.locator(".ds-fly").evaluate("el => getComputedStyle(el).animationName === 'none'")
            await expect(form.get_by_role("alert")).to_have_text("Delivery failed")
            await expect(field).to_have_value("Testing the send control")
            controls["chat"] = "ok"
            await button.click()
            await expect(button).to_have_attribute("data-state", "sent")
            assert await button.locator("[data-confetti]").first.evaluate("el => getComputedStyle(el).visibility === 'hidden'")
            assert await button.locator(".ds-draw").evaluate("el => parseFloat(getComputedStyle(el).strokeDashoffset) === 0")
            checks.append("Chat failure, retained input, retry, reduced motion and visible completion check")
            controls["products"] = "error"
            await page.reload(wait_until="domcontentloaded")
            await expect(page.locator('[aria-busy="true"]').first).to_be_visible()
            retry = page.get_by_role("button", name="Retry", exact=True)
            await expect(retry).to_be_visible()
            controls["products"] = "empty"
            await retry.click()
            await expect(page.get_by_text("No products are available yet.")).to_be_visible()
            controls["products"] = "broken-image"
            await page.reload()
            await opener.click()
            await expect(modal).to_be_visible()
            await expect(modal.get_by_role("img")).to_have_count(0)
            assert await modal.evaluate("el => getComputedStyle(el).animationName === 'none'")
            await modal.get_by_role("button", name="Done").click()
            await expect(modal).to_have_count(0)
            checks.append("Catalogue loading, failure, retry, empty, missing image, reduced-motion content and Done")
        if unexpected:
            raise RuntimeError(str(unexpected))
        checks.append("No unexpected Chromium console errors or page exceptions")
        version = browser.version
        await browser.close()
    hashes = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
              for slug in ("send-button", "product-detail")
              for p in sorted((ROOT / "foundation/web/src/components/blocks" / slug).rglob("*")) if p.is_file()}
    (out / f"{mode}-report.json").write_text(json.dumps({"mode": mode, "browser": version, "checks": checks,
        "screenshots": shots, "canonicalFiles": hashes, "databaseVerified": live}, indent=2) + "\n")
    print(f"{mode}: {len(checks)} check groups passed, {len(shots)} screenshots")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", help="Already running Express serving this build with DB_NAME=daedalus_app_test")
    parser.add_argument("--evidence", type=Path, required=True)
    asyncio.run(run(parser.parse_args()))
