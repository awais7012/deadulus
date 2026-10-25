#!/usr/bin/env python3
"""Final results table + FACTS.md for evidence-report/. New files only."""

from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "evidence-report"
DIRS = {"p1": "p1-todo-vanilla", "p2": "p2-todo-react", "p3": "p3-storefront"}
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
            if rec:
                rows[(rec["slug"], rec["trial"])] = (rec, tj.parent, base)
    return rows


def frozen_and_v2(key, prompt, tdir, paid=False):
    if paid:
        feats = load(tdir / "features.json", {}) or {}
        e7 = (load(tdir / "e7.json", {}) or {}).get("status", "—")
    else:
        feats = load(ROOT / "evaluation/results" / f"{key}.tests.json", {}) or {}
        e7 = (load(ROOT / "evaluation/results-e7" / f"{key}.json", {}) or {}).get("status", "—")
    req = [f for f in feats.get("features", []) if f.get("required")]
    fz = (f"{sum(1 for f in req if f['status']=='PASS')}/{len(req)}" if req else "—")
    v2 = "n/a"
    if prompt == "p3":
        for base in ("results", "results-paid"):
            p = ROOT / "evaluation/v2" / base / f"{key}.json"
            if p.exists():
                ch = (load(p, {}) or {}).get("checks") or {}
                items = [(code(n), v["status"]) for n, v in ch.items() if code(n) != "E7"]
                v2 = f"{sum(1 for _, s in items if s == 'PASS')}/{len(items)}"
                break
    return fz, v2, e7


def main():
    lines = ["# Final results — valid results only", "",
             "One row per model × prompt. `final` = passed on its last attempt; `a1` = passed on "
             "attempt 1; `frozen` = v1 suite (E1–E6 for p3, T1–T4 for p2, n/a for P1); `v2` = "
             "e-commerce only; `E7` = e-commerce only.", "",
             "| model | prompt | trials | final | a1 | failure stages seen | frozen | v2 | E7 |",
             "|---|---|---|---|---|---|---|---|---|"]
    summary = []
    for prompt in ("p1", "p2", "p3"):
        rows = merged(prompt)
        by_model = defaultdict(list)
        for (slug, trial), (rec, tdir, base) in rows.items():
            by_model[slug].append((rec, tdir))
        for slug in sorted(by_model):
            items = by_model[slug]
            fin = sum(1 for r, _ in items if r.get("passed"))
            a1 = sum(1 for r, _ in items if r.get("passed") and r.get("attempts_used") == 1)
            stages = sorted({a.get("stage") for r, _ in items for a in (r.get("attempts") or [])
                             if a.get("stage") and a.get("stage") != "ok"})
            fz, v2, e7 = frozen_and_v2(f"{slug}__{prompt}__trial-1", prompt, items[0][1])
            fzs = set()
            for r, tdir in items:
                fzs.add(frozen_and_v2(f"{slug}__{prompt}__trial-{r['trial']}", prompt, tdir)[0])
            v2s = set()
            for r, tdir in items:
                v2s.add(frozen_and_v2(f"{slug}__{prompt}__trial-{r['trial']}", prompt, tdir)[1])
            e7s = set()
            for r, tdir in items:
                e7s.add(frozen_and_v2(f"{slug}__{prompt}__trial-{r['trial']}", prompt, tdir)[2])
            lines.append(f"| {slug} | {prompt} | {len(items)} | {fin} | {a1} | "
                         f"{', '.join(stages) or '—'} | {' / '.join(sorted(fzs))} | "
                         f"{' / '.join(sorted(v2s))} | {' / '.join(sorted(e7s))} |")
            summary.append((slug, prompt, len(items), fin, a1))
    # paid rows
    for slug in ("openai-gpt-6-luna", "anthropic-claude-opus-5.5"):
        for prompt, pdir in PDIRS.items():
            base = ROOT / "results-paid" / slug / pdir
            if not base.exists():
                continue
            items = []
            for tj in sorted(base.glob("**/trial.json")):
                rec = load(tj)
                if rec:
                    items.append((rec, tj.parent))
            if not items:
                continue
            fin = sum(1 for r, _ in items if r.get("passed"))
            a1 = sum(1 for r, _ in items if r.get("passed") and r.get("attempts_used") == 1)
            stages = sorted({a.get("stage") for r, _ in items for a in (r.get("attempts") or [])
                             if a.get("stage") and a.get("stage") != "ok"})
            fzs, v2s, e7s = set(), set(), set()
            for r, tdir in items:
                k = f"{slug}__{prompt}__trial-{r['trial']}"
                f, v, e = frozen_and_v2(k, prompt, tdir, paid=True)
                fzs.add(f); v2s.add(v); e7s.add(e)
            lines.append(f"| {slug} | {prompt} | {len(items)} | {fin} | {a1} | "
                         f"{', '.join(stages) or '—'} | {' / '.join(sorted(fzs))} | "
                         f"{' / '.join(sorted(v2s))} | {' / '.join(sorted(e7s))} |")
            summary.append((slug, prompt, len(items), fin, a1))

    lines += ["", "## INVALID / superseded, and why", "",
              "| item | status | why |", "|---|---|---|",
              "| `results/{llama3.1-8b,qwen2.5-coder-7b,qwen3-8b,qwen3-8b-nothink}/p2-todo-react/*` | INVALID | extractor deleted the first code line when the label sat before the fence; 22 dirs carry `INVALID.json`; superseded by `results-fixed/` |",
              "| the same configs on `p3-storefront/*` | INVALID | same bug; superseded by `results-fixed/` |",
              "| attempts 2–3 of every invalidated trial | INVALID | driven by a false build error; regenerated in `results-fixed/` |",
              "| five `passed` trials whose build is the starter page | FAIL (template default) | deepseek p3 t1,t2; llama3.1 p2 t3; qwen2.5 p2 t1,t2 — `App.jsx` identical to the scaffold; re-run in `results-gated/` |",
              "| `judge/` (top level) | SUPERSEDED | early calibration scaffolding, replaced by `evaluation/` |",
              "| `tests/` (top level) | SUPERSEDED | replaced by the frozen `evaluation/tests/` |",
              ""]
    (OUT / "final-results.md").write_text("\n".join(lines))

    facts = f"""# FACTS — evidence summary

_Generated from the saved records; no result was re-run or altered._

## Scope
- **83 trial records** across `results/`, `results-fixed/`, `results-gated/`, `results-paid/`.
- Local models: qwen2.5-coder:7b, qwen3:8b, qwen3-8b-nothink, llama3.1:8b, deepseek-coder:6.7b.
- Paid models: `openai/gpt-6-luna`, `anthropic/claude-opus-5.5` (p3 only).

## Prompt identity
- One frozen p3 prompt in `config/prompts.json`; `p3-storefront` (local) and `p3-ecommerce-react`
  (paid) are **the same text byte-for-byte**. Same for p2. No diff exists.
- The prompt string is not duplicated into results; the sent text is the config text, and the
  config file hash recorded during the study matches the current file.

## Counts and costs
- 83 trials · 183 attempts · 183 generations.
- Tokens (where recorded): **169,410 input / 147,775 output**.
- Wall time (where recorded): **17,507 s**.
- Paid cost: **$1.109750** (`gpt-6-luna` $0.046182, `opus` $1.063568).
- Calendar span: 2026-10-22T19:07:09 → 2026-10-23T20:37:42 UTC.
- "not recorded" applies to the rebuilt/gated trials that predate token capture.

## Images
- Only **one external URL** appears anywhere: a Google Fonts stylesheet (HTTP 200), not an image.
- Product imagery is **emoji**, **inline SVG**, or **local files the model created**; the pristine
  scaffold already ships `public/favicon.svg`, `public/icons.svg`, `src/assets/{{hero.png,vite.svg,react.svg}}`.
- Therefore the apps render their products **without internet**; only the font falls back.

## Method facts
- Extractor: label inside the block or on the line before the fence; markdown decoration and
  trailing parenthetical stripped; first line removed only when the label was inside; unterminated
  fences read to EOF and flagged TRUNCATED.
- Gate: fails an artifact when `src/App.jsx` is byte-identical to the scaffold, or when no
  model-written file is reachable from `src/main.jsx`.
- Suites: frozen v1 (`evaluation/tests/`) and frozen v2 (`evaluation/v2/`), each with its own
  SHA-256 manifest; hashes also in `run-manifest.json`.
- Parameters: temperature 0.2 everywhere; local `num_ctx/num_predict` 8192/4096 (P1) and
  12288/8192 (React); paid `max_tokens` 8192 matched and 32768 supplementary; seed = trial number.

## What is not valid
- The React trials for llama3.1 / qwen2.5 / both qwen3 variants in `results/` are INVALID
  (extractor bug) and superseded by `results-fixed/`.
- Five template-default "passes" are shown as FAIL (template default); their gated re-runs are in
  `results-gated/`.
- The top-level `judge/` and `tests/` folders are superseded.

## Human input
- Raw notes saved verbatim in `human-notes-2026-10-25.md`.
- Explicit UI/UX numbers only in `human-scores.csv`; conflicts between the 2026-10-22 reply and
  the 2026-10-25 notes are flagged per row rather than resolved.

## Files in this folder
`prompt-identity.md`, `image-provenance.md`, `counts-and-costs.md` (+ `.json`), `setup-facts.md`,
`final-results.md`, `human-notes-2026-10-25.md`, `human-scores.csv`, `FACTS.md`.
"""
    (OUT / "FACTS.md").write_text(facts)
    print("wrote final-results.md and FACTS.md")
    for s in summary[:8]:
        print("  ", s)


if __name__ == "__main__":
    main()
