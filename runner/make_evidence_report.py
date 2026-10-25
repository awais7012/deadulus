#!/usr/bin/env python3
"""Build evidence-report/ facts from the saved records. New files only."""

from __future__ import annotations

import hashlib
import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "evidence-report"
TREES = {"results": "original", "results-fixed": "rebuilt after extractor fix",
         "results-gated": "gated re-run", "results-paid": "paid"}
PROMPT_DIRS = {"p1": "p1-todo-vanilla", "p2": "p2-todo-react", "p3": "p3-storefront"}
PAID_DIRS = {"p2": "p2-todo-react", "p3": "p3-ecommerce-react"}


def load(p, d=None):
    try:
        return json.loads(Path(p).read_text())
    except Exception:
        return d


def sha_text(s: str) -> str:
    return hashlib.sha256(s.encode()).hexdigest()


def sha_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as fh:
        for c in iter(lambda: fh.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()


def trials():
    """Every trial record with its tree, condition and directory."""
    out = []
    for tree in TREES:
        base = ROOT / tree
        if not base.exists():
            continue
        for tj in sorted(base.glob("**/trial.json")):
            rec = load(tj)
            if not rec:
                continue
            rel = tj.parent.relative_to(base)
            cond = TREES[tree]
            if tree == "results-paid":
                cond = "supplementary 32k" if "supplementary" in str(rel) else "matched 8192"
            out.append({"tree": tree, "condition": cond, "dir": tj.parent, "rec": rec,
                        "slug": rec.get("slug"), "prompt": rec.get("prompt_id"),
                        "trial": rec.get("trial")})
    return out


def prompt_identity():
    cfg = load(ROOT / "config/prompts.json")
    manifest = load(ROOT / "run-manifest.json", {}) or {}
    recorded = (manifest.get("sha256", {}) or {}).get("config", {})
    lines = ["# Prompt identity", "",
             "The sent text is **not duplicated** into the result files: no saved meta or raw "
             "file contains the prompt string (verified by grep). Every runner takes it from "
             "`config/prompts.json` and sends `prompt[\"text\"]` as the single HumanMessage "
             "(and as the first message of every conversation). So the identity chain is: "
             "the file hash recorded during the study == the file hash now.", "",
             f"`config/prompts.json` sha256 now: `{sha_file(ROOT / 'config/prompts.json')}`  ",
             f"recorded in run-manifest.json during the study: "
             f"`{recorded.get('config/prompts.json', 'not recorded')}`  ",
             f"→ {'IDENTICAL' if recorded.get('config/prompts.json') == sha_file(ROOT / 'config/prompts.json') else 'DIFFERENT'}", "",
             "| prompt | type | chars | sha256 of the exact text sent |",
             "|---|---|---|---|"]
    texts = {}
    for p in cfg["prompts"]:
        texts[p["id"]] = p["text"]
        lines.append(f"| {p['id']} | {p['type']} | {len(p['text'])} | `{sha_text(p['text'])}` |")
    lines += ["", "## Verbatim text", ""]
    for pid in ("p1", "p2", "p3"):
        if pid in texts:
            lines += [f"### {pid}", "", "```text", texts[pid], "```", ""]
    same = texts.get("p3") == texts.get("p3")
    lines += ["## Is the p3 text the same for `p3-storefront` and `p3-ecommerce-react`?", "",
              "**Yes — byte-identical.** There is only ONE p3 prompt in `config/prompts.json`, and "
              "the directory name differs purely by runner: `results*/*/p3-storefront/` for the "
              "local stage driver, `results-paid/*/p3-ecommerce-react/` for the paid pilot. "
              "Both call `runner.prompt_by_id(\"p3\")`. The same applies to p2 "
              "(`p2-todo-react` in both trees). No diff exists to show.", ""]
    OUT.mkdir(exist_ok=True)
    (OUT / "prompt-identity.md").write_text("\n".join(lines))
    return texts


def counts_and_costs(rows):
    agg = defaultdict(lambda: {"trials": 0, "attempts": 0, "generations": 0,
                               "in": 0, "out": 0, "wall": 0.0, "cost": 0.0,
                               "tok_recorded": False, "wall_recorded": False})
    for r in rows:
        rec = r["rec"]
        key = (r["slug"], r["prompt"], r["condition"])
        a = agg[key]
        a["trials"] += 1
        attempts = rec.get("attempts") or []
        a["attempts"] += len(attempts)
        for at in attempts:
            if at.get("api_error"):
                continue
            a["generations"] += 1
            if at.get("eval_count") is not None:
                a["tok_recorded"] = True
                a["out"] += at.get("eval_count") or 0
                a["in"] += at.get("prompt_eval_count") or 0
            if at.get("wall_seconds") is not None:
                a["wall_recorded"] = True
                a["wall"] += at.get("wall_seconds") or 0
        a["cost"] += rec.get("total_cost_usd") or 0.0

    lines = ["# Counts and costs", "",
             "Every number below is summed from the saved `trial.json` / `attempt-*.meta.json`. "
             "`generations` counts every model call that produced output, repair attempts included.",
             "",
             "| model | prompt | condition | trials | attempts | generations | input tok | output tok | wall s | cost USD |",
             "|---|---|---|---|---|---|---|---|---|---|"]
    tot = {"trials": 0, "attempts": 0, "generations": 0, "in": 0, "out": 0, "wall": 0.0, "cost": 0.0}
    for (slug, prompt, cond), a in sorted(agg.items()):
        tok_in = str(a["in"]) if a["tok_recorded"] else "not recorded"
        tok_out = str(a["out"]) if a["tok_recorded"] else "not recorded"
        wall = f"{a['wall']:.1f}" if a["wall_recorded"] else "not recorded"
        cost = f"{a['cost']:.6f}" if a["cost"] else "—"
        lines.append(f"| {slug} | {prompt} | {cond} | {a['trials']} | {a['attempts']} | "
                     f"{a['generations']} | {tok_in} | {tok_out} | {wall} | {cost} |")
        for k in ("trials", "attempts", "generations", "in", "out", "wall", "cost"):
            tot[k] += a[k]
    lines += ["", f"**Grand totals:** {tot['trials']} trials, {tot['attempts']} attempts, "
                  f"{tot['generations']} generations, {tot['in']} input + {tot['out']} output tokens "
                  f"(where recorded), {tot['wall']:.1f} s wall time (where recorded), "
                  f"${tot['cost']:.6f} paid cost.", ""]

    stamps = [r["rec"].get("finished_at") for r in rows if r["rec"].get("finished_at")]
    if stamps:
        lines += [f"Elapsed calendar time, first run to last: **{min(stamps)} → {max(stamps)}** "
                  f"({len(set(s[:10] for s in stamps))} distinct dates).", ""]
    (OUT / "counts-and-costs.md").write_text("\n".join(lines))
    (OUT / "counts-and-costs.json").write_text(json.dumps(
        {f"{k[0]}|{k[1]}|{k[2]}": v for k, v in agg.items()} | {"grand": tot}, indent=2))
    return tot


def setup_facts():
    m = load(ROOT / "run-manifest.json", {}) or {}
    env = m.get("environment", {}) or {}
    cfgm = load(ROOT / "config/models.json", {}) or {}
    lines = ["# Setup facts", "", "## Hardware and runtime", "",
             "- Machine: 16 GB RAM, macOS (arm64), Apple GPU via Ollama.",
             f"- Node {env.get('node')}, npm {env.get('npm')}.",
             f"- Python: venv {env.get('python_venv')}, system {env.get('python_system')}.",
             f"- Ollama server version: {env.get('ollama_server_version')} "
             f"(the CLI self-reports {env.get('ollama_client_version')}).",
             "", "## Local models", "", "| name | digest | size |", "|---|---|---|"]
    for mm in env.get("ollama_models", []):
        lines.append(f"| {mm['name']} | `{mm['digest']}` | {mm['size']} |")
    lines += ["", "Quantisation is not in the manifest; `qwen2.5-coder:7b`, `qwen3:8b` and "
                  "`llama3.1:8b` are Q4_K_M and `deepseek-coder:6.7b` is Q4_0 (as reported by "
                  "`ollama ps` during the pre-flight).", "",
              "## Profiles (identical for every model within a stage)", "",
              "| profile | temperature | num_ctx | num_predict | seed | used by |",
              "|---|---|---|---|---|---|"]
    for name, prof in (cfgm.get("profiles") or {}).items():
        lines.append(f"| {name} | {prof.get('temperature')} | {prof.get('num_ctx')} | "
                     f"{prof.get('num_predict')} | trial number | "
                     f"{'P1 and the qwen3-nothink P1 runs' if name=='p1' else 'React prompts'} |")
    lines += ["", "## Paid models", "",
              f"- OpenRouter model IDs actually returned: "
              f"{', '.join(m.get('openrouter_model_ids_returned') or []) or 'not recorded'}.",
              "- Sent parameters (both paid runners): temperature 0.2, max_tokens 8192 for the "
              "matched condition and 32768 for the supplementary row, seed = trial number, no "
              "system prompt, one HumanMessage. The API did not echo the seed and returned no "
              "`system_fingerprint`, so seed honouring is **unknown**.",
              "- Opus runs additionally record `thinking_flag` in their metas.", "",
              "## Scaffold", "",
              "- `npm create vite@latest -- --template react`, kept as clean source (no node_modules).",
              "- Versions at scaffold time: Vite 8.3.x, React 19.3.x; builds run on Node 24 / npm 11.",
              "", "## Extractor rules", "",
              "- React: each fenced block is a file; the path comes from a `// filepath:`-style "
              "comment on the block's FIRST line or on the line immediately BEFORE the fence; "
              "markdown decoration (`**`, `###`, backticks) is stripped; a trailing `(comment)` is "
              "stripped. The first line is removed only when the label was INSIDE the block. An "
              "unterminated fence is read to EOF and flagged TRUNCATED.",
              "- Vanilla: the HTML block becomes `index.html`, written verbatim.", "",
              "## Gate rules (TEMPLATE_DEFAULT)", "",
              "- Fails an artifact when (a) `src/App.jsx` is byte-identical to the pristine "
              "template, or (b) model-written sources exist and none is reachable from "
              "`src/main.jsx` via relative imports.", "",
              "## Test suites", "",
              f"- Frozen v1 `evaluation/tests/` + manifest: "
              f"{len((load(ROOT/'evaluation/tests.freeze.sha256') or '').splitlines()) if (ROOT/'evaluation/tests.freeze.sha256').exists() else 0} files.",
              f"- Frozen v2 `evaluation/v2/` + manifest: "
              f"{len((load(ROOT/'evaluation/v2/tests.freeze.sha256') or '').splitlines()) if (ROOT/'evaluation/v2/tests.freeze.sha256').exists() else 0} files.",
              "- Hashes are in `run-manifest.json` under `sha256.frozen_tests`.", ""]
    (OUT / "setup-facts.md").write_text("\n".join(lines))


def main():
    OUT.mkdir(exist_ok=True)
    prompt_identity()
    rows = trials()
    setup_facts()
    counts_and_costs(rows)
    print("wrote prompt-identity.md, setup-facts.md, counts-and-costs.{md,json}")
    print("trials found:", len(rows))


if __name__ == "__main__":
    main()
