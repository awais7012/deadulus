#!/usr/bin/env python3
"""Stage 19 analysis: per-arm/per-task means, taxonomy, providers — and the pre-registered SECONDARY
extraction.

PRIMARY (the result): the frozen strict extractor, as run.
SECONDARY (robustness note): a tolerant extractor that also accepts a bare `// filepath: <path>` label
without a surrounding fence, applied OFFLINE to the stored raw responses. It never replaces the primary.

  python3 evaluation_agent/stage19_analysis.py
"""
from __future__ import annotations

import json
import re
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))

from daedalus_agent import checks as checks_mod      # noqa: E402
from daedalus_agent import config as cfg             # noqa: E402
from daedalus_agent.sandbox import ensure_node_modules_cache  # noqa: E402

ROOT = REPO / "agent-system" / "runs" / "HOSTED-KIMI-K3"
COSTS = REPO / "logs" / "stage19-costs.json"
OUT = REPO / "logs" / "stage19-analysis.json"
TASKS = ["dev-booking-1", "dev-dashboard-1", "dev-blog-1", "dev-quiz-1"]
ARMS = ["A1", "B"]

_PATH = re.compile(r"^\s*(?://|/\*|<!--|#)\s*(?:filepath\s*:\s*)?([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)\s*(?:\*/|-->)?\s*$")


def tolerant_extract(text: str, out_dir: Path) -> list[str]:
    """Accept `// filepath: x` labels with or without a fence; write each block until the next label."""
    written, current, buf = [], None, []
    def flush():
        nonlocal current, buf
        if current and buf:
            dst = Path(out_dir) / current
            dst.parent.mkdir(parents=True, exist_ok=True)
            body = "\n".join(buf).strip("\n")
            dst.write_text(body + "\n")
            written.append(current)
        current, buf = None, []
    for line in (text or "").splitlines():
        if line.strip().startswith("```"):
            continue
        m = _PATH.match(line)
        if m and ("/" in m.group(1) or m.group(1).endswith((".jsx", ".js", ".css"))):
            flush()
            current = m.group(1).lstrip("./")
            continue
        if current:
            buf.append(line)
    flush()
    return written


def main() -> int:
    costs = json.loads(COSTS.read_text())
    cells = {}
    for tj in sorted(ROOT.glob("*/*/trial-*/trial.json")):
        rec = json.loads(tj.read_text())
        cells[(rec["arm"], rec["task_id"], int(rec["trial"]))] = {"rec": rec, "dir": tj.parent}

    def stats(rows):
        return {"cells": len(rows), "valid": sum(1 for r in rows if r[1]),
                "mean": round(sum((r[2] or 0) if r[1] else 0 for r in rows) / len(rows), 4) if rows else None}

    prim = {}
    for arm in ARMS:
        per_task = {}
        for t in TASKS:
            rows = [(k, v["rec"].get("valid"), v["rec"].get("smoke_fraction"))
                    for k, v in cells.items() if k[0] == arm and k[1] == t]
            per_task[t] = stats(rows)["mean"]
        prim[arm] = {"overall": stats([(k, v["rec"].get("valid"), v["rec"].get("smoke_fraction"))
                                       for k, v in cells.items() if k[0] == arm]),
                     "by_task": per_task,
                     "truncated": sum(1 for c in costs["cells"] if c["arm"] == arm and c["truncated"]),
                     "cost_usd": costs["per_arm"][arm]["cost_usd"],
                     "tokens_in": costs["per_arm"][arm]["tokens_in"],
                     "tokens_out": costs["per_arm"][arm]["tokens_out"],
                     "providers": costs["per_arm"][arm]["providers"],
                     "failures": [{"task": k[1], "trial": k[2], "stage": v["rec"].get("failure_stage")}
                                  for k, v in cells.items() if k[0] == arm and not v["rec"].get("valid")]}

    # ---- SECONDARY: tolerant extraction, offline, on the stored responses ---------------------
    scratch = Path(tempfile.mkdtemp(prefix="stage19-secondary-"))
    secondary = []
    try:
        for (arm, task, trial), v in sorted(cells.items()):
            resp = v["dir"] / "calls" / "0001-code-attempt-1-response.txt"
            if not resp.exists():
                secondary.append({"arm": arm, "task": task, "trial": trial, "skipped": "no response file"})
                continue
            proj = scratch / f"{arm}-{task}-{trial}"
            checks_mod.prepare_react_project(proj, checks_mod.DEFAULT_TEMPLATE)
            (proj / "node_modules").symlink_to(ensure_node_modules_cache())
            written = tolerant_extract(resp.read_text(errors="replace"), proj)
            if not any(w.endswith(("App.jsx", "App.js")) for w in written):
                secondary.append({"arm": arm, "task": task, "trial": trial, "written": written,
                                  "ok": False, "note": "no App file found by the tolerant extractor"})
                shutil.rmtree(proj, ignore_errors=True)
                continue
            oc = checks_mod.check_project(proj)
            got = {"arm": arm, "task": task, "trial": trial, "written": written, "ok": bool(oc.ok),
                   "stage": oc.stage}
            if oc.ok:
                t = cfg.load_task(task)
                sm = checks_mod.run_smoke(proj / "dist", site_type=t["site_type"],
                                          check_ids=list(t["checks"]), task_id=task, timeout_ms=9000)
                got.update(score=sm["score"], applicable=sm["applicable"],
                           fraction=(sm["score"] / sm["applicable"]) if sm["applicable"] else 0.0)
            secondary.append(got)
            shutil.rmtree(proj, ignore_errors=True)
    finally:
        shutil.rmtree(scratch, ignore_errors=True)

    sec_summary = {}
    for arm in ARMS:
        rows = [r for r in secondary if r["arm"] == arm]
        scored = [r for r in rows if r.get("ok")]
        sec_summary[arm] = {"cells": len(rows), "valid": len(scored),
                            "mean": round(sum(r.get("fraction", 0) for r in scored) / len(rows), 4)
                            if rows else None,
                            "identical_to_primary": sum(
                                1 for r in rows
                                if r.get("ok") == cells[(r["arm"], r["task"], r["trial"])]["rec"].get("valid"))}

    payload = {"model": "moonshotai/kimi-k3", "hosting": "OpenRouter",
               "primary": {"extractor": "frozen strict (runner/extract.py)", "arms": prim},
               "secondary": {"extractor": "tolerant, offline on stored responses, post-hoc but pre-registered",
                             "arms": sec_summary, "cells": secondary},
               "costs": {"total_usd": costs["total"]["cost_usd"],
                         "per_arm": {a: costs["per_arm"][a]["cost_usd"] for a in ARMS},
                         "cap_usd": 4.0}}
    OUT.write_text(json.dumps(payload, indent=2) + "\n")

    print("PRIMARY (strict extractor) — the result")
    for arm in ARMS:
        p = prim[arm]
        bt = " ".join(f"{t.split('-')[1][:4]}={v:.3f}" for t, v in p["by_task"].items())
        print(f"  {arm:<3} valid {p['overall']['valid']}/12  mean {p['overall']['mean']:.4f}  {bt}")
        print(f"      tokens in/out {p['tokens_in']}/{p['tokens_out']}  cost ${p['cost_usd']:.6f}  "
              f"truncated {p['truncated']}  providers {len(p['providers'])}")
    print(f"  total cost ${payload['costs']['total_usd']:.6f} of $4.00")
    print("\nSECONDARY (tolerant extractor, offline)")
    for arm in ARMS:
        s = sec_summary[arm]
        print(f"  {arm:<3} valid {s['valid']}/12  mean {s['mean']}  verdicts agreeing with the primary: "
              f"{s['identical_to_primary']}/12")
    print(f"\nwrote {OUT.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
