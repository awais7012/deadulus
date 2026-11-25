#!/usr/bin/env python3
"""Stage 7d — table of the 9 ladder runs: finished / running / pending, outcome, attempts, checks passed, failure stage."""
import glob, json, os, subprocess, sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
RES = ROOT/(sys.argv[1] if len(sys.argv) > 1 else "evidence/ladder-runs")
ORDER = [(w, r) for w in ("A", "B", "C") for r in ("R0", "R2", "R1")]
def state(rung, wording):
    dirs = sorted(glob.glob(str(RES/f"{rung.lower()}-{wording}-*")))
    if not dirs: return ("PENDING", None, None, None, None, None)
    d = Path(dirs[-1])
    if not (d/"trace.json").is_file():
        age = int(time.time() - d.stat().st_mtime)
        return ("RUNNING", d.name, f"{age}s", None, None, None)
    t = json.loads((d/"trace.json").read_text())
    attempts = sum(1 for s in t.get("stages", []) if s["name"].startswith("generate.attempt"))
    checks = sum(1 for c in t.get("checks", []) if c["pass"] == "PASS")
    nf = sum(1 for c in t.get("checks", []) if c["pass"] == "NOT_FOUND")
    stage = t.get("timeout_at_stage") or (t.get("classification") or ["-"])[0]
    return ("FINISHED" if t.get("label") not in (None, "TIMEOUT") or (d/"trace.json").is_file() else "RUNNING",
            d.name, t.get("label"), attempts, f"{checks} PASS / {nf} NOT_FOUND", stage)
print(f"{'wording':7} {'rung':4} {'state':9} {'outcome':8} {'attr':5} {'checks':22} failure stage / dir")
print("-" * 108)
counts = {"FINISHED": 0, "RUNNING": 0, "PENDING": 0}
for w, r in ORDER:
    st, name, label, att, checks, stage = state(r, w)
    counts[st] += 1
    print(f"{w:7} {r:4} {st:9} {str(label or '-'):8} {str(att or '-'):5} {str(checks or '-'):22} {str(stage or '-')} {name or ''}")
print("-" * 108)
print("finished/running/pending:", counts)
ps = subprocess.run(["pgrep", "-fl", "ladder-batch.sh"], capture_output=True, text=True).stdout.strip()
print("batch process:", ps.split("\n")[0] if ps else "not running")
