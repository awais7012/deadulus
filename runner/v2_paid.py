#!/usr/bin/env python3
"""Run the frozen v2 e-commerce checks on the PAID p3 artifacts.

Kept separate from evaluation/v2/run_v2.py because that file is frozen.
Writes to evaluation/v2/results-paid/ only.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "runner"))
sys.path.insert(0, str(ROOT / "evaluation/tests"))
sys.path.insert(0, str(ROOT / "evaluation/v2"))

import check as checkmod  # noqa: E402
import ecommerce_v2  # noqa: E402
from helpers import Ctx, install_handlers  # noqa: E402


def main():
    base = ROOT / "results-paid/openai-gpt-6-luna/p3-ecommerce-react"
    out = ROOT / "evaluation/v2/results-paid"
    out.mkdir(parents=True, exist_ok=True)
    runs = []
    for tj in sorted(base.glob("**/trial.json")):
        rec = json.loads(tj.read_text())
        adir = tj.parent / f"attempt-{rec['attempts_used']}"
        if (adir / "dist" / "index.html").exists():
            runs.append((tj.parent.relative_to(base), adir / "dist", rec))

    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for rel, dist, rec in runs:
                key = "paid__" + str(rel).replace("/", "__")
                res = {}
                with checkmod.serve(dist) as url:
                    for name, fn in ecommerce_v2.CHECKS:
                        c = browser.new_context(viewport={"width": 1280, "height": 800})
                        page = c.new_page(); page.set_default_timeout(9000)
                        ctx = Ctx(page=page, base_url=url)
                        install_handlers(ctx)
                        try:
                            page.goto(url, wait_until="load"); page.wait_for_timeout(300)
                            page.evaluate("() => { try { localStorage.clear(); } catch(e){} }")
                            r = fn(ctx)
                            res[name] = {"status": r.status, "detail": r.detail}
                        except Exception as exc:
                            res[name] = {"status": "HARNESS_ERROR",
                                         "detail": f"{type(exc).__name__}: {exc}"}
                        finally:
                            c.close()
                (out / f"{key}.json").write_text(json.dumps(
                    {"key": key, "trial_dir": str(rel), "checks": res,
                     "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds")},
                    indent=2))
                print(f"{key:<40}", " ".join(f"{n.split()[0]}={v['status'][:4]}"
                                             for n, v in res.items()))
        finally:
            browser.close()


if __name__ == "__main__":
    main()
