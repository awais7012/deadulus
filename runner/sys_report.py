#!/usr/bin/env python3
"""Report for the sys-generic experiment: baseline (n=5) vs sys-generic (n=5), per model.

Facts only. No interpretation, no human metric.

Baseline n=5 per model = results-fixed/<slug>/p3-storefront/trial-{1,2,3} (existing, unchanged)
                       + results-sys/<slug>/baseline-extra/trial-{4,5} (new).
sys-generic n=5        = results-sys/<slug>/sys-generic/trial-{1..5}.

Writes only evaluation/sys-generic-report.md and .json (new files).
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EVAL = ROOT / "evaluation"
MODELS = ["qwen2.5-coder-7b", "qwen3-8b"]


def load(p: Path, d=None):
    try:
        return json.loads(p.read_text())
    except Exception:
        return d


def code(name: str) -> str:
    m = re.search(r"E\d+", name or "")
    return m.group(0) if m else name


def baseline_trials(slug):
    """(trial, trial.json path) for the 5 baseline trials, in trial order."""
    out = []
    for t in (1, 2, 3):
        p = ROOT / "results-fixed" / slug / "p3-storefront" / f"trial-{t}" / "trial.json"
        if p.exists():
            out.append((t, p))
    for t in (4, 5):
        p = ROOT / "results-sys" / slug / "baseline-extra" / f"trial-{t}" / "trial.json"
        if p.exists():
            out.append((t, p))
    return out


def sys_trials(slug):
    out = []
    for t in (1, 2, 3, 4, 5):
        p = ROOT / "results-sys" / slug / "sys-generic" / f"trial-{t}" / "trial.json"
        if p.exists():
            out.append((t, p))
    return out


def v2_for(key, tree):
    """(passes among non-E7 checks, denominator, e7 status). tree = 'sys' | 'baseline'."""
    if tree == "sys":
        p = EVAL / "v2" / "results-sys" / f"{key}.json"
        q = EVAL / "results-e7-sys" / f"{key}.json"
    else:
        p = EVAL / "v2" / "results" / f"{key}.json"
        q = EVAL / "results-e7" / f"{key}.json"
    checks = (load(p, {}) or {}).get("checks") or {}
    if not checks:
        return None, None, None
    vals = [(code(n), v.get("status")) for n, v in checks.items()]
    denom = sum(1 for c, _ in vals if c != "E7")
    passes = sum(1 for c, s in vals if c != "E7" and s == "PASS")
    e7 = next((s for c, s in vals if c == "E7"), None)
    if e7 is None:
        e7 = (load(q, {}) or {}).get("status")
    return passes, denom, e7


def summarize(slug, trials, condition):
    valid = a1 = 0
    stages = []
    toks = []
    walls = []
    v2_pairs = []
    e7s = []
    n = 0
    for t, path in trials:
        rec = load(path, {}) or {}
        n += 1
        if rec.get("passed"):
            valid += 1
        if rec.get("passed") and rec.get("attempts_used") == 1:
            a1 += 1
        stages += [a.get("stage") for a in (rec.get("attempts") or [])
                   if a.get("stage") and a.get("stage") != "ok"]
        tin = sum(a.get("prompt_eval_count") or 0 for a in (rec.get("attempts") or []))
        tout = sum(a.get("eval_count") or 0 for a in (rec.get("attempts") or []))
        w = sum(a.get("wall_seconds") or 0 for a in (rec.get("attempts") or []))
        if tin or tout:
            toks.append((tin, tout))
        if w:
            walls.append(w)
        # v2 / E7 only for valid artifacts with real model code (evaluation-time key).
        # results-sys trials use the condition in their path (sys-generic | baseline-extra);
        # results-fixed trials keep the plain baseline key.
        if "results-sys" in str(path):
            key = f"{slug}__p3__{path.parent.parent.name}__trial-{t}"
            tree = "sys"
        else:
            key = f"{slug}__p3__trial-{t}"
            tree = "baseline"
        if rec.get("passed"):
            p, d, e7 = v2_for(key, tree)
            if p is not None:
                v2_pairs.append((p, d))
            if e7 is not None:
                e7s.append(e7)
    tin_avg = round(sum(t[0] for t in toks) / len(toks), 1) if toks else None
    tout_avg = round(sum(t[1] for t in toks) / len(toks), 1) if toks else None
    wall_avg = round(sum(walls) / len(walls), 1) if walls else None
    v2_mean = (round(sum(p for p, _ in v2_pairs) / len(v2_pairs), 2) if v2_pairs else None)
    v2_denom = v2_pairs[0][1] if v2_pairs else None
    return {"n": n, "valid": valid, "attempt1": a1,
            "stages": sorted(set(stages)) or ["none"],
            "tokens_in_avg": tin_avg, "tokens_out_avg": tout_avg,
            "wall_avg_s": wall_avg, "v2_mean": v2_mean, "v2_denom": v2_denom,
            "v2_per_artifact": v2_pairs, "e7": e7s}


def main():
    rows = {}
    for slug in MODELS:
        rows[slug] = {
            "baseline": summarize(slug, baseline_trials(slug), "baseline"),
            "sys-generic": summarize(slug, sys_trials(slug), "sys-generic"),
        }

    lines = ["# sys-generic experiment — baseline (n=5) vs sys-generic (n=5)", "",
             "Facts only, from the saved records. No interpretation and no human metric.",
             "",
             "Primary metrics exactly as pre-registered in `evaluation/sys-generic-plan.md`.",
             "`valid` = builds + passes the TEMPLATE_DEFAULT gate + loads with no console/page "
             "error and no failed resource (strict 404 rule). `a1` = passed on attempt 1. "
             "`v2` = mean PASS count over the frozen v2 checks excluding E7. `not recorded` means "
             "the field is absent from the saved records, never 0.", ""]

    for slug in MODELS:
        lines += [f"## {slug}", "",
                  "| condition | n | valid apps | attempt-1 passes | v2 mean | E7 statuses | "
                  "failure stages | avg input tok | avg output tok | avg wall s |",
                  "|---|---|---|---|---|---|---|---|---|---|"]
        for cond in ("baseline", "sys-generic"):
            s = rows[slug][cond]
            v2 = (f"{s['v2_mean']}/{s['v2_denom']}" if s["v2_mean"] is not None else "not recorded")
            e7 = ", ".join(s["e7"]) if s["e7"] else "not recorded"
            lines.append(
                f"| {cond} | {s['n']} | {s['valid']}/{s['n']} | {s['attempt1']}/{s['n']} | {v2} | "
                f"{e7} | {', '.join(s['stages'])} | "
                f"{s['tokens_in_avg'] if s['tokens_in_avg'] is not None else 'not recorded'} | "
                f"{s['tokens_out_avg'] if s['tokens_out_avg'] is not None else 'not recorded'} | "
                f"{s['wall_avg_s'] if s['wall_avg_s'] is not None else 'not recorded'} |")
        lines.append("")
        for cond in ("baseline", "sys-generic"):
            s = rows[slug][cond]
            if s["v2_per_artifact"]:
                lines.append(f"- {cond}: v2 per valid artifact = "
                             + ", ".join(f"{p}/{d}" for p, d in s["v2_per_artifact"]))
        lines.append("")

    lines += ["## Notes on the records", "",
              "- Baseline trials 1–3 come from the existing, unchanged "
              "`results-fixed/<model>/p3-storefront/`; trials 4–5 are the new `baseline-extra` runs.",
              "- v2 and E7 for `sys-generic` and `baseline-extra` come from `evaluation/v2/results-sys/` "
              "and `evaluation/results-e7-sys/`; baseline v2/E7 come from the existing "
              "`evaluation/v2/results/` and `evaluation/results-e7/` files, where present.",
              ""]

    out = EVAL / "sys-generic-report.md"
    out.write_text("\n".join(lines))
    (EVAL / "sys-generic-report.json").write_text(json.dumps(rows, indent=2))
    print("\n".join(lines))
    print(f"\nwrote {out}")


if __name__ == "__main__":
    main()
