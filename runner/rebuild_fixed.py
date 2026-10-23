#!/usr/bin/env python3
"""Rebuild React attempt-1 from the SAVED raw outputs with the fixed extractor.

No model calls. For every existing React attempt-1 raw it:
  copies the pristine template into results-fixed/.../attempt-1/
  extracts with the fixed extractor
  runs npm install + build + headless check
and records the outcome. Then, for the configs whose results were invalidated, it
regenerates repair attempts (2, 3) ONLY where attempt 1 still fails, using the
corrected error text -- the old repairs were driven by the false error.

Old results under results/ are never touched.
"""

from __future__ import annotations

import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
sys.path.insert(0, str(RUNNER))

import check as checkmod  # noqa: E402
import extract as extractmod  # noqa: E402
import run as runner  # noqa: E402

OUT = ROOT / "results-fixed"
AFFECTED = ["llama3.1-8b", "qwen2.5-coder-7b", "qwen3-8b-nothink", "qwen3-8b"]
PROMPTS = {"p2": "p2-todo-react", "p3": "p3-storefront"}


def trial_dirs(prompt_dir: str):
    roots = []
    for slug_dir in sorted((ROOT / "results").iterdir()):
        if not slug_dir.is_dir():
            continue
        for tdir in sorted((slug_dir / prompt_dir).glob("trial-*"),
                           key=lambda p: int(p.name.split("-")[1])):
            roots.append((slug_dir.name, int(tdir.name.split("-")[1]), tdir))
    return roots


def out_dir(slug: str, prompt_dir: str, trial: int, attempt: int) -> Path:
    return OUT / slug / prompt_dir / f"trial-{trial}" / f"attempt-{attempt}"


def write_json(p: Path, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, indent=2))


def rebuild_attempt1(slug: str, prompt_dir: str, trial: int, prompt: dict) -> dict | None:
    src = ROOT / "results" / slug / prompt_dir / f"trial-{trial}"
    raw_path = src / "attempt-1.raw.txt"
    if not raw_path.exists():
        return None
    raw = raw_path.read_text()
    dest = out_dir(slug, prompt_dir, trial, 1)
    if dest.exists():
        shutil.rmtree(dest)
    checkmod.prepare_react_project(dest, runner.VITE_TEMPLATE)
    ex = extractmod.extract(raw, dest, "react")
    if not ex.ok:
        chk = checkmod.CheckResult(ok=False, stage="extract",
                                   log_text=ex.log_text(), error_text=ex.error)
    else:
        chk = checkmod.check_react(dest, shutil.which("npm") or "npm")
    (dest.parent / "attempt-1.raw.txt").write_text(raw)
    (dest.parent / "attempt-1.check.log").write_text(
        ex.log_text() + ("\n" + chk.log_text if ex.ok else ""))
    write_json(dest.parent / "attempt-1.meta.json", {
        "source_raw": str(raw_path.relative_to(ROOT)),
        "rebuilt_with": "fixed extractor (2026-10-23)",
        "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "extraction": {"ok": ex.ok, "files": ex.files_written,
                       "unterminated": ex.unterminated, "error": ex.error},
        "check": {"ok": chk.ok, "stage": chk.stage,
                  "console_errors": chk.console_errors, "page_errors": chk.page_errors},
    })
    return {"slug": slug, "prompt_id": prompt["id"], "trial": trial,
            "attempt": 1, "extraction_ok": ex.ok, "check_ok": chk.ok,
            "stage": chk.stage, "files": ex.files_written,
            "error_text": chk.error_text}


def main():
    only_attempt1 = "--repair" not in sys.argv
    rows = []
    for pid, pdir in PROMPTS.items():
        prompt = runner.prompt_by_id(pid)
        for slug, trial, _ in trial_dirs(pdir):
            r = rebuild_attempt1(slug, pdir, trial, prompt)
            if r:
                rows.append(r)
                print(f"  {slug:<22} {pid} trial {trial} attempt1 -> "
                      f"{'PASS' if r['check_ok'] else 'FAIL'} stage={r['stage']} "
                      f"files={len(r['files'])}")
    write_json(OUT / "attempt1-recheck.json", {"rows": rows,
                                               "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds")})
    ok = sum(1 for r in rows if r["check_ok"])
    print(f"\nattempt-1 rebuild: {ok}/{len(rows)} pass with the fixed extractor")
    return rows


if __name__ == "__main__":
    main()
