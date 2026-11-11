#!/usr/bin/env python3
"""Offline re-extraction of the hosted deepseek-v4.1-flash answers (Stage 14).

NO model calls. For every stored CODER answer that has `// filepath:` labels but **no fenced
block** (the form the frozen extractor rejects), this re-extracts the answer with
`tolerant_extract`, builds it from the untouched starter template, and smoke-scores it — all in a
NEW tree:

    agent-system/runs-hosted/reextract-deepseek-v4.1-flash/<arm>/<task>/trial-N/<answer>/…

The originals under `runs-hosted/deepseek-v4.1-flash/` are only read.

Also reports, per arm, how many runs needed a repair attempt to reach a valid answer, and how many
planner turns needed a format retry (A2 vs A1/B/K1), read from the stored traces.

  python evaluation_agent/reextract_hosted.py [--limit N]
"""
from __future__ import annotations

import argparse
import csv
import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
AGENT = REPO / "agent-system"
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(AGENT))

from tolerant_extract import extract_tolerant  # noqa: E402

from daedalus_agent import checks  # noqa: E402

SRC_ROOT = AGENT / "runs-hosted" / "deepseek-v4.1-flash"
OUT_ROOT = AGENT / "runs-hosted" / "reextract-deepseek-v4.1-flash"
CSV_PATH = HERE / "reextract-deepseek-v4.1-flash-results.csv"
ARMS = ["B", "A1", "A2", "K1"]


# --------------------------------------------------------------------------- #
# stored answers
# --------------------------------------------------------------------------- #
def coder_answers(run_dir: Path) -> list[Path]:
    """The coder answers of a run, in call order (planner answers excluded)."""
    return sorted(p for p in (run_dir / "calls").glob("*-response.txt") if "plan" not in p.name)


def fenceless(answers: list[Path]) -> list[Path]:
    return [a for a in answers if "```" not in a.read_text(errors="replace")]


def trace_events(run_dir: Path):
    p = run_dir / "trace.jsonl"
    if not p.exists():
        return
    for line in p.read_text(errors="replace").splitlines():
        try:
            yield json.loads(line)
        except Exception:
            continue


# --------------------------------------------------------------------------- #
# rebuild + score one answer (offline, no model)
# --------------------------------------------------------------------------- #
def score_answer(text: str, out_dir: Path) -> dict:
    project = out_dir / "project"
    if project.exists():
        shutil.rmtree(project)
    project.mkdir(parents=True, exist_ok=True)
    checks.prepare_react_project(project, checks.DEFAULT_TEMPLATE)

    ext = extract_tolerant(text, project)
    rec = {"extraction_ok": ext.ok, "files": ext.files, "extraction_error": ext.error,
           "dropped_markup_lines": ext.dropped_markup_lines,
           "rejected_paths": ext.rejected_paths, "valid": False, "stage": None,
           "smoke_score": None, "smoke_applicable": None, "smoke_fraction": None,
           "smoke_checks": None, "error": None}
    if not ext.ok:
        rec["stage"] = "extract"
        rec["error"] = ext.error
        return rec

    chk = checks.check_react(project, "npm")
    rec["stage"] = chk.stage
    rec["valid"] = bool(chk.ok)
    if not chk.ok:
        rec["error"] = (chk.error_text or "")[:400]
    else:
        smoke = checks.run_smoke(project / "dist", site_type="ecommerce", check_ids=None,
                                 timeout_ms=30000)
        rec["smoke_score"] = smoke["score"]
        rec["smoke_applicable"] = smoke["applicable"]
        rec["smoke_fraction"] = (round(smoke["score"] / smoke["applicable"], 4)
                                 if smoke["applicable"] else None)
        rec["smoke_checks"] = smoke["checks"]
    _keep_evidence(out_dir, project, rec)
    return rec


def _keep_evidence(out_dir: Path, project: Path, rec: dict) -> None:
    """Copy the written sources (and the built dist) out of the scratch project, then drop it.

    A node_modules install is ~50 MB per answer; the evidence is the written files, the built
    bundle and result.json, so the scratch tree never enters the repo.
    """
    final = out_dir / "final"
    for sub in ("src", "dist"):
        src = project / sub
        if not src.exists():
            continue
        dest = final / sub
        if dest.exists():
            shutil.rmtree(dest)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(src, dest)
    (out_dir / "result.json").write_text(json.dumps(rec, indent=2))
    shutil.rmtree(project, ignore_errors=True)


# --------------------------------------------------------------------------- #
# run-level analysis
# --------------------------------------------------------------------------- #
def recorded(run_dir: Path) -> dict:
    rec = json.loads((run_dir / "trial.json").read_text())
    return {"arm": rec.get("arm"), "task": rec.get("task_id"), "trial": rec.get("trial"),
            "status": rec.get("status"), "valid": bool(rec.get("valid")),
            "smoke_fraction": rec.get("smoke_fraction"),
            "failure_stage": rec.get("failure_stage"), "calls": rec.get("model_calls")}


def attempt_stages(run_dir: Path) -> list[dict]:
    """(attempt, stage, ok) for every check_result that carries an attempt number."""
    out = []
    for e in trace_events(run_dir):
        if e.get("type") == "check_result" and e.get("attempt") is not None:
            out.append({"attempt": e.get("attempt"), "stage": e.get("stage_failed"),
                        "ok": bool(e.get("build_ok") and e.get("gate_ok")
                                   and e.get("runtime_ok", True))})
    return out


def plan_retries(run_dir: Path) -> int:
    """Planner turns that needed a retry because the plan failed schema validation.

    Recorded as `plan_validation` events carrying `errors`; the retry itself is the next
    `*-plan-retry-*` model call.
    """
    return sum(1 for e in trace_events(run_dir)
               if e.get("type") == "plan_validation" and e.get("errors"))


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0, help="stop after N answers (debug)")
    ap.add_argument("--no-csv", action="store_true")
    ap.add_argument("--reuse", action="store_true",
                    help="load an existing result.json instead of rebuilding (offline, cheap)")
    args = ap.parse_args(argv)

    answers: list[dict] = []
    runs: list[dict] = []
    done = 0
    for tj in sorted(SRC_ROOT.glob("*/*/trial-*/trial.json")):
        run_dir = tj.parent
        rec = recorded(run_dir)
        stages = attempt_stages(run_dir)
        runs.append({**rec, "stages": stages, "plan_retries": plan_retries(run_dir),
                     "first_answer_failed": bool(stages and not stages[0]["ok"])})
        for a in fenceless(coder_answers(run_dir)):
            text = a.read_text(errors="replace")
            tag = a.name.replace("-response.txt", "")
            out_dir = OUT_ROOT / rec["arm"] / rec["task"] / f"trial-{rec['trial']}" / tag
            out_dir.mkdir(parents=True, exist_ok=True)
            if args.limit and done >= args.limit:
                continue
            cached = out_dir / "result.json"
            if args.reuse and cached.exists():
                r = json.loads(cached.read_text())
                print(f"  reuse      {rec['arm']}/{rec['task']}/t{rec['trial']} {tag}", flush=True)
            else:
                print(f"  re-extract {rec['arm']}/{rec['task']}/t{rec['trial']} {tag} …", flush=True)
                r = score_answer(text, out_dir)
            done += 1
            answers.append({**rec, "answer": tag, **{k: r[k] for k in (
                "extraction_ok", "files", "valid", "stage", "smoke_fraction", "smoke_score",
                "smoke_applicable", "dropped_markup_lines")}})

    # ---- per run "after": the last re-extracted answer decides, else the recorded outcome
    by_run = {}
    for a in answers:
        by_run.setdefault((a["arm"], a["task"], a["trial"]), []).append(a)
    after = []
    for r in runs:
        key = (r["arm"], r["task"], r["trial"])
        cand = sorted(by_run.get(key, []), key=lambda x: x["answer"])
        if cand and not r["valid"]:
            last = cand[-1]
            after.append({**r, "after_valid": last["valid"], "after_fraction": last["smoke_fraction"],
                          "after_stage": last["stage"], "after_answer": last["answer"]})
        else:
            after.append({**r, "after_valid": r["valid"], "after_fraction": r["smoke_fraction"],
                          "after_stage": r["failure_stage"], "after_answer": None})

    if not args.no_csv:
        with CSV_PATH.open("w", newline="") as fh:
            cols = ["arm", "task", "trial", "answer", "extraction_ok", "files", "valid", "stage",
                    "smoke_score", "smoke_applicable", "smoke_fraction", "dropped_markup_lines"]
            w = csv.DictWriter(fh, fieldnames=cols, extrasaction="ignore")
            w.writeheader()
            for a in answers:
                w.writerow({**a, "files": "; ".join(a["files"] or [])})
        print(f"\nwrote {CSV_PATH} ({len(answers)} answers)")

    def frac(r):
        v = r.get("smoke_fraction")
        return float(v) if (r.get("valid") and v is not None) else 0.0

    def frac_after(r):
        v = r.get("after_fraction")
        return float(v) if (r.get("after_valid") and v is not None) else 0.0

    def mean(xs):
        xs = list(xs)
        return round(sum(xs) / len(xs), 4) if xs else 0.0

    print("\n=== per arm: before (as recorded) vs after (tolerant extractor, post-hoc) ===")
    print("| arm | runs | valid before | frac before | valid after | frac after |")
    print("|---|---|---|---|---|---|")
    for arm in ARMS:
        rs = [r for r in after if r["arm"] == arm]
        if not rs:
            continue
        print(f"| {arm} | {len(rs)} | {sum(1 for r in rs if r['valid'])} | "
              f"{mean(frac(r) for r in rs):.4f} | {sum(1 for r in rs if r['after_valid'])} | "
              f"{mean(frac_after(r) for r in rs):.4f} |")

    print("\n=== runs changed by re-extraction ===")
    changed = [r for r in after if r["after_valid"] != r["valid"]
               or (r["after_fraction"] or 0) != (r["smoke_fraction"] or 0)]
    if not changed:
        print("_none_")
    for r in changed:
        print(f"  {r['arm']}/{r['task']}/t{r['trial']}: valid {r['valid']} → {r['after_valid']}, "
              f"frac {r['smoke_fraction']} → {r['after_fraction']} (answer {r['after_answer']})")

    print("\n=== per answer: was the answer complete? ===")
    for a in answers:
        print(f"  {a['arm']:<3} {a['task']:<16} t{a['trial']} {a['answer']:<28} "
              f"files={len(a['files'] or [])} valid={a['valid']} stage={a['stage']} "
              f"frac={a['smoke_fraction']}")

    print("\n=== retries and repairs per arm (all 24 runs) ===")
    print("| arm | runs | first answer failed | needed >1 call | got valid after a retry | "
          "planner format retries |")
    print("|---|---|---|---|---|---|")
    for arm in ARMS:
        rs = [r for r in runs if r["arm"] == arm]
        if not rs:
            continue
        print(f"| {arm} | {len(rs)} | {sum(1 for r in rs if r['first_answer_failed'])} | "
              f"{sum(1 for r in rs if (r['calls'] or 0) > 1)} | "
              f"{sum(1 for r in rs if r['valid'] and r['first_answer_failed'])} | "
              f"{sum(r['plan_retries'] for r in rs)} |")
    return 0


if __name__ == "__main__":
    sys.exit(main())
