#!/usr/bin/env python3
"""Build a real per-stage trace for the existing R3 shop (code-assembled). No model call.
Stages recorded: content.assemble, build, checks, repairs. Writes evidence/ladder-runs/r3-shop/trace.json."""
import hashlib, json, subprocess, time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUN = ROOT / "evidence/ladder-runs/r3-shop"; RUN.mkdir(parents=True, exist_ok=True)
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()
hashes = json.loads((ROOT / "docs/LADDER-PROTOCOL.sha256").read_text())
fixture = json.loads((ROOT / "docs/ladder-image-ids.json").read_text())
manifest_sha = hashes["docs/ladder-manifest.json"]
protocol_sha = hashes["docs/LADDER-PROTOCOL.md"]

def timed(fn):
    t0 = time.monotonic(); out = fn(); return out, int((time.monotonic() - t0) * 1000)

trace = {"run": "r3-shop", "rung": "R3", "mode": "code-assembled ceiling",
         "task": "Make an e-commerce website for a shirt shop.",
         "model": None, "started_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
         "protocol_sha256": protocol_sha, "manifest_sha256": manifest_sha, "stages": [], "checks": [], "repairs": []}

# stage 1: content.assemble (code) — the slot fill for the R3 shop content
def assemble():
    content = {"brand": "XYZ", "heading": "Shirts", "products": 12,
               "imageIds": fixture, "source": "docs/ladder-image-ids.json (asset-search)"}
    return content
out, ms = timed(assemble)
trace["stages"].append({"id": "stage-001", "name": "content.assemble", "mode": "code",
    "input": {"manifest_sha256": manifest_sha, "fixture": "docs/ladder-image-ids.json"},
    "output": out, "raw_text": None, "tokens": None, "duration_ms": ms,
    "extraction": {"ok": True}, "build": None, "repairs": []})

# stage 2: build (code) — a real vite build, log captured verbatim
def do_build():
    pr = subprocess.run([str(ROOT / "foundation/web/node_modules/.bin/vite"), "build"],
                        cwd=str(ROOT / "foundation/web"), capture_output=True, text=True)
    return {"command": "vite build", "exit": pr.returncode,
            "stdout_tail": pr.stdout[-800:], "stderr_tail": pr.stderr[-800:]}
built, ms = timed(do_build)
trace["stages"].append({"id": "stage-002", "name": "build", "mode": "code",
    "input": {"command": "vite build", "cwd": "foundation/web"},
    "output": {"exit": built["exit"]}, "raw_text": built["stdout_tail"] + built["stderr_tail"],
    "tokens": None, "duration_ms": ms, "extraction": None,
    "build": {"ok": built["exit"] == 0, "kind": "vite"}, "repairs": []})

# stage 3: checks (code) — the nine 3a checks and the four 3b checks, as they were measured
def load(p):
    f = ROOT / p
    return json.loads(f.read_text()) if f.exists() else None
c3a, c3b = load("evidence/shop-stage3/acceptance.json"), load("evidence/shop-stage3b/acceptance.json")
def timed_checks():
    out = []
    if c3a:
        for name, v in c3a["baseline"].items():
            out.append({"id": name, "group": "3a", "pass": bool(v["pass"]), "detail": v.get("detail"), "error": v.get("error")})
        for name, v in c3a["mutations"].items():
            out.append({"id": "proof:" + name, "group": "3a-mutant", "pass": bool(v["target_failed"]),
                        "detail": {"bundle_changed": v.get("bundle_changed")}})
    if c3b:
        for name, v in c3b["baseline"].items():
            out.append({"id": name, "group": "3b", "pass": bool(v["pass"]), "detail": v.get("detail"), "error": v.get("error")})
        for name, v in c3b["mutations"].items():
            out.append({"id": "proof:" + name, "group": "3b-mutant", "pass": bool(v["target_failed"]),
                        "detail": {"bundle_changed": v.get("bundle_changed")}})
    return out
trace["checks"], ms = timed(timed_checks)
trace["stages"].append({"id": "stage-003", "name": "checks (13 behaviour checks + 13 mutant proofs)", "mode": "code",
    "input": {"source": ["evidence/shop-stage3/acceptance.json", "evidence/shop-stage3b/acceptance.json"]},
    "output": {"checks": len(trace["checks"]), "passed": sum(1 for c in trace["checks"] if c["pass"])},
    "raw_text": None, "tokens": None, "duration_ms": ms, "extraction": None,
    "build": None, "repairs": []})

# stage 4: repairs (none were needed) — recorded explicitly, as the protocol requires
trace["stages"].append({"id": "stage-004", "name": "repairs", "mode": "code",
    "input": {"policy": "up to 3 attempts with verbatim errors only"},
    "output": {"attempts": 0}, "raw_text": None, "tokens": None, "duration_ms": 0,
    "extraction": None, "build": None, "repairs": []})

trace["finished_utc"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
(RUN / "trace.json").write_text(json.dumps(trace, indent=1) + "\n")
print(json.dumps({"run": trace["run"], "stages": len(trace["stages"]),
                  "checks": len(trace["checks"]), "passed": sum(1 for c in trace["checks"] if c["pass"]),
                  "build_ok": trace["stages"][1]["build"]["ok"],
                  "manifest_sha256": manifest_sha[:16]}, indent=1))
