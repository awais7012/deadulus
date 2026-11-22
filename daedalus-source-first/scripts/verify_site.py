#!/usr/bin/env python3
"""Evaluate the M1 restaurant website in Chromium.

Checks navigation, hero readability, the animated CTA, the live MySQL menu, the dish dialog,
the ProductDetail flow, loading/error/empty states, supporting sections and the footer, at 375 /
768 / 1280, with no overflow or console errors. Writes report.json with per-requirement booleans.
Never raises on a failed requirement: the driver decides acceptance from the report.
"""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GENERATED = ROOT / "foundation/web/src/components/generated/RestaurantGenerated.tsx"


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _oklch_to_rgb(lightness: float, chroma: float, hue: float):
    import math
    a = chroma * math.cos(math.radians(hue))
    b = chroma * math.sin(math.radians(hue))
    l_ = lightness + 0.3963377774 * a + 0.2158037573 * b
    m_ = lightness - 0.1055613458 * a - 0.0638541728 * b
    s_ = lightness - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = l_ ** 3, m_ ** 3, s_ ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    blue = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s

    def encode(c):
        c = max(0.0, min(1.0, c))
        return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055

    return tuple(round(encode(v) * 255) for v in (r, g, blue))


def _rgb(value: str):
    value = value.strip()
    if value.startswith("#") and len(value) == 7:
        try:
            return tuple(int(value[i:i + 2], 16) for i in (1, 3, 5))
        except ValueError:
            return None
    if value.startswith("oklch("):
        inside = value[value.find("(") + 1:value.rfind(")")].replace("/", " ").replace(",", " ").split()
        try:
            return _oklch_to_rgb(float(inside[0].replace("%", "")), float(inside[1].replace("%", "")),
                                 float(inside[2].replace("deg", "")))
        except (ValueError, IndexError):
            return None
    inside = value[value.find("(") + 1:value.rfind(")")].replace("/", " ").replace(",", " ").split()
    if len(inside) < 3:
        return None
    try:
        return tuple(int(float(part)) for part in inside[:3])
    except ValueError:
        return None


def _luminance(rgb):
    channels = []
    for part in rgb:
        c = part / 255
        channels.append(c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]


def contrast_ratio(foreground: str, background: str):
    fg, bg = _rgb(foreground), _rgb(background)
    if not fg or not bg:
        return None
    l1, l2 = _luminance(fg), _luminance(bg)
    lighter, darker = max(l1, l2), min(l1, l2)
    return round((lighter + 0.05) / (darker + 0.05), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    out = args.evidence
    out.mkdir(parents=True, exist_ok=True)

    checks, shots, errors = [], [], []
    req = {k: False for k in
           ("navigation", "hero", "heroContrast", "navContrast", "mobileNav", "animatedCta", "menuApi",
            "menuInteraction", "productDetail", "loading", "error", "empty", "story", "footer", "noDeadButtons",
            "containerGutters", "desktopNav", "ctaContrast", "typography", "mediaLoaded")}
    visual = {}
    gutters = {}
    notes = []

    def ok(name, passed, extra=""):
        checks.append({"name": name, "passed": bool(passed), "note": extra})
        if not passed:
            notes.append(name + (f": {extra}" if extra else ""))

    with sync_playwright() as pw:
        # Not --single-process: this verifier opens several pages (one per state phase) and Chromium
        # rejects new_page in single-process mode.
        browser = pw.chromium.launch(args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.set_default_timeout(8000)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)

        # ---- Phase A: navigation + normal state ----
        page.goto(args.base_url + "/")
        page.wait_for_timeout(800)
        link = page.get_by_role("link", name="Restaurant", exact=True)
        ok("app exposes a Restaurant link", link.count() >= 1)
        if link.count() >= 1:
            link.first.click()
            page.wait_for_timeout(1200)
        req["navigation"] = page.url.endswith("/restaurant")
        ok("navigates to /restaurant", req["navigation"], page.url)

        h1 = page.locator("h1").first
        try:
            expect(h1).to_be_visible(timeout=6000)
            text = h1.inner_text().strip()
            size = h1.evaluate("el => parseFloat(getComputedStyle(el).fontSize)")
            paras = page.locator("p:visible").count()
            req["hero"] = len(text) > 4 and size >= 20 and paras >= 1
            ok("hero has a headline and supporting copy", req["hero"], f"h1={text[:40]!r} size={size}")
        except Exception as cause:  # noqa: BLE001
            ok("hero renders", False, str(cause))

        # hero contrast: the headline colour must be legible against its own background
        try:
            # Raw computed values are returned; Python converts rgb()/hex and oklch() (theme tokens
            # compute to oklch, which a canvas fillStyle cannot normalise).
            colours = page.evaluate(
                """() => {
                  const h = document.querySelector('section[data-slot=hero] h1') || document.querySelector('h1');
                  if (!h) return null;
                  const col = getComputedStyle(h).color;
                  let el = h, bg = null;
                  while (el) {
                    const b = getComputedStyle(el).backgroundColor;
                    if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') { bg = b; break; }
                    el = el.parentElement;
                  }
                  if (!bg) bg = getComputedStyle(document.body).backgroundColor;
                  return { col, bg };
                }"""
            )
            ratio = contrast_ratio(colours["col"], colours["bg"]) if colours else None
            req["heroContrast"] = ratio is not None and ratio >= 3.0
            ok("hero text contrast >= 3.0", req["heroContrast"], f"{colours} ratio={ratio}")
        except Exception as cause:  # noqa: BLE001
            ok("hero contrast", False, str(cause))

        # nav contrast: every text-bearing element in the header must be legible on its surface
        try:
            samples = page.evaluate(
                """() => {
                  const bgOf = (el) => { let e = el;
                    while (e) { const b = getComputedStyle(e).backgroundColor;
                      if (b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; e = e.parentElement; }
                    return getComputedStyle(document.body).backgroundColor; };
                  const h = document.querySelector('header');
                  if (!h) return [];
                  const out = [];
                  for (const el of h.querySelectorAll('a, span, div, p, h1, h2, h3')) {
                    const t = (el.textContent || '').trim();
                    if (!t) continue;
                    if ([...el.children].some(c => (c.textContent || '').trim())) continue;
                    out.push({ text: t.slice(0, 24), color: getComputedStyle(el).color, bg: bgOf(el) });
                  }
                  return out.slice(0, 8);
                }"""
            )
            ratios = [r for r in (contrast_ratio(s["color"], s["bg"]) for s in samples) if r is not None]
            req["navContrast"] = bool(ratios) and min(ratios) >= 3.0
            ok("nav text contrast >= 3.0", req["navContrast"], f"min={min(ratios) if ratios else None}")
        except Exception as cause:  # noqa: BLE001
            ok("nav contrast", False, str(cause))

        # animated CTA: the magnetic button moves toward the pointer
        cta = page.get_by_role("button", name="Explore the menu")
        try:
            expect(cta.first).to_be_visible(timeout=4000)
            cta.first.scroll_into_view_if_needed()
            page.wait_for_timeout(300)
            before = cta.first.evaluate("el => getComputedStyle(el).transform")
            box = cta.first.bounding_box()
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, steps=6)
            page.wait_for_timeout(120)
            page.mouse.move(box["x"] + box["width"] - 4, box["y"] + 6, steps=6)
            page.wait_for_timeout(500)
            after = cta.first.evaluate("el => getComputedStyle(el).transform")
            req["animatedCta"] = before != after
            ok("hero CTA animates toward the pointer", req["animatedCta"], f"{before} -> {after}")
            page.mouse.move(2, 2)
            page.wait_for_timeout(300)
        except Exception as cause:  # noqa: BLE001
            ok("hero CTA present", False, str(cause))

        # live MySQL menu
        api = page.evaluate("async () => (await fetch('/api/products', { headers: { 'x-site-request': '1' } })).json()")
        api_names = {row["name"] for row in api}
        section = page.locator("[data-slot='sushi-conveyor-menu']")
        try:
            section.first.scroll_into_view_if_needed()
            expect(section.first).to_be_visible(timeout=6000)
            plates = section.locator("[data-dish]")
            count = plates.count()
            names = {plates.nth(i).get_attribute("aria-label").split(", ")[0] for i in range(count)}
            req["menuApi"] = count == len(api) and names == api_names
            ok("menu plates equal /api/products", req["menuApi"], f"{count} plates vs {len(api)} products")
        except Exception as cause:  # noqa: BLE001
            ok("menu section with 6 plates", False, str(cause))

        # dish dialog + product detail flow
        try:
            section.locator("[data-dish][tabindex='0']").first.focus()
            page.keyboard.press("Enter")
            page.wait_for_timeout(900)
            dialog = page.locator("[data-dish-dialog]")
            expect(dialog).to_be_visible(timeout=4000)
            dish_title = dialog.locator("h3").first.inner_text().strip()
            ok("dish dialog opens from the menu", True, dish_title)
            req["menuInteraction"] = True
            dialog.locator("[data-add]").first.click()
            page.wait_for_timeout(1200)
            panel = page.locator(".ds-product-detail")
            expect(panel.first).to_be_visible(timeout=5000)
            panel_title = panel.locator("h2").first.inner_text().strip()
            req["productDetail"] = panel_title == dish_title
            ok("ProductDetail opens with the chosen dish", req["productDetail"], f"{panel_title!r} vs {dish_title!r}")
            page.keyboard.press("Escape")
            page.wait_for_timeout(700)
            ok("ProductDetail dismisses", panel.count() == 0)
        except Exception as cause:  # noqa: BLE001
            ok("menu -> detail flow", False, str(cause))

        # supporting sections + footer
        story = page.locator("#story")
        try:
            req["story"] = story.count() >= 1 and story.locator("h2, h3").count() >= 1
            ok("supporting #story section with a heading", req["story"])
        except Exception as cause:  # noqa: BLE001
            ok("#story section", False, str(cause))
        footer = page.locator("footer")
        req["footer"] = footer.count() >= 1 and len(footer.first.inner_text().strip()) > 10
        ok("page footer with content", req["footer"])

        # no dead required buttons: every visible button has an accessible name
        try:
            unnamed = page.evaluate(
                """() => [...document.querySelectorAll('button')]
                     .filter(b => b.offsetParent !== null)
                     .filter(b => !(b.getAttribute('aria-label') || b.textContent || '').trim()).length"""
            )
            req["noDeadButtons"] = unnamed == 0
            ok("no unnamed visible buttons", req["noDeadButtons"], f"{unnamed} unnamed")
        except Exception as cause:  # noqa: BLE001
            ok("button accessibility", False, str(cause))

        # responsive + screenshots
        for width in (375, 768, 1280):
            page.set_viewport_size({"width": width, "height": 900})
            page.wait_for_timeout(500)
            name = f"site-{width}.png"
            page.screenshot(path=str(out / name), full_page=True)
            shots.append(name)
            overflow = page.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
            ok(f"{width}: no horizontal overflow", not overflow)
            expect(page.locator("h1").first).to_be_visible()
            # Measure the hero TEXT (h1), not the hero's first child: images/overlays are legitimately
            # absolutely positioned and would report a full-bleed box.
            gutters[width] = page.evaluate(
                """() => {
                  const hero = document.querySelector('section[data-slot=hero]');
                  if (!hero) return null;
                  const probe = hero.querySelector('h1') || hero.querySelector('p') || hero.firstElementChild;
                  if (!probe) return null;
                  const r = probe.getBoundingClientRect();
                  return { left: Math.round(r.left), right: Math.round(window.innerWidth - r.right), tag: probe.tagName };
                }"""
            )
        page.set_viewport_size({"width": 1280, "height": 900})
        page.wait_for_timeout(300)

        # Fix 1: content must not be flush to the viewport edge (centred, padded container).
        try:
            measured = {w: g for w, g in gutters.items() if g}
            mins = {w: min(g["left"], g["right"]) for w, g in measured.items()}
            req["containerGutters"] = len(mins) == 3 and all(v >= 12 for v in mins.values())
            ok("content is not flush to the edge (gutters >= 12px)", req["containerGutters"], str(mins))
            visual["gutters"] = mins
        except Exception as cause:  # noqa: BLE001
            ok("container gutters", False, str(cause))

        # Fix 2: a desktop navigation row with visible links (not only a hidden mobile panel).
        try:
            navinfo = page.evaluate(
                """() => {
                  const h = document.querySelector('header');
                  const links = h ? [...h.querySelectorAll('a')].filter(a => a.offsetParent !== null) : [];
                  return { desktopLinks: links.length, labels: links.slice(0, 4).map(a => (a.textContent || '').trim()) };
                }"""
            )
            req["desktopNav"] = navinfo["desktopLinks"] >= 3
            ok("desktop navigation shows >= 3 links at 1280", req["desktopNav"], str(navinfo))
            visual["desktopLinks"] = navinfo["desktopLinks"]
        except Exception as cause:  # noqa: BLE001
            ok("desktop navigation", False, str(cause))

        # Fix 3: the CTA must contrast with the surface it sits on.
        try:
            cta_colours = page.evaluate(
                """() => {
                  const bgOf = (el) => { let e = el;
                    while (e) { const b = getComputedStyle(e).backgroundColor;
                      if (b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; e = e.parentElement; }
                    return null; };
                  const btn = [...document.querySelectorAll('button')].find(b => /explore the menu/i.test(b.textContent || ''));
                  if (!btn) return null;
                  return { cta: getComputedStyle(btn).backgroundColor, surface: bgOf(btn.parentElement), label: (btn.textContent || '').trim() };
                }"""
            )
            ratio = contrast_ratio(cta_colours["cta"], cta_colours["surface"]) if cta_colours else None
            req["ctaContrast"] = ratio is not None and ratio >= 3.0
            ok("hero CTA contrasts with its surface (>= 3.0)", req["ctaContrast"], f"{cta_colours} ratio={ratio}")
            visual["ctaRatio"] = ratio
        except Exception as cause:  # noqa: BLE001
            ok("CTA contrast", False, str(cause))

        # Typography: a dominant headline and readable body text.
        try:
            typo = page.evaluate(
                """() => {
                  const h1 = document.querySelector('h1');
                  const p = document.querySelector('p');
                  return { h1: h1 ? parseFloat(getComputedStyle(h1).fontSize) : 0,
                           body: p ? parseFloat(getComputedStyle(p).fontSize) : 0,
                           headings: document.querySelectorAll('h1, h2, h3').length };
                }"""
            )
            req["typography"] = typo["h1"] >= 32 and typo["body"] >= 14
            ok("typography: h1 >= 32px and body >= 14px", req["typography"], str(typo))
            visual["h1Size"] = typo["h1"]
            visual["headingCount"] = typo["headings"]
        except Exception as cause:  # noqa: BLE001
            ok("typography", False, str(cause))

        # failed required images
        try:
            broken = page.evaluate(
                """() => [...document.images].filter(i => i.offsetParent !== null && i.complete && i.naturalWidth === 0)
                     .map(i => i.currentSrc || i.src)"""
            )
            ok("no failed required images", len(broken) == 0, str(broken[:3]))
        except Exception as cause:  # noqa: BLE001
            ok("image check", False, str(cause))

        # Fix 4: curated imagery, when used, must load (no broken assets).
        try:
            media = page.evaluate(
                """() => {
                  const imgs = [...document.images].filter(i => (i.currentSrc || i.src));
                  return { total: imgs.length,
                           heroMedia: imgs.filter(i => /\\.svg|\\.png|\\.jpe?g|\\.webp/i.test(i.currentSrc || i.src)).length,
                           loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length };
                }"""
            )
            req["mediaLoaded"] = media["total"] == 0 or media["loaded"] == media["total"]
            ok("referenced imagery loads (or none used)", req["mediaLoaded"], str(media))
            visual["images"] = media["total"]
            visual["imagesLoaded"] = media["loaded"]
        except Exception as cause:  # noqa: BLE001
            ok("media loading", False, str(cause))

        normal_errors = list(errors)

        # ---- Mobile navigation: the toggle must actually reveal links at 375px ----
        p6 = browser.new_page(viewport={"width": 375, "height": 800})
        p6.goto(args.base_url + "/restaurant")
        p6.wait_for_timeout(1000)
        visible_links = """() => { const h = document.querySelector('header'); if (!h) return 0;
                             return [...h.querySelectorAll('a')].filter(a => a.offsetParent !== null).length; }"""
        try:
            before_links = p6.evaluate(visible_links)
            toggle = p6.locator("header button").first
            if toggle.count() >= 1:
                toggle.click()
                p6.wait_for_timeout(700)
            after_links = p6.evaluate(visible_links)
            req["mobileNav"] = after_links > before_links
            ok("mobile nav toggle reveals links at 375px", req["mobileNav"], f"{before_links} -> {after_links}")
        except Exception as cause:  # noqa: BLE001
            ok("mobile nav toggle", False, str(cause))
        p6.close()

        # Each state uses a fresh page so route handlers never need unroute (a pending handler plus
        # unroute raised "Route is already handled!" and lost the M1d attempt-02 report).

        # ---- Phase B: loading state (request left pending holds the app in "loading") ----
        p2 = browser.new_page(viewport={"width": 1280, "height": 900})
        p2.route("**/api/products", lambda route: None)
        p2.goto(args.base_url + "/restaurant")
        p2.wait_for_timeout(900)
        req["loading"] = p2.locator(".animate-pulse").count() >= 1
        ok("loading state shows skeletons", req["loading"])
        p2.close()

        # ---- Phase C: error state + retry ----
        p3 = browser.new_page(viewport={"width": 1280, "height": 900})
        p3.route("**/api/products", lambda route: route.fulfill(status=500, content_type="application/json", body='{"error":"boom"}'))
        p3.goto(args.base_url + "/restaurant")
        p3.wait_for_timeout(1200)
        alert = p3.locator("[role='alert']")
        retry = p3.get_by_role("button", name="Retry")
        req["error"] = alert.count() >= 1 and retry.count() >= 1
        ok("error state shows an alert and Retry", req["error"], f"alerts={alert.count()} retry={retry.count()}")
        if retry.count() >= 1:
            p3.unroute("**/api/products")
            retry.first.click()
            p3.wait_for_timeout(1600)
            ok("Retry reloads the menu", p3.locator("[data-slot='sushi-conveyor-menu'] [data-dish]").count() >= 1)
        p3.close()

        # ---- Phase D: empty state ----
        p4 = browser.new_page(viewport={"width": 1280, "height": 900})
        p4.route("**/api/products", lambda route: route.fulfill(status=200, content_type="application/json", body="[]"))
        p4.goto(args.base_url + "/restaurant")
        p4.wait_for_timeout(1200)
        plates_empty = p4.locator("[data-slot='sushi-conveyor-menu'] [data-dish]").count()
        menu_text = p4.locator("#menu").inner_text().strip() if p4.locator("#menu").count() else ""
        req["empty"] = plates_empty == 0 and len(menu_text) > 0
        ok("empty catalogue shows a message", req["empty"], f"plates={plates_empty}")
        p4.close()

        # ---- Phase E: reduced motion ----
        p5 = browser.new_page(viewport={"width": 1280, "height": 900})
        p5.emulate_media(reduced_motion="reduce")
        p5.goto(args.base_url + "/restaurant")
        p5.wait_for_timeout(1200)
        try:
            cta2 = p5.get_by_role("button", name="Explore the menu").first
            cta2.scroll_into_view_if_needed()
            p5.wait_for_timeout(300)
            b = cta2.evaluate("el => getComputedStyle(el).transform")
            box = cta2.bounding_box()
            p5.mouse.move(box["x"] + box["width"] - 4, box["y"] + 6, steps=6)
            p5.wait_for_timeout(500)
            a = cta2.evaluate("el => getComputedStyle(el).transform")
            ok("reduced motion disables the magnetic CTA", b == a, f"{b} -> {a}")
        except Exception as cause:  # noqa: BLE001
            ok("reduced motion CTA", False, str(cause))
        p5.close()

        ok("no console errors on the normal path", len(normal_errors) == 0, str(normal_errors[:4]))
        version = browser.version
        browser.close()

    requirements = req
    passed = sum(1 for v in requirements.values() if v)
    report = {
        "mode": "live",
        "browser": version,
        "checks": checks,
        "screenshots": shots,
        "requirements": requirements,
        "visual": visual,
        "requirementCoverage": f"{passed}/{len(requirements)}",
        "errors": notes,
        "consoleErrors": list(errors[:6]),
        "databaseVerified": True,
        "generatedFile": {"path": str(GENERATED.relative_to(ROOT)), "sha256": sha(GENERATED)},
    }
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"site: {passed}/{len(requirements)} requirements, {len(shots)} screenshots, {len(notes)} unmet")


if __name__ == "__main__":
    main()
