#!/usr/bin/env python3
"""Step 4: regenerate repair attempts from the CORRECTED error.

The old attempts 2-3 were driven by a false build error produced by the extractor
bug, so they are invalid. For the four affected configs on React todo and
e-commerce, this:
  * keeps a rebuilt attempt-1 that now passes (no generation),
  * otherwise continues the SAME conversation from the saved attempt-1 output,
    feeding the corrected error, up to the 3-attempt cap,
  * and for trials with no attempt-1 raw at all, generates attempt 1 first.

Writes only into results-fixed/. Old results under results/ are untouched.
"""

from __future__ import annotations

import json
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
sys.path.insert(0, str(RUNNER))

from langchain_core.messages import AIMessage, HumanMessage  # noqa: E402

import check as checkmod  # noqa: E402
import extract as extractmod  # noqa: E402
import run as runner  # noqa: E402

OUT = ROOT / "results-fixed"
AFFECTED = ["llama3.1-8b", "qwen2.5-coder-7b", "qwen3-8b-nothink", "qwen3-8b"]
PROMPTS = {"p2": "p2-todo-react", "p3": "p3-storefront"}


def stamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def tdir(slug, pdir, trial) -> Path:
    return OUT / slug / pdir / f"trial-{trial}"


def attempt_dir(slug, pdir, trial, k) -> Path:
    return tdir(slug, pdir, trial) / f"attempt-{k}"


def _extract_and_check(raw: str, dest: Path):
    if dest.exists():
        shutil.rmtree(dest)
    checkmod.prepare_react_project(dest, runner.VITE_TEMPLATE)
    ex = extractmod.extract(raw, dest, "react")
    if not ex.ok:
        return ex, checkmod.CheckResult(ok=False, stage="extract",
                                        log_text=ex.log_text(), error_text=ex.error)
    return ex, checkmod.check_react(dest, shutil.which("npm") or "npm")


def _stats(resp, wall):
    md = getattr(resp, "response_metadata", None) or {}
    return {"eval_count": md.get("eval_count"),
            "prompt_eval_count": md.get("prompt_eval_count"),
            "total_duration_ns": md.get("total_duration"),
            "wall_seconds": round(wall, 3)}


def _record(slug, pdir, trial, k, raw, ex, chk, kind, stats=None):
    d = tdir(slug, pdir, trial)
    (d / f"attempt-{k}.raw.txt").write_text(raw)
    (d / f"attempt-{k}.check.log").write_text(
        ex.log_text() + ("\n" + chk.log_text if ex.ok else ""))
    stats = stats or {}
    (d / f"attempt-{k}.meta.json").write_text(json.dumps({
        "attempt": k, "kind": kind, "created_at": stamp(),
        "rebuilt_with": "fixed extractor (2026-10-23)",
        "eval_count": stats.get("eval_count"),
        "prompt_eval_count": stats.get("prompt_eval_count"),
        "total_duration_ns": stats.get("total_duration_ns"),
        "wall_seconds": stats.get("wall_seconds"),
        "token_stats": "recorded" if stats else "not recorded (no generation: attempt-1 rebuild)",
        "extraction": {"ok": ex.ok, "files": ex.files_written,
                       "unterminated": ex.unterminated, "error": ex.error},
        "check": {"ok": chk.ok, "stage": chk.stage,
                  "console_errors": chk.console_errors, "page_errors": chk.page_errors,
                  "failed_requests": chk.failed_requests},
    }, indent=2))


def run_repairs(slug, pdir, prompt, trial):
    entry = next(m for m in runner.all_models() if m["slug"] == slug)
    d = tdir(slug, pdir, trial)
    attempts = []
    raw1_path = d / "attempt-1.raw.txt"

    if not raw1_path.exists():
        # No saved attempt 1 (the stage was stopped before this trial): generate it.
        print(f"  {slug} {prompt['id']} trial {trial}: no attempt-1 raw -- generating from scratch")
        client = runner.build_client(entry, trial, "react")
        t0 = time.time()
        resp = client.invoke([HumanMessage(content=prompt["text"])])
        wall = time.time() - t0
        raw1 = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
        ex, chk = _extract_and_check(raw1, attempt_dir(slug, pdir, trial, 1))
        _record(slug, pdir, trial, 1, raw1, ex, chk, "initial", _stats(resp, wall))
        attempts.append({"attempt": 1, "check_ok": chk.ok, "stage": chk.stage,
                         "files": len(ex.files_written), "truncated": False,
                         "context_near_limit": False, "wall_seconds": round(wall, 3),
                         "eval_count": (resp.response_metadata or {}).get("eval_count"),
                         "prompt_eval_count": (resp.response_metadata or {}).get("prompt_eval_count")})
        passed = chk.ok
        last_error = None if chk.ok else (chk.error_text or "")[-4000:]
        print(f"    attempt 1: {'PASS' if chk.ok else 'FAIL'} stage={chk.stage}")
        raw1_path = d / "attempt-1.raw.txt"
    else:
        raw1 = raw1_path.read_text()
        meta1 = json.loads((d / "attempt-1.meta.json").read_text())
        c1 = meta1.get("check", {})
        attempts.append({"attempt": 1, "check_ok": bool(c1.get("ok")),
                         "stage": c1.get("stage"),
                         "files": len(meta1.get("extraction", {}).get("files", [])),
                         "truncated": False, "context_near_limit": False})
        passed = bool(c1.get("ok"))
        last_error = None
        if not passed:
            last_error = (d / "attempt-1.check.log").read_text()[-4000:]

    k = 1
    if not passed:
        client = runner.build_client(entry, trial, "react")
        messages = [HumanMessage(content=prompt["text"]),
                    AIMessage(content=raw1)]
        while k < runner.MAX_ATTEMPTS:
            msg = f"{runner.REPAIR_PREFIX}\n\n{last_error or '(no output)'}"
            messages.append(HumanMessage(content=msg))
            try:
                t0 = time.time()
                resp = client.invoke(messages)
                wall = time.time() - t0
            except Exception as exc:
                if runner._is_timeout(exc) or runner._is_infra_error(exc):
                    print(f"    {slug} {prompt['id']} t{trial} attempt {k+1}: "
                          f"{type(exc).__name__} -- aborting this trial")
                    break
                raise
            raw = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
            messages.append(AIMessage(content=raw))
            k += 1
            dest = attempt_dir(slug, pdir, trial, k)
            ex, chk = _extract_and_check(raw, dest)
            _record(slug, pdir, trial, k, raw, ex, chk, "repair", _stats(resp, wall))
            attempts.append({"attempt": k, "check_ok": chk.ok, "stage": chk.stage,
                             "files": len(ex.files_written), "truncated": False,
                             "context_near_limit": False, "wall_seconds": round(wall, 3),
                             "eval_count": (resp.response_metadata or {}).get("eval_count"),
                             "prompt_eval_count": (resp.response_metadata or {}).get("prompt_eval_count")})
            print(f"    {slug} {prompt['id']} trial {trial} attempt {k}: "
                  f"{'PASS' if chk.ok else 'FAIL'} stage={chk.stage}")
            if chk.ok:
                passed = True
                break
            last_error = (chk.error_text or "")[-4000:]

    record = {
        "model": entry["tag"], "slug": slug, "profile": "react",
        "thinking": runner.thinking_setting(entry), "prompt_id": prompt["id"],
        "prompt_type": "react", "trial": trial, "seed": trial,
        "attempts_used": len(attempts), "passed": passed,
        "outcome": "passed" if passed else "UNRESOLVED at cap",
        "truncated_any": False, "context_near_limit_any": False,
        "attempts": attempts, "finished_at": stamp(),
        "rebuilt": "fixed extractor; repairs regenerated from the corrected error",
    }
    (d / "trial.json").write_text(json.dumps(record, indent=2))
    print(f"  -> {slug} {prompt['id']} trial {trial}: {record['outcome']} "
          f"({len(attempts)} attempts)")
    return record


def main():
    results = []
    for pid, pdir in PROMPTS.items():
        prompt = runner.prompt_by_id(pid)
        for slug in AFFECTED:
            for trial in (1, 2, 3):
                print(f"\n=== {slug} | {pid} | trial {trial} ===")
                r = run_repairs(slug, pdir, prompt, trial)
                if r:
                    results.append(r)
    passed = sum(1 for r in results if r["passed"])
    print(f"\nrepaired trials: {passed}/{len(results)} pass")
    (OUT / "repair-summary.json").write_text(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
