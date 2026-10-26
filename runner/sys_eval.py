#!/usr/bin/env python3
"""Run the frozen E1-E6 suite, the frozen v2 checks and E7 on every results-sys
artifact that contains real model code.

Writes only NEW files:
  evaluation/results-sys/<key>.tests.json      (frozen v1 E1-E6)
  evaluation/v2/results-sys/<key>.json         (frozen v2, includes E7)
  evaluation/results-e7-sys/<key>.json         (E7 standalone status)

Key format: <slug>__p3__<condition>__trial-<n>. Baseline keys are never touched.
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
sys.path.insert(0, str(EVAL / "v2"))
sys.path.insert(0, str(EVAL))

import check as checkmod  # noqa: E402
import eval_suite  # noqa: E402
from helpers import Ctx, install_handlers  # noqa: E402

SYS_TREE = ROOT / "results-sys"
MODE = "react"


def artifacts():
    """Every results-sys trial with a built dist and real model code."""
    out = []
    if not SYS_TREE.exists():
        return out
    for tj in sorted(SYS_TREE.glob("*/*/trial-*/trial.json")):
        rec = json.loads(tj.read_text())
        cond = tj.parent.parent.name
        adir = tj.parent / f"attempt-{rec['attempts_used']}"
        dist = adir / "dist"
        if not (dist / "index.html").exists():
            continue
        gate = checkmod.template_default_gate(adir, ROOT / "runner/.cache/vite-react")
        if gate["flagged"]:
            continue
        key_time = f"{rec['slug']}__p3__{cond}__trial-{rec['trial']}"
        key_base = f"{rec['slug']}__p3__trial-{rec['trial']}"
        out.append({"key": key_time, "also": key_base, "slug": rec["slug"],
                    "condition": cond, "trial": rec["trial"], "adir": adir,
                    "dist": dist, "outcome": rec["outcome"], "gate": gate})
    return out


def run_features(pw, art, url):
    browser = pw.chromium.launch()
    try:
        return eval_suite.run_suite("ecommerce", url, browser)
    finally:
        browser.close()


def run_v2(pw, art, url, ecommerce_v2):
    browser = pw.chromium.launch()
    res = {}
    try:
        for name, fn in ecommerce_v2.CHECKS:
            ctxp = browser.new_context(viewport={"width": 1280, "height": 800})
            page = ctxp.new_page()
            page.set_default_timeout(9000)
            ctx = Ctx(page=page, base_url=url)
            install_handlers(ctx)
            try:
                page.goto(url, wait_until="load")
                page.wait_for_timeout(300)
                page.evaluate("() => { try { localStorage.clear(); } catch(e){} }")
                r = fn(ctx)
                res[name] = {"status": r.status, "detail": r.detail}
            except Exception as exc:
                res[name] = {"status": "HARNESS_ERROR",
                             "detail": f"{type(exc).__name__}: {exc}"}
            finally:
                ctxp.close()
    finally:
        browser.close()
    return res


def run_e7(pw, art, url, e7_stability):
    browser = pw.chromium.launch()
    ctxp = browser.new_context(viewport={"width": 1280, "height": 800})
    page = ctxp.new_page()
    page.set_default_timeout(9000)
    ctx = Ctx(page=page, base_url="")
    install_handlers(ctx)
    payload = {}
    try:
        ctx.base_url = url
        page.goto(url, wait_until="load")
        page.wait_for_timeout(300)
        page.evaluate("() => { try { localStorage.clear(); } catch(e){} }")
        r = e7_stability(ctx)
        payload = {"status": r.status, "detail": r.detail, "locator": getattr(r, "locator", "")}
    except Exception as exc:
        payload = {"status": "HARNESS_ERROR", "detail": f"{type(exc).__name__}: {exc}"}
    finally:
        ctxp.close()
        browser.close()
    return payload


def main():
    from playwright.sync_api import sync_playwright
    import ecommerce_v2  # noqa: E402
    from e7_stability import e7_stability  # noqa: E402

    (EVAL / "results-sys").mkdir(parents=True, exist_ok=True)
    (EVAL / "v2" / "results-sys").mkdir(parents=True, exist_ok=True)
    (EVAL / "results-e7-sys").mkdir(parents=True, exist_ok=True)

    arts = artifacts()
    print(f"artifacts with real model code: {len(arts)}")
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")

    with sync_playwright() as pw:
        for art in arts:
            key = art["key"]
            with checkmod.serve(art["dist"]) as url:
                feats = run_features(pw, art, url)
                v2 = run_v2(pw, art, url, ecommerce_v2)
                e7 = run_e7(pw, art, url, e7_stability)

            (EVAL / "results-sys" / f"{key}.tests.json").write_text(json.dumps(
                {"key": key, "suite": "ecommerce", "mode": MODE, "condition": art["condition"],
                 "created_at": stamp, "server": "static dist",
                 "features": feats}, indent=2))
            (EVAL / "v2" / "results-sys" / f"{key}.json").write_text(json.dumps(
                {"key": key, "condition": art["condition"], "created_at": stamp,
                 "checks": v2}, indent=2))
            (EVAL / "results-e7-sys" / f"{key}.json").write_text(json.dumps(
                {"key": key, "condition": art["condition"], "created_at": stamp,
                 "check": "E7 stability after interaction", **e7}, indent=2))

            req = [f for f in feats if f.get("required")]
            np_ = sum(1 for f in req if f["status"] == "PASS")
            vp = sum(1 for n, v in v2.items() if not n.startswith("E7") and v["status"] == "PASS")
            print(f"{key:<44} v1 {np_}/{len(req)}  v2 {vp}/{sum(1 for n in v2 if not n.startswith('E7'))}"
                  f"  E7 {e7.get('status')}  ({art['outcome']})")

    print("\nwrote evaluation/results-sys/, evaluation/v2/results-sys/, evaluation/results-e7-sys/")


if __name__ == "__main__":
    main()
