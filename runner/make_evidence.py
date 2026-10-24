#!/usr/bin/env python3
"""Generate run-manifest.json: environment, versions, model digests, stage dates,
and sha256 of the frozen tests, the prompts and every raw model output."""

from __future__ import annotations

import hashlib
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "run-manifest.json"


def sh(*cmd) -> str:
    try:
        return subprocess.run(list(cmd), capture_output=True, text=True,
                              timeout=30).stdout.strip()
    except Exception:
        return ""


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def models():
    out = []
    for line in sh("ollama", "list").splitlines()[1:]:
        parts = line.split()
        if len(parts) >= 3:
            out.append({"name": parts[0], "digest": parts[1],
                        "size": " ".join(parts[2:4])})
    return out


def packages():
    want = ("langchain", "langchain-core", "langchain-ollama", "langchain-openai",
            "openai", "playwright", "python-dotenv", "pydantic")
    out = {}
    txt = sh(ROOT / ".venv" / "bin" / "python", "-m", "pip", "list")
    for line in txt.splitlines():
        parts = line.split()
        if len(parts) == 2 and parts[0].lower() in want:
            out[parts[0]] = parts[1]
    return out


def stages():
    out = []
    for tree in ("results", "results-fixed", "results-gated", "results-paid"):
        base = ROOT / tree
        if not base.exists():
            continue
        stamps, trials = [], 0
        for tj in base.glob("**/trial.json"):
            try:
                r = json.loads(tj.read_text())
            except Exception:
                continue
            trials += 1
            t = r.get("finished_at")
            if t:
                stamps.append(t)
        out.append({"tree": tree, "trials": trials,
                    "first_finished_at": min(stamps) if stamps else None,
                    "last_finished_at": max(stamps) if stamps else None})
    return out


def returned_models():
    ids = set()
    base = ROOT / "results-paid"
    if base.exists():
        for m in base.glob("**/attempt-*.meta.json"):
            try:
                d = json.loads(m.read_text())
            except Exception:
                continue
            v = d.get("model_returned_by_api")
            if v:
                ids.add(v)
    return sorted(ids)


# The agent tool that drove each stage. The Command Code usage limit ran out during the
# paid stage, so the anthropic/claude-opus-5.5 runs were executed through Antigravity.
# The Command Code session agent model is deepseek/deepseek-v4-flash (the model the repo
# records as the judge, per runner/judge.py); Antigravity's model is not recorded.
CC = "Command Code"
ANTI = "Antigravity"
CC_MODEL = "deepseek/deepseek-v4-flash"
EXECUTING_TOOL_BY_STAGE = [
    {"stage": "P1 vanilla todo generation", "runner": "runner/run.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "React generation R1/R3", "runner": "runner/run_react_stage.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "extractor-fix rebuild + repair regeneration",
     "runner": "runner/rebuild_fixed.py, runner/repair_fixed.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "TEMPLATE_DEFAULT gated re-run", "runner": "runner/gated_rerun.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "frozen-suite evaluation + screenshots",
     "runner": "runner/evaluate_fixed.py, runner/eval_suite.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "E7 stability", "runner": "runner/e7_run.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "v2 e-commerce suite", "runner": "evaluation/v2/run_v2.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "blinded judge", "runner": "runner/eval_judge.py, runner/judge.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "paid pilot -- openai/gpt-6-luna", "runner": "runner/paid_pilot.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
    {"stage": "paid pilot -- anthropic/claude-opus-5.5", "runner": "runner/paid_pilot_opus.py",
     "tool": ANTI, "driving_agent_model": "not recorded"},
    {"stage": "report + manifest", "runner": "runner/make_report.py, runner/make_evidence.py",
     "tool": CC, "driving_agent_model": CC_MODEL},
]
RUNNERS = ("runner/paid_pilot.py", "runner/paid_pilot_opus.py")


def main():
    raw = {}
    for tree in ("results", "results-fixed", "results-gated", "results-paid"):
        base = ROOT / tree
        if not base.exists():
            continue
        for p in sorted(base.rglob("attempt-*.raw.txt")):
            raw[str(p.relative_to(ROOT))] = sha256(p)

    frozen = {}
    for name, path in (("v1", ROOT / "evaluation/tests.freeze.sha256"),
                       ("v2", ROOT / "evaluation/v2/tests.freeze.sha256")):
        if not path.exists():
            continue
        entry = {}
        for line in path.read_text().splitlines():
            parts = line.split(None, 1)
            if len(parts) == 2:
                entry[parts[1].strip()] = parts[0]
        frozen[name] = entry

    prompts = {}
    for p in (ROOT / "config/prompts.json", ROOT / "config/models.json"):
        if p.exists():
            prompts[str(p.relative_to(ROOT))] = sha256(p)

    manifest = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "environment": {
            "ollama_server_version": sh("curl", "-s", "--max-time", "5",
                                        "http://localhost:11434/api/version"),
            "ollama_client_version": sh("ollama", "--version"),
            "ollama_models": models(),
            "node": sh("node", "--version"),
            "npm": sh("npm", "--version"),
            "python_venv": sh(ROOT / ".venv" / "bin" / "python", "--version"),
            "python_system": sh("python3", "--version"),
            "packages": packages(),
        },
        "openrouter_model_ids_returned": returned_models(),
        "executing_tool_by_stage": EXECUTING_TOOL_BY_STAGE,
        "stages": stages(),
        "sha256": {"frozen_tests": frozen, "config": prompts,
                   "runners": {r: sha256(ROOT / r) for r in RUNNERS if (ROOT / r).exists()},
                   "raw_model_outputs": raw},
        "counts": {"raw_model_outputs": len(raw),
                   "raw_sha256_coverage": "every attempt-*.raw.txt under all four result trees"},
    }
    OUT.write_text(json.dumps(manifest, indent=2))
    print(f"wrote {OUT}  ({len(raw)} raw files hashed)")


if __name__ == "__main__":
    main()
