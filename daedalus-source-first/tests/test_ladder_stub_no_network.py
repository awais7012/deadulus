#!/usr/bin/env python3
"""FAILS if the R0 stub path calls Ollama or any network outside localhost."""
import importlib.util, socket, sys, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("ladder_run", ROOT/"scripts/ladder-run.py")
lr = importlib.util.module_from_spec(spec); spec.loader.exec_module(lr)
violations = []
real_conn = socket.create_connection
def guarded(address, *a, **k):
    host, port = (address[0], address[1]) if isinstance(address, tuple) else (str(address), 0)
    if port == 11434 or host not in ("127.0.0.1", "localhost", "::1"):
        violations.append((host, port)); raise AssertionError(f"stub path tried network: {host}:{port}")
    return real_conn(address, *a, **k)
socket.create_connection = guarded
def blocked(*a, **k):
    violations.append(("urlopen", a[:1])); raise AssertionError("stub path called urllib")
lr.urllib.request.urlopen = blocked
tmp = Path(tempfile.mkdtemp(dir=ROOT/"evidence"))
results = {}
for rung in ("R0", "R2", "R1"):
    run_dir, trace = lr.run(rung, "A", stub=True, results_root=tmp)
    results[rung] = trace
    assert trace["stub"] is True and trace["model"] == "stub-fixture"
    assert not violations, f"{rung} stub path touched the network: {violations}"
    assert (run_dir/"trace.json").is_file() and (run_dir/"viewer.html").is_file()
    assert trace["tamper"] == [], f"tamper detected in the {rung} stub run: {trace['tamper']}"
    stages = [s["name"] for s in trace["stages"]]
    for need in ("prepare", "prompt.build", "generate.attempt.1"):
        assert need in stages, f"{rung}: missing stage {need}: {stages}"
    assert trace["checks"], f"{rung}: the stub run did not run the checks"
r1 = results["R1"]
assert r1["prompt_info"]["manifest_sha256"] and r1["prompt_info"]["knowledge_sha256"]
assert r1["prompt_info"]["records_delivered"] == r1["prompt_info"]["records_total"] == 8
assert any(s["name"].startswith("retrieval") for s in r1["stages"]), "R1 must log the retrieval stage"
assert not any(s["name"].startswith("retrieval") for s in results["R0"]["stages"]), "R0 must not log retrieval"
trace = r1
assert trace["stub"] is True and trace["model"] == "stub-fixture"
assert not violations, f"stub path touched the network: {violations}"
assert (run_dir/"trace.json").is_file() and (run_dir/"viewer.html").is_file()
assert trace["tamper"] == [], f"tamper detected in the stub run: {trace['tamper']}"
stages = [s["name"] for s in trace["stages"]]
for need in ("prepare", "prompt.build", "generate.attempt.1"):
    assert need in stages, f"missing stage {need}: {stages}"
assert trace["checks"], "the stub run did not run the checks"
print("PASS test_ladder_stub_no_network (R0/R2/R1):", {"violations": violations, "stages": stages,
      "checks": {c["id"]: c["pass"] for c in trace["checks"]}})
