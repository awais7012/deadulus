"""Genre-specific smoke checks for the four Daedalus 2.0 dev tasks — **v1**, a new module.

Why a new module rather than a change to `smoke_v2` / `smoke_crud`: those two are the checkers that
produced every number in Stages 15-17. They are frozen. This module adds the checks the new genres
need, nothing else:

  booking    BK1 add · BK2 validation blocks an empty name · BK3 cancel · BK4 search
  dashboard  DB1 sort changes the order · DB2 filter changes the row count · DB3 chart renders ·
             DB4 the four stat labels render
  blog       BL1 category filter · BL2 index -> detail -> back · BL3 empty state · BL4 post count
  quiz       QZ1 score increments by exactly one · QZ2 no double counting · QZ3 advances ·
             QZ4 restart resets to question 1, score 0

Contract inherited from `smoke_crud`: every check is PASS, FAIL or NOT_FOUND; NOT_FOUND means "the
element this check needs is not on the page", is never a pass, and is excluded from the applicable
count. Detection is generic (text, roles, element relationships), never class names, because four
different implementations have to pass the same checks.

Validated on hand-written correct and deliberately broken fixtures before any model run
(`evaluation_agent/validate_genre_fixtures.py`).
"""
from __future__ import annotations

import re

PASS, FAIL, NF = "PASS", "FAIL", "NOT_FOUND"

BOOKING = ["BK1", "BK2", "BK3", "BK4"]
DASHBOARD = ["DB1", "DB2", "DB3", "DB4"]
BLOG = ["BL1", "BL2", "BL3", "BL4"]
QUIZ = ["QZ1", "QZ2", "QZ3", "QZ4"]
CHECKS = BOOKING + DASHBOARD + BLOG + QUIZ
VERSION = "v1.3"

GENRE_BY_TASK = {
    "dev-booking-1": "booking",
    "dev-dashboard-1": "dashboard",
    "dev-blog-1": "blog",
    "dev-quiz-1": "quiz",
}


_BOOKING_EVIDENCE = r"bookings?\s*[:\-]?\s*\d+"
_BLOG_EVIDENCE = r"posts?\s*[:\-]?\s*\d+"
_QUIZ_EVIDENCE = r"question\s*\d+\s*(?:of|/)\s*\d+"
_DASH_LABELS = ("revenue", "orders", "customers", "refund")


def genre_present(genre: str | None, text: str, page=None) -> bool:
    """Does this page actually contain the genre the checks belong to?

    The preconditions are the artefacts each task prompt requires, so they are fair: a booking page
    must show a booking count, a blog index must show a post count, a quiz must show "Question N of M",
    and a dashboard must show at least two of its four stat labels (or a chart container).
    """
    t = (text or "")
    if genre == "booking":
        return re.search(_BOOKING_EVIDENCE, t, re.IGNORECASE) is not None
    if genre == "blog":
        return re.search(_BLOG_EVIDENCE, t, re.IGNORECASE) is not None
    if genre == "quiz":
        return re.search(_QUIZ_EVIDENCE, t, re.IGNORECASE) is not None
    if genre == "dashboard":
        hits = sum(1 for w in _DASH_LABELS if w in t.lower())
        if hits >= 2:
            return True
        if page is not None:
            try:
                if page.evaluate("() => document.querySelectorAll('svg').length > 0"):
                    return True
            except Exception:
                pass
        return False
    return False


def genre_for(task_id: str | None, check_ids) -> str | None:
    if task_id in GENRE_BY_TASK:
        return GENRE_BY_TASK[task_id]
    ids = set(check_ids or [])
    if ids & set(BOOKING):
        return "booking"
    if ids & set(DASHBOARD):
        return "dashboard"
    if ids & set(BLOG):
        return "blog"
    if ids & set(QUIZ):
        return "quiz"
    return None


# --------------------------------------------------------------------------- #
# page helpers
# --------------------------------------------------------------------------- #
_TEXT = "() => document.body ? document.body.innerText : ''"


def _text(page) -> str:
    return page.evaluate(_TEXT) or ""


def _num_after(page, pattern: str) -> int | None:
    m = re.search(pattern, _text(page), re.IGNORECASE)
    return int(m.group(1)) if m else None


def _click_text(page, pattern: str, *, nth: int = 0, timeout: int = 3000) -> bool:
    """Click the nth control whose accessible text matches `pattern`."""
    loc = page.locator("button, [role=button], a[href], input[type=button], input[type=submit]")
    try:
        count = loc.count()
    except Exception:
        return False
    hits = []
    for i in range(min(count, 60)):
        el = loc.nth(i)
        try:
            if el.is_disabled():
                continue
        except Exception:
            pass
        try:
            label = (el.inner_text(timeout=200) or "").strip()
        except Exception:
            label = ""
        if not label:
            try:
                label = (el.get_attribute("aria-label") or "").strip()
            except Exception:
                label = ""
        if label and re.search(pattern, label, re.IGNORECASE):
            hits.append(el)
    if len(hits) <= nth:
        return False
    try:
        hits[nth].click(timeout=min(timeout, 2000))
    except Exception:
        try:
            hits[nth].evaluate("e => e.click()")
        except Exception:
            return False
    page.wait_for_timeout(300)
    return True


_ROW_JS = """({kind}) => {
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const DEL = /cancel|remove|delete|unenroll|drop/i;
  const ctrls = [...document.querySelectorAll('button,[role=button],a[href]')]
    .filter(b => DEL.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
  const rowOf = (el) => {
    let cur = el;
    while (cur && cur.parentElement) {
      const hits = [...cur.querySelectorAll('button,[role=button],a[href]')].filter(b =>
        DEL.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
      if (hits.length === 1) return cur;
      cur = cur.parentElement;
    }
    return null;
  };
  const rows = [];
  for (const c of ctrls) {
    const r = rowOf(c);
    if (r && !rows.includes(r)) rows.push(r);
  }
  rows.forEach((r, i) => r.setAttribute('data-genre-row', String(i)));
  return rows.map(r => clean(r.innerText).slice(0, 180));
}"""


def _rows(page) -> list[str]:
    try:
        return page.evaluate(_ROW_JS, {"kind": "row"}) or []
    except Exception:
        return []


def _first_text_input(page) -> bool:
    js = """() => {
      const els = [...document.querySelectorAll('input[type=text], input:not([type]), textarea, input[type=date]')];
      const el = els.find(e => !/search|find|filter|query/i.test(
        (e.getAttribute('placeholder')||'') + ' ' + (e.getAttribute('aria-label')||'') + ' ' + (e.id||'')));
      if (!el) return false;
      el.setAttribute('data-genre-input', '1');
      return true;
    }"""
    return bool(page.evaluate(js))


def _search_input(page) -> bool:
    js = """() => {
      const els = [...document.querySelectorAll('input[type=search], input[type=text], input:not([type])')];
      const el = els.find(e => /search|find|filter|query/i.test(
        (e.getAttribute('placeholder')||'') + ' ' + (e.getAttribute('aria-label')||'') + ' ' + (e.id||'')))
        || els.find(e => e.type === 'search');
      if (!el) return false;
      el.setAttribute('data-genre-search', '1');
      return true;
    }"""
    return bool(page.evaluate(js))


def _fill(page, attr: str, value: str) -> bool:
    loc = page.locator(f"[{attr}='1']").first
    try:
        loc.fill(value, timeout=3000)
        page.wait_for_timeout(250)
        return True
    except Exception:
        try:
            loc.evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }", value)
            page.wait_for_timeout(250)
            return True
        except Exception:
            return False


def _select_all(page) -> int:
    """Set EVERY <select> to a real option.

    A form with two selects (time and service) refuses while either is on its placeholder; filling only
    the first made a correct app look broken in the pilot. Returns how many selects were set.
    """
    # Playwright's select_option dispatches the events React actually listens to; assigning
    # selectedIndex in raw JS leaves a controlled component's state on the placeholder (measured).
    n = 0
    loc = page.locator("select")
    for i in range(loc.count()):
        sel = loc.nth(i)
        try:
            if sel.locator("option").count() > 1:
                sel.select_option(index=1, timeout=1500)
                n += 1
        except Exception:
            continue
    page.wait_for_timeout(200)
    return n


def _fill_date(page) -> bool:
    """Fill an empty date input with a valid date, as a user must before submitting."""
    loc = page.locator("input[type=date]")
    try:
        if loc.count() == 0:
            return False
        if not loc.first.input_value():
            loc.first.fill("2026-12-05", timeout=1500)     # React-safe: native setter + events
        return True
    except Exception:
        return False


# --------------------------------------------------------------------------- #
# booking
# --------------------------------------------------------------------------- #
def _booking(page, applicable, results, details):
    count_re = r"bookings?\s*[:\-]?\s*(\d+)"

    if "BK1" in applicable:
        before_rows, before_n = len(_rows(page)), _num_after(page, count_re)
        if not _first_text_input(page):
            results["BK1"], details["BK1"] = NF, "no name input found"
        else:
            _fill(page, "data-genre-input", "Ada Lovelace")
            _fill_date(page)
            _select_all(page)
            ok = _click_text(page, r"^\s*(book|add|reserve|confirm)\b")
            after_rows = len(_rows(page))
            after_n = _num_after(page, count_re)
            appeared = "ada" in _text(page).lower()
            grew = after_rows > before_rows or (before_n is not None and after_n is not None
                                                and after_n == before_n + 1)
            results["BK1"] = PASS if (ok and appeared and grew) else FAIL
            details["BK1"] = {"rows": [before_rows, after_rows], "count": [before_n, after_n],
                              "appeared": appeared}

    if "BK2" in applicable:
        # an empty name must be refused: no new row, and something explains why
        before = len(_rows(page))
        text_before = _text(page)
        if not _first_text_input(page):
            results["BK2"], details["BK2"] = NF, "no name input found"
        else:
            _fill(page, "data-genre-input", "")
            clicked = _click_text(page, r"^\s*(book|add|reserve|confirm)\b")
            after = len(_rows(page))
            text_after = _text(page)
            new_text = text_after[len(text_before):] if text_after.startswith(text_before) else text_after
            explained = bool(re.search(r"required|enter|missing|must|please|invalid|cannot|empty",
                                       new_text, re.IGNORECASE))
            if not clicked:
                results["BK2"], details["BK2"] = NF, "no submit control found"
            else:
                results["BK2"] = PASS if (after == before and explained) else FAIL
                details["BK2"] = {"rows": [before, after], "message": explained}

    if "BK3" in applicable:
        rows = _rows(page)
        if not rows:
            results["BK3"], details["BK3"] = NF, "no cancellable row on the page"
        else:
            before, before_n = len(rows), _num_after(page, count_re)
            target = rows[0][:40].lower().split()
            ok = _click_text(page, r"cancel|remove|delete|drop")
            after, after_n = len(_rows(page)), _num_after(page, count_re)
            gone = after == before - 1
            if gone and before_n is not None and after_n is not None:
                gone = after_n == before_n - 1
            results["BK3"] = PASS if ok and gone else FAIL
            details["BK3"] = {"rows": [before, after], "count": [before_n, after_n], "target": target[:3]}

    if "BK4" in applicable:
        rows = _rows(page)
        if len(rows) < 2:
            results["BK4"], details["BK4"] = NF, "fewer than two rows to search"
        elif not _search_input(page):
            inputs = page.locator("input[type=text], input[type=search], input:not([type])").count()
            results["BK4"] = FAIL if inputs == 0 else NF
            details["BK4"] = {"textarea_or_input_count": inputs,
                              "reason": "no search box" if inputs == 0
                                        else "an unlabelled text input exists but nothing identifies it as search"}
        else:
            before = len(rows)
            fragment = rows[0].split()[1] if len(rows[0].split()) > 1 else rows[0][:4]
            _fill(page, "data-genre-search", fragment)
            narrowed = len(_rows(page))
            _fill(page, "data-genre-search", "")
            restored = len(_rows(page))
            results["BK4"] = PASS if (narrowed < before and restored == before) else FAIL
            details["BK4"] = {"query": fragment, "rows": [before, narrowed, restored]}


# --------------------------------------------------------------------------- #
# dashboard
# --------------------------------------------------------------------------- #
_TABLE_JS = """() => {
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  document.querySelectorAll('[data-genre-th]').forEach(e => e.removeAttribute('data-genre-th'));

  const readRows = (rowEls) => rowEls
    .map(r => [...r.children].map(c => clean(c.innerText).slice(0, 40)))
    .filter(cells => cells.length >= 2);

  document.querySelectorAll('[data-genre-table]').forEach(e => e.removeAttribute('data-genre-table'));
  const t = document.querySelector('table');
  if (t) {
    t.setAttribute('data-genre-table', '1');
    const ths = [...t.querySelectorAll('thead th, tr:first-child th')];
    const body = [...t.querySelectorAll('tbody tr')].filter(tr => tr.querySelectorAll('td').length);
    ths.forEach((th, i) => th.setAttribute('data-genre-th', String(i)));
    return {
      kind: 'table',
      headers: ths.map(th => clean(th.innerText)),
      rows: readRows(body),
      sortables: ths.map((th, i) => ({ i, label: clean(th.innerText), clickable: true })),
    };
  }

  // A grid of divs: the largest group of sibling elements that each hold >= 2 cells. The header row
  // may live in the SAME container (first child) or in the container immediately BEFORE it — both are
  // common (measured: the div-style dashboard fixture separates .thead from .tbody).
  const rowsOf = (el) => [...el.children].filter(k => k.children.length >= 2);
  const claimsTable = (el) => /table|grid|rows|datagrid/i.test(
    (el.className || '') + ' ' + (el.id || '') + ' ' + (el.getAttribute('role') || ''));

  let best = null;
  for (const el of document.querySelectorAll('div, section, ul, ol, [role=table], [role=grid]')) {
    const rows = rowsOf(el);
    if (rows.length < 2 || rows.length !== el.children.length) continue;
    const prev = el.previousElementSibling;
    const prevIsHeader = !!(prev && prev.children.length >= 2 &&
                            prev.children.length === rows[0].children.length);
    // A row of cards is not a table: demand a matching header container or an explicit table hint.
    if (!prevIsHeader && !claimsTable(el)) continue;
    if (!best || rows.length > best.rows.length) best = { el, rows, prevIsHeader, prev };
  }
  if (!best) return null;

  const headRow = best.prevIsHeader ? best.prev : best.rows[0];
  const bodyRows = best.prevIsHeader ? best.rows : best.rows.slice(1);
  if (bodyRows.length < 2) return null;

  best.el.setAttribute('data-genre-table', '1');
  const ths = [...headRow.children];
  ths.forEach((th, i) => th.setAttribute('data-genre-th', String(i)));
  return {
    kind: 'grid',
    headers: ths.map(th => clean(th.innerText)),
    rows: readRows(bodyRows),
    sortables: ths.map((th, i) => ({
      i, label: clean(th.innerText),
      clickable: !!th.querySelector('button,a,[role=button]') ||
                 ['pointer'].includes(getComputedStyle(th).cursor) || th.hasAttribute('onclick'),
    })),
  };
}"""


def _dashboard(page, applicable, results, details):
    table = page.evaluate(_TABLE_JS)

    if "DB1" in applicable:
        if not table:
            results["DB1"], details["DB1"] = FAIL, "no table or row grid on the page (the task requires one)"
        elif len(table["rows"]) < 2:
            results["DB1"], details["DB1"] = NF, "table has fewer than two rows to sort"
        else:
            order_before = [r[0] for r in table["rows"]]
            header = None
            for h in table["sortables"]:
                if h["label"]:
                    header = h
                    break
            if header is None:
                results["DB1"], details["DB1"] = NF, "no column header to sort by"
            else:
                clicked = _click_text(page, re.escape(header["label"])) or _click_header(page, header["i"])
                after1 = page.evaluate(_TABLE_JS)
                clicked2 = _click_header(page, header["i"])
                after2 = page.evaluate(_TABLE_JS)
                order1 = [r[0] for r in (after1 or {}).get("rows", [])]
                order2 = [r[0] for r in (after2 or {}).get("rows", [])]
                changed = clicked and order1 and order1 != order_before
                # a second click either reverses the first order or restores the original one
                reversed_back = bool(clicked2 and order2 and order2 != order1
                                     and (order2 == list(reversed(order1)) or order2 == order_before))
                results["DB1"] = PASS if (changed and reversed_back) else FAIL
                details["DB1"] = {"header": header["label"], "before": order_before[:4],
                                  "after1": order1[:4], "after2": order2[:4],
                                  "changed": bool(changed), "reversed": reversed_back}

    if "DB2" in applicable:
        if not table:
            results["DB2"], details["DB2"] = FAIL, "no table or row grid on the page (the task requires one)"
        elif len(table["rows"]) < 2:
            results["DB2"], details["DB2"] = NF, "table has fewer than two rows to filter"
        elif not _search_input(page):
            results["DB2"], details["DB2"] = FAIL, "no search box for the table"
        else:
            before = _count_rows(page) if _count_rows(page) is not None else len(table["rows"])
            fragment = table["rows"][0][0].split()[0] if table["rows"][0][0] else ""
            _fill(page, "data-genre-search", fragment)
            n_narrowed = _count_rows(page)
            _fill(page, "data-genre-search", "")
            n_restored = _count_rows(page)
            if not fragment:
                results["DB2"], details["DB2"] = NF, "first row has no text to search for"
            else:
                results["DB2"] = PASS if (n_narrowed is not None and n_narrowed < before
                                          and n_restored == before) else FAIL
                details["DB2"] = {"query": fragment, "rows": [before, n_narrowed, n_restored]}

    if "DB3" in applicable:
        js = """() => {
          const inChart = (el) => {
            let p = el.parentElement;
            while (p) {
              const hint = ((p.className || '') + ' ' + (p.getAttribute('aria-label') || '') + ' ' +
                            (p.getAttribute('data-chart') !== null ? 'chart' : '')).toLowerCase();
              if (/chart|graph|bars|plot|series/.test(hint)) return true;
              p = p.parentElement;
            }
            return false;
          };
          const bars = [...document.querySelectorAll('svg rect, svg path, svg line, div, span, li')]
            .filter(e => {
              const r = e.getBoundingClientRect();
              if (!(r.width > 1 && r.height > 2)) return false;
              return inChart(e);
            });
          const svgs = document.querySelectorAll('svg').length;
          return { bars: bars.length, svgs };
        }"""
        got = page.evaluate(js)
        ok = got["bars"] >= 3 or (got["svgs"] >= 1 and got["bars"] >= 1)
        results["DB3"] = PASS if ok else FAIL
        details["DB3"] = got

    if "DB4" in applicable:
        text = _text(page)
        labels = [w for w in ("Revenue", "Orders", "Customers", "Refund") if re.search(w, text, re.IGNORECASE)]
        results["DB4"] = PASS if len(labels) >= 4 else FAIL
        details["DB4"] = {"labels": labels}


_COUNT_ROWS_JS = """() => {
  const el = document.querySelector('[data-genre-table]');
  if (!el) return null;
  if (el.tagName === 'TABLE') return el.querySelectorAll('tbody tr').length;
  return [...el.children].filter(k => k.children.length >= 2).length;
}"""


def _count_rows(page) -> int | None:
    """Rows in the detected table, counted from the tagged container.

    Re-running the detector after a filter is wrong: a filtered table can have ONE row, and the
    detector needs two to be sure it is looking at a table (measured: DB2 read `null` after its own
    search narrowed the list).
    """
    try:
        n = page.evaluate(_COUNT_ROWS_JS)
        return None if n is None else int(n)
    except Exception:
        return None


def _click_header(page, index: int) -> bool:
    loc = page.locator(f"[data-genre-th='{index}']").first
    try:
        inner = loc.locator("button, a").first
        if inner.count():
            inner.click(timeout=2000)
        else:
            loc.click(timeout=2000)
        page.wait_for_timeout(300)
        return True
    except Exception:
        return False


# --------------------------------------------------------------------------- #
# blog
# --------------------------------------------------------------------------- #
_CARDS_JS = """() => {
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const visible = (el) => {
    if (!el || el.hidden) return false;
    const r = el.getBoundingClientRect();
    return r.width > 10 && r.height > 10 && getComputedStyle(el).visibility !== 'hidden';
  };
  const heads = [...document.querySelectorAll('h2, h3, h4, article, [data-post]')];
  const cards = [];
  for (const h of heads) {
    const box = h.closest('article, [data-post], li, div');
    if (box && !cards.includes(box) && clean(box.innerText).length > 20 && visible(box)) cards.push(box);
  }
  return cards.length;
}"""


def _cards(page) -> int:
    try:
        return int(page.evaluate(_CARDS_JS) or 0)
    except Exception:
        return 0


def _blog(page, applicable, results, details):
    count_re = r"posts?\s*[:\-]?\s*(\d+)"

    if "BL4" in applicable:
        n_cards, asserted = _cards(page), _num_after(page, count_re)
        if asserted is None:
            results["BL4"], details["BL4"] = FAIL, "no 'Posts: N' header (the task requires one)"
        else:
            results["BL4"] = PASS if n_cards >= asserted else FAIL
            details["BL4"] = {"cards": n_cards, "asserted": asserted}

    if "BL1" in applicable:
        before = _cards(page)
        label = None
        for candidate in ("Design", "Engineering", "Research"):
            if re.search(candidate, _text(page), re.IGNORECASE):
                label = candidate
                break
        if before < 2:
            results["BL1"], details["BL1"] = NF, "fewer than two cards to filter"
        elif label is None:
            results["BL1"], details["BL1"] = FAIL, "no category labels at all"
        else:
            clicked = _click_text(page, rf"^\s*{label}\s*$")
            narrowed = _cards(page)
            if not clicked:
                # the labels are there but nothing is clickable: an inert filter is a failure.
                # Record it and CONTINUE — returning here skipped BL2 and BL3 (measured).
                results["BL1"] = FAIL
                details["BL1"] = {"category": label, "clickable_control_found": False,
                                  "cards": [before, narrowed]}
            restored_ok = _click_text(page, r"^\s*(all|everything)\s*$")
            restored = _cards(page)
            if "BL1" not in results:
                results["BL1"] = PASS if (clicked and narrowed < before and restored_ok
                                          and restored == before) else FAIL
                details["BL1"] = {"category": label, "cards": [before, narrowed, restored]}

    if "BL2" in applicable:
        before = _cards(page)
        if before == 0:
            results["BL2"], details["BL2"] = NF, "no post cards"
        else:
            opened = _click_first_card(page)
            back_visible = bool(re.search(r"\b(back|return|all posts|index)\b", _text(page), re.IGNORECASE))
            back = _click_text(page, r"\b(back|return|all posts)\b") if back_visible else False
            after = _cards(page)
            results["BL2"] = PASS if (opened and back_visible and back and after == before) else FAIL
            details["BL2"] = {"cards": [before, after], "back_visible": back_visible, "opened": opened}

    if "BL3" in applicable:
        if _cards(page) == 0:
            results["BL3"], details["BL3"] = NF, "no cards, so nothing can be filtered to empty"
        elif not _search_input(page):
            results["BL3"], details["BL3"] = FAIL, "no search box (the task requires one)"
        else:
            _fill(page, "data-genre-search", "zzzqqq not a real post")
            text = _text(page)
            empty = bool(re.search(r"no posts?|nothing|no results|no matches", text, re.IGNORECASE))
            _fill(page, "data-genre-search", "")
            results["BL3"] = PASS if empty else FAIL
            details["BL3"] = {"empty_message": empty}


def _click_first_card(page) -> bool:
    js = """() => {
      const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
      const heads = [...document.querySelectorAll('h2, h3, h4')].filter(h => clean(h.innerText).length > 4);
      for (const h of heads) {
        const box = h.closest('article, [data-post], li, div');
        if (!box) continue;
        const clickable = box.querySelector('a[href], button, [role=button]') || box;
        clickable.click();
        return true;
      }
      return false;
    }"""
    try:
        ok = bool(page.evaluate(js))
        page.wait_for_timeout(400)
        return ok
    except Exception:
        return False


# --------------------------------------------------------------------------- #
# quiz
# --------------------------------------------------------------------------- #
_Q_RE = r"question\s*(\d+)\s*(?:of|/)\s*(\d+)"
_S_RE = r"score\s*[:\-]?\s*(\d+)"


def _q_of(page):
    t = _text(page)
    m = re.search(_Q_RE, t, re.IGNORECASE)
    if not m:
        return None
    return int(m.group(1)), int(m.group(2))


def _score(page):
    return _num_after(page, _S_RE)


def _answer_buttons(page) -> int:
    js = """() => {
      const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
      const btns = [...document.querySelectorAll('button, [role=button]')];
      const picks = btns.filter(b => /^\\s*(A|B|C|D)\\b[\\s:.)-]/i.test(clean(b.innerText)));
      picks.forEach((b, i) => b.setAttribute('data-genre-answer', String(i)));
      return picks.length;
    }"""
    try:
        return int(page.evaluate(js) or 0)
    except Exception:
        return 0


def _click_answer(page, index: int) -> bool:
    loc = page.locator(f"[data-genre-answer='{index}']").first
    try:
        if loc.is_disabled():
            return False          # already answered: not a failure, just nothing to click
    except Exception:
        pass
    try:
        loc.click(timeout=1500)
    except Exception:
        try:
            loc.evaluate("e => e.click()")
        except Exception:
            return False
    page.wait_for_timeout(300)
    return True


def _quiz(page, applicable, results, details):
    # Which answer actually raised the score, so QZ2 re-clicks THAT one. Pressing a different answer
    # twice proves nothing: the flaw "answering the same question again counts again" only shows on the
    # answer the user already gave (found by validating against a React fixture, v1.1).
    scoring_index: int | None = None
    if _q_of(page) is None:
        for cid in [c for c in ("QZ1", "QZ2", "QZ3", "QZ4") if c in applicable]:
            results[cid], details[cid] = NF, "no 'Question N of M' header"
        return

    if "QZ1" in applicable:
        start = _score(page)
        n = _answer_buttons(page)
        if start is None or n == 0:
            results["QZ1"], details["QZ1"] = FAIL, "no score or no A-D answer buttons"
        else:
            clicked = 0
            for i in range(n):
                before = _score(page)
                if _click_answer(page, i):
                    clicked += 1
                    after_one = _score(page)
                    if (scoring_index is None and before is not None and after_one is not None
                            and after_one > before):
                        scoring_index = i
            end = _score(page)
            gained = (end - start) if (end is not None and start is not None) else None
            results["QZ1"] = PASS if (clicked and gained == 1) else FAIL
            details["QZ1"] = {"score": [start, end], "buttons": n, "gained": gained,
                              "scoring_button": scoring_index}

    if "QZ2" in applicable:
        before = _score(page)
        n = _answer_buttons(page)
        if before is None or n == 0:
            results["QZ2"], details["QZ2"] = FAIL, "no score or no answer buttons"
        else:
            enabled = []
            for i in range(n):
                try:
                    if not page.locator(f"[data-genre-answer='{i}']").first.is_disabled():
                        enabled.append(i)
                except Exception:
                    continue
            target = scoring_index if scoring_index is not None else (enabled[-1] if enabled else None)
            if target is None or target not in enabled:
                # the control that scored is disabled (or there is nothing left to click): the UI
                # prevents double counting, which is the behaviour the check asks for
                results["QZ2"] = PASS
                details["QZ2"] = {"score": [before, before], "target": target,
                                  "prevented_by_disabled_controls": True}
            else:
                again = _click_answer(page, target)
                after = _score(page)
                results["QZ2"] = PASS if (again and after == before) else FAIL
                details["QZ2"] = {"score": [before, after], "target": target,
                                  "scoring_button": scoring_index}

    if "QZ3" in applicable:
        q = _q_of(page)
        if q is None:
            results["QZ3"], details["QZ3"] = NF, "no question header"
        else:
            before_no, total = q
            advanced = _click_text(page, r"^\s*(next|continue|next question)\b")
            after_q = _q_of(page)
            results["QZ3"] = PASS if (advanced and after_q and after_q[0] == before_no + 1) else FAIL
            details["QZ3"] = {"question": [q, after_q]}

    if "QZ4" in applicable:
        total = (_q_of(page) or (1, 1))[1]
        guard = 0
        while guard < total + 4:
            q = _q_of(page)
            if q is None:
                break                       # result panel reached
            n = _answer_buttons(page)
            for i in range(n):
                _click_answer(page, i)
            if not _click_text(page, r"^\s*(next|continue|finish|see result|results)\b"):
                break
            guard += 1
        restarted = _click_text(page, r"^\s*(restart|start again|play again|try again)\b")
        q_after, score_after = _q_of(page), _score(page)
        results["QZ4"] = PASS if (restarted and q_after and q_after[0] == 1
                                  and score_after == 0) else FAIL
        details["QZ4"] = {"question": q_after, "score": score_after, "steps": guard}


# --------------------------------------------------------------------------- #
# runner
# --------------------------------------------------------------------------- #
def run_smoke(dist_dir, *, check_ids=None, timeout_ms: int = 9000, task_id: str | None = None,
              site_type: str = "other") -> dict:
    """Run the genre checks for one built app. Returns the same shape as smoke_v2."""
    from playwright.sync_api import sync_playwright
    from pathlib import Path as _Path

    dist_dir = _Path(dist_dir)
    ids = list(check_ids) if check_ids is not None else []
    genre = genre_for(task_id, ids)
    applicable = [c for c in ids if c in CHECKS]
    results: dict[str, str] = {}
    details: dict = {}

    if genre is None or not applicable:
        return {"site_type": site_type, "checks": {}, "applicable": 0, "score": 0,
                "not_found": 0, "details": {}}

    # The serve helper, imported the same two ways the rest of the project imports it: as part of the
    # package (the harness path) or as a bare module (the fixture validators' path). Missing this made
    # the pilot's smoke measurement raise inside the run, where it was swallowed (found by the pilot).
    try:
        from evaluation_agent import smoke_v2
    except ImportError:
        import smoke_v2

    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            with smoke_v2.serve(dist_dir) as url:
                ctx = browser.new_context(viewport={"width": 1280, "height": 900})
                page = ctx.new_page()
                page.set_default_timeout(timeout_ms)
                page.goto(url, wait_until="load")
                smoke_v2.settle(page, timeout_ms)      # amendment 16: the same settle as the S-checks
                if not genre_present(genre, _text(page), page):
                    for cid in applicable:
                        results[cid] = NF
                        details[cid] = {"reason": f"no {genre} content on this page"}
                    applicable = []
                    ctx.close()
                    browser.close()
                    return {"site_type": site_type, "genre": genre,
                            "checks": {}, "applicable": 0, "score": 0, "not_found": len(ids),
                            "raw": {c: NF for c in ids if c in CHECKS},
                            "details": {c: {"reason": f"no {genre} content on this page"}
                                        for c in ids if c in CHECKS}}
                if genre == "booking":
                    _booking(page, applicable, results, details)
                elif genre == "dashboard":
                    _dashboard(page, applicable, results, details)
                elif genre == "blog":
                    _blog(page, applicable, results, details)
                else:
                    _quiz(page, applicable, results, details)
                ctx.close()
        finally:
            browser.close()

    raw = {c: results.get(c, NF) for c in ids if c in CHECKS}
    applicable = [c for c in applicable if results.get(c) != NF]
    score = sum(1 for c in applicable if results.get(c) == PASS)
    return {
        "site_type": site_type,
        "genre": genre,
        "checks": {c: results.get(c, NF) for c in applicable},
        "applicable": len(applicable),
        "score": score,
        "not_found": len(raw) - len(applicable),
        "raw": raw,          # every requested id, before NOT_FOUND is removed from the denominator
        "details": details,
    }
