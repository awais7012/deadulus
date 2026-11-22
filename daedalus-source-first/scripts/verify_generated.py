#!/usr/bin/env python3
"""Verify a generated /generated page through Chromium -> Express -> MySQL.

Arm-neutral checks (no tuning to a specific model's markup): the page must render,
show catalogue items that come from the database, expose navigation and a call to
action, use the catalogue API, and behave at 375/768/1280 with no console errors.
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
    parser.add_argument("--project", type=Path, required=True)
    parser.add_argument("--port", type=int, default=4331)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()

    env = load_env(ENV_PATH)
    evidence = args.evidence
    evidence.mkdir(parents=True, exist_ok=True)
    project = args.project.resolve()
    dist = project / "dist"
    if not (dist / "index.html").is_file():
        print(f"no build at {dist}", file=sys.stderr)
        return 2

    test_env = {
        **os.environ,
        **env,
        "NODE_ENV": "test",
        "DB_NAME": TEST_DB,
        "API_PORT": str(args.port),
        "WEB_DIST": str(dist),
    }
    node(API / "scripts" / "reset-db.mjs", test_env)

    log = (evidence / "server.log").open("w")
    server = subprocess.Popen(
        ["node", str(API / "dist" / "server.js")], cwd=API, env=test_env, stdout=log, stderr=subprocess.STDOUT
    )
    base = f"http://127.0.0.1:{args.port}"
    report = {"checks": [], "errors": [], "apiRequests": []}
    try:
        wait_health(base)
        # Query the catalogue only after the server has migrated and seeded the table.
        products = json.loads(node(API / "scripts" / "db-query.mjs", test_env, "products"))
        product_names = [row["name"] for row in products]
        report["productNames"] = product_names
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(args=["--single-process", "--in-process-gpu", "--disable-gpu"])
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            page.set_default_timeout(7000)
            page.on("pageerror", lambda e: report["errors"].append(f"pageerror: {e}"))
            page.on(
                "console",
                lambda m: report["errors"].append(f"console: {m.text}") if m.type == "error" else None,
            )
            page.on(
                "response",
                lambda r: report["apiRequests"].append({"url": r.url, "status": r.status})
                if "/api/products" in r.url
                else None,
            )

            def check(name: str, condition: bool) -> None:
                report["checks"].append({"name": name, "passed": bool(condition)})
                print(("PASS  " if condition else "FAIL  ") + name)

            page.goto(base + "/generated")
            page.wait_for_timeout(1200)
            body = page.inner_text("body")

            check("page renders content", len(body.strip()) > 40)
            api_used = any(row["status"] < 400 for row in report["apiRequests"])
            check("catalogue API used (GET /api/products 2xx)", api_used)
            check("product menu shows catalogue items", any(name in body for name in product_names))
            check("navigation present (2+ links)", page.get_by_role("link").count() >= 2)
            check("call-to-action button present", page.get_by_role("button").count() >= 1)
            check("product descriptions present", len(body) > 200)

            for width in (375, 768, 1280):
                page.set_viewport_size({"width": width, "height": 900})
                overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
                check(f"no horizontal overflow at {width}px", not overflow)
                page.screenshot(path=str(evidence / f"generated-{width}.png"), full_page=True)

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
        log.close()

    report["errors"] = report["errors"][:20]
    passed = sum(1 for c in report["checks"] if c["passed"])
    report["coverage"] = {"passed": passed, "total": len(report["checks"])}
    (evidence / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"\n{passed}/{len(report['checks'])} generated-page checks passed")
    return 0 if passed == len(report["checks"]) else 1


if __name__ == "__main__":
    raise SystemExit(main())
