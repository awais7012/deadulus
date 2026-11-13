#!/usr/bin/env python3
"""Stage 10 dev-sweep report (descriptive only, no helpful/harmful labels).

Reads the `set=dev` runs written by the reduced sweep and writes
`evaluation_agent/dev-sweep-results.csv` (one row per run) plus the summary tables printed to
stdout: per arm x task, per arm, per site type, the failure stage of every invalid run, and the
A4 best-of-3 upper bound.

  python evaluation_agent/dev_sweep_report.py [--runs DIR] [--no-csv]
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
RUNS_ROOT = REPO / "agent-system" / "runs"
CSV_PATH = HERE / "dev-sweep-results.csv"
TRIAL_DIR_RE = re.compile(r"^trial-(\d+)$")
SWEEP_ARMS = ["B", "D", "A1", "A2", "K1", "K2", "T", "T0"]  # K1/K2 packs, T/T0 kit arms

COLUMNS = ["arm", "task_id", "site_type", "trial", "set", "status", "valid",
           "smoke_fraction", "smoke_score", "smoke_applicable", "smoke_not_found",
           "model_calls", "tokens_in", "tokens_out", "minutes", "check_errors",
           "failure_stage", "path"]


def task_site_types() -> dict[str, str]:
    out = {}
    for p in sorted((REPO / "agent-system" / "tasks").glob("*.json")):
        try:
            d = json.loads(p.read_text())
        except Exception:
            continue
        if isinstance(d, dict) and d.get("id") and d.get("site_type"):
            out[d["id"]] = d["site_type"]
    return out


def last_check_errors(trace_path: Path) -> int | None:
    if not trace_path.exists():
        return None
    n = None
    for line in trace_path.read_text(errors="replace").splitlines():
        if '"check_result"' not in line:
            continue
        try:
            ev = json.loads(line)
        except Exception:
            continue
        if ev.get("type") == "check_result":
            n = int(ev.get("n_errors") or 0)
    return n


def load_runs(runs_root: Path = RUNS_ROOT) -> list[dict]:
    site = task_site_types()
    rows: list[dict] = []
    for tj in sorted(Path(runs_root).glob("*/*/trial-*/trial.json")):
        m = TRIAL_DIR_RE.match(tj.parent.name)
        if not m:
            continue
        rec = json.loads(tj.read_text())
        if rec.get("set") != "dev":
            continue
        task_id = rec.get("task_id") or rec.get("prompt_id")
        tokens = rec.get("tokens") or {}
        frac = rec.get("smoke_fraction")
        rows.append({
            "arm": rec.get("arm"), "task_id": task_id,
            "site_type": rec.get("site_type") or site.get(task_id, "?"),
            "trial": int(rec.get("trial") or m.group(1)), "set": rec.get("set"),
            "status": rec.get("status"), "valid": bool(rec.get("valid")),
            "smoke_fraction": frac,
            "smoke_score": rec.get("smoke_score"), "smoke_applicable": rec.get("smoke_applicable"),
            "smoke_not_found": rec.get("smoke_not_found"),
            "model_calls": rec.get("model_calls"),
            "tokens_in": tokens.get("in"), "tokens_out": tokens.get("out"),
            "minutes": round((rec.get("wall_seconds") or 0) / 60.0, 2),
            "check_errors": last_check_errors(tj.parent / "trace.jsonl"),
            "failure_stage": rec.get("failure_stage"),
            "path": str(tj.parent),
            "mechanics_only": (rec.get("flags") or {}).get("mechanics_only"),
            "ollama_version": rec.get("ollama_version"),
        })
    return rows


# --------------------------------------------------------------------------- #
# statistics
# --------------------------------------------------------------------------- #
def _frac(r: dict) -> float:
    """smoke_fraction with invalid counting as 0."""
    if not r["valid"] or r["smoke_fraction"] is None:
        return 0.0
    return float(r["smoke_fraction"])


def _mean(xs) -> float:
    xs = list(xs)
    return round(sum(xs) / len(xs), 4) if xs else 0.0


def group_stats(rows: list[dict]) -> dict:
    return {
        "runs": len(rows),
        "valid": sum(1 for r in rows if r["valid"]),
        "mean_fraction": _mean(_frac(r) for r in rows),
        "mean_calls": _mean(r["model_calls"] or 0 for r in rows),
        "mean_tokens_in": round(_mean(r["tokens_in"] or 0 for r in rows)),
        "mean_tokens_out": round(_mean(r["tokens_out"] or 0 for r in rows)),
        "mean_minutes": round(_mean(r["minutes"] for r in rows), 2),
        # how many runs contributed a real (non-zero-by-default) smoke number
        "with_smoke": sum(1 for r in rows if r["valid"] and r["smoke_fraction"] is not None),
    }


def keys_in_order(rows: list[dict], key) -> list:
    seen = []
    for r in rows:
        k = key(r)
        if k not in seen:
            seen.append(k)
    return seen


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", default=str(RUNS_ROOT))
    ap.add_argument("--no-csv", action="store_true")
    args = ap.parse_args(argv)

    rows = load_runs(Path(args.runs))
    if not rows:
        print("no set=dev runs found yet")
        return 1

    if not args.no_csv:
        with CSV_PATH.open("w", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=COLUMNS)
            w.writeheader()
            for r in sorted(rows, key=lambda r: (r["task_id"], r["trial"], r["arm"])):
                w.writerow({k: r.get(k) for k in COLUMNS})
        print(f"wrote {CSV_PATH} ({len(rows)} runs)\n")

    versions = sorted({r.get("ollama_version") for r in rows if r.get("ollama_version")})
    print(f"runs: {len(rows)} | arms: {sorted({r['arm'] for r in rows})} | "
          f"ollama: {versions} | mechanics_only: "
          f"{sum(1 for r in rows if r['mechanics_only'])}\n")

    def table(title: str, groups: list[tuple[str, list[dict]]]):
        print(f"### {title}")
        print("| group | runs | valid | mean smoke_fraction | mean calls | mean tokens in | "
              "mean tokens out | mean min |")
        print("|---|---|---|---|---|---|---|---|")
        for name, grp in groups:
            s = group_stats(grp)
            print(f"| {name} | {s['runs']} | {s['valid']} | {s['mean_fraction']:.4f} | "
                  f"{s['mean_calls']:.2f} | {s['mean_tokens_in']} | {s['mean_tokens_out']} | "
                  f"{s['mean_minutes']:.2f} |")
        print()

    tasks = keys_in_order(rows, lambda r: r["task_id"])
    arms = [a for a in SWEEP_ARMS if any(r["arm"] == a for r in rows)]

    table("Per arm and task", [
        (f"{a} / {t}", [r for r in rows if r["arm"] == a and r["task_id"] == t])
        for a in arms for t in tasks
        if any(r["arm"] == a and r["task_id"] == t for r in rows)])
    table("Per arm", [(a, [r for r in rows if r["arm"] == a]) for a in arms])
    table("Per site type", [(st, [r for r in rows if r["site_type"] == st])
                            for st in keys_in_order(rows, lambda r: r["site_type"])])

    print("### Invalid runs (failure stage)")
    invalids = [r for r in rows if not r["valid"]]
    if not invalids:
        print("_none — every run is valid_\n")
    else:
        print("| arm | task | trial | status | failure_stage |")
        print("|---|---|---|---|---|")
        for r in sorted(invalids, key=lambda r: (r["arm"], r["task_id"], r["trial"])):
            print(f"| {r['arm']} | {r['task_id']} | {r['trial']} | {r['status']} | "
                  f"{r['failure_stage']} |")
        print()

    from a4_best_of_3 import compute_a4
    a4_task, a4_arm = compute_a4(rows)
    print("### A4 best-of-3 selection (UPPER BOUND: selects and scores on the same metric)")
    print("| arm | task | trials | selected trial | selected valid | A4 smoke_fraction | "
          "mean smoke_fraction | difference |")
    print("|---|---|---|---|---|---|---|---|")
    for r in a4_task:
        print(f"| {r['arm']} | {r['task']} | {r['trials']} | {r['selected_trial']} | "
              f"{r['selected_valid']} | {r['a4_fraction']:.4f} | {r['mean_fraction']:.4f} | "
              f"{r['difference']:.4f} |")
    print()
    print("| arm | tasks | mean smoke_fraction | A4 mean smoke_fraction | difference |")
    print("|---|---|---|---|---|")
    for r in a4_arm:
        print(f"| {r['arm']} | {r['tasks']} | {r['mean_fraction']:.4f} | "
              f"{r['a4_fraction']:.4f} | {r['difference']:.4f} |")
    print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
