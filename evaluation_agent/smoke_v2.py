"""Generic, frozen smoke checks for generated websites (build spec section 9).

Playwright, headless, serves dist/ locally. Each check returns PASS / FAIL /
NOT_FOUND; NOT_FOUND never counts as a pass. S1..S5 apply to every site; E-a..E-c
apply to site_type == "ecommerce" only.

Prior smoke checks could not find the cart count in ~27/30 apps, so E-a does NOT
rely on a class name or test id: it finds the element whose visible integer text
changed by exactly +1 after an add-style click.
"""

from __future__ import annotations

import functools
import http.server
import re
import socket
import threading
from contextlib import contextmanager
from pathlib import Path

try:                      # imported as a top-level module (tests, tools in this directory)
    import smoke_crud     # Stage 15: the add/edit/remove template (v1)
    import smoke_crud_v2  # Stage 16: the same checks, DOM-generic (v2)
except ImportError:       # imported as `evaluation_agent.smoke_v2` — the harness's path
    from . import smoke_crud
    from . import smoke_crud_v2

CRUD_VERSIONS = {"v1": smoke_crud, "v2": smoke_crud_v2}


def crud_module(version: str):
    """The add/edit/remove template to use. v1 is what Stages 15 and earlier recorded."""
    if version not in CRUD_VERSIONS:
        raise ValueError(f"unknown smoke_crud version {version!r}; have {sorted(CRUD_VERSIONS)}")
    return CRUD_VERSIONS[version]

PASS, FAIL, NF = "PASS", "FAIL", "NOT_FOUND"

ALL_CHECKS = ["S1", "S2", "S3", "S4", "S5", "E-a", "E-b", "E-c"]
CORE_CHECKS = ["S1", "S2", "S3", "S4", "S5"]
ECOM_CHECKS = ["E-a", "E-b", "E-c"]


# --------------------------------------------------------------------------- #
# local server
# --------------------------------------------------------------------------- #
def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@contextmanager
def serve(directory: Path):
    port = _free_port()
    handler = functools.partial(_Quiet, directory=str(directory))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    try:
        yield f"http://127.0.0.1:{port}/index.html"
    finally:
        httpd.shutdown()
        httpd.server_close()


# --------------------------------------------------------------------------- #
# in-page helpers
# --------------------------------------------------------------------------- #
_ADD_JS = """() => {
  const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
  const els=[...document.querySelectorAll('button,[role=button],a[href],[onclick],input[type=button],input[type=submit]')];
  const hits=els.filter(b=>/add( to (cart|bag|basket))?|add\\b/i.test(clean(b.innerText)+' '+clean(b.getAttribute('aria-label'))+' '+clean(b.value)));
  hits.forEach(b=>b.setAttribute('data-smoke-add','1'));
  return hits.length;
}"""

_REMOVE_JS = """() => {
  const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
  const els=[...document.querySelectorAll('button,[role=button],a[href],[onclick],[aria-label]')];
  const hits=els.filter(b=>/remove|delete|trash|\\u00d7|\\u2715|reduce|decrease/i.test(clean(b.innerText)+' '+clean(b.getAttribute('aria-label'))+' '+clean(b.getAttribute('title'))));
  if(hits.length){hits[hits.length-1].setAttribute('data-smoke-remove','1');return true;}
  return false;
}"""

_NUMS_BEFORE_JS = """() => {
  const out=[];
  for(const e of document.querySelectorAll('*')){
    if(e.children.length) continue;
    const t=(e.textContent||'').replace(/\\s+/g,' ').trim();
    if(/^\\d{1,3}$/.test(t)) out.push(parseInt(t,10));
  }
  window.__smokeNumsBefore = out;
  return out.length;
}"""

_NUMS_AFTER_JS = """() => {
  const before = window.__smokeNumsBefore || [];
  const after=[];
  for(const e of document.querySelectorAll('*')){
    if(e.children.length) continue;
    const t=(e.textContent||'').replace(/\\s+/g,' ').trim();
    if(/^\\d{1,3}$/.test(t)) after.push(parseInt(t,10));
  }
  window.__smokeNumsAfter = after;
  return {before, after, anyIncrease: after.some(v=>before.includes(v-1))};
}"""

_NUMS_DECREASE_JS = """() => {
  const before = window.__smokeNumsAfter || window.__smokeNumsBefore || [];
  const after=[];
  for(const e of document.querySelectorAll('*')){
    if(e.children.length) continue;
    const t=(e.textContent||'').replace(/\\s+/g,' ').trim();
    if(/^\\d{1,3}$/.test(t)) after.push(parseInt(t,10));
  }
  return {anyDecrease: after.some(v=>before.includes(v+1))};
}"""

_OVERFLOW_JS = """() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body ? document.body.scrollWidth : 0})"""

# Stage 9b: up to 5 elements whose right edge leaves the viewport, with enough detail for
# the controller to name the offending element in the problem report.
_OVERFLOW_ELEMENTS_JS = """() => {
  const vw = window.innerWidth;
  const out = [];
  for (const e of document.querySelectorAll('*')) {
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.right > vw + 1) {
      out.push({tag: e.tagName.toLowerCase(), id: e.id || '',
                cls: (typeof e.className === 'string' ? e.className : '').slice(0, 60),
                right: Math.round(r.right), width: Math.round(r.width), viewport: vw});
      if (out.length >= 5) break;
    }
  }
  return out;
}"""

# Stage 9b: the exact visible text snippets that show NaN / undefined / [object Object].
_S5_JS = """() => {
  const bads = ['NaN', 'undefined', '[object Object]'];
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = (n.textContent || '').replace(/\\s+/g, ' ').trim();
    if (!t) continue;
    for (const b of bads) {
      if (t.includes(b)) { out.push({word: b, text: t.slice(0, 120)}); }
    }
    if (out.length >= 5) break;
  }
  return out.slice(0, 5);
}"""

_REPEATED_ITEMS_JS = """() => {
  let best = 0;
  for(const parent of document.querySelectorAll('*')){
    const kids=[...parent.children].filter(c=>c.nodeType===1);
    if(kids.length < 6) continue;
    const sig=new Map();
    for(const k of kids){
      const key=k.tagName + '|' + (k.className||'').toString().slice(0,40);
      sig.set(key,(sig.get(key)||0)+1);
    }
    for(const n of sig.values()) if(n>best) best=n;
  }
  return best;
}"""

_SECTIONS_JS = """() => {
  let n=0;
  for(const s of document.querySelectorAll('section,header,footer,main,article,nav')){
    const r=s.getBoundingClientRect();
    if(r.height>10 && r.width>10) n++;
  }
  // also count top-level blocks under body -- bounded (amendment 16) to real, rendered content:
  // never a non-rendering element, never an empty wrapper. Across the 20 fixtures the fallback only
  // ever sees one root child, so this bound changes no fixture verdict; it removes the only way the
  // fallback could count layout artefacts as landmarks.
  if(n < 3 && document.body){
    const skip = new Set(['SCRIPT','STYLE','LINK','TEMPLATE','NOSCRIPT','META','TITLE']);
    const kids=[...document.body.children].filter(c =>
      !skip.has(c.tagName) && (c.innerText||'').trim().length > 0 &&
      c.getBoundingClientRect().height>40);
    n=Math.max(n,kids.length);
  }
  return n;
}"""

_CLICK_ALL_JS = """() => {
  const els=[...document.querySelectorAll('button,[role=button],input[type=button],input[type=submit],a[href^="#"]')];
  let clicked=0;
  for(const e of els){
    try{ const r=e.getBoundingClientRect(); if(r.width===0||r.height===0) continue; e.click(); clicked++; }
    catch(err){ window.__smokeClickError = String(err); }
  }
  return clicked;
}"""


def _clean(s: str) -> str:
    return re.sub(r"\s+", " ", s or "").strip()


# --------------------------------------------------------------------------- #
# amendment 16: deterministic settling before any check measures the page
# --------------------------------------------------------------------------- #
# Quiescence on the SAME count S2 uses (rendered landmarks), over a real time window rather than two
# animation frames: ~32 ms is far too short to see an app that renders its landmarks from a timer (the
# S2 fixture uses 900 ms, deliberately longer than the old fixed 600 ms). The window is bounded, and it
# stops as soon as the count has been unchanged for STABLE_MS, so an ordinary page pays ~1.2 s.
_SETTLE_JS = """() => new Promise(resolve => {
  const STABLE_MS = 1200, MAX_MS = 4000, TICK = 100;
  const count = () => [...document.querySelectorAll('section,header,footer,main,article,nav')]
    .filter(el => { const r = el.getBoundingClientRect(); return r.height > 10 && r.width > 10; }).length;
  let last = -1, since = performance.now(), start = since;
  const timer = setInterval(() => {
    const now = performance.now(), n = count();
    if (n !== last) { last = n; since = now; }
    if (now - since >= STABLE_MS || now - start >= MAX_MS) {
      clearInterval(timer);
      requestAnimationFrame(() => requestAnimationFrame(() =>
        resolve({n: count(), stable_ms: Math.round(now - since), settled: true})));
    }
  }, TICK);
})"""


def settle_count(page) -> int:
    """The rendered-landmark count the settle waits on (and S2 then judges)."""
    return int(page.evaluate("""() => [...document.querySelectorAll('section,header,footer,main,article,nav')]
      .filter(el => { const r = el.getBoundingClientRect(); return r.height > 10 && r.width > 10; }).length"""))


def settle(page, timeout_ms: int = 9000) -> dict:
    """Wait until the page has actually rendered, instead of a fixed 600 ms delay.

    Amendment 16. The fixed delay made S2 (landmarks) timing dependent: it counts landmarks whose
    *rendered* box is >10x10 px, so a page measured before layout settled could report 2 where the DOM
    holds 3. Four bounded waits, identical for every arm and task:

      1. #root has at least one child (bounded, so a genuinely empty app does not stall);
      2. document.fonts.ready;
      3. network idle (bounded);
      4. two animation frames -- extended to two consecutive frames whose *landmark count is unchanged*,
         so an app that renders its landmarks from a timer is measured after they exist.

    Returns what happened, so a run can be audited.
    """
    steps: dict = {}
    try:
        page.wait_for_selector("#root > *", state="attached", timeout=min(timeout_ms, 3000))
        steps["root"] = True
    except Exception:
        steps["root"] = False
    try:
        page.evaluate("async () => { if (document.fonts && document.fonts.ready) "
                      "{ await document.fonts.ready } }")
        steps["fonts"] = True
    except Exception:
        steps["fonts"] = False
    try:
        page.wait_for_load_state("networkidle", timeout=min(timeout_ms, 4000))
        steps["networkidle"] = True
    except Exception:
        steps["networkidle"] = False
    try:
        steps["frames"] = page.evaluate(_SETTLE_JS)
    except Exception:
        steps["frames"] = None
    return steps


# --------------------------------------------------------------------------- #
# the runner
# --------------------------------------------------------------------------- #
def run_smoke(dist_dir: Path, *, site_type: str = "other",
              check_ids: list[str] | None = None, timeout_ms: int = 9000,
              task_id: str | None = None, crud_version: str = "v1") -> dict:
    from playwright.sync_api import sync_playwright

    dist_dir = Path(dist_dir)
    if check_ids is None:
        check_ids = CORE_CHECKS + (ECOM_CHECKS if site_type == "ecommerce" else [])
    applicable = list(check_ids)
    results: dict[str, str] = {}
    details: dict = {}

    console_errors: list[str] = []
    page_errors: list[str] = []
    failed_requests: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            with serve(dist_dir) as url:
                ctx = browser.new_context(viewport={"width": 1280, "height": 900})
                page = ctx.new_page()
                page.set_default_timeout(timeout_ms)
                page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: page_errors.append(str(e)))
                page.on("requestfailed", lambda r: failed_requests.append(r.url))
                page.goto(url, wait_until="load")
                details["settle"] = settle(page, timeout_ms)

                # S1 -- mounts, no console errors, no failed requests
                if "S1" in applicable:
                    ok = not console_errors and not page_errors and not failed_requests
                    results["S1"] = PASS if ok else FAIL
                    details["S1"] = {"console": console_errors[:5], "page": page_errors[:3],
                                     "failed": failed_requests[:5]}

                # S5 -- no NaN/undefined/[object Object] (with the exact offending text)
                if "S5" in applicable:
                    s5 = page.evaluate(_S5_JS)
                    results["S5"] = FAIL if s5 else PASS
                    details["S5"] = {"snippets": s5, "words": sorted({s["word"] for s in s5})}

                # S2 -- 3 sections or 6 repeated items
                if "S2" in applicable:
                    want_repeated = site_type == "ecommerce"
                    n = page.evaluate(_REPEATED_ITEMS_JS if want_repeated else _SECTIONS_JS)
                    target = 6 if want_repeated else 3
                    results["S2"] = PASS if n >= target else (NF if n == 0 else FAIL)
                    details["S2"] = {"count": n, "target": target,
                                     "kind": "repeated_items" if want_repeated else "sections"}

                # S3 -- no horizontal overflow at 375 and 1280 (with the offending elements)
                if "S3" in applicable:
                    over = {}
                    offenders = []
                    for w in (375, 1280):
                        page.set_viewport_size({"width": w, "height": 900})
                        page.evaluate("() => new Promise(r => requestAnimationFrame("
                                      "() => requestAnimationFrame(() => r(null))))")
                        m = page.evaluate(_OVERFLOW_JS)
                        over[w] = m
                        if m["sw"] > m["iw"] + 1:
                            for o in page.evaluate(_OVERFLOW_ELEMENTS_JS):
                                if len(offenders) < 5:
                                    offenders.append({**o, "viewport": w})
                    bad = any(v["sw"] > v["iw"] + 1 for v in over.values())
                    results["S3"] = FAIL if bad else PASS
                    details["S3"] = {"viewports": over, "offenders": offenders}
                    page.set_viewport_size({"width": 1280, "height": 900})

                # S4 -- every visible button/link clickable without an uncaught exception
                if "S4" in applicable:
                    page_errors.clear()
                    clicked = page.evaluate(_CLICK_ALL_JS)
                    page.wait_for_timeout(400)
                    err = page.evaluate("() => window.__smokeClickError || null")
                    ok = not page_errors and not err
                    results["S4"] = PASS if ok else FAIL
                    details["S4"] = {"clicked": clicked, "page_errors": page_errors[:3], "err": err}

                # ecommerce only
                if site_type == "ecommerce" and any(c.startswith("E-") for c in applicable):
                    _ecommerce_checks(page, applicable, results, details)

                # Stage 15/16: the add/edit/remove template (dev-tasks-1, dev-lms-1)
                crud = crud_module(crud_version)
                if any(c in crud.CHECKS for c in applicable):
                    crud.run(page, applicable, results, details,
                             task_id=task_id, site_type=site_type)

                ctx.close()
        finally:
            browser.close()

    # Stage 15: a CRUD check whose element could not be found is NOT_FOUND — neither a pass nor
    # part of the denominator (the template's rule; the generic S*/E-* checks are unchanged).
    crud_checks = crud_module(crud_version).CHECKS
    applicable = [c for c in applicable
                  if not (c in crud_checks and results.get(c) == NF)]
    score = sum(1 for c in applicable if results.get(c) == PASS)
    nf = sum(1 for c in applicable if results.get(c) == NF)
    return {
        "site_type": site_type,
        "checks": {c: results.get(c, NF) for c in applicable},
        "applicable": len(applicable),
        "score": score,
        "not_found": nf,
        "details": details,
    }


def _ecommerce_checks(page, applicable, results, details):
    # E-a: clicking an "add" style button changes any small-integer text by +1
    if "E-a" in applicable:
        n_add = page.evaluate(_ADD_JS)
        if n_add == 0:
            results["E-a"] = NF
            details["E-a"] = "no add-style control found"
        else:
            found_nums = page.evaluate(_NUMS_BEFORE_JS)
            try:
                page.locator('[data-smoke-add="1"]').first.click(timeout=3000)
            except Exception:
                try:
                    page.locator('[data-smoke-add="1"]').first.evaluate("e => e.click()")
                except Exception:
                    pass
            page.wait_for_timeout(500)
            res = page.evaluate(_NUMS_AFTER_JS)
            if not res["before"]:
                results["E-a"] = NF
                details["E-a"] = "no small integer text present"
            else:
                results["E-a"] = PASS if res["anyIncrease"] else FAIL
                details["E-a"] = res

    # E-b: a remove-style click reverts/decreases a count
    if "E-b" in applicable:
        if not page.evaluate(_REMOVE_JS):
            results["E-b"] = NF
            details["E-b"] = "no remove-style control found"
        else:
            try:
                page.locator('[data-smoke-remove="1"]').first.click(timeout=3000)
            except Exception:
                try:
                    page.locator('[data-smoke-remove="1"]').first.evaluate("e => e.click()")
                except Exception:
                    pass
            page.wait_for_timeout(400)
            dec = page.evaluate(_NUMS_DECREASE_JS)
            results["E-b"] = PASS if dec["anyDecrease"] else FAIL
            details["E-b"] = dec

    # E-c: prices contain a currency symbol or two decimals
    if "E-c" in applicable:
        text = _clean(page.evaluate("() => document.body ? document.body.innerText : ''"))
        has_currency = bool(re.search(r"[$£€¥]", text))
        has_two_dec = bool(re.search(r"\d+\.\d{2}\b", text))
        nums = re.findall(r"[$£€¥]?\s*\d+(?:\.\d+)?", text)[:5]
        results["E-c"] = PASS if (has_currency or has_two_dec) else FAIL
        details["E-c"] = {"currency": has_currency, "two_decimals": has_two_dec,
                          "sample": nums}
