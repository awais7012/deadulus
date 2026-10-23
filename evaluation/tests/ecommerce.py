"""E-commerce feature checks -- E1..E6.

Product entries and the cart region are found by one rule: the smallest visible
element that shows BOTH a price-like token and other text, with no descendant that
also satisfies the rule (so the grid and the page are not double-counted). Text
matching total/subtotal/checkout is excluded from product candidacy, and "add to
cart" is excluded from cart-region candidacy.

The total is checked against the prices ACTUALLY DISPLAYED on the page.
"""

import re

from helpers import (Ctx, PRICE_RE, bad, find_clickable, missing, ok)

PRICE_JS = r"(?:[$€£]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\b\d[\d,]*\.\d{2}\b)"
ADD_LABELS = (r"add to cart", r"add to bag", r"add", r"buy", r"\+")
INC_LABELS = (r"increase", r"^\+$", r"\u2795", r"plus", r"add one")
DEC_LABELS = (r"decrease", r"reduce", r"^\u2212$", r"^-$", r"\u2796", r"minus", r"remove one")
REMOVE_LABELS = (r"remove", r"delete", r"trash", r"discard", r"\u00d7", r"\u2715", r"\u2717")
CART_OPEN_LABELS = (r"cart", r"basket", r"bag")

_FIND_JS = """
(payload) => {
  const PRICE = new RegExp(payload.price);
  const ADD = payload.add;
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const label = e => clean(e.innerText) + ' ' + clean(e.getAttribute('aria-label')) +
                     ' ' + clean(e.getAttribute('title')) + ' ' + clean(e.getAttribute('value'));
  const excludes = /total|subtotal|checkout/i;
  const qualifies = el => {
    if (el.offsetParent === null) return false;
    const t = clean(el.innerText);
    if (!t || t.length > 400 || excludes.test(t)) return false;
    const m = t.match(PRICE);
    if (!m) return false;
    const rest = (t.slice(0, m.index) + t.slice(m.index + m[0].length))
                   .replace(/[-|·:;$€£\\s]/g, '');
    return rest.length >= 2;
  };
  const products = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!qualifies(el)) continue;
    let child = false;
    for (const c of el.querySelectorAll('*')) { if (qualifies(c)) { child = true; break; } }
    if (child) continue;
    const txt = clean(el.innerText);
    const priceTok = txt.match(PRICE)[0];
    const clickables = [...el.querySelectorAll('button,[role=button],a[href],[onclick],input[type=submit]')];
    const addEl = clickables.find(c => ADD.some(p => new RegExp(p, 'i').test(label(c))));
    products.push({text: txt, price: priceTok, hasAdd: !!addEl});
  }
  // cart region: smallest element mentioning cart + a price, not an "add to cart" control
  let cartEl = null, cartText = null;
  for (const el of document.querySelectorAll('body *')) {
    if (el.offsetParent === null) continue;
    const t = clean(el.innerText);
    if (!t || !/cart|basket|bag/i.test(t) || !PRICE.test(t)) continue;
    if (/add to (cart|bag|basket)/i.test(t)) continue;
    if (cartEl === null || t.length < cartText.length) { cartEl = el; cartText = t; }
  }
  // total element
  let totalText = null;
  for (const el of document.querySelectorAll('body *')) {
    if (el.offsetParent === null) continue;
    const t = clean(el.innerText);
    if (t.length > 120) continue;
    if (/total|subtotal/i.test(t) && PRICE.test(t)) {
      if (totalText === null || t.length < totalText.length) totalText = t;
    }
  }
  return {products: products, cartText: cartText, totalText: totalText};
}
"""


def _find(ctx: Ctx) -> dict:
    try:
        return ctx.page.evaluate(_FIND_JS, {"price": PRICE_JS, "add": list(ADD_LABELS)}) or {}
    except Exception:
        return {}


def _to_float(tok: str):
    digits = re.sub(r"[^\d.]", "", tok)
    if digits.count(".") > 1:
        digits = digits.replace(".", "", digits.count(".") - 1)
    try:
        return float(digits)
    except Exception:
        return None


def _click_add(ctx: Ctx, n: int) -> int:
    clicked = 0
    for _ in range(n):
        btns = [find_clickable(ctx, ADD_LABELS)[0]]
        el = btns[0]
        if el is None:
            break
        try:
            el.click()
            clicked += 1
            ctx.settle(200)
        except Exception:
            break
    return clicked


def _add_buttons(ctx: Ctx):
    out = []
    page = ctx.page
    for sel in ("button", "[role=button]", "input[type=submit]", "a[href]"):
        loc = page.locator(sel)
        try:
            n = min(loc.count(), 80)
        except Exception:
            continue
        for i in range(n):
            el = loc.nth(i)
            try:
                if not el.is_visible():
                    continue
                label = (el.inner_text() or "") + " " + (el.get_attribute("aria-label") or "")
            except Exception:
                continue
            if any(re.search(p, label, re.IGNORECASE) for p in ADD_LABELS):
                if not any(el == o for o in out):
                    out.append(el)
    return out


def e1_grid(ctx: Ctx):
    data = _find(ctx)
    products = data.get("products") or []
    if not products:
        return bad("E1 grid", "no product entries with a visible name and price were found")
    with_add = [p for p in products if p.get("hasAdd")]
    if len(products) >= 8 and len(with_add) >= 8:
        return ok("E1 grid", f"{len(products)} products, all with a price and an add control",
                  "smallest element with price+name, containing an add control")
    if len(products) < 8:
        return bad("E1 grid", f"only {len(products)} product entries found (need >= 8)")
    return bad("E1 grid", f"{len(products)} products but only {len(with_add)} have an add control")


def e2_add(ctx: Ctx):
    buttons = _add_buttons(ctx)
    if not buttons:
        return missing("E2 add", "no add-to-cart control found")
    before = _find(ctx).get("cartText")
    try:
        buttons[0].click()
        ctx.settle(400)
    except Exception as exc:
        return bad("E2 add", f"add-to-cart control not clickable: {exc}")
    data = _find(ctx)
    after = data.get("cartText")
    if after is None:
        opened, odesc = find_clickable(ctx, CART_OPEN_LABELS)
        if opened is not None:
            try:
                opened.click()
                ctx.settle(400)
                after = _find(ctx).get("cartText")
            except Exception:
                pass
    if after is None:
        return missing("E2 add", "no cart region could be located after adding")
    if after != before:
        return ok("E2 add", "cart content changed after adding a product")
    return bad("E2 add", "cart content did not change after adding a product")


def e3_increase(ctx: Ctx):
    added = _click_add(ctx, 1)
    if not added:
        return missing("E3 increase", "could not add a product to the cart")
    before = _find(ctx).get("cartText")
    if before is None:
        return missing("E3 increase", "no cart region located")
    inc, desc = find_clickable(ctx, INC_LABELS)
    if inc is None:
        return missing("E3 increase", "no increase/+ control found")
    try:
        inc.click()
        ctx.settle(400)
    except Exception as exc:
        return bad("E3 increase", f"increase control not clickable: {exc}")
    after = _find(ctx).get("cartText")
    if after != before:
        return ok("E3 increase", "cart changed after increasing quantity", desc)
    return bad("E3 increase", "nothing changed after clicking increase", desc)


def e4_decrease(ctx: Ctx):
    added = _click_add(ctx, 2)
    if not added:
        return missing("E4 decrease", "could not add products to the cart")
    before = _find(ctx).get("cartText")
    if before is None:
        return missing("E4 decrease", "no cart region located")
    dec, desc = find_clickable(ctx, DEC_LABELS)
    if dec is None:
        return missing("E4 decrease", "no decrease/- control found")
    try:
        dec.click()
        ctx.settle(400)
    except Exception as exc:
        return bad("E4 decrease", f"decrease control not clickable: {exc}")
    after = _find(ctx).get("cartText")
    if after != before:
        return ok("E4 decrease", "cart changed after decreasing quantity", desc)
    return bad("E4 decrease", "nothing changed after clicking decrease", desc)


def e5_remove(ctx: Ctx):
    added = _click_add(ctx, 1)
    if not added:
        return missing("E5 remove", "could not add a product to the cart")
    before = _find(ctx).get("cartText")
    if before is None:
        return missing("E5 remove", "no cart region located")
    rem, desc = find_clickable(ctx, REMOVE_LABELS)
    if rem is None:
        return missing("E5 remove", "no remove/delete control found in the cart")
    try:
        rem.click()
        ctx.settle(450)
    except Exception as exc:
        return bad("E5 remove", f"remove control not clickable: {exc}")
    after = _find(ctx).get("cartText")
    if re.search(r"(empty|no items|0 items)", after or "", re.IGNORECASE):
        return ok("E5 remove", "cart reported empty after remove", desc)
    if after is not None and len(after) < len(before):
        return ok("E5 remove", "cart shrank after remove", desc)
    return bad("E5 remove", "cart did not change after clicking remove", desc)


def e6_total(ctx: Ctx):
    data = _find(ctx)
    products = data.get("products") or []
    if len(products) < 2:
        return missing("E6 total", "fewer than 2 priced products to total up")
    buttons = _add_buttons(ctx)
    if not buttons:
        return missing("E6 total", "no add-to-cart control found")
    picked = products[:3]
    added = 0
    for b in buttons[:len(picked)]:
        try:
            b.click()
            added += 1
            ctx.settle(200)
        except Exception:
            pass
    if not added:
        return missing("E6 total", "could not add any product")
    expected = 0.0
    for p in picked[:added]:
        v = _to_float(p.get("price", ""))
        if v is None:
            return missing("E6 total", f"could not parse a product price from {p.get('text')!r}")
        expected += v
    expected = round(expected, 2)
    total_text = _find(ctx).get("totalText")
    if not total_text:
        return bad("E6 total", "no element showing a total/subtotal with a price was found")
    m = PRICE_RE.search(total_text)
    shown = _to_float(m.group(0)) if m else None
    if shown is None:
        return bad("E6 total", f"could not parse a total from {total_text!r}")
    if abs(shown - expected) <= 0.01:
        return ok("E6 total", f"total {shown} equals the sum of displayed prices ({expected})",
                  f"total element: {total_text!r}")
    return bad("E6 total",
               f"total shown {shown} != expected {expected} from the displayed prices",
               f"total element: {total_text!r}")


REQUIRED = [e1_grid, e2_add, e3_increase, e4_decrease, e5_remove, e6_total]
INFORMATIONAL = []
