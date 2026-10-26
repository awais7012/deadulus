#!/usr/bin/env python3
"""Blind pack for the sys-generic experiment.

Every results-sys artifact with real model code, from BOTH conditions and BOTH models,
shuffled. Codes S1... no model or condition appears in any folder name, filename or
screenshot metadata. Key kept in a separate file.

Writes only into evaluation/blind-ratings-sys/ (new tree).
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

OUT = ROOT / "evaluation" / "blind-ratings-sys"
SYS_TREE = ROOT / "results-sys"
SEED = 20261025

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

PRODUCTS = [f"product {i}" for i in range(1, 9)]
FUNCTIONS = ["add", "cart", "qty up", "qty down", "remove", "total"]


def candidates():
    """Real-model-code artifacts for both conditions and both models.

    baseline  = the existing results-fixed trials 1-3 (the untouched baseline) plus the
                new baseline-extra trials 4-5
    sys-generic = the new results-sys sys-generic trials 1-5
    """
    out = []
    template = ROOT / "runner/.cache/vite-react"

    for slug in ("qwen2.5-coder-7b", "qwen3-8b"):
        for trial in (1, 2, 3):
            tj = ROOT / "results-fixed" / slug / "p3-storefront" / f"trial-{trial}" / "trial.json"
            if not tj.exists():
                continue
            rec = json.loads(tj.read_text())
            adir = tj.parent / f"attempt-{rec['attempts_used']}"
            if not (adir / "dist" / "index.html").exists():
                continue
            if checkmod.template_default_gate(adir, template)["flagged"]:
                continue
            out.append({"slug": slug, "condition": "baseline", "trial": trial,
                        "attempt": rec["attempts_used"], "dist": adir / "dist",
                        "outcome": rec["outcome"], "source": "results-fixed",
                        "key": f"{slug}__p3__trial-{trial}"})

    if SYS_TREE.exists():
        for tj in sorted(SYS_TREE.glob("*/*/trial-*/trial.json")):
            rec = json.loads(tj.read_text())
            condition = tj.parent.parent.name
            adir = tj.parent / f"attempt-{rec['attempts_used']}"
            if not (adir / "dist" / "index.html").exists():
                continue
            if checkmod.template_default_gate(adir, template)["flagged"]:
                continue
            out.append({"slug": rec["slug"], "condition": condition, "trial": rec["trial"],
                        "attempt": rec["attempts_used"], "dist": adir / "dist",
                        "outcome": rec["outcome"], "source": "results-sys",
                        "key": f"{rec['slug']}__p3__{condition}__trial-{rec['trial']}"})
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
                code = f"S{i}"
                d = OUT / code
                d.mkdir(parents=True, exist_ok=True)
                info = {"key": art["key"], "trial": art["trial"], "attempt": art["attempt"],
                        "slug": art["slug"], "condition": art["condition"],
                        "source": art.get("source", "results-sys"),
                        "dist": str(art["dist"].relative_to(ROOT)),
                        "outcome": art["outcome"], "after_add": False}
                ctx = browser.new_context(viewport={"width": 1280, "height": 800})
                pg = ctx.new_page()
                pg.set_default_timeout(9000)
                try:
                    with checkmod.serve(art["dist"]) as url:
                        pg.goto(url, wait_until="load")
                        pg.wait_for_timeout(600)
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
         "experiment": "sys-generic", "codes": key}, indent=2))

    header = ["code"] + PRODUCTS + FUNCTIONS + ["UI 0-10", "UX 0-10", "notes"]
    with (OUT / "rating-sheet.csv").open("w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(header)
        for code in sorted(key):
            w.writerow([code] + [""] * (len(header) - 1))

    print(f"\npack: {OUT}  ({len(key)} apps)")
    print("key :", OUT / "key.json")
    print("csv :", OUT / "rating-sheet.csv")


if __name__ == "__main__":
    main()
