#!/usr/bin/env python3
"""Report for the sys-domain experiment: B vs D per variant, in-domain vs held-out.

Facts only. Human scores are pending and are not computed here.
Writes evaluation/sys-domain-report.md (new file).
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EVAL = ROOT / "evaluation"
TREE = ROOT / "results-sys-domain"
VARIANTS = ["V1", "V2", "V3", "V4", "V5"]
CONDITIONS = ["B", "D"]
IN_DOMAIN = ["V1", "V2", "V3"]
HELD_OUT = ["V4", "V5"]


def load(p: Path, d=None):
    try:
        return json.loads(p.read_text())
    except Exception:
        return d


def smoke(key):
    p = EVAL / "smoke-v2set" / f"{key}.json"
    r = load(p)
    return (r["score"], r["of"], r["not_found"]) if r else None


def cell(v, c):
    rows = []
    for t in (1, 2, 3):
        tj = TREE / v / c / f"trial-{t}" / "trial.json"
        if tj.exists():
            rows.append(json.loads(tj.read_text()))
    valid = [r for r in rows if r.get("passed")]
    a1 = [r for r in valid if r.get("attempts_used") == 1]
    toks = [sum(a.get("eval_count") or 0 for a in r["attempts"]) for r in valid]
    walls = [sum(a.get("wall_seconds") or 0 for a in r["attempts"]) for r in valid]
    sm = [smoke(f"{v}-{c}-t{r['trial']}") for r in rows if r.get("passed")]
    sm = [s for s in sm if s]
    invalid = [(r["trial"], r["outcome"],
                next((a.get("stage") for a in reversed(r["attempts"])
                      if a.get("stage") and a.get("stage") != "ok"), "?")) for r in rows
               if not r.get("passed")]
    vers = set()
    for t in (1, 2, 3):
        tdir = TREE / v / c / f"trial-{t}"
        for m in sorted(tdir.glob("attempt-*.meta.json")):
            try:
                vers.add(json.loads(m.read_text()).get("ollama_version"))
            except Exception:
                pass
    return {"n": len(rows), "valid": len(valid), "a1": len(a1),
            "build": ", ".join(sorted(x for x in vers if x)) or "not recorded",
            "smoke_mean": round(sum(s[0] for s in sm) / len(sm), 2) if sm else None,
            "smoke_nf": [s[2] for s in sm],
            "out_tok_avg": round(sum(toks) / len(toks), 1) if toks else None,
            "wall_avg": round(sum(walls) / len(walls), 1) if walls else None,
            "invalid": invalid}


def agg(cells, key):
    vals = [c[key] for c in cells if c[key] is not None]
    valid = sum(c["valid"] for c in cells)
    n = sum(c["n"] for c in cells)
    a1 = sum(c["a1"] for c in cells)
    toks = [c["out_tok_avg"] for c in cells if c["out_tok_avg"] is not None]
    walls = [c["wall_avg"] for c in cells if c["wall_avg"] is not None]
    return {"n": n, "valid": valid, "a1": a1,
            "smoke_mean": round(sum(vals) / len(vals), 2) if vals else None,
            "out_tok_avg": round(sum(toks) / len(toks), 1) if toks else None,
            "wall_avg": round(sum(walls) / len(walls), 1) if walls else None}


def main():
    data = {v: {c: cell(v, c) for c in CONDITIONS} for v in VARIANTS}

    lines = ["# sys-domain experiment — B (no system prompt) vs D (sys-domain)", "",
             "`qwen2.5-coder:7b` only. 5 variants x 2 conditions x 3 trials = 30 generations, "
             "interleaved, 20 s apart. Valid = extracted, builds, passes the TEMPLATE_DEFAULT gate, "
             "loads with no console/page error and no failed resource. Smoke = 0-5 variant-agnostic "
             "checks; NOT_FOUND never counts as a pass.", "",
             "## Per variant and condition", "",
             "| variant | condition | Ollama build | valid apps | attempt-1 passes | smoke mean | "
             "avg output tok | avg wall s |", "|---|---|---|---|---|---|---|---|"]
    for v in VARIANTS:
        for c in CONDITIONS:
            d = data[v][c]
            sm = f"{d['smoke_mean']}/5" if d["smoke_mean"] is not None else "not recorded"
            lines.append(f"| {v} | {c} | {d['build']} | {d['valid']}/{d['n']} | "
                         f"{d['a1']}/{d['n']} | {sm} | "
                         f"{d['out_tok_avg'] if d['out_tok_avg'] is not None else 'not recorded'} | "
                         f"{d['wall_avg'] if d['wall_avg'] is not None else 'not recorded'} |")

    lines += ["", "## Totals: in-domain (V1-V3) vs held-out (V4-V5)", "",
              "| set | condition | valid apps | attempt-1 passes | smoke mean | avg output tok | "
              "avg wall s |", "|---|---|---|---|---|---|---|"]
    sets = {"in-domain V1-V3": IN_DOMAIN, "held-out V4-V5": HELD_OUT}
    totals = {}
    for name, vs in sets.items():
        for c in CONDITIONS:
            a = agg([data[v][c] for v in vs], "valid")
            totals[(name, c)] = a
            sm = f"{a['smoke_mean']}/5" if a["smoke_mean"] is not None else "not recorded"
            lines.append(f"| {name} | {c} | {a['valid']}/{a['n']} | {a['a1']}/{a['n']} | {sm} | "
                         f"{a['out_tok_avg'] if a['out_tok_avg'] is not None else 'not recorded'} | "
                         f"{a['wall_avg'] if a['wall_avg'] is not None else 'not recorded'} |")

    lines += ["", "## Invalid runs (failure stage)", "",
              "| variant | condition | trial | outcome | failure stage |", "|---|---|---|---|---|"]
    any_invalid = False
    for v in VARIANTS:
        for c in CONDITIONS:
            for t, outcome, stage in data[v][c]["invalid"]:
                any_invalid = True
                lines.append(f"| {v} | {c} | {t} | {outcome} | {stage} |")
    if not any_invalid:
        lines.append("| — | — | — | none: all 30 runs produced a valid app | — |")

    lines += ["", "## Smoke-check coverage (NOT_FOUND disclosure)", "",
              "`NOT_FOUND` means the check could not be evaluated, not that the app failed; it never "
              "counts as a pass. Counts are of cells, per set and condition.", "",
              "| set | condition | cells | check 3 add-to-cart NOT_FOUND | check 5 remove NOT_FOUND |",
              "|---|---|---|---|---|"]
    for name, vs in sets.items():
        for c in CONDITIONS:
            keys = [f"{v}-{c}-t{t}" for v in vs for t in (1, 2, 3)]
            rows_ = [smoke(k) for k in keys]
            rows_ = [r for r in rows_ if r]
            if not rows_:
                continue
            nf3 = sum(1 for r in rows_ if r[2] is not None and r[2] >= 0 and
                      load(EVAL / "smoke-v2set" / f"{keys[0]}.json", {}).get("checks", {})
                      .get("add_changes_count") == "NOT_FOUND")
            # count directly from the saved files for both checks
            nf_add = nf_rm = 0
            for k in keys:
                ch = (load(EVAL / "smoke-v2set" / f"{k}.json", {}) or {}).get("checks") or {}
                nf_add += 1 if ch.get("add_changes_count") == "NOT_FOUND" else 0
                nf_rm += 1 if ch.get("remove_reduces_count") == "NOT_FOUND" else 0
            lines.append(f"| {name} | {c} | {len(rows_)} | {nf_add} | {nf_rm} |")

    ho_b = totals[("held-out V4-V5", "B")]
    ho_d = totals[("held-out V4-V5", "D")]
    valid_not_lower = ho_d["valid"] >= ho_b["valid"]
    smoke_not_lower = (ho_d["smoke_mean"] is not None and ho_b["smoke_mean"] is not None
                       and ho_d["smoke_mean"] >= ho_b["smoke_mean"])
    harmful_valid = ho_d["valid"] <= ho_b["valid"] - 2
    lines += ["", "## Pre-registered decision rule — mechanical part", "",
              "Held-out set only (V4-V5). Recorded before the run in `evaluation/sys-domain-plan.md`.", "",
              f"- valid apps, D vs B: {ho_d['valid']} vs {ho_b['valid']} "
              f"→ D not lower: **{'yes' if valid_not_lower else 'no'}**",
              f"- smoke mean, D vs B: {ho_d['smoke_mean']} vs {ho_b['smoke_mean']} "
              f"→ D not lower: **{'yes' if smoke_not_lower else 'no'}**",
              f"- human UI median, D vs B: **pending** (no human sheet yet)",
              f"- HARMFUL mechanical trigger (valid lower by >= 2 of 6): "
              f"**{'yes' if harmful_valid else 'no'}**", "",
              "**Verdict: PENDING human scores.** The rule needs the median human UI from the blind "
              "pack, which is not collected yet. The mechanical preconditions are recorded above; "
              "no label (HELPFUL / HARMFUL / NO CLEAR EFFECT) is assigned until the human sheet "
              "exists.", "",
              "**n = 3 per cell: descriptive only. Ceilings may hide effects** — B may already be "
              "near the maximum, which compresses any difference between the conditions.", "",
              "Human scores are **pending**; nothing about them is computed or interpreted here.", ""]

    out = EVAL / "sys-domain-report.md"
    out.write_text("\n".join(lines))
    (EVAL / "sys-domain-report.json").write_text(json.dumps(data, indent=2))
    print("\n".join(lines))
    try:
        h = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=str(ROOT),
                           capture_output=True, text=True).stdout.strip()
        print(f"\nHEAD commit (pre-report): {h}")
    except Exception:
        pass


if __name__ == "__main__":
    main()
