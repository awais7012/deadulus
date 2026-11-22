#!/usr/bin/env python3
"""Independent visual acceptance gate. Separates visual quality from functional and source-fidelity
results and never lets a functional pass stand in for a visual one.

Scores seven categories 0-5 from measurable properties of the rendered page, prints the verdict and
writes visual-report.json (plus per-width screenshots) into the evidence directory.
"""
import argparse, json, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

LEAKS = ["sha256", "block.sneaker", "schema", "test data", "mysql", "express", "component source", "hashes",
         "registry", "provenance", "pottery", "seed-footwear", "unsupported in this source", "scoped controller stylesheet"]
CLAIMS = ["free shipping", "order now", "buy now", "add to cart", "in stock", "available in", "made in", "handcrafted", "crafted in"]
PROBE = """() => {
  const px = (v) => parseFloat(v) || 0;
  const cs = (sel, p) => { const el = document.querySelector(sel); return el ? getComputedStyle(el)[p] : null; };
  const boxes = [...document.querySelectorAll('header,section,footer')].map(el => { const r = el.getBoundingClientRect();
    return { h: Math.round(r.height), pad: Math.round(px(getComputedStyle(el).paddingTop)), tag: el.tagName.toLowerCase() }; });
  const hero = document.querySelector('.snp-root');
  const imgs = [...document.querySelectorAll('img')].map(i => i.getAttribute('src') || '');
  const bgs = [...document.querySelectorAll('*')].map(e => getComputedStyle(e).backgroundImage).filter(v => v && v !== 'none');
  const sizes = [...document.querySelectorAll('h1,h2,h3,p,dd,dt,span')].map(e => Math.round(px(getComputedStyle(e).fontSize))).filter(n => n > 0);
  const chromatic = new Set([...document.querySelectorAll('*')].slice(0, 500).map(e => {
    const m = getComputedStyle(e).backgroundColor.match(/[\\d.]+%?\\s+[\\d.]+%?\\s+[\\d.]+%?/); return m ? m[0].split(/\\s+/).slice(1).join(',') : null;
  }).filter(Boolean));
  return { pageH: document.documentElement.scrollHeight, heroH: hero ? Math.round(hero.getBoundingClientRect().height) : 0,
    titlePx: px(cs('.snp-title','fontSize')), h1Px: px(cs('h1','fontSize')), minText: Math.min(...sizes), sizes: [...new Set(sizes)].length,
    fonts: [...new Set([...document.querySelectorAll('*')].slice(0,300).map(e => getComputedStyle(e).fontFamily.split(',')[0]))],
    photos: imgs.filter(s => /\\.(jpe?g|png|webp)/i.test(s)).length + bgs.filter(s => /\\.(jpe?g|png|webp)/i.test(s)).length,
    placeholders: imgs.filter(s => /silhouette|placeholder/i.test(s)).length + bgs.filter(s => /silhouette|placeholder/i.test(s)).length,
    boxes, chromatic: chromatic.size, text: document.body.innerText };
}"""

def score(rubric, name, value, of=5):
    rubric[name] = {"score": value, "of": of}

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--base-url", required=True); ap.add_argument("--route", default="/generated-product")
    ap.add_argument("--evidence", type=Path, required=True)
    a = ap.parse_args(); out = a.evidence; out.mkdir(parents=True, exist_ok=True)
    issues, rubric, shots = [], {}, []
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--disable-gpu"]); p = b.new_page(viewport={"width":1280,"height":900})
        p.goto(a.base_url + a.route); p.wait_for_selector("[data-state='ready']", timeout=12000); p.wait_for_timeout(1800)
        m = p.evaluate(PROBE)
        for w in (375, 768, 1280):
            p.set_viewport_size({"width": w, "height": 900}); p.wait_for_timeout(400)
            name = f"visual-acceptance-{w}.png"; p.screenshot(path=str(out/name), full_page=True); shots.append(name)
        overflow = p.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        b.close()

    # 1 imagery — real photographs, not stand-ins
    score(rubric, "imagery", 5 if (m["photos"] >= 1 and m["placeholders"] == 0) else (2 if m["photos"] >= 1 else 0))
    if rubric["imagery"]["score"] <= 2:
        issues.append(f"imagery: {m['photos']} photographs, {m['placeholders']} placeholder assets on the customer page")
    # 2 colour harmony — a page needs some chroma, not a grey document
    score(rubric, "colourHarmony", 5 if m["chromatic"] >= 4 else (3 if m["chromatic"] >= 2 else 1))
    if rubric["colourHarmony"]["score"] <= 3: issues.append(f"colour: only {m['chromatic']} distinct surface colours")
    # 3 typography — a display anchor, a restrained scale, no micro text
    tscore = 0
    if m["titlePx"] >= 24: tscore += 2
    if m["h1Px"] and m["h1Px"] <= m["titlePx"]: tscore += 2
    if m["minText"] >= 11: tscore += 1
    score(rubric, "typography", min(tscore, 5))
    if rubric["typography"]["score"] < 4: issues.append(f"typography: h1 {m['h1Px']}px vs product title {m['titlePx']}px, min text {m['minText']}px")
    # 4 hierarchy — the hero should be the anchor of the page
    share = (m["heroH"] / m["pageH"]) if m["pageH"] else 0
    score(rubric, "hierarchy", 5 if share >= 0.6 else (3 if share >= 0.4 else 1))
    if share < 0.6: issues.append(f"hierarchy: hero is {round(share*100)}% of a {m['pageH']}px page")
    # 5 section rhythm — distinguishable sections with varied spacing
    pads = {box["pad"] for box in m["boxes"]}
    score(rubric, "sectionRhythm", 5 if len(m["boxes"]) >= 4 and len(pads) >= 3 else (3 if len(m["boxes"]) >= 3 else 1))
    if rubric["sectionRhythm"]["score"] < 4: issues.append(f"rhythm: {len(m['boxes'])} sections, {len(pads)} distinct paddings")
    # 6 responsive
    score(rubric, "responsive", 5 if not overflow else 0)
    if overflow: issues.append("responsive: horizontal overflow at one of 375/768/1280")
    # 7 customer content accuracy
    low = m["text"].lower()
    leaks = sorted({w for w in LEAKS if w in low}); claims = sorted({w for w in CLAIMS if w in low})
    cscore = 5 - (2 if leaks else 0) - (3 if claims else 0)
    score(rubric, "contentAccuracy", max(cscore, 0))
    if leaks: issues.append(f"content: internal diagnostics exposed ({', '.join(leaks[:4])})")
    if claims: issues.append(f"content: unbacked claims ({', '.join(claims[:4])})")

    total = sum(entry["score"] for entry in rubric.values())
    passed = (rubric["imagery"]["score"] >= 3 and rubric["contentAccuracy"]["score"] >= 4 and rubric["responsive"]["score"] >= 3 and total >= 22)
    report = {"visualAcceptance": "PASSED" if passed else "FAILED", "verdict": "PASSED" if passed else "FAILED",
              "total": total, "of": 35, "rubric": rubric, "issues": issues, "screenshots": shots,
              "measurements": {k: m[k] for k in ("pageH","heroH","titlePx","h1Px","minText","fonts","photos","placeholders","chromatic")},
              "thresholds": "PASSED requires imagery>=3, contentAccuracy>=4, responsive>=3 and total>=22"}
    (out / "visual-report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"visual acceptance: {report['visualAcceptance']} ({total}/35)")
    for issue in issues: print("  -", issue)
    return 0 if passed else 1

if __name__ == "__main__":
    sys.exit(main())
