#!/usr/bin/env python3
"""Compare the untouched supplied source (temporary harness route /sneaker-original) with the adapted
canonical (/sneaker?mode=fixture): geometry (to the nearest pixel, with reduced motion so nothing animates), computed styles, rendered copy and the interaction affordances must be
identical. Writes both screenshots for visual inspection."""
import argparse, hashlib, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

SELECTORS = [".snp-root", ".snp-eyebrow", ".snp-title", ".snp-desc", ".snp-thumbs", ".snp-stage",
             ".snp-float", ".snp-buy", ".snp-sizes", ".snp-row", ".snp-swatches", ".snp-actions",
             ".snp-cta", ".snp-like", ".snp-stock"]
PROPS = ["fontSize", "fontWeight", "letterSpacing", "textTransform", "color", "backgroundColor",
         "gridTemplateColumns", "alignItems", "justifyContent", "whiteSpace"]


def probe(page):
    return page.evaluate(
        """([sels, props]) => {
             const out = {};
             for (const sel of sels) {
               const el = document.querySelector(sel);
               if (!el) { out[sel] = null; continue; }
               const rect = el.getBoundingClientRect();
               const cs = getComputedStyle(el);
               const styles = {};
               for (const p of props) styles[p] = String(cs[p]).slice(0, 40);
               out[sel] = { box: [rect.x, rect.y, rect.width, rect.height].map(v => Math.round(v)), styles };
             }
             const styleTag = [...document.querySelectorAll('style')].map(s => s.textContent).join('');
             return {
               nodes: out,
               stylesheetSha: [...styleTag].length ? null : null,
               styleLen: styleTag.length,
               copy: {
                 title: (document.querySelector('.snp-title') || {}).textContent,
                 price: (document.querySelector('.snp-price') || {}).textContent,
                 stock: (document.querySelector('.snp-stock') || {}).textContent,
                 sizes: document.querySelectorAll('.snp-size').length,
                 disabledSizes: document.querySelectorAll('.snp-size[disabled]').length,
                 swatches: document.querySelectorAll('.snp-swatch').length,
                 words: [...document.querySelectorAll('.snp-word')].map(e => e.textContent.trim()).join('|'),
                 shoeSrc: (document.querySelector('.snp-float .snp-shoe') || {}).getAttribute?.('src') ?? null,
               },
             };
           }""",
        [SELECTORS, PROPS],
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--base-url", required=True)
    ap.add_argument("--evidence", type=Path, required=True)
    args = ap.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)
    result = {"differences": [], "screenshots": [], "checks": []}

    def check(name, passed, note=""):
        result["checks"].append({"name": name, "passed": bool(passed), "note": str(note)[:300]})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-gpu"])
        for width in (375, 1280):
            shots = {}
            probes = {}
            for label, path in (("original", "/sneaker-original"), ("adapted", "/sneaker?mode=fixture")):
                page = browser.new_page(viewport={"width": width, "height": 900})
                page.emulate_media(reduced_motion="reduce")  # freeze the idle float so geometry is comparable
                page.goto(args.base_url + path)
                page.wait_for_selector("[data-state='ready']")
                page.wait_for_timeout(1600)
                probes[label] = probe(page)
                name = f"{label}-sneaker-product-hero-{width}.png"
                page.screenshot(path=str(out / name), full_page=True)
                shots[label] = name
                page.close()
            result["screenshots"].extend(shots.values())
            a, b = probes["adapted"], probes["original"]
            for sel, node in a["nodes"].items():
                other = b["nodes"].get(sel)
                if other is None or node is None:
                    result["differences"].append({"width": width, "selector": sel, "problem": "missing node"})
                    continue
                if node["box"] != other["box"]:
                    result["differences"].append({"width": width, "selector": sel, "box": [node["box"], other["box"]]})
                for prop, value in node["styles"].items():
                    if other["styles"][prop] != value:
                        result["differences"].append({"width": width, "selector": sel, "property": prop,
                                                      "adapted": value, "original": other["styles"][prop]})
            check(f"geometry and computed styles identical at {width}",
                  not [d for d in result["differences"] if d["width"] == width],
                  [d for d in result["differences"] if d["width"] == width][:3])
            check(f"rendered copy and affordances identical at {width}", a["copy"] == b["copy"],
                  {"adapted": a["copy"], "original": b["copy"]})
            result[f"probe_{width}"] = {"adapted": a["copy"], "original": b["copy"],
                                        "styleLen": [a["styleLen"], b["styleLen"]]}
        version = browser.version
        browser.close()

    result["differences_count"] = len(result["differences"])
    result["canonicalSha"] = hashlib.sha256(Path("foundation/web/src/components/blocks/sneaker-product-hero/sneaker-product-hero.tsx").read_bytes()).hexdigest()
    (out / "report.json").write_text(json.dumps(result, indent=2) + "\n")
    passed = sum(1 for c in result["checks"] if c["passed"])
    print(f"original-vs-adapted: {passed}/{len(result['checks'])} checks, {result['differences_count']} differences, {len(result['screenshots'])} screenshots")
    for d in result["differences"][:5]:
        print("  diff:", d)


if __name__ == "__main__":
    sys.exit(main())
