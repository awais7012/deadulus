#!/usr/bin/env python3
"""Blinded judge scaffolding for the React stage.

The judge sees ONLY: the task prompt text, the rubric, and screenshots under a blind
id. It never sees the blind map, model names, file paths or code.

Because the judge is the Command Code agent itself, this module has two halves:
  packets  -- write a packet (blind id + prompt + image paths) for the agent to score
  collect  -- merge the agent's two scoring passes into evaluation/judge/<id>.json
  consistency -- re-judge a seeded 20% in a fresh pass and report the mean |delta|
  spotcheck   -- the operator's sample
"""

from __future__ import annotations

import json
import random
import statistics
import sys
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
JUDGE = EVAL / "judge"
PROMPTS = {"p1": "p1-todo-vanilla", "p2": "p2-todo-react",
           "p3": "p3-storefront", "p4": "p4-portfolio"}


def load(p, default=None):
    try:
        return json.loads(Path(p).read_text())
    except Exception:
        return default


def _prompt_text(prompt_id: str) -> str:
    for p in load(ROOT / "config" / "prompts.json")["prompts"]:
        if p["id"] == prompt_id:
            return p["text"]
    return ""


def packets() -> int:
    blind = load(EVAL / "blind-map.json", {}) or {}
    out_dir = JUDGE / "packets"
    out_dir.mkdir(parents=True, exist_ok=True)
    n = 0
    for bid, rec in sorted(blind.items()):
        shots = sorted(str(p.relative_to(ROOT))
                       for p in (EVAL / "screens" / bid).glob("*.png"))
        if not shots:
            continue
        (out_dir / f"{bid}.json").write_text(json.dumps({
            "blind_id": bid,
            "task_prompt": _prompt_text(rec["prompt_id"]),
            "rubric": "evaluation/rubric.md",
            "images": shots,
        }, indent=2))
        n += 1
    print(f"{n} judge packets in {out_dir.relative_to(ROOT)}")
    return n


def collect() -> dict:
    blind = load(EVAL / "blind-map.json", {}) or {}
    merged = {}
    for bid in sorted(blind):
        runs = [load(JUDGE / f"{bid}.run{k}.json") for k in (1, 2)]
        if not any(runs):
            continue
        ui = [r["ui"] for r in runs if r and isinstance(r.get("ui"), int)]
        ux = [r["ux"] for r in runs if r and isinstance(r.get("ux"), int)]
        merged[bid] = {
            "blind_id": bid,
            "ui_runs": [r["ui"] if r else None for r in runs],
            "ux_runs": [r["ux"] if r else None for r in runs],
            "ui_mean": round(statistics.mean(ui), 2) if ui else None,
            "ux_mean": round(statistics.mean(ux), 2) if ux else None,
            "ui_disagreement": (abs(ui[0] - ui[1]) > 2) if len(ui) == 2 else None,
            "ux_disagreement": (abs(ux[0] - ux[1]) > 2) if len(ux) == 2 else None,
            "visible_defects": [r.get("visible_defects") for r in runs if r],
            "rationale": [r.get("rationale") for r in runs if r],
            "calibrated": False,
            "note": "SUPPLEMENTARY: judge calibration was not completed, so these scores are not "
                    "authoritative; the operator's spot-check governs.",
            "collected_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        (JUDGE / f"{bid}.json").write_text(json.dumps(merged[bid], indent=2))
    print(f"collected {len(merged)} judged artifacts into {JUDGE.relative_to(ROOT)}")
    return merged


def consistency(seed: int = 20261023, fraction: float = 0.2) -> dict:
    """Re-judge a seeded random 20% in a FRESH pass; report the mean |delta|."""
    merged = collect()
    ids = sorted(merged)
    if not ids:
        print("nothing judged yet")
        return {}
    k = max(1, round(len(ids) * fraction))
    picked = random.Random(seed).sample(ids, k)
    deltas_ui, deltas_ux = [], []
    rows = []
    for bid in picked:
        r1 = load(JUDGE / f"{bid}.run1.json")
        r3 = load(JUDGE / f"{bid}.run3.json")
        if not r1 or not r3:
            rows.append((bid, "run3 missing", None, None))
            continue
        d_ui = abs(r1["ui"] - r3["ui"])
        d_ux = abs(r1["ux"] - r3["ux"])
        deltas_ui.append(d_ui)
        deltas_ux.append(d_ux)
        rows.append((bid, "ok", d_ui, d_ux))
    summary = {"seed": seed, "fraction": fraction, "picked": picked,
               "mean_abs_delta_ui": round(statistics.mean(deltas_ui), 2) if deltas_ui else None,
               "mean_abs_delta_ux": round(statistics.mean(deltas_ux), 2) if deltas_ux else None,
               "rows": rows}
    (EVAL / "calibration" / "judge-consistency.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps({k: v for k, v in summary.items() if k != "rows"}, indent=2))
    return summary


def spotcheck(prompt_id: str, seed: int = 20261023, fraction: float = 0.25) -> Path:
    """Blinded random 25% of that prompt's trials, plus every artifact with a NOT_FOUND."""
    blind = load(EVAL / "blind-map.json", {}) or {}
    cands = [(bid, rec) for bid, rec in blind.items() if rec["prompt_id"] == prompt_id]
    rows, picked = [], set()
    for bid, rec in sorted(cands):
        key = rec["trial_key"]
        tests = load(EVAL / "results" / f"{key}.tests.json") or {}
        feats = [f for f in tests.get("features", []) if f.get("required")]
        nf = [f["feature"] for f in feats if f["status"] == "NOT_FOUND"]
        if nf:
            picked.add(bid)
            rows.append((bid, rec, f"has NOT_FOUND: {nf}"))
    for model in sorted({r["slug"] for _, r in cands}):
        group = sorted([(b, r) for b, r in cands if r["slug"] == model], key=lambda x: x[0])
        take = max(1, round(len(group) * fraction))
        for bid, rec in random.Random(seed).sample(group, min(take, len(group))):
            if bid not in picked:
                picked.add(bid)
                rows.append((bid, rec, "random 25% sample"))
    out = [f"# Spot-check -- {prompt_id}", "",
           "_Blind labels only. Score each: CRUD/feature list, UI 0-10, UX 0-10. "
           f"Your scores override the tests and the judge. seed={seed}.", "",
           "Rows marked 'no artifact' never produced a buildable app, so there is nothing to "
           "run; they are listed so nothing is hidden, and are failures by measurement.",
           "", "| blind label | what to run | why listed |", "|---|---|---|"]
    for bid, rec, why in rows:
        slug, prompt, trial = rec["trial_key"].split("__")
        d = ROOT / "results" / slug / PROMPTS[prompt] / trial / "final" / "dist"
        if (d / "index.html").exists():
            run_cell = (f"`python3 -m http.server 8899 --directory {d}` then open "
                        f"http://localhost:8899/")
        else:
            run_cell = "**no artifact** (build or extraction failed -- nothing to run)"
        out.append(f"| {bid} | {run_cell} | {why} |")
    p = EVAL / "spotcheck" / f"{prompt_id}.md"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text("\n".join(out) + "\n")
    print(f"{len(rows)} artifacts listed in {p.relative_to(ROOT)}")
    return p


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("packets").set_defaults(fn=lambda a: packets())
    sub.add_parser("collect").set_defaults(fn=lambda a: collect())
    s = sub.add_parser("consistency")
    s.add_argument("--seed", type=int, default=20261023)
    s.set_defaults(fn=lambda a: consistency(a.seed))
    sp = sub.add_parser("spotcheck")
    sp.add_argument("--prompt", required=True)
    sp.add_argument("--seed", type=int, default=20261023)
    sp.set_defaults(fn=lambda a: spotcheck(a.prompt, a.seed))
    args = ap.parse_args()
    args.fn(args)
