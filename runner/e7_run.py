#!/usr/bin/env python3
"""Run E7 on the e-commerce artifacts that contain real model code.

Writes only to evaluation/results-e7/. Existing results, evaluation/tests/ (frozen)
and E1-E6 are untouched.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(RUNNER))
sys.path.insert(0, str(EVAL / "tests"))
sys.path.insert(0, str(EVAL))

import check as checkmod  # noqa: E402
from helpers import Ctx, install_handlers  # noqa: E402
from e7_stability import e7_stability  # noqa: E402

TARGETS = [
    ("qwen2.5-coder-7b", "p3-storefront"),
    ("llama3.1-8b", "p3-storefront"),
    ("qwen3-8b", "p3-storefront"),
]


def final_artifact(slug: str, pdir: str):
    """Final attempt dir of a PASSING trial, choosing results-fixed over results."""
    for base in ("results-fixed", "results"):
        found = []
        for tj in sorted((ROOT / base / slug / pdir).glob("trial-*/trial.json")):
            rec = json.loads(tj.read_text())
            if not rec.get("passed"):
                continue
            adir = tj.parent / f"attempt-{rec['attempts_used']}"
            if (adir / "dist" / "index.html").exists():
                found.append((rec["trial"], adir))
        if found:
            return base, sorted(found)
    return None, []


def main():
    out_dir = EVAL / "results-e7"
    out_dir.mkdir(parents=True, exist_ok=True)
    results = []
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for slug, pdir in TARGETS:
                base, arts = final_artifact(slug, pdir)
                if not arts:
                    print(f"{slug}: no passing artifact")
                    continue
                for trial, adir in arts:
                    key = f"{slug}__p3__trial-{trial}"
                    payload = {"key": key, "base": base, "artifact": str(adir.relative_to(ROOT)),
                               "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                               "check": "E7 stability after interaction"}
                    ctxp = browser.new_context(viewport={"width": 1280, "height": 800})
                    page = ctxp.new_page()
                    page.set_default_timeout(9000)
                    ctx = Ctx(page=page, base_url="")
                    install_handlers(ctx)
                    try:
                        with checkmod.serve(adir / "dist") as url:
                            ctx.base_url = url
                            page.goto(url, wait_until="load")
                            page.wait_for_timeout(300)
                            page.evaluate("() => { try { localStorage.clear(); } catch(e){} }")
                            r = e7_stability(ctx)
                        payload.update({"status": r.status, "detail": r.detail,
                                        "locator": getattr(r, "locator", "")})
                    except Exception as exc:
                        payload.update({"status": "HARNESS_ERROR",
                                        "detail": f"{type(exc).__name__}: {exc}"})
                    finally:
                        ctxp.close()
                    (out_dir / f"{key}.json").write_text(json.dumps(payload, indent=2))
                    print(f"{slug:<22} p3 trial {trial}: {payload['status']:<12} {payload['detail'][:80]}")
                    results.append(payload)
        finally:
            browser.close()
    (out_dir / "summary.json").write_text(json.dumps(results, indent=2))
    print(f"\nE7 run on {len(results)} artifacts")


if __name__ == "__main__":
    main()
