#!/usr/bin/env python3
"""Run v2 e-commerce checks on every artifact that contains real model code.

Local artifacts come from results-fixed/ (template-default builds excluded by the
gate); the paid artifact comes from results-paid/. Frozen results are read from
evaluation/results, evaluation/results-e7 and the paid trial dir.

Writes only to evaluation/v2/results/. Nothing existing is modified.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent          # evaluation/v2
ROOT = HERE.parents[1]                          # project root
RUNNER = ROOT / "runner"
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(RUNNER))
sys.path.insert(0, str(EVAL / "tests"))
sys.path.insert(0, str(HERE))

import check as checkmod  # noqa: E402
import ecommerce_v2  # noqa: E402
from helpers import Ctx, install_handlers  # noqa: E402


def discover():
    out = []
    for base in ("results-fixed", "results"):
        for tj in sorted((ROOT / base).glob("*/p3-storefront/trial-*/trial.json")):
            rec = json.loads(tj.read_text())
            adir = tj.parent / f"attempt-{rec['attempts_used']}"
            if not (adir / "dist" / "index.html").exists():
                continue
            gate = checkmod.template_default_gate(adir, ROOT / "runner/.cache/vite-react")
            if gate["flagged"]:
                continue
            key = f"{rec['slug']}__p3__trial-{rec['trial']}"
            if any(k[0] == key for k in out):
                continue
            out.append((key, adir / "dist", base))
    paid = ROOT / "results-paid/openai-gpt-6-luna/p3-ecommerce-react/trial-1/attempt-1/dist"
    if (paid / "index.html").exists():
        out.append(("openai-gpt-6-luna__p3__trial-1", paid, "results-paid"))
    return out


import re


def _code(name: str) -> str:
    m = re.search(r"E\d+", name or "")
    return m.group(0) if m else name


def frozen_for(key: str):
    """(E1-E6 statuses by code, E7 status) as recorded by the frozen suite."""
    if key.startswith("openai-gpt-6-luna"):
        d = ROOT / "results-paid/openai-gpt-6-luna/p3-ecommerce-react/trial-1"
        feats = json.loads((d / "features.json").read_text()) if (d / "features.json").exists() else {}
        e7 = json.loads((d / "e7.json").read_text()) if (d / "e7.json").exists() else {}
    else:
        p = EVAL / "results" / f"{key}.tests.json"
        feats = json.loads(p.read_text()) if p.exists() else {}
        q = EVAL / "results-e7" / f"{key}.json"
        e7 = json.loads(q.read_text()) if q.exists() else {}
    req = [f for f in feats.get("features", []) if f.get("required")]
    return {_code(f["feature"]): f["status"] for f in req}, e7.get("status")


def main():
    out_dir = EVAL / "v2" / "results"
    out_dir.mkdir(parents=True, exist_ok=True)
    rows = []
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for key, dist, base in discover():
                res = {}
                with checkmod.serve(dist) as url:
                    for name, fn in ecommerce_v2.CHECKS:
                        ctxp = browser.new_context(viewport={"width": 1280, "height": 800})
                        page = ctxp.new_page(); page.set_default_timeout(9000)
                        ctx = Ctx(page=page, base_url=url)
                        install_handlers(ctx)
                        try:
                            page.goto(url, wait_until="load"); page.wait_for_timeout(300)
                            page.evaluate("() => { try { localStorage.clear(); } catch(e){} }")
                            r = fn(ctx)
                            res[name] = {"status": r.status, "detail": r.detail}
                        except Exception as exc:
                            res[name] = {"status": "HARNESS_ERROR",
                                         "detail": f"{type(exc).__name__}: {exc}"}
                        finally:
                            ctxp.close()
                (out_dir / f"{key}.json").write_text(json.dumps(
                    {"key": key, "base": base, "created_at":
                     datetime.now(timezone.utc).isoformat(timespec="seconds"),
                     "checks": res}, indent=2))
                print(f"{key:<34}", " ".join(f"{n.split()[0]}={v['status'][:4]}"
                                             for n, v in res.items()))
                rows.append((key, base, res))
        finally:
            browser.close()

    print("\n=== frozen vs v2 ===")
    print(f"{'artifact':<34}{'frozen E1-E6':<22}{'frozen E7':<14}{'v2 E1-E6':<22}{'v2 E7':<12}changes")
    up = down = same = 0
    detail_changes = []
    for key, base, res in rows:
        froz, f7 = frozen_for(key)
        v2 = {_code(n): v["status"] for n, v in res.items()}
        f_pass = sum(1 for s in froz.values() if s == "PASS")
        v_pass = sum(1 for c, s in v2.items() if c != "E7" and s == "PASS")
        f_str = f"{f_pass}/{len(froz) or 0}"
        v_str = f"{v_pass}/{sum(1 for c in v2 if c != 'E7')}"
        ch = []
        for code, st in v2.items():
            old = f7 if code == "E7" else froz.get(code)
            if old is None:
                continue
            if old != st:
                ch.append(f"{code}:{old}->{st}")
                if st == "PASS" and old in ("FAIL", "NOT_FOUND"):
                    up += 1
                elif old == "PASS" and st in ("FAIL", "NOT_FOUND"):
                    down += 1
        print(f"{key:<34}{f_str:<22}{str(f7):<14}{v_str:<22}{v2.get('E7','-'):<12}"
              f"{', '.join(ch) or '-'}")
        detail_changes.append((key, ch))
    print(f"\nchanges: {up} improved, {down} regressed")
    (EVAL / "v2" / "comparison.json").write_text(json.dumps(
        {"up": up, "down": down, "rows": detail_changes}, indent=2))


if __name__ == "__main__":
    main()
