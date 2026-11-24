#!/usr/bin/env python3
"""Re-run the 13 checks for the three 6b runs from their SAVED content. No model call."""
import importlib.util, json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("r3", ROOT/"scripts/r3-content-runs.py"); r3 = importlib.util.module_from_spec(spec); spec.loader.exec_module(r3)
r3.MODEL = "stub (no model in this script)"
out = {}
for label in ("A", "B", "C"):
    content = json.loads((ROOT/f"evidence/ladder-runs/r3b-content-{label}/content.json").read_text())
    build, checks = r3.build_and_check(content, f"recheck-{label}")
    fails = [k for k, v in checks.items() if not v["pass"]]
    out[label] = {"build_ok": build["ok"], "passed": sum(1 for v in checks.values() if v["pass"]),
                  "total": len(checks), "fails": fails,
                  "checks": {k: {"pass": v["pass"], "detail": v.get("detail"), "error": v.get("error")} for k, v in checks.items()}}
    print(f"  {label}: build={build['ok']} checks={out[label]['passed']}/{out[label]['total']} fails={fails}")
(ROOT/"evidence/ladder-runs/r3b-recheck.json").write_text(json.dumps(out, indent=1) + "\n")
