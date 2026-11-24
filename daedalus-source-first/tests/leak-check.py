#!/usr/bin/env python3
"""Criterion (g): a page must not carry the other content set's strings. No model, no network.

  python3 tests/leak-check.py --results docs/part5-results.json     # offline, on saved DOM text
  python3 tests/leak-check.py --url http://127.0.0.1:PORT/generated-product --page shirt
"""
import argparse, json, sys
from pathlib import Path

SNEAKER = ["Kestrel", "Vapor Pace", "KESTREL", "Onyx", "Trail", "250", "265", "220",
           "springy foam core", "featherweight knit"]
SHIRT = ["XYZ", "Everyday Oxford", "Weekend Tee", "Field Shirt", "59", "29", "45"]

def check(kind, text):
    forbidden = SNEAKER if kind == "shirt" else SHIRT
    low = (text or "").lower()
    hits = [s for s in forbidden if s.lower() in low]
    return {"page": kind, "hits": hits, "pass": not hits}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--results"); ap.add_argument("--url"); ap.add_argument("--page", choices=["shirt", "sneaker"])
    ap.add_argument("--out", default="docs/leak-check-results.json")
    a = ap.parse_args()
    out = {"criterion": "g", "runs": []}
    if a.results:
        data = json.loads(Path(a.results).read_text())
        for kind in ("sneaker", "shirt"):
            text = (data.get("pages", {}).get(kind) or {}).get("text") or ""
            out["runs"].append(check(kind, text))
    else:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch(args=["--disable-gpu"])
            p = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
            p.goto(a.url, wait_until="load"); p.wait_for_timeout(2500)
            out["runs"].append(check(a.page, p.evaluate("() => document.body.innerText")))
            b.close()
    out["summary"] = {"pass": all(r["pass"] for r in out["runs"]),
                      "failing": [r["page"] for r in out["runs"] if not r["pass"]]}
    Path(a.out).write_text(json.dumps(out, indent=1) + "\n")
    for r in out["runs"]:
        print(f"  {r['page']:8s} {'PASS' if r['pass'] else 'FAIL'}  hits={r['hits']}")
    return 0 if out["summary"]["pass"] else 1

if __name__ == "__main__":
    sys.exit(main())
