#!/usr/bin/env python3
"""Extend run-manifest.json with the sys-generic and sys-domain experiments.

Adds stages and sha256 entries; touches nothing that is already recorded.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAN = ROOT / "run-manifest.json"


def sha(p: Path) -> str | None:
    try:
        return hashlib.sha256(p.read_bytes()).hexdigest()
    except Exception:
        return None


def stage_stats(tree: Path, glob: str = "*/*/trial-*/trial.json"):
    if not tree.exists():
        return None
    stamps = []
    n = 0
    for tj in sorted(tree.glob(glob)):
        try:
            rec = json.loads(tj.read_text())
        except Exception:
            continue
        n += 1
        if rec.get("finished_at"):
            stamps.append(rec["finished_at"])
    if not n:
        return None
    return {"tree": str(tree.relative_to(ROOT)), "trials": n,
            "first_finished_at": min(stamps) if stamps else None,
            "last_finished_at": max(stamps) if stamps else None}


def main():
    d = json.loads(MAN.read_text())

    animals = ["config/prompts_v2set.json", "config/system_prompts.json",
               "evaluation/sys-domain-plan.md", "evaluation/sys-domain-plan.sha256",
               "evaluation/sys-domain-plan-addendum-2.md",
               "runner/run_sysdomain.py", "runner/smoke_v2set.py",
               "runner/blind_ratings_v2set.py", "runner/report_v2set.py",
               "runner/probe_compare.py"]
    d.setdefault("sha256", {}).setdefault("experiments", {})
    for rel in animals:
        h = sha(ROOT / rel)
        if h:
            d["sha256"]["experiments"][rel] = h

    # system prompts, keyed by id
    try:
        sp = json.loads((ROOT / "config/system_prompts.json").read_text())
        d["sha256"]["experiments"]["system_prompt_texts"] = {
            p["id"]: {"sha256": p["sha256"], "chars": p["chars"]} for p in sp["system_prompts"]}
    except Exception:
        pass

    # variants
    try:
        vs = json.loads((ROOT / "config/prompts_v2set.json").read_text())
        d["sha256"]["experiments"]["prompts_v2set"] = {
            p["id"]: {"slug": p["slug"], "sha256": p["sha256"], "chars": p["chars"]}
            for p in vs["prompts"]}
    except Exception:
        pass

    # ollama versions per tree
    versions = {}
    for tree, glob in (("results-sys", "*/*/trial-*/trial.json"),
                       ("results-sys-domain", "*/*/trial-*/trial.json"),
                       ("results-sysdomain-probe", "*/*/trial-*/trial.json")):
        seen = set()
        for tj in (ROOT / tree).glob(glob) if (ROOT / tree).exists() else []:
            try:
                rec = json.loads(tj.read_text())
            except Exception:
                continue
            for a in rec.get("attempts", []):
                if a.get("ollama_version"):
                    seen.add(a["ollama_version"])
        if seen:
            versions[tree] = sorted(seen)
    d["sha256"]["experiments"]["ollama_versions_per_tree"] = versions

    # stages: append the new trees, keeping the existing entries
    existing = {s["tree"] for s in d.get("stages", []) if isinstance(s, dict)}
    for tree, glob in (("results-sys", "*/*/trial-*/trial.json"),
                       ("results-sys-domain", "*/*/trial-*/trial.json"),
                       ("results-sysdomain-probe", "*/*/trial-*/trial.json")):
        s = stage_stats(ROOT / tree, glob)
        if s and s["tree"] not in existing:
            d["stages"].append(s)

    # counts
    raw = 0
    for tree in ("results", "results-fixed", "results-gated", "results-paid",
                 "results-sys", "results-sys-domain", "results-sysdomain-probe"):
        p = ROOT / tree
        if p.exists():
            raw += len(list(p.glob("**/attempt-*.raw.txt")))
    d.setdefault("counts", {})["raw_model_outputs"] = raw
    d["counts"]["raw_sha256_coverage"] = ("every attempt-*.raw.txt under all result trees, "
                                          "including results-sys, results-sys-domain and the "
                                          "drift probe")
    d["experiments_note"] = (
        "sys-generic (evaluation/sys-generic-plan.md) and sys-domain "
        "(evaluation/sys-domain-plan.md + addendum-2) are additive. The sys-domain cells split "
        "across two Ollama builds: the in-domain cells V1-V3 and V4-B-t1 ran on 0.40.8, the "
        "remaining cells on 0.40.11; V4-B-t1's 0.40.8 original is kept as a labelled extra under "
        "results-sys-domain/V4/B/extra-0.40.8-trial-1/ and is excluded from analysis. "
        "results-sysdomain-probe/ is a drift probe and never enters analysis.")
    d["generated_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")

    MAN.write_text(json.dumps(d, indent=2) + "\n")
    print(f"updated {MAN.relative_to(ROOT)}")
    print("  stages:", [s.get("tree") for s in d["stages"]])
    print("  raw_model_outputs:", raw)
    print("  ollama versions per tree:", versions)


if __name__ == "__main__":
    main()
