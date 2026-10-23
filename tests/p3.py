"""Feature checks for P3 (React e-commerce storefront).

Written from the prompt text ONLY, before any P3 model output existed.

Tolerant by design. Product entries and the cart region are found in the DOM by
a single rule: an element that shows BOTH a price-like token and some other text,
and that has no descendant satisfying the same rule. That keeps nested containers
(the grid, the page) from being double-counted as extra "products".

The running total is verified against the prices ACTUALLY DISPLAYED on the page,
never against an assumed price list.

Where the needed UI cannot be located at all the check returns INCONCLUSIVE
rather than guessing.
"""

import re

from harness import (Ctx, FAIL, INCONCLUSIVE, PASS, bad, find_clickable,
                     inconclusive, ok, settle)

PRICE_JS = r"(?:[$€£]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\b\d[\d,]*\.\d{2}\b)"
PRICE_RE = re.compile(PRICE_JS)

ADD_LABELS = (r"add to cart", r"add to bag", r"add", r"buy", r"\+")
INC_LABELS = (r"increase", r"^\+$", r"\u2795", r"plus", r"add one")
DEC_LABELS = (r"decrease", r"reduce", r"^\u2212$", r"^-$", r"\u2796", r"minus", r"remove one")
REMOVE_LABELS = (r"remove", r"delete", r"trash", r"discard", r"\u00d7", r"\u2715", r"\u2717")
TOTAL_LABELS = (r"total", r"subtotal")

_QUALIFY_JS = """
(t) => {
  const PRICE = /%s/;
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const qualifies = el => {
    if (el.offsetParent === null) return false;
    const t = clean(el.innerText);
    if (!t || t.length > 400) return false;
    if (/total|subtotal|checkout/i.test(t)) return false;
    const m = t.match(PRICE);
    if (!m) return false;
    const rest = (t.slice(0, m.index) + t.slice(m.index + m[0].length))
                   .replace(/[-|·:;$€£\\s]/g, '');
    return rest.length >= 2;
  };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!qualifies(el)) continue;
    let hasChild = false;
    for (const c of el.querySelectorAll('*')) { if (qualifies(c)) { hasChild = true; break; } }
    if (hasChild) continue;
    const txt = clean(el.innerText);
    const prices = txt.match(new RegExp(PRICE.source, 'g')) || [];
    out.push({text: txt, prices: prices});
  }
  return out;
}
""" % PRICE_JS

_CART_JS = """
() => {
  const PRICE = /%s/;
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const BUTTONISH = /add to cart|add to bag|add to basket/i;
  let best = null;
  for (const el of document.querySelectorAll('body *')) {
    if (el.offsetParent === null) continue;
    const t = clean(el.innerText);
    if (!t || !/cart/i.test(t) || !PRICE.test(t)) continue;
    // "Add to Cart" on a product card must not make the card look like a cart.
    if (BUTTONISH.test(t)) continue;
    if (best === null || t.length < best.length) best = t;
  }
  return best;
}
""" % PRICE_JS

_MARK_BUTTONS_JS = """
(labels) => {
  const res = [];
  const seen = new Set();
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const nodes = document.querySelectorAll('button, [role=button], input[type=submit], a[href], [onclick]');
  let i = 0;
  for (const el of nodes) {
    if (el.offsetParent === null) continue;
    const label = clean(el.innerText) + ' ' + clean(el.getAttribute('value')) + ' ' +
                  clean(el.getAttribute('aria-label'));
    let hit = false;
    for (const p of labels) { if (new RegExp(p, 'i').test(label)) { hit = true; break; } }
    if (!hit) continue;
    const key = label + '|' + el.tagName + '|' + res.length;
    if (seen.has(key)) continue;
    seen.add(key);
    el.setAttribute('data-zzq-click', String(i));
    res.push({i: i, label: label});
    i++;
  }
  return res;
}
"""


def _to_float(token: str):
    digits = re.sub(r"[^\d.]", "", token)
    if digits.count(".") > 1:
        digits = digits.replace(".", "", digits.count(".") - 1)
    try:
        return float(digits)
    except Exception:
        return None


def _products(ctx: Ctx):
    try:
        raw = ctx.page.evaluate(_QUALIFY_JS)
    except Exception:
        return []
    out = []
    for entry in raw or []:
        txt = entry.get("text", "")
        prices = entry.get("prices") or []
        if not prices:
            continue
        value = _to_float(prices[0])
        if value is None:
            continue
        out.append((txt, value))
    return out


def _cart_text(ctx: Ctx) -> str:
    try:
        return ctx.page.evaluate(_CART_JS) or ""
    except Exception:
        return ""


def _add_buttons(ctx: Ctx):
    try:
        marked = ctx.page.evaluate(_MARK_BUTTONS_JS, list(ADD_LABELS)) or []
    except Exception:
        return []
    out = []
    for m in marked:
        el = ctx.page.locator(f'[data-zzq-click="{m["i"]}"]')
        try:
            if el.count() and el.first.is_visible():
                out.append(el.first)
        except Exception:
            continue
    return out


def _click_add(ctx: Ctx, n: int):
    buttons = _add_buttons(ctx)
    if not buttons:
        return 0, "no add-to-cart control found"
    added = 0
    for b in buttons[:n]:
        try:
            b.click()
            added += 1
            settle(ctx, 200)
        except Exception:
            continue
    return added, ""


def check_products(ctx: Ctx):
    products = _products(ctx)
    if len(products) >= 8:
        return ok(f"{len(products)} product entries with a name and price found")
    if not products:
        return bad("no product entries showing a name and a price were found")
    return bad(f"only {len(products)} product entries with a name and price (need 8)")


def check_add_to_cart(ctx: Ctx):
    if not _add_buttons(ctx):
        return inconclusive("add-to-cart", "no add-to-cart control found")
    before = _cart_text(ctx)
    added, err = _click_add(ctx, 1)
    if not added:
        return inconclusive("add-to-cart", err)
    after = _cart_text(ctx)
    if after and after != before:
        return ok("cart content changed after clicking add-to-cart")
    if after:
        return bad("cart text present but unchanged after clicking add-to-cart")
    return inconclusive("add-to-cart", "no cart region could be located to observe the change")


def check_cart_shows_item(ctx: Ctx):
    added, err = _click_add(ctx, 1)
    if not added:
        return inconclusive("cart-shows-item", err)
    cart = _cart_text(ctx)
    if not cart:
        return inconclusive("cart-shows-item", "no cart region could be located")
    products = _products(ctx)
    names = [p[0][:12].lower() for p in products]
    if any(n and n in cart.lower() for n in names):
        return ok("the added product appears inside the cart region")
    if PRICE_RE.search(cart):
        return ok("the cart region shows an item priced")
    return bad("the cart region does not show the added item")


def check_quantity_increase(ctx: Ctx):
    added, err = _click_add(ctx, 1)
    if not added:
        return inconclusive("qty-increase", err)
    before = _cart_text(ctx)
    if not before:
        return inconclusive("qty-increase", "no cart region could be located")
    inc = find_clickable(ctx, *INC_LABELS)
    if inc is None:
        return bad("no increase/+ control found")
    try:
        inc.click()
    except Exception as exc:
        return bad(f"increase control not clickable: {exc}")
    settle(ctx, 400)
    after = _cart_text(ctx)
    if after != before:
        return ok("cart content changed after increasing quantity")
    return bad("nothing changed after clicking increase")


def check_quantity_decrease(ctx: Ctx):
    added, err = _click_add(ctx, 2)
    if not added:
        return inconclusive("qty-decrease", err)
    before = _cart_text(ctx)
    if not before:
        return inconclusive("qty-decrease", "no cart region could be located")
    dec = find_clickable(ctx, *DEC_LABELS)
    if dec is None:
        return bad("no decrease/- control found")
    try:
        dec.click()
    except Exception as exc:
        return bad(f"decrease control not clickable: {exc}")
    settle(ctx, 400)
    after = _cart_text(ctx)
    if after != before:
        return ok("cart content changed after decreasing quantity")
    return bad("nothing changed after clicking decrease")


def check_remove_item(ctx: Ctx):
    added, err = _click_add(ctx, 1)
    if not added:
        return inconclusive("remove-item", err)
    before = _cart_text(ctx)
    if not before:
        return inconclusive("remove-item", "no cart region could be located")
    rem = find_clickable(ctx, *REMOVE_LABELS)
    if rem is None:
        return bad("no remove/delete control found in the cart")
    try:
        rem.click()
    except Exception as exc:
        return bad(f"remove control not clickable: {exc}")
    settle(ctx, 450)
    after = _cart_text(ctx)
    if re.search(r"(empty|no items|0 items)", after, re.IGNORECASE):
        return ok("cart reported empty after remove")
    if after and len(after) < len(before):
        return ok("cart shrank after remove (item removed)")
    return bad("cart did not change after clicking remove")


def check_total_correct(ctx: Ctx):
    products = _products(ctx)
    if len(products) < 2:
        return inconclusive("total", "fewer than 2 products with prices to total up")
    picked = products[:3]
    added, err = _click_add(ctx, len(picked))
    if added < 1:
        return inconclusive("total", err or "could not add any product")
    expected = round(sum(p[1] for p in picked[:added]), 2)
    total_text = None
    candidates = []
    loc = ctx.page.locator("body *")
    try:
        n = min(loc.count(), 4000)
    except Exception:
        n = 0
    for i in range(n):
        el = loc.nth(i)
        try:
            if not el.is_visible():
                continue
            t = " ".join((el.inner_text() or "").split())
        except Exception:
            continue
        if re.search(TOTAL_LABELS[0], t, re.IGNORECASE) and PRICE_RE.search(t) and len(t) < 120:
            candidates.append(t)
    if candidates:
        total_text = min(candidates, key=len)
    if total_text is None:
        return bad("no element showing a total/subtotal with a price was found")
    m = PRICE_RE.search(total_text)
    shown = _to_float(m.group(0)) if m else None
    if shown is None:
        return bad(f"could not parse a total from {total_text!r}")
    if abs(shown - expected) <= 0.05:
        return ok(f"total {shown} matches the sum of displayed prices ({expected})")
    return bad(f"total shown {shown} != expected {expected} from the displayed prices")


def check_multiple_products(ctx: Ctx):
    products = _products(ctx)
    if len(products) < 3:
        return inconclusive("multi-product", "fewer than 3 products to add")
    added, err = _click_add(ctx, 3)
    if added < 2:
        return inconclusive("multi-product", err or "could not add more than one product")
    cart = _cart_text(ctx)
    if not cart:
        return inconclusive("multi-product", "no cart region could be located")
    names = [p[0][:12].lower() for p in products[:3]]
    present = [n for n in names if n and n in cart.lower()]
    prices = len(PRICE_RE.findall(cart))
    if len(present) >= 2 or prices >= 2:
        return ok(f"cart holds multiple products (names matched={len(present)}, prices={prices})")
    return bad("the cart does not appear to hold more than one product")


CHECKS = [
    ("products: 8 shown with name and price", check_products),
    ("cart: add to cart works", check_add_to_cart),
    ("cart: panel shows the added item", check_cart_shows_item),
    ("cart: quantity increase", check_quantity_increase),
    ("cart: quantity decrease", check_quantity_decrease),
    ("cart: remove item", check_remove_item),
    ("cart: running total correct", check_total_correct),
    ("cart: several different products", check_multiple_products),
]
