#!/usr/bin/env python3
"""Run the FROZEN feature suite and capture screenshots on rebuilt artifacts.

Covers every trial under results-fixed/ (the repaired trials and the rebuilt
attempt-1s), using the final attempt's build. Writes evaluation/results/<trial-key>.tests.json
and evaluation/screens/<blind-id>/ so the blinded judge can score them.

Does not change any result or label under results/ or results-fixed/.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(RUNNER))
sys.path.insert(0, str(EVAL / "tests"))

import eval_suite  # noqa: E402

SUITE = {"p2": "todo", "p3": "ecommerce"}


def blind_map():
    p = EVAL / "blind-map.json"
    return json.loads(p.read_text()) if p.exists() else {}


def main():
    blind = {v["trial_key"]: k for k, v in blind_map().items()}
    fixed = ROOT / "results-fixed"
    done = []
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for tjson in sorted(fixed.glob("*/*/trial-*/trial.json")):
                rec = json.loads(tjson.read_text())
                slug = rec["slug"]
                pdir = tjson.parent.parent.name
                prompt_id = rec["prompt_id"]
                trial = rec["trial"]
                key = f"{slug}__{prompt_id}__trial-{trial}"
                bid = blind.get(key)
                k = rec["attempts_used"]
                adir = tjson.parent / f"attempt-{k}"
                out = {"key": key, "blind_id": bid, "suite": SUITE[prompt_id],
                       "trial": trial, "attempt": k, "mode": "react",
                       "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                       "features": [], "screenshots": [], "server": ""}
                if not (adir / "dist" / "index.html").exists():
                    out["note"] = "no built artifact for the final attempt"
                else:
                    with eval_suite.serve_website(adir, "react") as (url, note):
                        out["url"] = url
                        out["server"] = note
                        out["features"] = eval_suite.run_suite(SUITE[prompt_id], url, browser)
                        out["screenshots"] = eval_suite.capture(
                            browser, url, SUITE[prompt_id], EVAL / "screens" / (bid or key))
                p = EVAL / "results" / f"{key}.tests.json"
                p.write_text(json.dumps(out, indent=2))
                req = [f for f in out["features"] if f.get("required")]
                npass = sum(1 for f in req if f["status"] == "PASS")
                nnf = sum(1 for f in req if f["status"] == "NOT_FOUND")
                print(f"  {slug:<22} {prompt_id} trial {trial}: {npass}/{len(req)} PASS, "
                      f"{nnf} NOT_FOUND [{bid}]")
                done.append(out)
        finally:
            browser.close()
    print(f"\nevaluated {len(done)} rebuilt trials")
    (EVAL / "fixed-eval-summary.json").write_text(json.dumps(done, indent=2))


if __name__ == "__main__":
    main()
