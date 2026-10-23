#!/usr/bin/env python3
"""v2 of the e-commerce checks (E1v2-E7v2).

Built 2026-10-23 because the frozen E1-E6 produced false negatives on a real
artifact: a product card whose add control is a SIBLING of the title element, a
banner price counted as a product, and remove detected only by a text diff.

Robustness rules (general, not tuned to any one model's markup):
  * a "product" is defined by its ADD CONTROL, then the nearest ancestor that
    also shows a price. A banner with a price but no add control is never a product.
  * the add control may sit anywhere in that ancestor, sibling to the title.
  * quantity is read as bare text between the minus and plus buttons, or from a
    number input, or "x N", or "Quantity: N".
  * remove is accepted if the cart COUNT drops or the line disappears, not only
    by a full-text diff.

This module is frozen separately (evaluation/v2/tests.freeze.sha256) and does not
touch evaluation/tests/ or any existing result.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tests"))

from helpers import FAIL, NOT_FOUND, PASS, Ctx, bad, find_clickable, missing, ok  # noqa: E402

PRICE_JS = r"(?:[$€£]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\b\d[\d,]*\.\d{2}\b)"
PRICE_RE = re.compile(PRICE_JS)
BAD_TOKEN_RE = re.compile(r"\b(NaN|Infinity|undefined)\b")
ADD_LABELS = [r"add to cart", r"add to bag", r"add to basket", r"add", r"buy"]
INC_LABELS = [r"^\+$", r"increase", r"plus", r"\u2795", r"add one"]
DEC_LABELS = [r"^[\-\u2212\u2013]$", r"decrease", r"reduce", r"minus", r"\u2796"]
REMOVE_LABELS = [r"remove", r"delete", r"trash", r"discard", r"\u00d7", r"\u2715", r"\u2717"]

_CARDS_JS = """
([price, addLabels]) => {
  const PRICE = new RegExp(price);
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const label = e => clean(e.innerText) + ' ' + clean(e.getAttribute('aria-label')) +
                     ' ' + clean(e.getAttribute('value'));
  const isAdd = e => addLabels.some(p => new RegExp(p, 'i').test(label(e)));
  const clickables = [...document.querySelectorAll('button,[role=button],a[href],input[type=submit],[onclick]')];
  const out = [];
  const seen = new Set();
  let idx = 0;
  for (const b of clickables) {
    if (b.offsetParent === null || !isAdd(b)) continue;
    let el = b, card = null;
    for (let i = 0; i < 6 && el; i++) {
      el = el.parentElement;
      if (!el) break;
      const t = clean(el.innerText);
      if (PRICE.test(t) && t.length <= 320) { card = el; break; }
    }
    if (!card) continue;
    const t = clean(card.innerText);
    const m = t.match(new RegExp(PRICE.source));
    if (!m) continue;
    const rest = (t.slice(0, m.index) + t.slice(m.index + m[0].length))
                   .replace(/[-|·:;$€£\\s]/g, '');
    if (rest.length < 2) continue;          // a price with no product text
    const key = t + '|' + m[0];
    if (seen.has(key)) continue;
    seen.add(key);
    // mark THIS card's add control so the runner can click distinct products
    try { b.setAttribute('data-v2-add', String(idx)); } catch (e) {}
    out.push({text: t, price: m[0], name_chars: rest.length, idx: idx});
    idx++;
  }
  return out;
}
"""

_CART_JS = """
([price, incLabels, decLabels]) => {
  const PRICE = new RegExp(price);
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const label = e => clean(e.innerText) + ' ' + clean(e.getAttribute('aria-label'));
  // test the element's own text too: the combined label gains a trailing space,
  // which defeats anchored patterns such as ^\+$ and ^\u2212$.
  const mAny = (e, labels) => labels.some(p => {
    const rx = new RegExp(p, 'i');
    return rx.test(clean(e.innerText)) || rx.test(label(e)) ||
           rx.test(clean(e.getAttribute('aria-label')));
  });

  // cart count: "(N)" or a trailing number in a short bag/cart element
  let count = null;
  for (const el of document.querySelectorAll('body *')) {
    if (el.offsetParent === null) continue;
    const t = clean(el.innerText);
    if (!t || t.length > 48 || !/(bag|cart|basket)/i.test(t)) continue;
    const m = t.match(/\\((\\d+)\\)/) || t.match(/(\\d+)\\s*$/);
    if (m) { count = Number(m[1]); break; }
  }

  // cart region
  let cart = null, cartText = '';
  for (const el of document.querySelectorAll('body *')) {
    if (el.offsetParent === null) continue;
    const t = clean(el.innerText);
    if (!t || !/(cart|bag|basket)/i.test(t) || !PRICE.test(t)) continue;
    if (/add to (cart|bag|basket)/i.test(t)) continue;
    if (!cart || t.length < cartText.length) { cart = el; cartText = t; }
  }

  // lines: driven by the PLUS control, then the nearest ancestor with a price.
  // Dedupe by element text so two controls inside one line cannot count twice.
  const lines = [];
  const seenLines = new Set();
  if (cart) {
    const clickables = [...cart.querySelectorAll('button,[role=button],[onclick]')];
    for (const b of clickables) {
      if (b.offsetParent === null || !mAny(b, incLabels)) continue;
      let el = b, line = null;
      for (let i = 0; i < 5 && el; i++) {
        el = el.parentElement;
        if (!el) continue;
        const t = clean(el.innerText);
        if (PRICE.test(t) && t.length <= 220) { line = el; break; }
      }
      if (!line) continue;
      const t = clean(line.innerText);
      if (seenLines.has(t)) continue;
      seenLines.add(t);
      const m = t.match(new RegExp(PRICE.source));
      lines.push({text: t, price: m ? m[0] : null});
    }
  }

  // total
  let totalText = null;
  for (const el of document.querySelectorAll('body *')) {
    if (el.offsetParent === null) continue;
    const t = clean(el.innerText);
    if (t.length > 120) continue;
    if (/total|subtotal/i.test(t) && PRICE.test(t)) {
      if (!totalText || t.length < totalText.length) totalText = t;
    }
  }
  return {count, cart: !!cart, cartText, lines, totalText};
}
"""


def _to_float(tok):
    if not tok:
        return None
    d = re.sub(r"[^\d.]", "", tok)
    if d.count(".") > 1:
        d = d.replace(".", "", d.count(".") - 1)
    try:
        return float(d)
    except Exception:
        return None


def _cards(ctx: Ctx):
    return ctx.page.evaluate(_CARDS_JS, [PRICE_JS, ADD_LABELS]) or []


def _cart(ctx: Ctx):
    return ctx.page.evaluate(_CART_JS, [PRICE_JS, INC_LABELS, DEC_LABELS]) or {}


def _qty_of(text: str):
    """Quantity from a cart line: between-buttons, input, x N, or Quantity: N."""
    if not text:
        return None
    m = re.search(r"[\-\u2212\u2013]\s*(\d{1,3})\s*\+", text)
    if m:
        return int(m.group(1))
    m = re.search(r"quantity\s*[:=]?\s*(\d{1,3})", text, re.IGNORECASE)
    if m:
        return int(m.group(1))
    m = re.search(r"[x\u00d7]\s*(\d{1,3})\b", text, re.IGNORECASE)
    if m:
        return int(m.group(1))
    return None


def _total(ctx: Ctx):
    data = _cart(ctx)
    txt = data.get("totalText")
    if not txt:
        return None, "no element showing total/subtotal with a price"
    m = PRICE_RE.search(txt)
    v = _to_float(m.group(0)) if m else None
    return (v, txt) if v is not None else (None, f"could not parse a total from {txt!r}")


# --------------------------------------------------------------------------- #
# checks
# --------------------------------------------------------------------------- #
def e1_grid(ctx: Ctx):
    cards = _cards(ctx)
    if len(cards) >= 8:
        return ok("E1v2 grid", f"{len(cards)} product cards, each with a price and an add control "
                               f"(add control found, card = nearest ancestor with a price)",
                  "add-control anchored")
    if not cards:
        return bad("E1v2 grid", "no product card with both a price and an add control was found")
    return bad("E1v2 grid", f"only {len(cards)} product cards with an add control (need >= 8)")


def _click_card(ctx: Ctx, idx: int) -> bool:
    loc = ctx.page.locator(f'[data-v2-add="{idx}"]')
    try:
        if not loc.count():
            return False
        el = loc.first
    except Exception:
        return False
    try:
        el.click(timeout=3000)
        ctx.settle(250)
        return True
    except Exception:
        try:
            el.evaluate("e => e.click()")
            ctx.settle(250)
            return True
        except Exception:
            return False


def _click_add(ctx: Ctx, n=1):
    """Click the add control of n DISTINCT product cards."""
    _cards(ctx)                      # marks controls with data-v2-add
    clicked = 0
    for i in range(n):
        if _click_card(ctx, i):
            clicked += 1
        else:
            break
    return clicked


def e2_add(ctx: Ctx):
    before = _cart(ctx)
    if _click_add(ctx, 1) == 0:
        return missing("E2v2 add", "no add-to-cart control could be clicked")
    after = _cart(ctx)
    if before.get("count") is not None and after.get("count") is not None:
        if after["count"] > before["count"]:
            return ok("E2v2 add", f"cart count {before['count']} -> {after['count']}")
    if after.get("cartText") and after.get("cartText") != before.get("cartText"):
        return ok("E2v2 add", "cart content changed after adding")
    return bad("E2v2 add", "cart count and content did not change after adding")


def e3_increase(ctx: Ctx):
    if _click_add(ctx, 1) == 0:
        return missing("E3v2 increase", "could not add a product")
    before = _cart(ctx)
    inc, _ = find_clickable(ctx, INC_LABELS)
    if inc is None:
        return missing("E3v2 increase", "no increase/+ control found")
    q_before = _qty_of((before.get("lines") or [{}])[0].get("text", ""))
    try:
        inc.click(timeout=3000)
    except Exception:
        try:
            inc.evaluate("e => e.click()")
        except Exception:
            return missing("E3v2 increase", "increase control could not be clicked")
    ctx.settle(300)
    after = _cart(ctx)
    q_after = _qty_of((after.get("lines") or [{}])[0].get("text", ""))
    if q_before is not None and q_after is not None:
        if q_after > q_before:
            return ok("E3v2 increase", f"quantity {q_before} -> {q_after} (read between -/+ buttons)")
        return bad("E3v2 increase", f"quantity did not increase ({q_before} -> {q_after})")
    if after.get("cartText") != before.get("cartText"):
        return ok("E3v2 increase", "cart content changed after increasing")
    return missing("E3v2 increase", "could not read the quantity and cart text did not change")


def e4_decrease(ctx: Ctx):
    if _click_add(ctx, 1) == 0:
        return missing("E4v2 decrease", "could not add a product")
    # decrease from 1 is usually disabled, so raise it to 2 first; otherwise the
    # check would fault a correct app for doing nothing at its minimum.
    inc, _ = find_clickable(ctx, INC_LABELS)
    if inc is None:
        return missing("E4v2 decrease", "no increase control, cannot set up a decrease")
    try:
        inc.click(timeout=3000)
    except Exception:
        try:
            inc.evaluate("e => e.click()")
        except Exception:
            return missing("E4v2 decrease", "increase control could not be clicked")
    ctx.settle(300)
    before = _cart(ctx)
    q_before = _qty_of(((before.get("lines") or [{}])[0] or {}).get("text", ""))
    dec, _ = find_clickable(ctx, DEC_LABELS)
    if dec is None:
        return missing("E4v2 decrease", "no decrease/- control found")
    try:
        dec.click(timeout=3000)
    except Exception:
        try:
            dec.evaluate("e => e.click()")
        except Exception:
            return missing("E4v2 decrease", "decrease control could not be clicked")
    ctx.settle(300)
    after = _cart(ctx)
    q_after = _qty_of(((after.get("lines") or [{}])[0] or {}).get("text", ""))
    if q_before is not None and q_after is not None:
        if q_after < q_before:
            return ok("E4v2 decrease", f"quantity {q_before} -> {q_after} after decrease")
        return bad("E4v2 decrease", f"quantity did not decrease ({q_before} -> {q_after})")
    if after.get("count") is not None and before.get("count") is not None:
        if after["count"] < before["count"]:
            return ok("E4v2 decrease", f"cart count {before['count']} -> {after['count']}")
    if after.get("cartText") != before.get("cartText"):
        return ok("E4v2 decrease", "cart content changed after decreasing")
    return bad("E4v2 decrease", "nothing changed after decreasing quantity")


def e5_remove(ctx: Ctx):
    if _click_add(ctx, 1) == 0:
        return missing("E5v2 remove", "could not add a product")
    before = _cart(ctx)
    line_before = ((before.get("lines") or [{}])[0] or {}).get("text", "")
    rem, _ = find_clickable(ctx, REMOVE_LABELS)
    if rem is None:
        return missing("E5v2 remove", "no remove/delete control found")
    try:
        rem.click(timeout=3000)
    except Exception:
        try:
            rem.evaluate("e => e.click()")
        except Exception:
            return missing("E5v2 remove", "remove control could not be clicked")
    ctx.settle(400)
    after = _cart(ctx)
    if before.get("count") is not None and after.get("count") is not None:
        if after["count"] < before["count"]:
            return ok("E5v2 remove", f"cart count {before['count']} -> {after['count']}")
    if line_before and line_before not in (after.get("cartText") or ""):
        return ok("E5v2 remove", "the removed line is gone from the cart")
    if re.search(r"(empty|taking a nap|no items|0 items)", after.get("cartText") or "", re.I):
        return ok("E5v2 remove", "cart shows an empty state after remove")
    return bad("E5v2 remove", "cart count, line and empty state all unchanged after remove")


def e6_total(ctx: Ctx):
    cards = _cards(ctx)
    if len(cards) < 2:
        return missing("E6v2 total", "fewer than 2 product cards to total up")
    picked = cards[:3]
    added = _click_add(ctx, len(picked))
    if added == 0:
        return missing("E6v2 total", "could not add any product")
    data = _cart(ctx)
    lines = data.get("lines") or []
    expected = 0.0
    for ln in lines:
        p = _to_float(ln.get("price"))
        q = _qty_of(ln.get("text", ""))
        if p is None or q is None:
            return missing("E6v2 total",
                           f"could not read price and quantity from line {ln.get('text')!r}")
        expected += p * q
    if not lines:
        # fall back to one unit of each added product
        expected = sum(_to_float(c["price"]) or 0 for c in picked[:added])
    expected = round(expected, 2)
    total, info = _total(ctx)
    if total is None:
        return bad("E6v2 total", info)
    if abs(total - expected) <= 0.01:
        return ok("E6v2 total", f"total {total} equals sum(price x quantity) = {expected} ({info})")
    return bad("E6v2 total", f"total {total} != expected {expected} from price x quantity ({info})")


def e7_stability(ctx: Ctx):
    if _click_add(ctx, 1) == 0:
        return missing("E7v2 stability", "could not add a product")

    def check(step):
        hit = BAD_TOKEN_RE.search(ctx.text())
        if hit:
            i = hit.start()
            return bad("E7v2 stability",
                       f"after {step}: text contains {hit.group(1)!r}: "
                       f"{ctx.text()[max(0,i-50):i+30]!r}")
        data = _cart(ctx)
        lines = data.get("lines") or []
        if not lines:
            return missing("E7v2 stability", f"after {step}: no cart lines")
        expected = 0.0
        for ln in lines:
            p = _to_float(ln.get("price"))
            q = _qty_of(ln.get("text", ""))
            if p is None or q is None:
                return missing("E7v2 stability",
                               f"after {step}: unreadable price/qty in {ln.get('text')!r}")
            expected += p * q
        expected = round(expected, 2)
        total, info = _total(ctx)
        if total is None:
            return missing("E7v2 stability", f"after {step}: {info}")
        if abs(total - expected) <= 0.01:
            return ok("E7v2 stability", f"after {step}: total {total} = {expected}")
        return bad("E7v2 stability", f"after {step}: total {total} != {expected}")

    r = check("add product")
    if r.status != PASS:
        return r
    for i in range(3):
        inc, _ = find_clickable(ctx, INC_LABELS)
        if inc is None:
            return missing("E7v2 stability", f"no increase control (step {i+1})")
        try:
            inc.click(timeout=3000)
        except Exception:
            try:
                inc.evaluate("e => e.click()")
            except Exception:
                return missing("E7v2 stability", "increase control not clickable")
        ctx.settle(250)
        r = check(f"increase #{i+1}")
        if r.status != PASS:
            return r
    dec, _ = find_clickable(ctx, DEC_LABELS)
    if dec is None:
        return missing("E7v2 stability", "no decrease control")
    try:
        dec.click(timeout=3000)
    except Exception:
        try:
            dec.evaluate("e => e.click()")
        except Exception:
            return missing("E7v2 stability", "decrease control not clickable")
    ctx.settle(250)
    r = check("decrease #1")
    if r.status != PASS:
        return r
    qin = None
    try:
        loc = ctx.page.locator("input[type=number], input[inputmode=numeric]")
        if loc.count() and loc.first.is_visible():
            qin = loc.first
    except Exception:
        qin = None
    if qin is None:
        return ok("E7v2 stability", "stable through add, +3, -1 (no quantity input present)")
    for value, step in (("5", "type 5"), ("", "clear field"), ("0", "type 0")):
        try:
            qin.fill(value); qin.press("Enter"); ctx.settle(300)
        except Exception as exc:
            return bad("E7v2 stability", f"could not set quantity {value!r}: {exc}")
        r = check(step)
        if r.status != PASS:
            return r
    return ok("E7v2 stability", "stable through add, +3, -1, qty 5, clear, qty 0")


CHECKS = [
    ("E1 grid", e1_grid), ("E2 add", e2_add), ("E3 increase", e3_increase),
    ("E4 decrease", e4_decrease), ("E5 remove", e5_remove), ("E6 total", e6_total),
    ("E7 stability", e7_stability),
]
