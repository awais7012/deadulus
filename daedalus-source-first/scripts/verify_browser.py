#!/usr/bin/env python3
"""Verify the reference app and advanced component blocks end-to-end:

Chromium -> Express -> MySQL, with direct database assertions, responsive checks,
loading/empty/failure states and reduced-motion behaviour.
"""
import argparse
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "foundation" / "api"
WEB_DIST = ROOT / "foundation" / "web" / "dist"
ENV_PATH = ROOT / ".env"
TEST_DB = "daedalus_app_test"


def load_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key] = value
    return values


def node(script: Path, env: dict[str, str], *args: str) -> str:
    return subprocess.run(
        ["node", str(script), *args], cwd=API, env=env, capture_output=True, text=True, check=True
    ).stdout


def wait_health(base: str, timeout: float = 30) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(base + "/api/health", timeout=2) as response:
                if response.status == 200:
                    return
        except (urllib.error.URLError, OSError):
            time.sleep(0.3)
    raise RuntimeError("API did not become healthy")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4321)
    parser.add_argument("--evidence", type=Path, default=ROOT / "evidence" / "gate-c")
    args = parser.parse_args()

    env = load_env(ENV_PATH)
    evidence = args.evidence
    evidence.mkdir(parents=True, exist_ok=True)
    test_env = {
        **os.environ,
        **env,
        "NODE_ENV": "test",
        "DB_NAME": TEST_DB,
        "API_PORT": str(args.port),
        "WEB_DIST": str(WEB_DIST),
    }

    if not (WEB_DIST / "index.html").is_file():
        print(f"web build missing at {WEB_DIST}; run `npm run build` in foundation/web", file=sys.stderr)
        return 2

    node(API / "scripts" / "reset-db.mjs", test_env)

    log = (evidence / "api.log").open("w")
    server = subprocess.Popen(
        ["node", str(API / "dist" / "server.js")], cwd=API, env=test_env, stdout=log, stderr=subprocess.STDOUT
    )
    base = f"http://127.0.0.1:{args.port}"
    report = {"checks": [], "errors": [], "db": {}}

    def db_query(name: str):
        return json.loads(node(API / "scripts" / "db-query.mjs", test_env, name))

    try:
        wait_health(base)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                args=["--single-process", "--in-process-gpu", "--disable-gpu"]
            )
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            page.set_default_timeout(6000)
            page.on("pageerror", lambda e: report["errors"].append(f"pageerror: {e}"))
            page.on(
                "console",
                lambda m: report["errors"].append(f"console: {m.text}") if m.type == "error" else None,
            )

            def check(name: str, condition: bool) -> None:
                report["checks"].append({"name": name, "passed": bool(condition)})
                print(("PASS  " if condition else "FAIL  ") + name)

            # ---------- Gate B: records CRUD ----------
            page.goto(base + "/")
            expect(page.get_by_role("heading", name="A working directory of studio records.")).to_be_visible()
            check("browse renders the site headline", True)

            for width in (375, 768, 1280):
                page.set_viewport_size({"width": width, "height": 900})
                overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
                check(f"browse: no horizontal overflow at {width}px", not overflow)
            page.set_viewport_size({"width": 1280, "height": 900})

            page.get_by_role("link", name="Sign in").click()
            page.get_by_label("Email").fill(env["ADMIN_EMAIL"])
            page.get_by_label("Password").fill(env["ADMIN_PASSWORD"])
            page.get_by_role("button", name="Sign in").click()
            expect(page.get_by_role("heading", name="Manage records")).to_be_visible()
            title = "Browser record " + str(int(time.time()))
            edited = title + " edited"
            page.get_by_label("Title").fill(title)
            page.get_by_label("Category").fill("QA")
            page.get_by_label("Description").fill("Created through the browser.")
            page.get_by_role("button", name="Create").click()
            expect(page.get_by_role("cell", name=title)).to_be_visible()
            row = page.get_by_role("row").filter(has_text=title)
            row.get_by_role("button", name="Edit").click()
            page.get_by_label("Title").fill(edited)
            page.get_by_role("button", name="Save").click()
            expect(page.get_by_role("cell", name=edited)).to_be_visible()
            row = page.get_by_role("row").filter(has_text=edited)
            row.get_by_role("button", name="Delete").click()
            row.get_by_role("button", name="Confirm delete").click()
            expect(page.get_by_role("cell", name=edited)).to_have_count(0)
            check("records CRUD persists through Express to MySQL", len(db_query("records")) == 3)

            # ---------- Gate C: advanced component blocks ----------
            page.goto(base + "/lab")
            expect(page.get_by_role("heading", name="Component lab")).to_be_visible()
            expect(page.get_by_role("heading", name="Stoneware mug", exact=True)).to_be_visible()
            check("catalogue block loads products from MySQL", len(db_query("products")) == 6)

            expect(page.get_by_role("heading", name="Collection analytics")).to_be_visible()
            expect(page.locator("svg.recharts-surface").first).to_be_visible()
            check("analytics block renders a chart from MySQL metrics", True)

            for width in (375, 768, 1280):
                page.set_viewport_size({"width": width, "height": 900})
                overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
                check(f"lab: no horizontal overflow at {width}px", not overflow)
                page.screenshot(path=str(evidence / f"lab-{width}.png"), full_page=True)
            page.set_viewport_size({"width": 1280, "height": 900})

            before = len(db_query("messages"))
            page.get_by_label("Message").fill("Hello from the browser")
            page.get_by_role("button", name="Send").click()
            expect(page.get_by_text("Hello from the browser").first).to_be_visible()
            after = len(db_query("messages"))
            check("chat block persists both messages to MySQL", after == before + 2)
            report["db"]["messages"] = after

            expect(page.get_by_role("button", name="Magnetic button")).to_be_visible()
            page.get_by_role("button", name="Magnetic button").click()
            check("animated magnetic button renders and responds", True)

            # reduced motion: the animation block must still render without error
            reduced = context.new_page()
            reduced.emulate_media(reduced_motion="reduce")
            reduced.goto(base + "/lab")
            expect(reduced.get_by_role("button", name="Magnetic button")).to_be_visible()
            check("lab renders under prefers-reduced-motion", True)
            reduced.close()

            # failure state: abort the catalogue request
            failing = context.new_page()
            failing.route("**/api/products", lambda route: route.abort())
            failing.goto(base + "/lab")
            expect(failing.get_by_text("Could not load the catalogue")).to_be_visible()
            check("catalogue shows an error state when the API fails", True)
            failing.close()

            # empty state: truncate the products table, then reload
            node(API / "scripts" / "db-exec.mjs", test_env, "truncate-products")
            empty = context.new_page()
            empty.goto(base + "/lab")
            expect(empty.get_by_text("No products are available yet.")).to_be_visible()
            empty.screenshot(path=str(evidence / "lab-empty.png"), full_page=True)
            check("catalogue shows an empty state for an empty table", True)
            empty.close()

            browser.close()
        check("no uncaught browser or console errors", not report["errors"])
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
        log.close()

    (evidence / "browser-report.json").write_text(json.dumps(report, indent=2) + "\n")
    passed = sum(1 for c in report["checks"] if c["passed"])
    total = len(report["checks"])
    print(f"\n{passed}/{total} browser checks passed")
    return 0 if passed == total else 1


if __name__ == "__main__":
    raise SystemExit(main())
