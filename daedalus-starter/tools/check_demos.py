#!/usr/bin/env python3
"""Validate the five reference applications in a real browser, at three viewports.

For each demo route this checks, with headless Chromium against the production build:

  * the page loads with **no console errors, page errors, failed requests or 4xx/5xx responses**
    (a static app must not make network requests at all — that is the frozen harness's 404 rule);
  * **no horizontal overflow** at 375 px, 768 px and 1280 px (the measured failure the error catalog
    ranks 5th);
  * a per-demo **functional assertion** — the thing that makes the demo worth having, e.g. the cart
    count moves in the storefront, the table sorts in the dashboard, a task can be added and deleted.

  python3 tools/check_demos.py [--keep-open]

Exit code 0 means every demo passed. Anything else is a defect to fix, not to explain away.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT.parent / "runner"))

import check as frozen_check  # noqa: E402  the project's frozen serve/playwright helpers
from playwright.sync_api import sync_playwright  # noqa: E402

TRIALS = Path(ROOT / "tools" / "demo-checks.json")
VIEWPORTS = [("mobile", 375, 720), ("tablet", 768, 900), ("desktop", 1280, 900)]


def load_checks() -> dict:
    """Per-demo functional assertions, kept in JSON so they can be extended without touching code."""
    return json.loads(TRIALS.read_text()) if TRIALS.exists() else {}


def overflow(page) -> list[dict]:
    """Elements that can actually extend the page's horizontal scroll width.

    Two levels, deliberately:
      * the DOCUMENT check is unconditional — `documentElement.scrollWidth > innerWidth` means a user
        can scroll sideways, which is the failure the error catalog ranks 5th;
      * the ELEMENT check only reports elements that are genuinely visible and unclipped. An element
        inside `overflow: hidden/clip` or a visually-hidden helper cannot widen the page, so reporting
        it would be a false positive (this was measured, not assumed: the charts' screen-reader
        fallback table reported a 378 px box while the document scroll width stayed at 375 px).
    """
    return page.evaluate(
        """() => {
          const doc = document.documentElement;
          const vw = window.innerWidth;
          const out = [];
          if (doc.scrollWidth > vw + 1) {
            out.push({ tag: 'document', right: doc.scrollWidth, viewport: vw });
          }
          const clipped = (el) => {
            for (let p = el; p && p !== document.body; p = p.parentElement) {
              const cs = getComputedStyle(p);
              if (cs.overflowX === 'hidden' || cs.overflowX === 'clip' || cs.overflowX === 'auto' || cs.overflowX === 'scroll') return true;
              if (cs.clipPath && cs.clipPath.includes('inset(50%')) return true;
            }
            return false;
          };
          for (const el of document.querySelectorAll('body *')) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 && r.height === 0) continue;
            if (clipped(el)) continue;
            if (r.right > vw + 1 || r.left < -1) {
              const cls = (el.className && typeof el.className === 'string') ? el.className.split(' ')[0] : '';
              out.push({ tag: el.tagName.toLowerCase(), cls, right: Math.round(r.right), viewport: vw });
            }
          }
          return out.slice(0, 6);
        }"""
    )


def run_assertion(page, spec: dict, events: dict) -> tuple[bool, str]:
    """Apply one demo's functional assertion. Returns (ok, detail)."""
    try:
        if spec.get("search"):
            box = page.locator('input[type="search"]').first
            box.fill(spec["search"])
            page.wait_for_timeout(300)
        for step in spec.get("steps", []):
            kind = step["do"]
            if kind == "click":
                page.locator(step["selector"]).first.click()
            elif kind == "fill":
                page.locator(step["selector"]).first.fill(step["value"])
            elif kind == "press":
                page.locator(step["selector"]).first.press(step["key"])
            elif kind == "wait":
                page.wait_for_timeout(step.get("ms", 250))
            page.wait_for_timeout(step.get("after", 120))

        for check in spec.get("expect", []):
            kind = check.get("kind")
            if kind == "text":
                if check["value"] not in page.inner_text("body"):
                    return False, f"expected text not found: {check['value']!r}"
            elif kind == "count":
                n = page.locator(check["selector"]).count()
                if n < check.get("min", 1):
                    return False, f"{check['selector']} matched {n}, expected >= {check.get('min', 1)}"
            elif kind == "value_contains":
                value = page.locator(check["selector"]).first.inner_text()
                if check["value"] not in value:
                    return False, f"{check['selector']} shows {value!r}, expected to contain {check['value']!r}"
            elif kind == "absent":
                if check["value"] in page.inner_text("body"):
                    return False, f"forbidden text visible: {check['value']!r}"
            else:
                return False, f"unknown expectation kind: {kind!r}"
        return True, "ok"
    except Exception as exc:                                     # a selector or click failure is a FAIL
        return False, f"{type(exc).__name__}: {str(exc).splitlines()[0][:160]}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", default=str(ROOT / "tools" / "demo-check-results.json"))
    args = ap.parse_args()

    dist = ROOT / "dist"
    if not (dist / "index.html").exists():
        print("dist/ is missing — run `npm run build` first")
        return 2

    checks = load_checks()
    rows = []
    failures = 0

    with frozen_check.serve(dist) as url, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for route, spec in checks.items():
            row = {"route": route, "label": spec.get("label", route), "viewports": {}, "ok": True}
            for vp_name, width, height in VIEWPORTS:
                page = browser.new_page(viewport={"width": width, "height": height})
                events = {"console": [], "page": [], "failed": [], "bad": []}
                page.on("console", lambda m: events["console"].append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: events["page"].append(str(e)))
                page.on("requestfailed", lambda r: events["failed"].append(f"{r.url} {r.failure}"))
                page.on("response", lambda r: events["bad"].append(f"{r.status} {r.url}") if r.status >= 400 else None)

                page.goto(f"{url}#demos/{route}", wait_until="load")
                page.wait_for_timeout(450)
                over = overflow(page)
                problems = []
                if events["console"]:
                    problems.append(f"console errors: {events['console'][:2]}")
                if events["page"]:
                    problems.append(f"page errors: {events['page'][:2]}")
                if events["failed"]:
                    problems.append(f"failed requests: {events['failed'][:2]}")
                if events["bad"]:
                    problems.append(f"bad responses: {events['bad'][:2]}")
                if over:
                    problems.append(f"horizontal overflow: {over[:2]}")

                assertion = None
                if vp_name == "desktop" and spec:
                    ok, detail = run_assertion(page, spec, events)
                    assertion = detail
                    if not ok:
                        problems.append(f"assertion: {detail}")

                row["viewports"][vp_name] = {"problems": problems, "overflow": len(over), "assertion": assertion}
                if problems:
                    row["ok"] = False
                page.close()
            if not row["ok"]:
                failures += 1
            marker = "PASS" if row["ok"] else "FAIL"
            print(f"  [{marker}] {row['label']:16} " + " ".join(
                f"{name}:{'ok' if not v['problems'] else 'FAIL'}" for name, v in row["viewports"].items()))
            for name, v in row["viewports"].items():
                for p in v["problems"]:
                    print(f"         {name}: {p}")
            if row["viewports"]["desktop"]["assertion"] not in (None, "ok"):
                print(f"         assertion: {row['viewports']['desktop']['assertion']}")
            rows.append(row)

        browser.close()

    Path(args.json).write_text(json.dumps(rows, indent=2) + "\n")
    print(f"\n{len(rows) - failures}/{len(rows)} demos passed (3 viewports each) -> {Path(args.json).name}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
