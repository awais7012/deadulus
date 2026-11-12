"""Stage 15: `smoke_crud` — the add/edit/remove template for the two new dev tasks.

Applicable in addition to the generic S1-S5 for `dev-tasks-1` (site_type `tasks`) and `dev-lms-1`
(`site_type` `lms`). The checks are:

  C1 add            tasks: type into the first text box, click an Add button, the new text appears.
                    lms:   click the first Enroll button, the header count changes.
  C2 remove/undo    tasks: click the first Delete, the item count drops by one.
                    lms:   click the first Unenroll, the header count returns to its previous value.
  C3 state change   tasks: click the first done control, the "N left" counter changes (and the item's
                    own text/class changes).
                    lms:   the seats-left text of the enrolled card changes across the Unenroll.
  C4 filter/search  tasks: click Done then All; the list length changes and then returns.
                    lms:   type part of a course title into the search box; fewer cards remain.
  C5 clean text     after all of the above, the page shows no NaN/undefined/null/[object Object]
                    and no raw error text.

Rules of the template, as specified:
  * a check that cannot find its element reports **NOT_FOUND**, which is **not a pass** and is
    **excluded from the applicable count** (see `run_smoke` in smoke_v2.py);
  * the template is conservative: it never guesses a pass from partial evidence;
  * it was validated on a known-good and a known-bad fixture app per task before any model run
    (`logs/smoke-crud-fixtures.txt`) and is not changed after a model run.

Kept in its own module so the generic S1-S5 / e-commerce path of `smoke_v2.py` is untouched.
"""

from __future__ import annotations

import re

PASS, FAIL, NF = "PASS", "FAIL", "NOT_FOUND"
CHECKS = ["C1", "C2", "C3", "C4", "C5"]

_CLEAN = "const clean=s=>(s||'').replace(/\\s+/g,' ').trim();"

# tag the elements whose label matches a regex, so Playwright can click exactly those
_TAG_JS = """({re, attr, all}) => {
  """ + _CLEAN + """
  const els=[...document.querySelectorAll('button,[role=button],a[href],input[type=button],input[type=submit],[onclick]')];
  const rx=new RegExp(re,'i');
  const hits=els.filter(b=>rx.test(clean(b.innerText||b.value)+' '+clean(b.getAttribute('aria-label'))));
  document.querySelectorAll('['+attr+']').forEach(e=>e.removeAttribute(attr));
  if(!hits.length) return 0;
  (all?hits:hits.slice(0,1)).forEach(b=>b.setAttribute(attr,'1'));
  return hits.length;
}"""

# number of repeated "rows": the delete-ish controls (tasks) or the enroll-ish controls (lms)
_COUNT_JS = """({re}) => {
  """ + _CLEAN + """
  const els=[...document.querySelectorAll('button,[role=button],a[href],input[type=button],input[type=submit],[onclick]')];
  const rx=new RegExp(re,'i');
  return els.filter(b=>rx.test(clean(b.innerText||b.value)+' '+clean(b.getAttribute('aria-label')))).length;
}"""

# the first "N" that follows a counter word, e.g. "3 left", "Enrolled: 3", "2 done"
_COUNTER_JS = """({re}) => {
  """ + _CLEAN + """
  const t=clean(document.body?document.body.innerText:'');
  const m=t.match(new RegExp(re,'i'));
  return m ? {n: parseInt(m[1],10), snippet: m[0].slice(0,40)} : null;
}"""

_BODY_JS = "() => document.body ? document.body.innerText : ''"

# Signature of the FIRST row of the list: its class, its text and any checkbox state. Taken by
# position (not by a tag) because the app re-renders and the tagged node is replaced.
_ROW_SIG_JS = """() => {
  """ + _CLEAN + """
  const rows=[...document.querySelectorAll('li,tr,article')]
    .filter(r=>r.querySelector('input[type=checkbox],button'));
  const row=rows[0];
  if(!row) return null;
  const boxes=[...row.querySelectorAll('input[type=checkbox]')].map(i=>i.checked?1:0);
  return {cls: String(row.className||''), text: clean(row.innerText).slice(0,160), boxes};
}"""

# every "N seats left" number on the page — used for the lms state-change check
_SEAT_NUMS_JS = """() => {
  """ + _CLEAN + """
  const t=clean(document.body?document.body.innerText:'');
  const out=[];
  const rx=/(\\d+)\\s*(?:seats?|spots?|places?)\\s*(?:left|remaining|open)?/gi;
  let m; while((m=rx.exec(t))) out.push(parseInt(m[1],10));
  return out;
}"""

# the first heading that lives inside a card (not the section heading above the list)
_CARD_TITLE_JS = """() => {
  const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
  const cards=[...document.querySelectorAll('article,li,tr')]
    .filter(c=>/enroll/i.test(c.innerText||''));
  const host=cards[0]||document.querySelector('article,li');
  const h=host ? host.querySelector('h1,h2,h3,h4,h5') : null;
  const w=clean(h?h.innerText:'').split(/\\s+/)[0]||'';
  return w.length>=3 ? w.slice(0,3).toLowerCase() : '';
}"""

_TAG_FIRST_INPUT_JS = """() => {
  const el=document.querySelector('input[type=text], input:not([type]), textarea');
  if(!el) return false;
  el.setAttribute('data-crud-input','1');
  return true;
}"""

_TAG_DONE_CONTROL_JS = """() => {
  """ + _CLEAN + """
  const boxes=[...document.querySelectorAll('input[type=checkbox]')];
  const btns=[...document.querySelectorAll('button,[role=button],input[type=button],[onclick]')]
    .filter(b=>/done|complete|toggle|finish|\\u2713/i.test(clean(b.innerText||b.value)));
  const el=boxes[0] || btns[0];
  if(!el) return false;
  el.setAttribute('data-crud-done','1');
  return true;
}"""

_SEATS_JS = """() => {
  """ + _CLEAN + """
  const btn=document.querySelector('[data-crud-unenroll="1"]');
  if(!btn) return null;
  let row=btn.closest('article,li,section,div') || btn.parentElement;
  for(let i=0;i<4 && row;i++){
    const m=clean(row.innerText).match(/(\\d+)\\s*(?:seats?|spots?|places?|left)/i)
           || clean(row.innerText).match(/(?:seats?|spots?|places?|left)\\D{0,12}(\\d+)/i);
    if(m) return {n: parseInt(m[1],10), snippet: clean(row.innerText).slice(0,120)};
    row=row.parentElement;
  }
  return null;
}"""

# signs of a broken render, anywhere on the page
_BAD_TEXT_RE = re.compile(r"\bNaN\b|\bundefined\b|\bnull\b|\[object Object\]|"
                          r"Cannot read propert|is not a function|Uncaught", re.IGNORECASE)


def _tag(page, regex: str, attr: str, all_hits: bool = False) -> int:
    return page.evaluate(_TAG_JS, {"re": regex, "attr": attr, "all": all_hits})


def _click_tagged(page, attr: str, timeout: int = 3000) -> bool:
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


def _count(page, regex: str) -> int:
    return page.evaluate(_COUNT_JS, {"re": regex})


def _counter(page, regex: str):
    return page.evaluate(_COUNTER_JS, {"re": regex})


def _body(page) -> str:
    return page.evaluate(_BODY_JS) or ""


TASKS = "tasks"
LMS = "lms"


def kind_for(task_id: str | None, site_type: str = "other") -> str | None:
    """Which flavour of the template applies. Only the two new dev tasks use it."""
    if task_id == "dev-tasks-1" or site_type == "tasks":
        return TASKS
    if task_id == "dev-lms-1" or site_type == "lms":
        return LMS
    return None


# --------------------------------------------------------------------------- #
# tasks
# --------------------------------------------------------------------------- #
def _tasks_checks(page, applicable, results, details):
    baseline_items = None
    # S4 clicks every button before us, so the list may be left on a filter: go back to All.
    if _tag(page, r"^\s*all\s*$", "data-crud-reset") :
        _click_tagged(page, "data-crud-reset")

    # C1 -- add
    if "C1" in applicable:
        if not page.evaluate(_TAG_FIRST_INPUT_JS):
            results["C1"] = NF
            details["C1"] = "no text input found"
        elif _tag(page, r"^\s*add\b|\badd\b", "data-crud-add") == 0:
            results["C1"] = NF
            details["C1"] = "no Add button found"
        else:
            probe = "smoke probe 4271"
            baseline_items = _count(page, r"delete|remove|trash|\u00d7|\u2715")
            before = _body(page)
            try:
                page.locator("[data-crud-input='1']").first.fill(probe, timeout=3000)
            except Exception:
                page.locator("[data-crud-input='1']").first.evaluate(
                    "(e) => { e.value = 'smoke probe 4271'; e.dispatchEvent(new Event('input', {bubbles: true})); }")
            _click_tagged(page, "data-crud-add")
            after = _body(page)
            appeared = probe in after and probe not in before
            results["C1"] = PASS if appeared else FAIL
            details["C1"] = {"appeared": appeared,
                             "items_before": baseline_items,
                             "items_after": _count(page, r"delete|remove|trash|\u00d7|\u2715")}

    # C3 is evaluated before C2 so the "N left" counter can be read while the item is still active
    if "C3" in applicable:
        left_before = _counter(page, r"(\d+)\s*(?:left|remaining|open|active)")
        if left_before is None:
            results["C3"] = NF
            details["C3"] = "no 'N left' counter found"
        elif not page.evaluate(_TAG_DONE_CONTROL_JS):
            results["C3"] = NF
            details["C3"] = "no done control found"
        else:
            sig_before = page.evaluate(_ROW_SIG_JS)
            _click_tagged(page, "data-crud-done")
            sig_after = page.evaluate(_ROW_SIG_JS)
            left_after = _counter(page, r"(\d+)\s*(?:left|remaining|open|active)")
            item_changed = (sig_before is not None and sig_after is not None
                            and sig_before != sig_after)
            counter_changed = (left_after is not None and left_after["n"] != left_before["n"])
            results["C3"] = PASS if (counter_changed and item_changed) else FAIL
            details["C3"] = {"left_before": left_before, "left_after": left_after,
                             "item_changed": item_changed}

    # C4 -- filter
    if "C4" in applicable:
        has_done = _tag(page, r"^\s*done\s*$|^\s*completed\s*$", "data-crud-filter-done")
        has_all = _tag(page, r"^\s*all\s*$", "data-crud-filter-all")
        if not has_all:
            results["C4"] = NF
            details["C4"] = "no All filter button found"
        elif not has_done:
            results["C4"] = NF
            details["C4"] = "no Done filter button found"
        else:
            n_base = _count(page, r"delete|remove|trash|\u00d7|\u2715")
            _click_tagged(page, "data-crud-filter-done")
            n_done = _count(page, r"delete|remove|trash|\u00d7|\u2715")
            _tag(page, r"^\s*all\s*$", "data-crud-filter-all")
            _click_tagged(page, "data-crud-filter-all")
            n_back = _count(page, r"delete|remove|trash|\u00d7|\u2715")
            ok = (n_done != n_base) and (n_back == n_base)
            results["C4"] = PASS if ok else FAIL
            details["C4"] = {"base": n_base, "done_filter": n_done, "back_to_all": n_back}


    # C2 -- remove
    if "C2" in applicable:
        n_before = _count(page, r"delete|remove|trash|\u00d7|\u2715")
        if n_before == 0 or _tag(page, r"delete|remove|trash|\u00d7|\u2715", "data-crud-remove") == 0:
            results["C2"] = NF
            details["C2"] = {"items_before": n_before, "reason": "no Delete control found"}
        else:
            _click_tagged(page, "data-crud-remove")
            n_after = _count(page, r"delete|remove|trash|\u00d7|\u2715")
            results["C2"] = PASS if n_after == n_before - 1 else FAIL
            details["C2"] = {"items_before": n_before, "items_after": n_after}

# --------------------------------------------------------------------------- #
# lms
# --------------------------------------------------------------------------- #
_COUNT_RE = r"(?:enrolled|my courses)[^0-9]{0,14}(\d{1,4})"


def _lms_checks(page, applicable, results, details):
    baseline = None
    # C1 -- enroll
    if "C1" in applicable:
        before = _counter(page, _COUNT_RE)
        if before is None:
            results["C1"] = NF
            details["C1"] = "no 'Enrolled: N' header count found"
        elif _tag(page, r"enroll", "data-crud-enroll") == 0:
            results["C1"] = NF
            details["C1"] = "no Enroll button found"
        else:
            # make sure we click Enroll, never Unenroll
            n = _tag(page, r"^(?!.*unenroll).*enroll", "data-crud-enroll")
            if n == 0:
                results["C1"] = NF
                details["C1"] = "only Unenroll controls found"
            else:
                baseline = before["n"]
                _click_tagged(page, "data-crud-enroll")
                after = _counter(page, _COUNT_RE)
                changed = after is not None and after["n"] != before["n"]
                results["C1"] = PASS if changed else FAIL
                details["C1"] = {"before": before, "after": after}

    # C2 + C3 share one Unenroll click: the count must return, and the seats text must change
    if ("C2" in applicable) or ("C3" in applicable):
        unenroll = _tag(page, r"unenroll|cancel enrollment|withdraw", "data-crud-unenroll")
        if unenroll == 0:
            for cid in ("C2", "C3"):
                if cid in applicable:
                    results[cid] = NF
                    details[cid] = "no Unenroll control found (was anything enrolled?)"
        else:
            seats_before = page.evaluate(_SEAT_NUMS_JS)
            count_before = _counter(page, _COUNT_RE)
            _click_tagged(page, "data-crud-unenroll")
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
                    details["C3"] = "no 'N seats left' text found"
                else:
                    results["C3"] = PASS if seats_before != seats_after else FAIL
                    details["C3"] = {"seats_before": seats_before,
                                     "seats_after": seats_after}

    # C4 -- search
    if "C4" in applicable:
        n_before = _count(page, r"enroll")
        title = page.evaluate(_CARD_TITLE_JS)
        if not page.evaluate(_TAG_FIRST_INPUT_JS):
            results["C4"] = NF
            details["C4"] = "no text input found for the search box"
        elif not title:
            results["C4"] = NF
            details["C4"] = "no course title text found to search for"
        else:
            try:
                page.locator("[data-crud-input='1']").first.fill(title, timeout=3000)
            except Exception:
                page.locator("[data-crud-input='1']").first.evaluate(
                    "(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", title)
            page.wait_for_timeout(400)
            n_after = _count(page, r"enroll")
            results["C4"] = PASS if n_after < n_before else FAIL
            details["C4"] = {"query": title, "cards_before": n_before, "cards_after": n_after}


# --------------------------------------------------------------------------- #
# entry point
# --------------------------------------------------------------------------- #
def run(page, applicable, results, details, *, task_id: str | None = None,
        site_type: str = "other") -> None:
    """Run the C* checks that are in `applicable`, then C5 on the final page state."""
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
