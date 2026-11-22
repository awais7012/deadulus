#!/usr/bin/env python3
"""Source-fidelity probe: the SAME canonical components, measured standalone (/lab) and assembled
(/m2b-preview). Records presence, geometry, layout ancestors, assets, animation and interactions, plus
the domain data each experience renders. Writes <out>/fidelity.json (+ screenshots).
"""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

SUSHI = "[data-slot='sushi-conveyor-menu']"
ORBIT = ".dsh-root"

ANCESTOR_JS = """(arg) => {
  const { sel, levels } = arg;
  const el = document.querySelector(sel);
  if (!el) return null;
  const chain = [];
  let node = el.parentElement;
  for (let i = 0; i < levels && node; i += 1) {
    const r = node.getBoundingClientRect();
    chain.push({ tag: node.tagName.toLowerCase(), cls: (node.className || '').toString().slice(0, 120),
                 width: Math.round(r.width), left: Math.round(r.left) });
    node = node.parentElement;
  }
  return chain;
}"""

BOX_JS = """(sel) => {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), top: Math.round(r.top),
           overflowX: s.overflowX, fontSize: s.fontSize };
}"""


def measure(page, sel):
    return page.evaluate(BOX_JS, sel)


def sushi_report(page):
    out = {"present": page.locator(SUSHI).count() > 0}
    if not out["present"]:
        return out
    out["root"] = measure(page, SUSHI)
    out["ancestors"] = page.evaluate(ANCESTOR_JS, {"sel": SUSHI, "levels": 4})
    out["plates"] = page.locator(f"{SUSHI} [data-dish]").count()
    out["legend"] = measure(page, f"{SUSHI} [data-legend]")
    out["legend_items"] = page.locator(f"{SUSHI} [data-legend] li").count()
    out["stage"] = measure(page, f"{SUSHI} [data-stage]")
    out["section"] = page.evaluate(
        """(sel) => { const el = document.querySelector(sel); const sec = el && el.closest('section, div[data-slot]');
             if (!sec) return null; const head = sec.querySelector('h1, h2, h3');
             return { tag: sec.tagName.toLowerCase(), cls: (sec.className||'').toString().slice(0,120),
                      heading: head ? head.textContent.trim().slice(0, 60) : null }; }""",
        SUSHI,
    )
    images = page.evaluate(
        """(sel) => { const root = document.querySelector(sel); if (!root) return null;
             const imgs = [...root.querySelectorAll('img')];
             return { count: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length,
                      sample: imgs.slice(0, 3).map(i => ({ src: (i.currentSrc || i.src).slice(0, 80),
                                                           w: i.naturalWidth, h: i.naturalHeight })) }; }""",
        SUSHI,
    )
    out["images"] = images
    out["plate_names"] = page.evaluate(
        """(sel) => [...document.querySelectorAll(sel + ' [data-dish]')].map(el => (el.getAttribute('aria-label') || '').split(', ')[0]).slice(0, 8)""",
        SUSHI,
    )
    try:
        page.locator(f"{SUSHI} [data-dish][tabindex='0']").first.focus()
        page.keyboard.press("Enter")
        page.wait_for_timeout(800)
        out["interaction_dialog_opens"] = page.locator("[data-dish-dialog]").count() > 0
        page.keyboard.press("Escape")
        page.wait_for_timeout(400)
    except Exception as cause:  # noqa: BLE001
        out["interaction_dialog_opens"] = f"error: {cause}"
    return out


def orbit_report(page):
    out = {"present": page.locator(ORBIT).count() > 0}
    if not out["present"]:
        return out
    out["root"] = measure(page, ORBIT)
    out["ancestors"] = page.evaluate(ANCESTOR_JS, {"sel": ORBIT, "levels": 4})
    out["arc_drawn"] = page.locator(".dsh-arc path[d]").count() > 0
    out["sr"] = page.locator(".dsh-sr").first.inner_text() if page.locator(".dsh-sr").count() else None
    out["dishes"] = page.evaluate(
        """() => {
             const heads = [...document.querySelectorAll('.dsh-hd')].filter(h => h.getAttribute('aria-hidden') !== 'true');
             const bodies = [...document.querySelectorAll('.dsh-body')].filter(b => b.getAttribute('aria-hidden') !== 'true');
             return {
               titles: heads.map(h => ({ t1: (h.querySelector('.dsh-t1')||{}).textContent || null,
                                         t2: (h.querySelector('.dsh-t2')||{}).textContent || null })),
               details: bodies.slice(0, 1).map(b => ({ chef: (b.querySelector('.dsh-chef')||{}).textContent || null,
                                                       kit: (b.querySelector('.dsh-kit')||{}).textContent || null,
                                                       desc: ((b.querySelector('.dsh-desc')||{}).textContent || '').slice(0, 90),
                                                       rating: (b.querySelector('.dsh-num')||{}).textContent || null })),
               thumbs: [...document.querySelectorAll('.dsh-th span')].map(s => s.textContent).slice(0, 8),
             };
           }"""
    )
    out["images"] = page.evaluate(
        """() => { const imgs = [...document.querySelectorAll('.dsh-orbit img, .dsh-th img')];
             return { count: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length }; }"""
    )
    try:
        page.locator(ORBIT).first.focus()
        before = out["sr"]
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(900)
        after = page.locator(".dsh-sr").first.inner_text()
        out["interaction_steps"] = before != after
    except Exception as cause:  # noqa: BLE001
        out["interaction_steps"] = f"error: {cause}"
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    report = {"standalone": {}, "assembled": {}, "viewport": {"width": 1280, "height": 900}}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(9000)

        # Standalone: the /lab page mounts the canonical components directly.
        page.goto(args.base_url + "/lab")
        page.wait_for_timeout(1800)
        page.locator(SUSHI).first.scroll_into_view_if_needed()
        page.wait_for_timeout(600)
        report["standalone"]["sushi"] = sushi_report(page)
        page.screenshot(path=str(args.out / "standalone-lab-1280.png"), full_page=True)
        if page.locator(ORBIT).count():
            page.locator(ORBIT).first.scroll_into_view_if_needed()
            page.wait_for_timeout(1200)
            report["standalone"]["orbit"] = orbit_report(page)

        # Assembled: the preserved M2-B artifact.
        page.goto(args.base_url + "/m2b-preview")
        page.wait_for_timeout(1800)
        page.locator("h1").first.scroll_into_view_if_needed()
        page.wait_for_timeout(400)
        if page.locator(SUSHI).count():
            page.locator(SUSHI).first.scroll_into_view_if_needed()
            page.wait_for_timeout(900)
        report["assembled"]["sushi"] = sushi_report(page)
        report["assembled"]["orbit"] = orbit_report(page)
        page.screenshot(path=str(args.out / "assembled-m2b-1280.png"), full_page=True)

        products = page.evaluate("async () => (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json()")
        report["dataMapping"] = {
            "mysqlProducts": [row["name"] for row in products],
            "orbitDishes": [d["t1"] for d in report["standalone"].get("orbit", {}).get("dishes", {}).get("titles", [])],
            "assembledSushiPlates": report["assembled"].get("sushi", {}).get("plate_names", []),
            "standaloneSushiPlates": report["standalone"].get("sushi", {}).get("plate_names", []),
        }
        browser.close()

    (args.out / "fidelity.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({
        "standalone_sushi": report["standalone"].get("sushi", {}).get("present"),
        "assembled_sushi": report["assembled"].get("sushi", {}).get("present"),
        "standalone_orbit": report["standalone"].get("orbit", {}).get("present"),
        "assembled_orbit": report["assembled"].get("orbit", {}).get("present"),
    }, indent=2))


if __name__ == "__main__":
    main()
