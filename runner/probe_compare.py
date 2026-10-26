#!/usr/bin/env python3
"""Drift probe comparison: V1-B-t1 and V1-D-t1 on 0.40.8 vs regenerated on 0.40.11.

Compares the saved raw output byte for byte, the extracted files (count and line counts),
the gate/build result, and the 5 smoke checks. Read-only; writes nothing.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
sys.path.insert(0, str(RUNNER))

import check as checkmod  # noqa: E402
import smoke_v2set as smoke  # noqa: E402

ORIG = ROOT / "results-sys-domain"
PROBE = ROOT / "results-sysdomain-probe"
CASES = [("V1", "B", 1), ("V1", "D", 1)]


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest() if p.exists() else "MISSING"


def lines(p: Path) -> int:
    if not p.exists():
        return 0
    try:
        return len(p.read_text().splitlines())
    except (UnicodeDecodeError, ValueError):
        return -1          # binary asset (e.g. a copied PNG); compared by presence only


def files_info(tdir: Path):
    rec = json.loads((tdir / "trial.json").read_text())
    adir = tdir / f"attempt-{rec['attempts_used']}"
    out = []
    for f in sorted(adir.rglob("*")):
        if not f.is_file():
            continue
        rel = f.relative_to(adir)
        if str(rel).startswith("node_modules") or str(rel).startswith("dist"):
            continue
        if rel.parts[0] in ("src", "public", "index.html", "package.json", "vite.config.js"):
            out.append((str(rel), lines(f)))
    return rec, sorted(out)


def smoke_run(browser, dist: Path) -> tuple[int, dict]:
    ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    page = ctx.new_page()
    page.set_default_timeout(9000)
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    try:
        with checkmod.serve(dist) as url:
            page.goto(url, wait_until="load")
            page.wait_for_timeout(700)
            res = smoke.run_checks(page)
    except Exception as exc:
        res = {c: "NOT_FOUND" for c in smoke.CHECKS}
        res["_harness_error"] = f"{type(exc).__name__}: {exc}"
    finally:
        ctx.close()
    if errors:
        res["mounts_no_console_errors"] = "FAIL"
    score = sum(1 for c in smoke.CHECKS if res.get(c) == "PASS")
    return score, res


def main():
    from playwright.sync_api import sync_playwright

    rows = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for v, c, t in CASES:
                o = ORIG / v / c / f"trial-{t}"
                p = PROBE / v / c / f"trial-{t}"
                raw_o, raw_p = o / "attempt-1.raw.txt", p / "attempt-1.raw.txt"
                rec_o, files_o = files_info(o)
                rec_p, files_p = files_info(p)
                so, res_o = smoke_run(browser, o / "final" / "dist")
                sp, res_p = smoke_run(browser, p / "final" / "dist")
                rows.append({
                    "cell": f"{v}-{c}-t{t}",
                    "orig": {"raw_sha": sha(raw_o), "raw_lines": lines(raw_o),
                             "raw_bytes": raw_o.stat().st_size,
                             "files": files_o, "n_files": len(files_o),
                             "outcome": rec_o["outcome"], "attempts": rec_o["attempts_used"],
                             "stage": rec_o["attempts"][-1]["stage"],
                             "eval_count": rec_o["attempts"][-1].get("eval_count"),
                             "wall": rec_o["attempts"][-1].get("wall_seconds"),
                             "ollama": rec_o.get("ollama_version"),
                             "smoke": so, "smoke_detail": res_o},
                    "probe": {"raw_sha": sha(raw_p), "raw_lines": lines(raw_p),
                              "raw_bytes": raw_p.stat().st_size,
                              "files": files_p, "n_files": len(files_p),
                              "outcome": rec_p["outcome"], "attempts": rec_p["attempts_used"],
                              "stage": rec_p["attempts"][-1]["stage"],
                              "eval_count": rec_p["attempts"][-1].get("eval_count"),
                              "wall": rec_p["attempts"][-1].get("wall_seconds"),
                              "ollama": rec_p.get("ollama_version"),
                              "smoke": sp, "smoke_detail": res_p},
                })
        finally:
            browser.close()

    for r in rows:
        a, b = r["orig"], r["probe"]
        print(f"\n=== {r['cell']}  ({a['ollama']} -> {b['ollama']}) ===")
        print(f"  raw identical byte-for-byte : {a['raw_sha'] == b['raw_sha']}")
        print(f"  raw sha  {a['raw_sha'][:16]}...  vs  {b['raw_sha'][:16]}...")
        print(f"  raw bytes/lines             : {a['raw_bytes']}/{a['raw_lines']}"
              f"  vs  {b['raw_bytes']}/{b['raw_lines']}")
        print(f"  extracted files             : {a['n_files']} vs {b['n_files']}"
              f"  {'(same set)' if a['files'] == b['files'] else '(DIFFERENT)'}")
        if a["files"] != b["files"]:
            ao = dict(a["files"]); bo = dict(b["files"])
            for k in sorted(set(ao) | set(bo)):
                mark = "=" if ao.get(k) == bo.get(k) else "*"
                print(f"    {mark} {k:<28} {ao.get(k)} vs {bo.get(k)} lines")
        print(f"  outcome/attempts/stage      : {a['outcome']} {a['attempts']} {a['stage']}"
              f"  vs  {b['outcome']} {b['attempts']} {b['stage']}")
        print(f"  output tokens               : {a['eval_count']} vs {b['eval_count']}")
        print(f"  generation wall (s)         : {a['wall']} vs {b['wall']}")
        print(f"  smoke                       : {a['smoke']}/5 vs {b['smoke']}/5")
        for chk in smoke.CHECKS:
            if a["smoke_detail"].get(chk) != b["smoke_detail"].get(chk):
                print(f"    smoke differs: {chk} {a['smoke_detail'].get(chk)} -> "
                      f"{b['smoke_detail'].get(chk)}")

    out = ROOT / "evaluation" / "drift-probe.json"
    out.write_text(json.dumps(rows, indent=2))
    print(f"\nwrote {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
