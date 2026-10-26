#!/usr/bin/env python3
"""Blind pack for the sys-domain experiment.

Trials 1 and 2 of every variant/condition cell (20 cells), valid apps only. Invalid
cells are listed as "no app" in the key and are not written as folders.

Writes only evaluation/blind-ratings-sys-domain/ (new tree):
  D1..Dn/{01-initial.png,02-after-add.png}, key.json, rating-sheet.csv
Codes carry no model, variant or condition.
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

OUT = ROOT / "evaluation" / "blind-ratings-sys-domain"
TREE = ROOT / "results-sys-domain"
SEED = 20261026
VARIANTS = ["V1", "V2", "V3", "V4", "V5"]
CONDITIONS = ["B", "D"]
TRIALS = [1, 2]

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


def cells():
    """All 20 cells; each carries dist or None when the cell produced no app."""
    out = []
    for v in VARIANTS:
        for c in CONDITIONS:
            for t in TRIALS:
                tj = TREE / v / c / f"trial-{t}" / "trial.json"
                entry = {"variant": v, "condition": c, "trial": t, "dist": None,
                         "outcome": "no run", "reason": "trial.json missing"}
                if tj.exists():
                    rec = json.loads(tj.read_text())
                    entry["outcome"] = rec["outcome"]
                    entry["attempts_used"] = rec["attempts_used"]
                    adir = tj.parent / f"attempt-{rec['attempts_used']}"
                    if rec.get("passed") and (adir / "dist" / "index.html").exists():
                        gate = checkmod.template_default_gate(adir, ROOT / "runner/.cache/vite-react")
                        if not gate["flagged"]:
                            entry["dist"] = adir / "dist"
                            entry.pop("reason", None)
                        else:
                            entry["reason"] = "template default"
                    else:
                        entry["reason"] = f"{rec['outcome']} (no valid app)"
                out.append(entry)
    return out


def main():
    all_cells = cells()
    valid = [c for c in all_cells if c["dist"]]
    random.Random(SEED).shuffle(valid)
    OUT.mkdir(parents=True, exist_ok=True)

    key = {}
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for i, art in enumerate(valid, start=1):
                code = f"D{i}"
                d = OUT / code
                d.mkdir(parents=True, exist_ok=True)
                info = {"variant": art["variant"], "condition": art["condition"],
                        "trial": art["trial"], "attempt": art.get("attempts_used"),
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

    # every invalid cell is listed in the key as "no app", never in the pack
    for c in all_cells:
        if c["dist"] is None:
            key[f"no-app/{c['variant']}-{c['condition']}-t{c['trial']}"] = {
                "variant": c["variant"], "condition": c["condition"], "trial": c["trial"],
                "outcome": c["outcome"], "reason": c.get("reason", "invalid"),
                "note": "no app in the pack"}

    (OUT / "key.json").write_text(json.dumps(
        {"seed": SEED, "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
         "experiment": "sys-domain", "codes": key}, indent=2))

    with (OUT / "rating-sheet.csv").open("w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["code", "ui(1-5)", "ux(1-5)", "func(1-5)", "notes"])
        for code in sorted(k for k in key if k.startswith("D")):
            w.writerow([code, "", "", "", ""])

    print(f"\npack: {OUT}  ({len(valid)} apps of {len(all_cells)} cells)")
    print(f"csv : {OUT / 'rating-sheet.csv'}")


if __name__ == "__main__":
    main()
