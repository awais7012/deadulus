#!/usr/bin/env python3
"""Stage 12 — the hosted condition (`hosted-deepseek-v4.1-flash`) report.

Reads ONLY `agent-system/runs-hosted/<model>/...`. The local sweep lives in a sibling directory
(`agent-system/runs/`) and is never read here, so the two conditions cannot be pooled.

  python evaluation_agent/stage12_hosted_report.py [--root DIR] [--no-csv]

Prints: per arm, per task, the failure stage of every invalid run, the A2 specifics (plan
followed / multi-file contract failure / did a repair attempt fix a build error), K1 vs A1, the
total spend, and a side-by-side table against the LOCAL 7B numbers — explicitly labelled a
different condition.

Descriptive only: no helpful/harmful labels, no winner declared.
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
AGENT = REPO / "agent-system"
DEFAULT_ROOT = AGENT / "runs-hosted" / "deepseek-v4.1-flash"


def csv_path_for(root: Path) -> Path:
    """One CSV per hosted condition, so a second model never overwrites the first."""
    slug = Path(root).name or "hosted"
    return REPO / "evaluation_agent" / f"stage12-hosted-{slug}-results.csv"
TRIAL_DIR_RE = re.compile(r"^trial-(\d+)$")
ARMS = ["B", "A1", "A2", "K1"]

COLUMNS = ["arm", "task_id", "trial", "status", "valid", "smoke_fraction", "smoke_score",
           "smoke_applicable", "model_calls", "tokens_in", "tokens_out", "reasoning_tokens",
           "cost_usd", "minutes", "providers", "truncated_calls", "failure_stage", "path"]


def load_hosted_runs(root: Path = DEFAULT_ROOT) -> list[dict]:
    """Every completed hosted run under `root`. Never touches agent-system/runs/."""
    rows = []
    for tj in sorted(Path(root).glob("*/*/trial-*/trial.json")):
        m = TRIAL_DIR_RE.match(tj.parent.name)
        if not m:
            continue
        rec = json.loads(tj.read_text())
        if rec.get("backend") != "openrouter":
            continue                      # a hosted tree holds hosted runs only
        tokens = rec.get("tokens") or {}
        h = rec.get("hosted") or {}
        rows.append({
            "arm": rec.get("arm"), "task_id": rec.get("task_id"),
            "trial": int(rec.get("trial") or m.group(1)),
            "status": rec.get("status"), "valid": bool(rec.get("valid")),
            "smoke_fraction": rec.get("smoke_fraction"),
            "smoke_score": rec.get("smoke_score"), "smoke_applicable": rec.get("smoke_applicable"),
            "model_calls": rec.get("model_calls"),
            "tokens_in": tokens.get("in"), "tokens_out": tokens.get("out"),
            "reasoning_tokens": h.get("reasoning_tokens"),
            "cost_usd": h.get("cost_usd"),
            "minutes": round((rec.get("wall_seconds") or 0) / 60.0, 2),
            "providers": ", ".join(h.get("providers") or []),
            "truncated_calls": h.get("truncated_calls"),
            "condition": rec.get("condition"),
            "hosted_models": (h.get("models") or []),
            "failure_stage": rec.get("failure_stage"),
            "plan_valid": rec.get("plan_valid"),
            "path": str(tj.parent),
        })
    return rows


def _frac(r) -> float:
    if not r["valid"] or r["smoke_fraction"] is None:
        return 0.0
    return float(r["smoke_fraction"])


def _mean(xs) -> float:
    xs = list(xs)
    return round(sum(xs) / len(xs), 4) if xs else 0.0


def stats(rows) -> dict:
    rows = list(rows)
    return {
        "runs": len(rows), "valid": sum(1 for r in rows if r["valid"]),
        "mean_fraction": _mean(_frac(r) for r in rows),
        "calls": _mean(r["model_calls"] or 0 for r in rows),
        "tokens_in": round(_mean(r["tokens_in"] or 0 for r in rows)),
        "tokens_out": round(_mean(r["tokens_out"] or 0 for r in rows)),
        "reasoning": round(_mean(r["reasoning_tokens"] or 0 for r in rows)),
        "usd": round(sum(float(r["cost_usd"] or 0) for r in rows), 6),
        "minutes": round(_mean(r["minutes"] for r in rows), 2),
    }


# --------------------------------------------------------------------------- #
# A2 specifics: plan followed, multi-file contract, repair outcomes
# --------------------------------------------------------------------------- #
def a2_details(root: Path) -> list[dict]:
    out = []
    for tj in sorted(Path(root).glob("A2/*/trial-*/trial.json")):
        d = tj.parent
        rec = json.loads(tj.read_text())
        plan_path = d / "calls" / "0001-plan-response.txt"
        plan, plan_ok = {}, False
        if plan_path.exists():
            m = re.search(r"\{.*\}", plan_path.read_text(), re.DOTALL)
            try:
                plan = json.loads(m.group(0) if m else "")
                plan_ok = True
            except Exception:
                plan_ok = False
        def _p(f):
            return f if isinstance(f, str) else (f or {}).get("path")
        planned = [x for x in (_p(f) for f in (plan.get("files") or [])) if x]
        comps = plan.get("components") or []
        must = plan.get("must_have") or []
        # a plan that only names a directory (or nothing) is a placeholder, not a design
        placeholder = all(p.rstrip("/") in ("", "src") for p in planned) and not comps
        src = d / "final" / "src"
        written = (sorted(f"src/{p.relative_to(src).as_posix()}"
                          for p in src.rglob("*") if p.is_file())
                   if src.exists() else [])
        missing = [p for p in planned if p not in set(written)]
        attempts, repaired = [], None
        for line in (d / "trace.jsonl").read_text(errors="replace").splitlines():
            try:
                e = json.loads(line)
            except Exception:
                continue
            if e["type"] == "check_result":
                err = e.get("first_errors") or [""]
                attempts.append({"attempt": e.get("attempt"),
                                 "stage": e.get("stage_failed") or "ok",
                                 "ok": bool(e.get("build_ok") and e.get("gate_ok")
                                            and e.get("runtime_ok", True)),
                                 "error": re.sub(r"\s+", " ", str(err[0]))[:150]})
        # did a later attempt succeed after an earlier failure?
        fails = [a for a in attempts if not a["ok"]]
        if fails and attempts and attempts[-1]["ok"] and len(attempts) > 1:
            repaired = f"fixed on attempt {attempts[-1]['attempt']} ({fails[-1]['stage']} cleared)"
        elif fails:
            repaired = f"{fails[-1]['stage']} never cleared"
        out.append({
            "task": rec.get("task_id"), "trial": rec.get("trial"),
            "status": rec.get("status"), "valid": rec.get("valid"),
            "plan_ok": plan_ok, "planned": planned, "missing": missing,
            "components": len(comps), "must_have": len(must),
            "placeholder_plan": placeholder,
            "written": written, "attempts": attempts, "repair": repaired,
            "smoke": f"{rec.get('smoke_score')}/{rec.get('smoke_applicable')}",
            "smoke_detail": (rec.get("smoke_detail") or {}),
        })
    return out


def local_reference() -> dict:
    """The local 7B numbers, for the side-by-side table only (a DIFFERENT condition)."""
    path = HERE / "dev-sweep-results.csv"
    if not path.exists():
        return {}
    out = {}
    with path.open() as fh:
        for r in csv.DictReader(fh):
            if r["set"] != "dev":
                continue
            out.setdefault(r["arm"], []).append(r)
    ref = {}
    for arm, rs in out.items():
        ref[arm] = {
            "runs": len(rs),
            "valid": sum(1 for r in rs if r["valid"] == "True"),
            "mean_fraction": _mean(float(r["smoke_fraction"] or 0) if r["valid"] == "True" else 0.0
                                   for r in rs),
            "tokens_in": round(_mean(float(r["tokens_in"] or 0) for r in rs)),
            "minutes": round(_mean(float(r["minutes"] or 0) for r in rs), 2),
        }
    return ref


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(DEFAULT_ROOT))
    ap.add_argument("--no-csv", action="store_true")
    ap.add_argument("--out-csv", default=None)
    args = ap.parse_args(argv)
    root = Path(args.root)
    rows = load_hosted_runs(root)
    if not rows:
        print(f"no hosted runs under {root}")
        return 1

    out_csv = Path(args.out_csv) if args.out_csv else csv_path_for(root)
    if not args.no_csv:
        with out_csv.open("w", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=COLUMNS, extrasaction="ignore")
            w.writeheader()
            for r in sorted(rows, key=lambda r: (r["arm"], r["task_id"], r["trial"])):
                w.writerow(r)
        print(f"wrote {out_csv} ({len(rows)} runs)\n")

    cond = sorted({r["condition"] for r in rows})
    models = sorted({m for r in rows for m in (r.get("hosted_models") or [])} or {"?"})
    provs = sorted({p.strip() for r in rows for p in (r["providers"] or "").split(",") if p.strip()})
    print(f"condition: {cond} | model(s) recorded in the runs: {models} | runs: {len(rows)}")
    print(f"providers seen: {provs}")
    print(f"TOTAL SPEND: ${sum(float(r['cost_usd'] or 0) for r in rows):.6f}\n")

    def table(title, groups):
        print(f"### {title}")
        print("| group | runs | valid | mean smoke_fraction | calls | tokens in | tokens out | "
              "reasoning | USD | min |")
        print("|---|---|---|---|---|---|---|---|---|---|")
        for name, grp in groups:
            s = stats(grp)
            print(f"| {name} | {s['runs']} | {s['valid']} | {s['mean_fraction']:.4f} | "
                  f"{s['calls']:.2f} | {s['tokens_in']} | {s['tokens_out']} | {s['reasoning']} | "
                  f"${s['usd']:.6f} | {s['minutes']:.2f} |")
        print()

    arms = [a for a in ARMS if any(r["arm"] == a for r in rows)]
    tasks = sorted({r["task_id"] for r in rows})
    table("Per arm", [(a, [r for r in rows if r["arm"] == a]) for a in arms])
    table("Per task",
          [(t, [r for r in rows if r["task_id"] == t]) for t in tasks])
    table("Per arm and task",
          [(f"{a} / {t}", [r for r in rows if r["arm"] == a and r["task_id"] == t])
           for a in arms for t in tasks if any(r["arm"] == a and r["task_id"] == t for r in rows)])

    print("### Invalid runs (failure stage)")
    bad = [r for r in rows if not r["valid"]]
    if not bad:
        print("_none_\n")
    else:
        print("| arm | task | trial | status | failure_stage |")
        print("|---|---|---|---|---|")
        for r in sorted(bad, key=lambda r: (r["arm"], r["task_id"], r["trial"])):
            print(f"| {r['arm']} | {r['task_id']} | {r['trial']} | {r['status']} | "
                  f"{r['failure_stage']} |")
        print()

    a2 = a2_details(root)
    if a2:
        print("### A2 specifics — plan, architecture, repair")
        print("| task | trial | status | plan JSON | placeholder plan | components | must_have | "
              "planned files | written | planned-missing | attempts (stage) | repair | smoke |")
        print("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
        for d in a2:
            att = "; ".join(f"a{a['attempt']}:{a['stage']}" for a in d["attempts"]) or "-"
            print(f"| {d['task']} | {d['trial']} | {d['status']} | "
                  f"{'valid' if d['plan_ok'] else 'INVALID'} | "
                  f"{'YES' if d['placeholder_plan'] else 'no'} | {d['components']} | "
                  f"{d['must_have']} | {len(d['planned'])} | {len(d['written'])} | "
                  f"{len(d['missing'])} | {att} | {d['repair'] or '-'} | {d['smoke']} |")
        print()
        for d in a2:
            for a in d["attempts"]:
                if a["stage"] in ("build", "runtime", "extract"):
                    print(f"  {d['task']} t{d['trial']} attempt {a['attempt']} "
                          f"[{a['stage']}] {a['error']}")
        print()

    print("### K1 vs A1 (hosted)")
    print("| arm | runs | valid | mean smoke_fraction | USD | tokens in | min |")
    print("|---|---|---|---|---|---|---|")
    for a in [x for x in ("A1", "K1") if any(r["arm"] == x for r in rows)]:
        s = stats([r for r in rows if r["arm"] == a])
        print(f"| {a} | {s['runs']} | {s['valid']} | {s['mean_fraction']:.4f} | "
              f"${s['usd']:.6f} | {s['tokens_in']} | {s['minutes']:.2f} |")
    print()

    ref = local_reference()
    print("### Side by side with the LOCAL 7B condition — DIFFERENT CONDITION, not pooled")
    print("| arm | hosted valid/frac (n) | local 7B valid/frac (n) | hosted tokens in | "
          "local tokens in | hosted min | local min |")
    print("|---|---|---|---|---|---|---|")
    for a in arms:
        s = stats([r for r in rows if r["arm"] == a])
        l = ref.get(a) or {}
        print(f"| {a} | {s['valid']}/{s['mean_fraction']:.4f} ({s['runs']}) | "
              f"{l.get('valid', '-')}/{l.get('mean_fraction', float('nan')):.4f} "
              f"({l.get('runs', '-')}) | {s['tokens_in']} | {l.get('tokens_in', '-')} | "
              f"{s['minutes']:.2f} | {l.get('minutes', '-')} |")
    print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
