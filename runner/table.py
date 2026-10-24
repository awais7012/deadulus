#!/usr/bin/env python3
"""Single table: local + paid rows for p2 and p3."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(ROOT / "runner"))
import check as checkmod  # noqa: E402

DIRS = {"p2": "p2-todo-react", "p3": "p3-storefront"}
PDIRS = {"p2": "p2-todo-react", "p3": "p3-ecommerce-react"}


def load(p, d=None):
    try:
        return json.loads(Path(p).read_text())
    except Exception:
        return d


def code(n):
    m = re.search(r"E\d+|T\d+", n or "")
    return m.group(0) if m else n


def merged(prompt):
    rows = {}
    for base in ("results", "results-fixed"):
        for tj in sorted((ROOT / base).glob(f"*/{DIRS[prompt]}/trial-*/trial.json")):
            rec = load(tj)
            if not rec:
                continue
            k = (rec["slug"], rec["trial"])
            rows[k] = (rec, tj.parent, base)
    return rows


def frozen(key, prompt, trial_dir):
    if key.startswith("paid"):
        feats = load(trial_dir / "features.json", {}) or {}
        e7 = load(trial_dir / "e7.json", {}) or {}
    else:
        feats = load(EVAL / "results" / f"{key}.tests.json", {}) or {}
        e7 = load(EVAL / "results-e7" / f"{key}.json", {}) or {}
    req = [f for f in feats.get("features", []) if f.get("required")]
    return (f"{sum(1 for f in req if f['status']=='PASS')}/{len(req)}" if req else "—",
            e7.get("status", "—"))


def v2(key, prompt):
    if prompt != "p3":
        return "n/a"
    for base in ("results", "results-paid"):
        p = EVAL / "v2" / base / f"{key}.json"
        if p.exists():
            r = load(p, {})
            ch = r.get("checks") or {}
            req = [(code(n), v["status"]) for n, v in ch.items() if code(n) != "E7"]
            e7 = ch.get("E7 stability", {}).get("status", "—")
            return f"{sum(1 for _, s in req if s == 'PASS')}/{len(req)} (E7 {e7})"
    return "—"


def main():
    print(f"{'model':<22}{'prompt':<6}{'trial':<6}{'att':<4}{'mechanical':<17}"
          f"{'gate':<7}{'frozen':<9}{'v2':<18}{'E7':<11}{'in/out':<12}{'cost':<10}")
    print("-" * 128)
    for prompt in ("p2", "p3"):
        for (slug, trial), (rec, tdir, base) in sorted(merged(prompt).items()):
            key = f"{slug}__{prompt}__trial-{trial}"
            final = tdir / f"attempt-{rec['attempts_used']}"
            gate = checkmod.template_default_gate(final, ROOT / "runner/.cache/vite-react")
            gate_s = "FAIL" if gate["flagged"] else "pass"
            froz, f7 = frozen(key, prompt, tdir)
            tin = sum(a.get("prompt_eval_count") or 0 for a in rec["attempts"])
            tout = sum(a.get("eval_count") or 0 for a in rec["attempts"])
            tok = f"{tin}/{tout}" if any(a.get("eval_count") is not None for a in rec["attempts"]) else "n/r"
            print(f"{slug:<22}{prompt:<6}{trial:<6}{rec['attempts_used']:<4}"
                  f"{rec['outcome'][:16]:<17}{gate_s:<7}{froz:<9}{v2(key,prompt):<18}"
                  f"{f7:<11}{tok:<12}{'—':<10}")

    # paid
    base = ROOT / "results-paid/openai-gpt-6-luna"
    for prompt, pdir in PDIRS.items():
        for tj in sorted(base.glob(f"**/{pdir}/**/trial.json")):
            rec = load(tj)
            rel = tj.parent.relative_to(base / pdir)
            key = "paid__" + str(rel).replace("/", "__")
            final = tj.parent / f"attempt-{rec['attempts_used']}"
            has_dist = (final / "dist/index.html").exists()
            gate = checkmod.template_default_gate(final, ROOT / "runner/.cache/vite-react") if has_dist else {"flagged": True}
            froz, f7 = frozen(key, prompt, tj.parent)
            tin = sum(a.get("prompt_eval_count") or 0 for a in rec["attempts"])
            tout = sum(a.get("eval_count") or 0 for a in rec["attempts"])
            tok = f"{tin}/{tout}" if any(a.get("eval_count") is not None for a in rec["attempts"]) else "n/r"
            label = "openai/gpt-6-luna"
            trial_s = str(rec["trial"]) + (" SUP32k" if "supplementary" in str(rel) else "")
            print(f"{label:<22}{prompt:<6}{trial_s:<6}{rec['attempts_used']:<4}"
                  f"{rec['outcome'][:16]:<17}{'FAIL' if gate['flagged'] else 'pass':<7}"
                  f"{froz:<9}{v2(key,prompt):<18}{f7:<11}{tok:<12}"
                  f"${rec.get('total_cost_usd')}")


if __name__ == "__main__":
    main()
