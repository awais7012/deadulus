#!/usr/bin/env python3
"""Batch driver for the paid model: primary trials + the supplementary condition.

Enforces the guards: stop if cumulative cost passes $1.00, or if two requests in
a row return an API error. Skips any run that already has a trial.json.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PY = ROOT / ".venv" / "bin" / "python"
SLUG = "openai-gpt-6-luna"
DIRS = {"p2": "p2-todo-react", "p3": "p3-ecommerce-react"}

RUNS = [
    ("primary", "p3", 2, 8192, "trial-2"),
    ("primary", "p3", 3, 8192, "trial-3"),
    ("primary", "p2", 1, 8192, "trial-1"),
    ("primary", "p2", 2, 8192, "trial-2"),
    ("primary", "p2", 3, 8192, "trial-3"),
    ("supplementary", "p3", 1, 32768, "supplementary-32k/trial-1"),
]
CAP = 1.00


def result_dir(prompt, sub) -> Path:
    return ROOT / "results-paid" / SLUG / DIRS[prompt] / sub


def _is_real_result(rec: dict) -> bool:
    """A trial that only recorded API errors is a blocked attempt, not a result."""
    attempts = rec.get("attempts") or []
    return bool(attempts) and not all(a.get("api_error") for a in attempts)


def main():
    total = 0.0
    consecutive_errors = 0
    done = []
    for kind, prompt, trial, max_tokens, sub in RUNS:
        d = result_dir(prompt, sub)
        if (d / "trial.json").exists():
            rec = json.loads((d / "trial.json").read_text())
            if _is_real_result(rec):
                print(f"[skip] {kind} {prompt} trial {trial} already exists at {d.relative_to(ROOT)}")
                total += rec.get("total_cost_usd") or 0
                done.append((kind, prompt, trial, sub, rec))
                continue
            print(f"[re-run] {kind} {prompt} trial {trial}: previous attempt was API errors only")
        env = dict(os.environ, PAID_PROMPT=prompt, PAID_TRIAL=str(trial),
                   PAID_MAX_TOKENS=str(max_tokens), PAID_SUBDIR=sub)
        print(f"\n########## {kind}: {prompt} trial {trial} (max_tokens={max_tokens}) ##########")
        proc = subprocess.run([str(PY), "-u", "runner/paid_pilot.py"], cwd=str(ROOT),
                              env=env, capture_output=True, text=True)
        print(proc.stdout[-4000:])
        if proc.returncode != 0:
            print(proc.stderr[-2000:])
        rec = json.loads((d / "trial.json").read_text()) if (d / "trial.json").exists() else {}
        cost = rec.get("total_cost_usd") or 0.0
        total += cost
        attempts = rec.get("attempts") or []
        api_err = any(a.get("api_error") for a in attempts)
        consecutive_errors = consecutive_errors + 1 if api_err else 0
        print(f"--- {kind} {prompt} trial {trial}: {rec.get('outcome')} "
              f"cost ${cost:.6f} | cumulative ${total:.6f}")
        done.append((kind, prompt, trial, sub, rec))
        if total > CAP:
            print(f"!! COST GUARD: cumulative ${total:.4f} > ${CAP} -- stopping")
            break
        if consecutive_errors >= 2:
            print("!! TWO CONSECUTIVE API ERRORS -- stopping")
            break
    (ROOT / "results-paid" / "batch-summary.json").write_text(json.dumps(
        {"runs": [{"kind": k, "prompt": p, "trial": t, "subdir": s, "record": r}
                  for k, p, t, s, r in done],
         "cumulative_cost_usd": round(total, 8)}, indent=2))
    print(f"\nBATCH DONE. runs={len(done)} cumulative=${total:.6f}")


if __name__ == "__main__":
    main()
