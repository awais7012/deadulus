#!/usr/bin/env python3
"""Suite executor for the React stage.

Runs a prompt's feature suite against one artifact, writes
evaluation/results/<key>.tests.json and captures screenshots into
evaluation/screens/<key>/.

Serving
-------
  vanilla (P1)  : the artifact directory over local http
  react         : `vite build` output served with `vite preview` (per spec)

The React path uses vite preview; if it cannot start, it falls back to serving
dist/ over local http and records that in the result file (never silent).

Only OBSERVES the artifact. Never edits model output.
"""

from __future__ import annotations

import importlib
import json
import shutil
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(RUNNER))
sys.path.insert(0, str(EVAL / "tests"))

import check as checkmod  # noqa: E402
from helpers import Ctx, install_handlers  # noqa: E402

DESKTOP = {"width": 1280, "height": 800}
MOBILE = {"width": 390, "height": 844}
PAGE_TIMEOUT_MS = 9000

SUITES = {"todo": "todo", "ecommerce": "ecommerce", "portfolio": "portfolio"}


# --------------------------------------------------------------------------- #
# serving
# --------------------------------------------------------------------------- #
def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _wait_http(url: str, timeout=60) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=3):
                return True
        except urllib.error.HTTPError:
            return True
        except Exception:
            time.sleep(0.4)
    return False


@contextmanager
def serve_vite_preview(project_dir: Path):
    """`vite preview` over the built dist/. Yields (url, note)."""
    port = _free_port()
    npx = shutil.which("npx") or "npx"
    proc = subprocess.Popen(
        [npx, "vite", "preview", "--port", str(port), "--strictPort", "--host", "127.0.0.1"],
        cwd=str(project_dir), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    url = f"http://127.0.0.1:{port}/"
    try:
        if _wait_http(url, timeout=60):
            yield url, "vite preview"
        else:
            raise RuntimeError("vite preview did not become ready")
    finally:
        try:
            proc.terminate()
            proc.wait(timeout=10)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass


@contextmanager
def serve_website(project_dir: Path, mode: str):
    """Yields (url, note). React -> vite preview, fallback static; vanilla -> static."""
    if mode == "react" and (project_dir / "package.json").exists():
        try:
            with serve_vite_preview(project_dir) as (url, note):
                yield url, note
                return
        except Exception as exc:
            note = f"vite preview unavailable ({type(exc).__name__}: {exc}); fell back to static dist"
            with checkmod.serve(project_dir / "dist") as url:
                yield url, note
            return
    with checkmod.serve(project_dir) as url:
        yield url, "static http"


# --------------------------------------------------------------------------- #
# suite execution
# --------------------------------------------------------------------------- #
def run_suite(suite: str, url: str, browser) -> list[dict]:
    mod_name = SUITES[suite]
    for name in ("helpers", "todo", "ecommerce", "portfolio"):
        sys.modules.pop(name, None)
    mod = importlib.import_module(mod_name)

    plan = [(fn, True) for fn in mod.REQUIRED] + [(fn, False) for fn in mod.INFORMATIONAL]
    results = []
    for fn, required in plan:
        context = browser.new_context(viewport=DESKTOP)
        page = context.new_page()
        page.set_default_timeout(PAGE_TIMEOUT_MS)
        ctx = Ctx(page=page, base_url=url)
        install_handlers(ctx)
        try:
            page.goto(url, wait_until="load", timeout=PAGE_TIMEOUT_MS)
            page.wait_for_timeout(300)
            try:
                page.evaluate("() => { try { localStorage.clear(); } catch (e) {} }")
            except Exception:
                pass
            res = fn(ctx)
            row = res.as_dict()
        except Exception as exc:
            from helpers import NOT_FOUND
            row = {"feature": fn.__name__, "status": NOT_FOUND,
                   "detail": f"harness error: {type(exc).__name__}: {exc}", "locator": ""}
        finally:
            try:
                context.close()
            except Exception:
                pass
        row["required"] = required
        results.append(row)
    return results


# --------------------------------------------------------------------------- #
# screenshots (spec section 6)
# --------------------------------------------------------------------------- #
def capture(browser, url: str, suite: str, out_dir: Path) -> list[str]:
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []

    def snap(page, name):
        p = out_dir / f"{name}.png"
        page.screenshot(path=str(p), full_page=True)
        written.append(str(p.relative_to(ROOT)))

    for viewport, label in ((DESKTOP, "desktop"), (MOBILE, "mobile")):
        c = browser.new_context(viewport=viewport)
        pg = c.new_page()
        pg.set_default_timeout(PAGE_TIMEOUT_MS)
        try:
            pg.goto(url, wait_until="load", timeout=PAGE_TIMEOUT_MS)
            pg.wait_for_timeout(400)
            snap(pg, f"{label}-initial")
        finally:
            c.close()

    state = {"todo": "after-3-items", "ecommerce": "after-2-products-cart",
             "portfolio": "after-invalid-submit"}.get(suite)
    if not state:
        return written
    c = browser.new_context(viewport=DESKTOP)
    pg = c.new_page()
    pg.set_default_timeout(PAGE_TIMEOUT_MS)
    ctx = Ctx(page=pg, base_url=url)
    install_handlers(ctx)
    try:
        pg.goto(url, wait_until="load", timeout=PAGE_TIMEOUT_MS)
        pg.wait_for_timeout(300)
        for name in ("helpers", "todo", "ecommerce", "portfolio"):
            sys.modules.pop(name, None)
        mod = importlib.import_module(SUITES[suite])
        if suite == "todo":
            for text in ("Buy milk", "Walk the dog", "Do laundry"):
                mod.add_item(ctx, text)
        elif suite == "ecommerce":
            mod._click_add(ctx, 2)
            opened, _ = __import__("helpers").find_clickable(ctx, mod.CART_OPEN_LABELS)
            if opened is not None:
                try:
                    opened.click()
                except Exception:
                    pass
        elif suite == "portfolio":
            _, email, _, submit, _ = mod._fields(ctx)
            if email is not None:
                email.fill("abc")
            if submit is not None:
                submit.click()
        pg.wait_for_timeout(500)
        snap(pg, state)
    except Exception as exc:
        written.append(f"ERROR building {state}: {type(exc).__name__}: {exc}")
    finally:
        c.close()
    return written


# --------------------------------------------------------------------------- #
# top level
# --------------------------------------------------------------------------- #
def evaluate(trial_dir: Path, suite: str, key: str, mode: str = "react",
             screen_key: str | None = None) -> dict:
    root = trial_dir / "final" / "dist" if mode == "react" else trial_dir
    record = {"key": key, "suite": suite, "mode": mode, "blind_id": screen_key,
              "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
              "features": [], "screenshots": [], "server": ""}
    if not (root / "index.html").exists():
        record["note"] = f"no runnable artifact at {root}"
        _write(record, key)
        return record

    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            with serve_website(root, mode) as (url, note):
                record["url"] = url
                record["server"] = note
                record["features"] = run_suite(suite, url, browser)
                record["screenshots"] = capture(browser, url, suite,
                                                EVAL / "screens" / (screen_key or key))
        except Exception as exc:
            record["note"] = f"screenshots/tests crashed: {type(exc).__name__}: {exc}"
        finally:
            browser.close()
    _write(record, key)
    return record


def _write(record: dict, key: str) -> None:
    out = EVAL / "results" / f"{key}.tests.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(record, indent=2))


def validate_reference(suite: str) -> int:
    ref = EVAL / "tests" / "reference" / suite
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            with checkmod.serve(ref) as url:
                results = run_suite(suite, url, browser)
        finally:
            browser.close()
    req = [r for r in results if r.get("required")]
    for r in results:
        tag = "REQ" if r.get("required") else "inf"
        print(f"  [{tag}] {r['status']:<10} {r['feature']:<20} {r['detail'][:80]}")
        if r.get("locator"):
            print(f"          locator: {r['locator'][:110]}")
    passed = sum(1 for r in req if r["status"] == "PASS")
    print(f"{suite}: {passed}/{len(req)} REQUIRED checks PASS on the reference")
    return 0 if passed == len(req) else 1


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--reference", choices=sorted(SUITES))
    args = ap.parse_args()
    if args.reference:
        sys.exit(validate_reference(args.reference))
    ap.print_help()
