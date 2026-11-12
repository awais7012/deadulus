"""Stage 16 — `smoke_crud` **v2**: the same C1-C5 checks, made DOM-generic.

Why v2 exists
-------------
v1 (`smoke_crud.py`) was validated on hand-written fixtures whose rows were `<li>` elements. The
Stage 16 kit renders every row and card as a plain `<div>`/`<section>`, so on a kit-built app:

  * C3 could **never** pass — `_ROW_SIG_JS` looked the row up among `li,tr,article` (0 matches);
  * C4 needed a row count that a 1-row page cannot supply (S4 deletes the samples first);
  * `lms` C3 missed the kit's "Seats left: 3" (label first) and `lms` C4 could not find a card
    heading (again `li,tr,article`).

v2 changes *how an element is located*, never *what is being asserted*:

  * a **row** is found generically: walk up from a control until the ancestor contains exactly one
    copy of that control's kind — i.e. the nearest element that IS one row. No tag names, no
    framework assumptions.
  * the **item signature** is taken at the same row index before and after the click, plus the
    control's own state (checked / aria-pressed / class).
  * `lms` seats accept both word orders ("3 seats left" and "Seats left: 3").
  * `lms` card titles come from the nearest heading inside the card that holds an Enroll control.
  * C4 **establishes** the state it needs (at least two rows with a mixed done/not-done state)
    before testing the filter; if it cannot, it reports NOT_FOUND rather than FAIL.

Semantics kept from v1, unchanged: NOT_FOUND is not a pass and is excluded from the applicable
count; the template is conservative; it is validated on fixtures BEFORE any model run and is never
changed afterwards.

v1 stays in the tree unmodified, and stays the checker recorded for Stages 15 and earlier.
"""

from __future__ import annotations

import re

PASS, FAIL, NF = "PASS", "FAIL", "NOT_FOUND"
CHECKS = ["C1", "C2", "C3", "C4", "C5"]
VERSION = "v2"

_CLEAN = "const clean=s=>(s||'').replace(/\\s+/g,' ').trim();"

# A "row" = the nearest ancestor of a control that contains exactly one control of that kind.
# Tagged rows let Playwright click a specific one.
_ROWS_JS = """({kind, attr}) => {
  """ + _CLEAN + """
  const SEL = {
    del:    'button,[role=button],a[href],input[type=button],input[type=submit],[onclick]',
    done:   'input[type=checkbox],button,[role=button]',
    enroll: 'button,[role=button],a[href],[onclick]',
    card:   'button,[role=button],a[href],[onclick],[aria-label]',
  }[kind];
  const MATCH = {
    del:    /delete|remove|trash|\\u00d7|\\u2715|reduce|decrease/i,
    done:   /done|complete|toggle|finish|\\u2713/i,
    enroll: /enroll/i,
    card:   /enroll/i,
  }[kind];
  const UNENROLL = /unenroll|cancel enrollment|withdraw/i;
  const label = (b) => clean(b.innerText || b.value) + ' ' + clean(b.getAttribute('aria-label') || '');
  const matches = (b) => {
    const t = label(b);
    if (kind === 'done') return (b.tagName === 'INPUT' && b.type === 'checkbox') || MATCH.test(t);
    if (kind === 'enroll') return MATCH.test(t) && !UNENROLL.test(t);
    return MATCH.test(t);
  };   // 'card' matches Enroll AND Unenroll, so every card is counted whatever its state
  let controls = [...document.querySelectorAll(SEL)].filter(matches);
  if (kind === 'done') {
    // a real checkbox is what marks an item done; a tab labelled exactly "Done" is a FILTER
    const boxes = controls.filter((b) => b.tagName === 'INPUT' && b.type === 'checkbox');
    if (boxes.length) {
      controls = boxes;
    } else {
      const labelled = controls.filter((b) => !/^\s*(done|completed)\s*$/i.test(label(b)));
      if (labelled.length) controls = labelled;
    }
  }
  const rowOf = (el) => {
    let cur = el;
    while (cur && cur.parentElement) {
      const hits = [...cur.querySelectorAll(SEL)].filter(matches);
      if (hits.length === 1) return cur;
      cur = cur.parentElement;
    }
    return null;
  };
  const rows = [];
  for (const c of controls) {
    const r = rowOf(c);
    if (r && !rows.includes(r)) rows.push(r);
    c.removeAttribute(attr + '-control');
  }
  rows.forEach((r, i) => r.setAttribute(attr, String(i)));
  controls.forEach((c) => c.setAttribute(attr + '-control', String(rows.indexOf(rowOf(c)))));
  if (kind === 'del') controls.forEach((c, i) => c.setAttribute('data-crudv2-del-control', String(i)));
  return rows.map((r) => ({
    cls: String(r.className || ''),
    text: clean(r.innerText).slice(0, 200),
    boxes: [...r.querySelectorAll('input[type=checkbox]')].map((i) => (i.checked ? 1 : 0)),
  }));
}"""

# the state of the control itself (checked / aria-pressed / class) — direct evidence of a toggle
_CONTROL_STATE_JS = """({attr}) => {
  const el = document.querySelector('[' + attr + '-control][data-__picked="1"]')
          || document.querySelector('[' + attr + '-control]');
  if (!el) return null;
  return {checked: el.checked === undefined ? null : !!el.checked,
          pressed: el.getAttribute('aria-pressed'),
          cls: String(el.className || '')};
}"""

_COUNTER_JS = """({re}) => {
  """ + _CLEAN + """
  const t = clean(document.body ? document.body.innerText : '');
  const m = t.match(new RegExp(re, 'i'));
  return m ? {n: parseInt(m[1], 10), snippet: m[0].slice(0, 40)} : null;
}"""

_TAG_FIRST_INPUT_JS = """() => {
  const el = document.querySelector('input[type=text], input:not([type]), textarea');
  if (!el) return false;
  el.setAttribute('data-crudv2-input', '1');
  return true;
}"""

# prefer a real search box: type=search, or an input whose placeholder/label/name says so.
# S4 clicks every button first, so a form field can precede the search box in the DOM.
_TAG_SEARCH_INPUT_JS = """() => {
  """ + _CLEAN + """
  const inputs = [...document.querySelectorAll('input[type=search], input[type=text], input:not([type]), input[type=email]')];
  const looks = (el) => /search|find|filter|query/i.test(
      clean(el.getAttribute('placeholder')) + ' ' + clean(el.getAttribute('aria-label')) + ' ' +
      clean(el.getAttribute('name')) + ' ' + clean(el.id));
  const el = inputs.find((i) => i.type === 'search') || inputs.find(looks) || inputs[0];
  if (!el) return '';
  el.setAttribute('data-crudv2-input', '1');
  return clean(el.getAttribute('placeholder')) || clean(el.getAttribute('aria-label')) || '(first text input)';
}"""

_TAG_ADD_JS = """() => {
  """ + _CLEAN + """
  const els = [...document.querySelectorAll('button,[role=button],input[type=button],input[type=submit]')];
  const hit = els.find((b) => /^\\s*add\\b/i.test(clean(b.innerText || b.value)));
  if (!hit) return false;
  hit.setAttribute('data-crudv2-add', '1');
  return true;
}"""

_TAG_FILTER_JS = """({re, attr}) => {
  """ + _CLEAN + """
  const els = [...document.querySelectorAll('button,[role=button],a[href],[onclick],[aria-label]')];
  const hit = els.find((b) => new RegExp(re, 'i').test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
  if (!hit) return false;
  hit.setAttribute(attr, '1');
  return true;
}"""

_TAG_UNENROLL_JS = """() => {
  """ + _CLEAN + """
  const els = [...document.querySelectorAll('button,[role=button],a[href],[onclick],[aria-label]')];
  const hit = els.find((b) => /unenroll|cancel enrollment|withdraw/i.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
  if (!hit) return false;
  hit.setAttribute('data-crudv2-unenroll', '1');
  return true;
}"""

# every "N seats" / "seats left: N" number on the page, both word orders
_SEAT_NUMS_JS = """() => {
  """ + _CLEAN + """
  const t = clean(document.body ? document.body.innerText : '');
  const out = [];
  for (const m of t.matchAll(/(\\d+)\\s*(?:seats?|spots?|places?)/gi)) out.push(parseInt(m[1], 10));
  for (const m of t.matchAll(/(?:seats?|spots?|places?)\\s*(?:left|remaining|open|available)?\\s*[:\\-]?\\s*(\\d+)/gi)) out.push(parseInt(m[1], 10));
  return out;
}"""

# the first heading inside the card that holds an Enroll control (any tag — no li/article needed)
_CARD_TITLE_JS = """() => {
  """ + _CLEAN + """
  const UNENROLL = /unenroll|cancel enrollment|withdraw/i;
  const ctrls = [...document.querySelectorAll('button,[role=button],a[href],[onclick],[aria-label]')]
    .filter((b) => /enroll/i.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label')))
                   && !UNENROLL.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
  if (!ctrls.length) return '';
  let host = ctrls[0];
  while (host && host.parentElement) {
    if (host.querySelector('h1,h2,h3,h4,h5')) break;
    host = host.parentElement;
  }
  const h = host ? host.querySelector('h1,h2,h3,h4,h5') : null;
  const w = clean(h ? h.innerText : '').split(/\\s+/)[0] || '';
  return w.length >= 3 ? w.slice(0, 3).toLowerCase() : '';
}"""

_BODY_JS = "() => document.body ? document.body.innerText : ''"

_BAD_TEXT_RE = re.compile(r"\bNaN\b|\bundefined\b|\bnull\b|\[object Object\]|"
                          r"Cannot read propert|is not a function|Uncaught", re.IGNORECASE)

_COUNT_RE = r"(?:enrolled|my courses)[^0-9]{0,14}(\d{1,4})"
_LEFT_RE = r"(\d+)\s*(?:left|remaining|open|active)"


def _rows(page, kind: str, attr: str) -> list[dict]:
    return page.evaluate(_ROWS_JS, {"kind": kind, "attr": attr}) or []


def _click(page, attr: str, timeout: int = 3000) -> bool:
    loc = page.locator(f"[{attr}='1']").first
    try:
        loc.click(timeout=timeout)
    except Exception:
        try:
            loc.evaluate("e => e.click()")
        except Exception:
            return False
    page.wait_for_timeout(350)
    return True


def _click_control(page, attr: str, index: int = 0) -> bool:
    loc = page.locator(f"[{attr}-control='{index}']").first
    try:
        loc.click(timeout=3000)
    except Exception:
        try:
            loc.evaluate("e => e.click()")
        except Exception:
            return False
    page.wait_for_timeout(350)
    return True


def _counter(page, regex: str):
    return page.evaluate(_COUNTER_JS, {"re": regex})


def _body(page) -> str:
    return page.evaluate(_BODY_JS) or ""


def _add_row(page) -> bool:
    """Type a probe into the first text box and press Add — used only to establish state."""
    if not page.evaluate(_TAG_FIRST_INPUT_JS) or not page.evaluate(_TAG_ADD_JS):
        return False
    probe = "smoke probe 4271"
    try:
        page.locator("[data-crudv2-input='1']").first.fill(probe, timeout=3000)
    except Exception:
        page.locator("[data-crudv2-input='1']").first.evaluate(
            "(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", probe)
    return _click(page, "data-crudv2-add")


TASKS, LMS = "tasks", "lms"


def kind_for(task_id: str | None, site_type: str = "other") -> str | None:
    if task_id == "dev-tasks-1" or site_type == "tasks":
        return TASKS
    if task_id == "dev-lms-1" or site_type == "lms":
        return LMS
    return None


# --------------------------------------------------------------------------- #
# tasks
# --------------------------------------------------------------------------- #
def _tasks_checks(page, applicable, results, details):
    # S4 clicks every button before us: go back to All so the list is not left filtered
    if _tag_filter(page, r"^\s*all\s*$", "data-crudv2-filter-all"):
        _click(page, "data-crudv2-filter-all")

    if "C1" in applicable:
        rows_before = _rows(page, "del", "data-crudv2-row")
        if not page.evaluate(_TAG_FIRST_INPUT_JS):
            results["C1"] = NF
            details["C1"] = "no text input found"
        elif not page.evaluate(_TAG_ADD_JS):
            results["C1"] = NF
            details["C1"] = "no Add button found"
        else:
            probe = "smoke probe 4271"
            before = _body(page)
            try:
                page.locator("[data-crudv2-input='1']").first.fill(probe, timeout=3000)
            except Exception:
                page.locator("[data-crudv2-input='1']").first.evaluate(
                    "(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", probe)
            _click(page, "data-crudv2-add")
            after = _body(page)
            appeared = probe in after and probe not in before
            results["C1"] = PASS if appeared else FAIL
            details["C1"] = {"appeared": appeared, "rows_before": len(rows_before),
                             "rows_after": len(_rows(page, "del", "data-crudv2-row"))}

    # C3 before C2 so the counter can be read while the item is still there
    if "C3" in applicable:
        left_before = _counter(page, _LEFT_RE)
        rows_before = _rows(page, "done", "data-crudv2-done")
        if left_before is None:
            results["C3"] = NF
            details["C3"] = "no 'N left' counter found"
        elif not rows_before:
            results["C3"] = NF
            details["C3"] = "no done control found"
        else:
            state_before = page.evaluate(_CONTROL_STATE_JS, {"attr": "data-crudv2-done"})
            _click_control(page, "data-crudv2-done", 0)
            rows_after = _rows(page, "done", "data-crudv2-done")
            state_after = page.evaluate(_CONTROL_STATE_JS, {"attr": "data-crudv2-done"})
            left_after = _counter(page, _LEFT_RE)
            row_changed = (len(rows_before) == len(rows_after)
                           and rows_before[0] != rows_after[0])
            control_changed = (state_before is not None and state_after is not None
                               and state_before != state_after)
            counter_changed = (left_after is not None and left_after["n"] != left_before["n"])
            results["C3"] = PASS if (counter_changed and (row_changed or control_changed)) else FAIL
            details["C3"] = {"left_before": left_before, "left_after": left_after,
                             "row_changed": row_changed, "control_changed": control_changed,
                             "rows_before": rows_before[:1], "rows_after": rows_after[:1]}

    # C4: establish at least two rows with a mixed done state, then test the filter
    if "C4" in applicable:
        ok_done = _tag_filter(page, r"^\s*done\s*$|^\s*completed\s*$", "data-crudv2-filter-done")
        ok_all = _tag_filter(page, r"^\s*all\s*$", "data-crudv2-filter-all")
        if not ok_done:
            results["C4"] = NF
            details["C4"] = "no Done filter button found"
        elif not ok_all:
            results["C4"] = NF
            details["C4"] = "no All filter button found"
        else:
            _click(page, "data-crudv2-filter-all")
            rows = _rows(page, "del", "data-crudv2-row")
            for _ in range(2):                       # try to reach two rows
                if len(rows) >= 2 or not _add_row(page):
                    break
                rows = _rows(page, "del", "data-crudv2-row")
            done_rows = [r for r in _rows(page, "done", "data-crudv2-done") if r["boxes"] == [1]]
            if len(rows) < 2 or not done_rows or len(done_rows) == len(rows):
                results["C4"] = NF
                details["C4"] = {"rows": len(rows), "done_rows": len(done_rows),
                                 "reason": "cannot establish a mixed done/not-done list"}
            else:
                base = len(rows)
                _tag_filter(page, r"^\s*done\s*$|^\s*completed\s*$", "data-crudv2-filter-done")
                _click(page, "data-crudv2-filter-done")
                n_done = len(_rows(page, "del", "data-crudv2-row"))
                _tag_filter(page, r"^\s*all\s*$", "data-crudv2-filter-all")
                _click(page, "data-crudv2-filter-all")
                n_back = len(_rows(page, "del", "data-crudv2-row"))
                ok = (n_done != base) and (n_back == base)
                results["C4"] = PASS if ok else FAIL
                details["C4"] = {"base": base, "done_filter": n_done, "back_to_all": n_back}

    # C2 last: it removes a row
    if "C2" in applicable:
        n_before = len(_rows(page, "del", "data-crudv2-row"))
        if n_before == 0:
            results["C2"] = NF
            details["C2"] = "no Delete control found"
        else:
            _click_del(page)
            n_after = len(_rows(page, "del", "data-crudv2-row"))
            results["C2"] = PASS if n_after == n_before - 1 else FAIL
            details["C2"] = {"rows_before": n_before, "rows_after": n_after}


def _click_del(page) -> bool:
    loc = page.locator("[data-crudv2-del-control='0']").first
    try:
        loc.click(timeout=3000)
    except Exception:
        try:
            loc.evaluate("e => e.click()")
        except Exception:
            return False
    page.wait_for_timeout(350)
    return True


def _tag_filter(page, regex: str, attr: str) -> bool:
    return bool(page.evaluate(_TAG_FILTER_JS, {"re": regex, "attr": attr}))


# --------------------------------------------------------------------------- #
# lms
# --------------------------------------------------------------------------- #
def _lms_checks(page, applicable, results, details):
    baseline = None
    if "C1" in applicable:
        rows_before = _rows(page, "enroll", "data-crudv2-card")
        # S4 clicks every button first, which can leave every card already enrolled: free one up
        # so the check has something to enroll.
        if not rows_before and page.evaluate(_TAG_UNENROLL_JS):
            _click(page, "data-crudv2-unenroll")
            rows_before = _rows(page, "enroll", "data-crudv2-card")
        before = _counter(page, _COUNT_RE)
        if before is None:
            results["C1"] = NF
            details["C1"] = "no 'Enrolled: N' header count found"
        elif not rows_before:
            results["C1"] = NF
            details["C1"] = "no Enroll button found"
        else:
            baseline = before["n"]
            _click_control(page, "data-crudv2-card", 0)
            after = _counter(page, _COUNT_RE)
            changed = after is not None and after["n"] != before["n"]
            results["C1"] = PASS if changed else FAIL
            details["C1"] = {"before": before, "after": after, "cards": len(rows_before)}

    if ("C2" in applicable) or ("C3" in applicable):
        if not page.evaluate(_TAG_UNENROLL_JS):
            for cid in ("C2", "C3"):
                if cid in applicable:
                    results[cid] = NF
                    details[cid] = "no Unenroll control found (was anything enrolled?)"
        else:
            seats_before = page.evaluate(_SEAT_NUMS_JS)
            _click(page, "data-crudv2-unenroll")
            seats_after = page.evaluate(_SEAT_NUMS_JS)
            count_after = _counter(page, _COUNT_RE)
            if "C2" in applicable:
                if baseline is None or count_after is None:
                    results["C2"] = NF
                    details["C2"] = "no header count to compare"
                else:
                    results["C2"] = PASS if count_after["n"] == baseline else FAIL
                    details["C2"] = {"baseline": baseline, "after_unenroll": count_after}
            if "C3" in applicable:
                if not seats_before:
                    results["C3"] = NF
                    details["C3"] = "no 'N seats' text found"
                else:
                    results["C3"] = PASS if seats_before != seats_after else FAIL
                    details["C3"] = {"seats_before": seats_before, "seats_after": seats_after}

    if "C4" in applicable:
        search_label = page.evaluate(_TAG_SEARCH_INPUT_JS)
        if not search_label:
            results["C4"] = NF
            details["C4"] = "no text input found for the search box"
        else:
            # clear anything a previous step (S4 clicks every button) left in the box
            try:
                page.locator("[data-crudv2-input='1']").first.fill("", timeout=3000)
                page.wait_for_timeout(300)
            except Exception:
                pass
        n_before = len(_rows(page, "card", "data-crudv2-card"))
        title = page.evaluate(_CARD_TITLE_JS)
        if "C4" not in results:
            details["C4_input"] = search_label
        if "C4" in results:
            pass                                  # already NOT_FOUND (no search box)
        elif not title:
            results["C4"] = NF
            details["C4"] = "no course title text found to search for"
        elif n_before < 2:
            results["C4"] = NF
            details["C4"] = {"cards": n_before,
                             "reason": "no searchable list to filter (fewer than two cards)"}
        else:
            try:
                page.locator("[data-crudv2-input='1']").first.fill(title, timeout=3000)
            except Exception:
                page.locator("[data-crudv2-input='1']").first.evaluate(
                    "(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }",
                    title)
            page.wait_for_timeout(400)
            n_after = len(_rows(page, "card", "data-crudv2-card"))
            results["C4"] = PASS if n_after < n_before else FAIL
            details["C4"] = {"query": title, "cards_before": n_before, "cards_after": n_after}


def run(page, applicable, results, details, *, task_id: str | None = None,
        site_type: str = "other") -> None:
    kind = kind_for(task_id, site_type)
    if kind is None:
        return
    core = [c for c in applicable if c in ("C1", "C2", "C3", "C4")]
    if kind == TASKS:
        _tasks_checks(page, core, results, details)
    else:
        _lms_checks(page, core, results, details)

    if "C5" in applicable:
        text = _body(page)
        bad = sorted({m.group(0) for m in _BAD_TEXT_RE.finditer(text)})
        results["C5"] = PASS if not bad else FAIL
        details["C5"] = {"bad_tokens": bad[:5], "chars": len(text)}
