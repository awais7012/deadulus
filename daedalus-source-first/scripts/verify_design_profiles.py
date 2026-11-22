"""Exercise profile tokens on the built product dialog and submit button in Chromium."""
import argparse
import asyncio
import json
from pathlib import Path

from playwright.async_api import async_playwright, expect

from verify_intake import fixture_routes

PROFILES = ("minimal", "editorial", "luxury", "modern-saas", "glassmorphism",
            "dark-technical", "warm-consumer", "educational", "corporate")


async def run(out):
    out.mkdir(parents=True, exist_ok=True)
    if any(out.iterdir()):
        raise ValueError("Choose a fresh directory for profile evidence")
    checks = {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=["--single-process", "--in-process-gpu", "--disable-gpu"])
        page = await browser.new_page(viewport={"width": 768, "height": 820})
        problems = []
        page.on("pageerror", lambda error: problems.append(str(error)))
        await page.route("**/*", fixture_routes({"products": "ready", "chat": "ok"}))
        await page.goto("http://intake.test/lab")
        for profile in PROFILES:
            await page.evaluate("p => document.documentElement.dataset.designProfile = p", profile)
            await page.get_by_role("button", name="View Caramel roast").click()
            dialog = page.get_by_role("dialog")
            await expect(dialog).to_be_visible()
            await page.wait_for_timeout(300)
            result = await page.evaluate("""() => {
              const read = (e, p) => getComputedStyle(e).getPropertyValue(p).trim();
              const modal = document.querySelector('[role="dialog"]');
              const button = document.querySelector('.ds-send');
              const canvas = document.createElement('canvas').getContext('2d');
              function luminance(color) {
                canvas.fillStyle = color;
                canvas.fillRect(0,0,1,1);
                const [r,g,b] = Array.from(canvas.getImageData(0,0,1,1).data).map(x => {
                  const n = x/255;
                  return n <= 0.04045 ? n/12.92 : ((n + 0.055)/1.055)**2.4;
                });
                return r*0.2126 + g*0.7152 + b*0.0722;
              }
              function contrast(x,y) {
                const a = luminance(x), b = luminance(y);
                return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
              }
              return {
                primary:read(button, '--primary'), buttonBackground:read(button,'background-color'),
                headingFont:read(modal.querySelector('h2'),'font-family'),
                buttonContrast:contrast(read(button,'color'),read(button,'background-color')),
                dialogContrast:contrast(read(modal,'color'),read(modal,'background-color')),
                descriptionContrast:contrast(read(modal.querySelector('p'),'color'),read(modal,'background-color')),
                motion:read(modal,'--ds-motion-duration'), overflow:document.documentElement.scrollWidth > innerWidth
              };
            }""")
            assert result["motion"].endswith("s") and not result["overflow"], result
            assert min(result[key] for key in ("buttonContrast", "dialogContrast", "descriptionContrast")) >= 4.5, (profile, result)
            await page.screenshot(path=out / f"{profile}.png")
            await page.keyboard.press("Escape")
            await expect(dialog).to_have_count(0)
            checks[profile] = result
        assert len({r["buttonBackground"] for r in checks.values()}) == len(PROFILES)
        await page.emulate_media(reduced_motion="reduce")
        assert await page.evaluate("parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ds-motion-duration'))") == 0
        assert not problems, problems
        await browser.close()
    (out / "report.json").write_text(json.dumps(checks, indent=2) + "\n")
    print(f"{len(checks)} profiles passed computed text contrast, portal inheritance and layout checks")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--evidence", type=Path, required=True)
    asyncio.run(run(parser.parse_args().evidence))
