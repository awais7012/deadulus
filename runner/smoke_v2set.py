#!/usr/bin/env python3
"""Variant-agnostic 0-5 smoke checks for the sys-domain experiment.

Checks (score = number that PASS; NOT_FOUND is never a pass):
  1. app mounts with no console errors
  2. at least 6 product cards render
  3. "add to cart" on a card changes a visible cart count
  4. cart total contains no NaN/undefined
  5. removing the item reduces the count

Selectors are generic (button text/labels and structure), never variant-specific.
Writes only evaluation/smoke-v2set/<key>.json (new tree).
"""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
TREE = ROOT / "results-sys-domain"
sys.path.insert(0, str(RUNNER))

import check as checkmod  # noqa: E402

PASS, FAIL, NF = "PASS", "FAIL", "NOT_FOUND"

ADD_JS = """() => {
  const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
  const btns=[...document.querySelectorAll('button,[role=button],a[href],[onclick],[class*=btn]')];
  const hits = btns.filter(b => /add to cart|add to bag|add\\b/i.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
  hits.forEach(b => b.setAttribute('data-smoke-add','1'));
  return hits.length;
}"""

CART_JS = """() => {
  const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
  const btns=[...document.querySelectorAll('button,[role=button],a[href],[onclick]')];
  const hit = btns.find(b => /(cart|bag|basket)/i.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
  if (hit) { hit.setAttribute('data-smoke-cart','1'); return true; }
  return false;
}"""

COUNT_JS = """() => {
  const num = el => {
    const t = (el.innerText || el.textContent || '').replace(/\\s+/g,' ').trim();
    const m = t.match(/^(\\d{1,3})$/);
    return m ? parseInt(m[1], 10) : null;
  };
  const cart = document.querySelector('[data-smoke-cart="1"]');
  // 1. a bare number inside the cart control
  if (cart) { const n = num(cart); if (n !== null) return n; }
  // 2. a badge/count element anywhere in the header area, or near the cart control
  const scope = cart ? (cart.closest('header,nav,div') || document.body) : document.body;
  const cands = [...scope.querySelectorAll('[class*=count],[class*=badge],[class*=qty],[class*=cart]')];
  for (const el of cands) { const n = num(el); if (n !== null) return n; }
  // 3. any short numeric element in the top 200px of the page
  for (const el of document.querySelectorAll('*')) {
    if (el.children.length) continue;
    const r = el.getBoundingClientRect();
    if (r.top < 200 && r.width > 0) { const n = num(el); if (n !== null) return n; }
  }
  return null;
}"""

REMOVE_JS = """() => {
  const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
  const els=[...document.querySelectorAll('button,[role=button],a[href],[onclick],[aria-label]')];
  const hits = els.filter(b => /remove|delete|trash|\\u00d7|\\u2715/i.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label')) + ' ' + clean(b.getAttribute('title'))));
  if (hits.length) { hits[hits.length-1].setAttribute('data-smoke-remove','1'); return true; }
  return false;
}"""


def cards(page) -> int:
    return page.evaluate(ADD_JS)


def cart_count(page):
    page.evaluate(CART_JS)
    return page.evaluate(COUNT_JS)


def open_cart(page) -> bool:
    try:
        if page.evaluate(CART_JS):
            page.locator('[data-smoke-cart="1"]').first.click(timeout=3000)
            page.wait_for_timeout(500)
            return True
    except Exception:
        pass
    return False


def run_checks(page) -> dict:
    res = {}
    before = cart_count(page)

    # 1 - no console errors (collected on the page object by the caller)
    res["mounts_no_console_errors"] = PASS   # caller downgrades if errors were seen

    # 2 - at least 6 product cards
    n = cards(page)
    res["six_product_cards"] = PASS if n >= 6 else (NF if n == 0 else FAIL)
    res["_cards"] = n

    # 3 - add to cart changes a visible cart count
    if n == 0:
        res["add_changes_count"] = NF
    else:
        try:
            page.locator('[data-smoke-add="1"]').first.click(timeout=3000)
        except Exception:
            try:
                page.locator('[data-smoke-add="1"]').first.evaluate("e => e.click()")
            except Exception:
                pass
        page.wait_for_timeout(600)
        after = cart_count(page)
        if before is None or after is None:
            res["add_changes_count"] = NF
        elif after > before:
            res["add_changes_count"] = PASS
        else:
            res["add_changes_count"] = FAIL
        res["_count_before"] = before
        res["_count_after"] = after

    # 4 - cart total has no NaN/undefined (cart opened if a control exists)
    opened = open_cart(page)
    text = " ".join(page.inner_text("body").split())
    bad = ("NaN" in text) or ("undefined" in text)
    res["total_no_nan"] = FAIL if bad else PASS
    res["_cart_opened"] = opened
    if bad:
        res["_nan_context"] = text[max(0, text.find("NaN") - 60):text.find("NaN") + 60] \
            if "NaN" in text else text[max(0, text.find("undefined") - 60):text.find("undefined") + 60]

    # 5 - removing reduces the count
    if not page.evaluate(REMOVE_JS):
        res["remove_reduces_count"] = NF
    else:
        pre = cart_count(page)
        try:
            page.locator('[data-smoke-remove="1"]').first.click(timeout=3000)
        except Exception:
            try:
                page.locator('[data-smoke-remove="1"]').first.evaluate("e => e.click()")
            except Exception:
                pass
        page.wait_for_timeout(600)
        post = cart_count(page)
        if pre is None or post is None:
            res["remove_reduces_count"] = NF
        else:
            res["remove_reduces_count"] = PASS if post < pre else FAIL
    return res


CHECKS = ["mounts_no_console_errors", "six_product_cards", "add_changes_count",
          "total_no_nan", "remove_reduces_count"]


def artifacts():
    out = []
    if not TREE.exists():
        return out
    for tj in sorted(TREE.glob("*/*/trial-*/trial.json")):
        rec = json.loads(tj.read_text())
        adir = tj.parent / f"attempt-{rec['attempts_used']}"
        if not (adir / "dist" / "index.html").exists():
            continue
        if checkmod.template_default_gate(adir, ROOT / "runner/.cache/vite-react")["flagged"]:
            continue
        key = f"{rec['variant']}-{rec['condition']}-t{rec['trial']}"
        out.append({"key": key, "variant": rec["variant"], "condition": rec["condition"],
                    "trial": rec["trial"], "dist": adir / "dist", "outcome": rec["outcome"]})
    return out


def main():
    from playwright.sync_api import sync_playwright
    outdir = EVAL / "smoke-v2set"
    outdir.mkdir(parents=True, exist_ok=True)
    arts = artifacts()
    print(f"valid artifacts: {len(arts)}")
    rows = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for art in arts:
                ctx = browser.new_context(viewport={"width": 1280, "height": 800})
                page = ctx.new_page()
                page.set_default_timeout(9000)
                errors = []
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: errors.append(str(e)))
                try:
                    with checkmod.serve(art["dist"]) as url:
                        page.goto(url, wait_until="load")
                        page.wait_for_timeout(700)
                        res = run_checks(page)
                except Exception as exc:
                    res = {c: NF for c in CHECKS}
                    res["_harness_error"] = f"{type(exc).__name__}: {exc}"
                finally:
                    ctx.close()
                if errors:
                    res["mounts_no_console_errors"] = FAIL
                    res["_console_errors"] = errors[:5]
                score = sum(1 for c in CHECKS if res.get(c) == PASS)
                nf = sum(1 for c in CHECKS if res.get(c) == NF)
                payload = {"key": art["key"], "variant": art["variant"],
                           "condition": art["condition"], "trial": art["trial"],
                           "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                           "score": score, "of": 5, "not_found": nf, "checks": res}
                (outdir / f"{art['key']}.json").write_text(json.dumps(payload, indent=2))
                rows.append(payload)
                print(f"  {art['key']:<10} {score}/5"
                      f"  " + " ".join(f"{c.split('_')[0]}={res[c]}" for c in CHECKS))
        finally:
            browser.close()
    (outdir / "summary.json").write_text(json.dumps(rows, indent=2))
    print(f"\nwrote {outdir.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
