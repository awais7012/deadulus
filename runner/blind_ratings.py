#!/usr/bin/env python3
"""Blind rating pack for the e-commerce apps.

Creates evaluation/blind-ratings/<CODE>/{01-initial.png,02-after-add.png} plus
key.json (code -> artifact) and rating-sheet.csv. Codes are random; no model
name appears in any folder, filename or screenshot metadata.
"""

from __future__ import annotations

import csv
import json
import random
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "runner"))
import check as checkmod  # noqa: E402

OUT = ROOT / "evaluation" / "blind-ratings"
SEED = 20261024

ADD_JS = """() => {
  const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
  const btns=[...document.querySelectorAll('button,[role=button],a[href],[onclick]')];
  const hit = btns.find(b => /add/i.test(clean(b.getAttribute('aria-label')) + ' ' + clean(b.innerText)))
           || btns.find(b => /\\+/.test(clean(b.innerText)));
  if (hit) { hit.setAttribute('data-blind-add','1'); return true; }
  return false;
}"""

OPEN_JS = """() => {
  const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
  const btns=[...document.querySelectorAll('button,[role=button],a[href],[onclick]')];
  const hit = btns.find(b => /(bag|cart|basket)/i.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
  if (hit) { hit.setAttribute('data-blind-open','1'); return true; }
  return false;
}"""


def candidates():
    """Every e-commerce artifact that contains real model code."""
    out = []
    for base in ("results-fixed", "results"):
        for tj in sorted((ROOT / base).glob("*/p3-storefront/trial-*/trial.json")):
            rec = json.loads(tj.read_text())
            adir = tj.parent / f"attempt-{rec['attempts_used']}"
            if not (adir / "dist/index.html").exists():
                continue
            gate = checkmod.template_default_gate(adir, ROOT / "runner/.cache/vite-react")
            if gate["flagged"]:
                continue
            key = (rec["slug"], rec["trial"])
            if any(x["slug"] == key[0] and x["trial"] == key[1] for x in out):
                continue
            out.append({"slug": rec["slug"], "prompt": "p3", "trial": rec["trial"],
                        "attempt": rec["attempts_used"], "tree": base,
                        "dist": str(adir / "dist"), "outcome": rec["outcome"]})
    for tj in sorted((ROOT / "results-paid/openai-gpt-6-luna/p3-ecommerce-react").glob("trial-*/trial.json")):
        rec = json.loads(tj.read_text())
        adir = tj.parent / f"attempt-{rec['attempts_used']}"
        if not (adir / "dist/index.html").exists():
            continue
        if checkmod.template_default_gate(adir, ROOT / "runner/.cache/vite-react")["flagged"]:
            continue
        out.append({"slug": "openai-gpt-6-luna", "prompt": "p3", "trial": rec["trial"],
                    "attempt": rec["attempts_used"], "tree": "results-paid",
                    "dist": str(adir / "dist"), "outcome": rec["outcome"]})
    return out


def main():
    arts = candidates()
    random.Random(SEED).shuffle(arts)
    OUT.mkdir(parents=True, exist_ok=True)
    key = {}
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for i, art in enumerate(arts, start=1):
                code = f"B{i}"
                d = OUT / code
                d.mkdir(parents=True, exist_ok=True)
                info = {"trial": art["trial"], "attempt": art["attempt"], "tree": art["tree"],
                        "slug": art["slug"], "prompt": art["prompt"],
                        "dist": str(Path(art["dist"]).relative_to(ROOT)),
                        "outcome": art["outcome"], "after_add": False}
                ctx = browser.new_context(viewport={"width": 1280, "height": 800})
                pg = ctx.new_page(); pg.set_default_timeout(9000)
                try:
                    with checkmod.serve(Path(art["dist"])) as url:
                        pg.goto(url, wait_until="load"); pg.wait_for_timeout(600)
                        pg.screenshot(path=str(d / "01-initial.png"), full_page=True)
                        before = " ".join(pg.inner_text("body").split())
                        if pg.evaluate(ADD_JS):
                            try:
                                pg.locator('[data-blind-add="1"]').first.click(timeout=3000)
                            except Exception:
                                pg.locator('[data-blind-add="1"]').first.evaluate("e => e.click()")
                            pg.wait_for_timeout(600)
                            if pg.evaluate(OPEN_JS):
                                try:
                                    pg.locator('[data-blind-open="1"]').first.click(timeout=3000)
                                except Exception:
                                    pg.locator('[data-blind-open="1"]').first.evaluate("e => e.click()")
                                pg.wait_for_timeout(600)
                            after = " ".join(pg.inner_text("body").split())
                            if after != before:
                                pg.screenshot(path=str(d / "02-after-add.png"), full_page=True)
                                info["after_add"] = True
                except Exception as exc:
                    info["error"] = f"{type(exc).__name__}: {exc}"
                finally:
                    ctx.close()
                key[code] = info
                print(f"  {code}: initial{' + after-add' if info['after_add'] else ''}")
        finally:
            browser.close()

    (OUT / "key.json").write_text(json.dumps(
        {"seed": SEED, "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
         "codes": key}, indent=2))
    with (OUT / "rating-sheet.csv").open("w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["code", "UI 0-10", "UX 0-10", "looks like a working storefront (Y/N)", "notes"])
        for code in sorted(key):
            w.writerow([code, "", "", "", ""])
    print(f"\npack: {OUT}  ({len(key)} apps)")
    print("key :", OUT / "key.json")
    print("csv :", OUT / "rating-sheet.csv")


if __name__ == "__main__":
    main()
