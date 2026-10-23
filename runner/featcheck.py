#!/usr/bin/env python3
"""Feature tests and screenshots for one Stage 3 artifact.

Runs the per-prompt check list from tests/<prompt-id>.py in a FRESH browser
context per check, then captures the required screenshots. Results are written
to <trial>/features.json and images to <trial>/shots/.

This module only OBSERVES the artifact. It never edits model output, and feature
results are never fed back to the model -- the repair loop reacts only to the
mechanical check (build/console errors).
"""

from __future__ import annotations

import importlib
import json
import sys
import traceback
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))          # runner/
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tests"))  # tests/

import check as checkmod  # noqa: E402
from harness import INCONCLUSIVE, Ctx, install_dialog_recorder, install_error_recorder  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RESULTS_DIR = ROOT / "results"
DESKTOP = {"width": 1280, "height": 800}
MOBILE = {"width": 390, "height": 844}
PAGE_TIMEOUT = 9000


def prompt_dir(prompt) -> str:
    return f"{prompt['id']}-{prompt['slug']}"


def trial_dir(model, prompt, trial) -> Path:
    return RESULTS_DIR / model["slug"] / prompt_dir(prompt) / f"trial-{trial}"


def _artifact_root(tdir: Path, prompt, attempt: int):
    adir = tdir / f"attempt-{attempt}"
    if prompt["type"] == "vanilla":
        return (adir / "index.html").exists() and adir or None
    return (adir / "dist" / "index.html").exists() and (adir / "dist") or None


def load_checks(prompt_id: str):
    for name in list(sys.modules):
        if name in ("p1", "p2", "p3", "p4", "harness"):
            del sys.modules[name]
    mod = importlib.import_module(prompt_id)
    return mod


def run_checks(prompt_id: str, url: str, browser) -> list[dict]:
    mod = load_checks(prompt_id)
    results = []
    for name, fn in mod.CHECKS:
        context = browser.new_context(viewport=DESKTOP)
        page = context.new_page()
        page.set_default_timeout(PAGE_TIMEOUT)
        ctx = Ctx(page=page, base_url=url)
        install_dialog_recorder(ctx)
        install_error_recorder(ctx)
        status, detail = INCONCLUSIVE, ""
        try:
            page.goto(url, wait_until="load", timeout=PAGE_TIMEOUT)
            page.wait_for_timeout(250)
            status, detail = fn(ctx)
        except Exception as exc:
            status = INCONCLUSIVE
            detail = f"harness error: {type(exc).__name__}: {exc}"
        finally:
            try:
                context.close()
            except Exception:
                pass
        results.append({"name": name, "status": status, "detail": detail})
    return results


def _goto(page, url):
    page.goto(url, wait_until="load", timeout=PAGE_TIMEOUT)
    page.wait_for_timeout(300)


def capture_shots(prompt_id: str, url: str, browser, shots_dir: Path) -> list[str]:
    shots_dir.mkdir(parents=True, exist_ok=True)
    written = []

    def snap(page, name):
        path = shots_dir / f"{name}.png"
        page.screenshot(path=str(path), full_page=True)
        written.append(str(path.relative_to(ROOT)))

    # initial state, desktop and mobile
    context = browser.new_context(viewport=DESKTOP)
    page = context.new_page()
    page.set_default_timeout(PAGE_TIMEOUT)
    _goto(page, url)
    snap(page, "desktop-initial")
    context.close()

    context = browser.new_context(viewport=MOBILE)
    page = context.new_page()
    page.set_default_timeout(PAGE_TIMEOUT)
    _goto(page, url)
    snap(page, "mobile-initial")
    context.close()

    # prompt-specific extra state
    extra = {"p1": "after-2-items", "p3": "after-3-items", "p4": "after-invalid-submit"}.get(prompt_id)
    if extra:
        context = browser.new_context(viewport=DESKTOP)
        page = context.new_page()
        page.set_default_timeout(PAGE_TIMEOUT)
        ctx = Ctx(page=page, base_url=url)
        install_dialog_recorder(ctx)
        install_error_recorder(ctx)
        try:
            _goto(page, url)
            mod = load_checks(prompt_id)
            if prompt_id == "p1":
                for text in ("zzqshot1", "zzqshot2"):
                    mod._add(ctx, text)
            elif prompt_id == "p3":
                mod._click_add(ctx, 3)
            elif prompt_id == "p4":
                field = mod._email_field(ctx)
                if field is not None:
                    field.fill("not-an-email")
                mod._submit(ctx)
            page.wait_for_timeout(400)
            snap(page, extra)
        except Exception as exc:
            written.append(f"ERROR building {extra}: {type(exc).__name__}: {exc}")
        finally:
            context.close()
    return written


def evaluate_trial(model, prompt, trial, rec, force: bool = False) -> dict:
    tdir = trial_dir(model, prompt, trial)
    out_path = tdir / "features.json"
    if out_path.exists() and not force:
        return json.loads(out_path.read_text())

    attempt = rec.get("attempts_used") or 1
    root = _artifact_root(tdir, prompt, attempt)
    record = {
        "model": model["slug"], "prompt_id": prompt["id"], "trial": trial,
        "attempt": attempt, "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "checks": [], "passed": 0, "failed": 0, "inconclusive": 0, "total": 0,
        "screenshots": [], "runnable": bool(root),
    }

    if not root:
        record["note"] = ("no runnable artifact was produced (extraction or build failed) "
                          "-- feature tests and screenshots not possible")
        out_path.write_text(json.dumps(record, indent=2))
        return record

    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            with checkmod.serve(root) as url:
                record["url"] = url
                record["checks"] = run_checks(prompt["id"], url, browser)
                record["screenshots"] = capture_shots(
                    prompt["id"], url, browser, tdir / "shots")
        except Exception:
            record["note"] = "feature run crashed:\n" + traceback.format_exc()[-2000:]
        finally:
            browser.close()

    for c in record["checks"]:
        if c["status"] == "PASS":
            record["passed"] += 1
        elif c["status"] == "FAIL":
            record["failed"] += 1
        else:
            record["inconclusive"] += 1
    record["total"] = len(record["checks"])
    out_path.write_text(json.dumps(record, indent=2))
    return record


def validate_reference(prompt_id: str) -> int:
    """Run the checks against tests/reference/<prompt-id>/. 0 = all PASS."""
    root = ROOT / "tests" / "reference" / prompt_id
    if not (root / "index.html").exists():
        print(f"no reference app at {root}")
        return 2
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            with checkmod.serve(root) as url:
                results = run_checks(prompt_id, url, browser)
        finally:
            browser.close()
    for r in results:
        print(f"  {r['status']:<13} {r['name']}\n      {r['detail'][:160]}")
    passed = sum(1 for r in results if r["status"] == "PASS")
    print(f"{prompt_id}: {passed}/{len(results)} PASS on the reference")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="reference-app validation for the feature tests")
    ap.add_argument("--reference", required=True, help="p2, p3 or p4")
    args = ap.parse_args()
    sys.exit(validate_reference(args.reference))
