#!/usr/bin/env python3
"""7d-fix gate: the known-good shop answer must pass every rung's preparation, build and all 12 checks.
Two passes, zero flips. No model call: the answer is a fixed fixture driven through the runner's stub path."""
import importlib.util, json, os, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
os.environ["LADDER_STUB_FILE"] = "tests/fixtures/golden-shop-response.txt"
spec = importlib.util.spec_from_file_location("lr", ROOT/"scripts/ladder-run.py")
lr = importlib.util.module_from_spec(spec); spec.loader.exec_module(lr)
gate = ROOT/"evidence/ladder-runs/gate"; gate.mkdir(parents=True, exist_ok=True)
summary, bad = {}, []
for pno in (1, 2):
    for rung in ("R0", "R2", "R1"):
        name = f"{rung}-pass{pno}"
        if (gate/name/"trace.json").exists(): raise SystemExit("gate run already written: " + name)
        d, t = lr.run(rung, "A", stub=True, results_root=gate, name=name)
        res = {c["id"]: c["pass"] for c in t["checks"]}
        fails = [k for k, v in res.items() if v != "PASS"]
        summary[name] = {"label": t["label"], "fails": fails, "checks": res,
                         "attempts": sum(1 for s in t["stages"] if s["name"].startswith("generate.attempt"))}
        print(f"  {name}: label={t['label']} fails={fails or 'none'} {res}")
        if fails: bad.append((name, fails))
(gate/"summary.json").write_text(json.dumps({"gate": "known-good answer must PASS all 12 checks on every rung, two passes",
                                            "runs": summary, "failures": bad}, indent=1) + "\n")
print("GATE", "PASSED" if not bad else "FAILED: " + json.dumps(bad))
sys.exit(0 if not bad else 1)
