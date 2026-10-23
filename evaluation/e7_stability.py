#!/usr/bin/env python3
"""E7 -- stability after interaction (e-commerce).

Added 2026-10-23 after a human-observed NaN in a cart total. It lives OUTSIDE
evaluation/tests/ so the frozen suite (E1-E6) stays byte-identical.

Procedure: add one product, click increase 3x, decrease 1x, and if a quantity
input exists type 5, clear, then type 0. After EVERY action assert:
  (a) page text contains none of "NaN", "undefined", "Infinity";
  (b) the displayed total equals sum(price x displayed quantity)
      for lines where BOTH can be read.

If a quantity or the total cannot be read, the result is NOT_FOUND -- never PASS.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "evaluation" / "tests"))

from helpers import FAIL, NOT_FOUND, PASS, Ctx, bad, find_clickable, missing, ok  # noqa: E402

BAD_TOKEN_RE = re.compile(r"\b(NaN|Infinity|undefined)\b")
PRICE_JS = r"(?:[$€£]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\b\d[\d,]*\.\d{2}\b)"
PRICE_RE = re.compile(PRICE_JS)
INC_LABELS = (r"increase", r"^\+$", r"\u2795", r"plus", r"add one")
DEC_LABELS = (r"decrease", r"reduce", r"^\u2212$", r"^-$", r"\u2796", r"minus", r"remove one")
ADD_LABELS = (r"add to cart", r"add to bag", r"add", r"buy", r"\+")

_CART_JS = """
(payload) => {
  const PRICE = new RegExp(payload.price);
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  let cart = null, cartText = '';
  for (const el of document.querySelectorAll('body *')) {
    if (el.offsetParent === null) continue;
    const t = clean(el.innerText);
    if (!t || !/cart|basket|bag/i.test(t) || !PRICE.test(t)) continue;
    if (/add to (cart|bag|basket)/i.test(t)) continue;
    if (!cart || t.length < cartText.length) { cart = el; cartText = t; }
  }
  if (!cart) return {cart: false};

  // Line items: the SMALLEST element that contains both a price and a cart
  // control (+, -, remove). Price and controls are often in sibling children,
  // so anchoring on a leaf price element finds nothing.
  const CTRL = /remove|delete|trash|increase|decrease|plus|minus|^\\+$|^\\u2212$|^\\-$|\\u00d7|\\u2715|\\u2717/i;
  const hasCtrl = el => {
    const cs = [...el.querySelectorAll('button,[role=button],a[href],[onclick],input[type=submit]')];
    return cs.some(c => CTRL.test(clean(c.innerText) + ' ' + clean(c.getAttribute('aria-label'))));
  };
  const qualifies = el => {
    if (el.offsetParent === null) return false;
    const t = clean(el.innerText);
    if (!t || t.length > 200) return false;
    if (/total|subtotal/i.test(t)) return false;
    return PRICE.test(t) && hasCtrl(el);
  };
  const lines = [];
  for (const el of cart.querySelectorAll('*')) {
    if (!qualifies(el)) continue;
    let hasQualifyingChild = false;
    for (const c of el.querySelectorAll('*')) { if (qualifies(c)) { hasQualifyingChild = true; break; } }
    if (hasQualifyingChild) continue;
    const t = clean(el.innerText);
    const m = t.match(new RegExp(PRICE.source));
    const priceTok = m ? m[0] : null;
    // quantity: number input, then "x N", then a bare numeric element, else a
    // unique standalone integer left after removing the price
    let qty = null;
    const inp = el.querySelector('input[type=number], input[inputmode=numeric]');
    if (inp && inp.value !== '') qty = Number(inp.value);
    if (qty === null) {
      const mq = t.match(/quantity\\s*[:=]?\\s*(\\d{1,3})/i);
      if (mq) qty = Number(mq[1]);
    }
    if (qty === null) {
      const mx = t.match(/[x\\u00d7]\\s*(\\d{1,3})\\b/i);
      if (mx) qty = Number(mx[1]);
    }
    if (qty === null) {
      const numEl = [...el.querySelectorAll('span,em,strong,b')]
          .find(c => /^\\d{1,3}$/.test(clean(c.innerText)));
      if (numEl) qty = Number(clean(numEl.innerText));
    }
    if (qty === null) {
      const rest = t.replace(priceTok || '', ' ');
      const nums = (rest.match(/\\b\\d{1,3}\\b/g) || []).map(Number);
      if (nums.length === 1) qty = nums[0];
      else if (nums.length > 1) qty = 'AMBIGUOUS';
    }
    lines.push({text: t, price: priceTok, qty: qty});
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
  return {cart: true, cartText, lines, totalText};
}
"""


def _to_float(tok):
    if not tok:
        return None
    digits = re.sub(r"[^\d.]", "", tok)
    if digits.count(".") > 1:
        digits = digits.replace(".", "", digits.count(".") - 1)
    try:
        return float(digits)
    except Exception:
        return None


def _scan_forbidden(ctx: Ctx):
    txt = ctx.text()
    m = BAD_TOKEN_RE.search(txt)
    if not m:
        return None
    i = m.start()
    return m.group(1), txt[max(0, i - 60):i + 40]


def _read_state(ctx: Ctx):
    """(total_float, expected_float, detail) or (None, None, reason)."""
    data = ctx.page.evaluate(_CART_JS, {"price": PRICE_JS}) or {}
    if not data.get("cart"):
        return None, None, "no cart region could be located"
    total_text = data.get("totalText")
    if not total_text:
        return None, None, "no element showing a total/subtotal with a price"
    m = PRICE_RE.search(total_text)
    total = _to_float(m.group(0)) if m else None
    if total is None:
        return None, None, f"could not parse a total from {total_text!r}"
    lines = data.get("lines") or []
    if not lines:
        return total, None, "no cart line items with a readable price"
    expected = 0.0
    for ln in lines:
        price = _to_float(ln.get("price"))
        qty = ln.get("qty")
        if price is None:
            return total, None, f"could not read a line price from {ln.get('text')!r}"
        if qty is None:
            return total, None, f"could not read a quantity from {ln.get('text')!r}"
        if qty == "AMBIGUOUS":
            return total, None, f"ambiguous quantity in {ln.get('text')!r}"
        expected += price * float(qty)
    return total, round(expected, 2), f"total={total} expected={round(expected, 2)}"


def _assert(ctx: Ctx, step: str):
    """One assertion: no forbidden token, and total == sum(price x qty)."""
    hit = _scan_forbidden(ctx)
    if hit:
        token, snippet = hit
        return bad("E7 stability", f"after {step}: page text contains {token!r}: {snippet!r}")
    total, expected, detail = _read_state(ctx)
    if total is None or expected is None:
        return missing("E7 stability", f"after {step}: {detail}")
    if abs(total - expected) <= 0.01:
        return ok("E7 stability", f"after {step}: {detail} (match)", detail)
    return bad("E7 stability",
               f"after {step}: total {total} != expected {expected} (sum of price x quantity)")


def _safe_click(el) -> bool:
    """Click, falling back to a JS dispatch if actionability times out."""
    try:
        el.click(timeout=3000)
        return True
    except Exception:
        pass
    try:
        el.evaluate("e => e.click()")
        return True
    except Exception:
        return False


def e7_stability(ctx: Ctx):
    """Add a product, then stress the cart; return the FIRST failure or a final PASS."""
    add, add_desc = find_clickable(ctx, ADD_LABELS)
    if add is None:
        return missing("E7 stability", f"no add-to-cart control found ({add_desc})")
    if not _safe_click(add):
        return bad("E7 stability", "add-to-cart control could not be clicked")
    ctx.settle(350)

    steps = []
    r = _assert(ctx, "add product")
    steps.append(r)
    if r.status != PASS:
        return r

    for i in range(3):
        inc, desc = find_clickable(ctx, INC_LABELS)
        if inc is None:
            return missing("E7 stability", f"no increase control found (step {i+1})")
        if not _safe_click(inc):
            return bad("E7 stability", f"increase control could not be clicked (step {i+1})")
        ctx.settle(250)
        r = _assert(ctx, f"increase #{i+1}")
        steps.append(r)
        if r.status != PASS:
            return r

    dec, _ = find_clickable(ctx, DEC_LABELS)
    if dec is None:
        return missing("E7 stability", "no decrease control found")
    if not _safe_click(dec):
        return bad("E7 stability", "decrease control could not be clicked")
    ctx.settle(250)
    r = _assert(ctx, "decrease #1")
    steps.append(r)
    if r.status != PASS:
        return r

    # optional quantity input: try 5, clear, then 0
    qinput = None
    try:
        loc = ctx.page.locator("input[type=number], input[inputmode=numeric]")
        if loc.count() and loc.first.is_visible():
            qinput = loc.first
    except Exception:
        qinput = None
    if qinput is None:
        return ok("E7 stability",
                  "no quantity input present; add/increase/decrease all stable", "n/a")

    for value, step in (("5", "type 5"), ("", "clear field"), ("0", "type 0")):
        try:
            qinput.fill(value)
            qinput.press("Enter")
            ctx.settle(300)
        except Exception as exc:
            return bad("E7 stability", f"could not set quantity to {value!r}: {exc}")
        r = _assert(ctx, step)
        steps.append(r)
        if r.status != PASS:
            return r

    return ok("E7 stability", "stable through add, +3, -1, qty 5, clear, qty 0",
              f"{len(steps)} assertions, all match")


CHECK = ("E7 stability after interaction", e7_stability)
