#!/usr/bin/env python3
"""R0.3 -- calibrate the todo tests against the P1 artifacts that have human verdicts.

Runs the todo suite (T1..T4) on each P1 final artifact, compares to the operator's
create/read/update/delete verdicts, and writes evaluation/calibration/tests-vs-human.md.

Acceptance (fixed by the spec): >= 85% agreement on decided cases and NOT_FOUND on
at most 20% of cases.

Never writes into results/. Test bugs may be fixed during R0 only; every fix is logged.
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

import check as checkmod  # noqa: E402
import eval_suite  # noqa: E402

FEATURE_TO_CRUD = {"T1 create": "create", "T2 read": "read",
                   "T3 update": "update", "T4 delete": "delete"}


def p1_artifacts():
    out = []
    for slug_dir in sorted((ROOT / "results").iterdir()):
        if not slug_dir.is_dir():
            continue
        pdir = slug_dir / "p1-todo-vanilla"
        if not pdir.exists():
            continue
        for tdir in sorted(pdir.glob("trial-*"), key=lambda p: int(p.name.split("-")[1])):
            tj = tdir / "trial.json"
            if not tj.exists():
                continue
            rec = json.loads(tj.read_text())
            vpath = tdir / "verdict.json"
            verdict = json.loads(vpath.read_text()) if vpath.exists() else {}
            out.append({"slug": rec["slug"], "trial": rec["trial"],
                        "attempt": rec["attempts_used"],
                        "adir": tdir / f"attempt-{rec['attempts_used']}",
                        "tdir": tdir, "verdict": verdict})
    return out


def main() -> int:
    from playwright.sync_api import sync_playwright

    arts = p1_artifacts()
    rows, missing = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for art in arts:
                idx = art["adir"] / "index.html"
                if not idx.exists():
                    rows.append({**art, "features": [], "note": "no index.html"})
                    continue
                with checkmod.serve(art["adir"]) as url:
                    feats = eval_suite.run_suite("todo", url, browser)
                rows.append({**art, "features": feats})
        finally:
            browser.close()

    out = ["# Test calibration -- todo tests (T1-T4) vs the operator's P1 CRUD verdicts", "",
           f"_Generated {datetime.now(timezone.utc).isoformat(timespec='seconds')}._", "",
           "FAIL = control found and used, effect did not happen. NOT_FOUND = control could not",
           "be located; never counted as FAIL. 'undecided' = no human verdict for that trial yet.",
           "", "| model | trial | feature | test | human | counts? |", "|---|---|---|---|---|---|"]
    decided = agreed = 0
    nf = total = 0
    disagreements = []
    for r in rows:
        crud = (r["verdict"].get("crud") or {})
        has_verdict = r["verdict"].get("status") == "recorded"
        if not has_verdict:
            missing.append(f"results/{r['slug']}/p1-todo-vanilla/trial-{r['trial']}")
        for f in r.get("features", []):
            key = FEATURE_TO_CRUD.get(f["feature"])
            if key is None:
                continue
            total += 1
            human = crud.get(key)
            if f["status"] == "NOT_FOUND":
                nf += 1
            counts, verdict_txt = "", ""
            if not has_verdict or human in (None, "n/a"):
                verdict_txt = "undecided"
            elif f["status"] == "NOT_FOUND":
                verdict_txt = "not counted"
            else:
                want = "yes" if f["status"] == "PASS" else "no"
                decided += 1
                if want == human:
                    agreed += 1
                    verdict_txt = "agree"
                else:
                    verdict_txt = "**DIFFER**"
                    disagreements.append((r["slug"], r["trial"], f["feature"],
                                          f["status"], human, f["detail"]))
            counts = verdict_txt
            out.append(f"| {r['slug']} | {r['trial']} | {f['feature']} | {f['status']} | "
                       f"{human} | {counts} |")

    agree_pct = (100.0 * agreed / decided) if decided else 0.0
    nf_pct = (100.0 * nf / total) if total else 0.0
    out += ["", "## Numbers", "",
            f"- decided cases: **{decided}** (agreed {agreed})",
            f"- agreement on decided cases: **{agree_pct:.1f}%** (acceptance: >= 85%)",
            f"- NOT_FOUND: **{nf}/{total} = {nf_pct:.1f}%** (acceptance: <= 20%)", "",
            "## Disagreements", ""]
    if disagreements:
        for d in disagreements:
            out.append(f"- {d[0]} trial {d[1]}: `{d[2]}` test={d[3]} human={d[4]} - {d[5]}")
    else:
        out.append("- none")
    out += ["", "## P1 artifacts still lacking a human verdict (operator must score these)", ""]
    if missing:
        out += [f"- `{m}`" for m in missing]
    else:
        out.append("- none")

    path = EVAL / "calibration" / "tests-vs-human.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(out) + "\n")
    print("\n".join(out[-30:]))
    print(f"\nwrote {path}")
    print(f"ACCEPTANCE: agreement {agree_pct:.1f}% (need >=85) | NOT_FOUND {nf_pct:.1f}% (need <=20)")
    return 0 if (agree_pct >= 85.0 and nf_pct <= 20.0) else 1


if __name__ == "__main__":
    sys.exit(main())
