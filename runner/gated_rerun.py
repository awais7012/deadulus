#!/usr/bin/env python3
"""Gated re-run for the 7 template-default trials.

Starts from each trial's SAVED attempt-1 output, regenerates attempts 2-3 with the
real error, and runs the mechanical check WITH the TEMPLATE_DEFAULT gate active
(so a starter page counts as a failure and goes back into the repair loop with the
reason). Max 3 attempts.

Writes only to results-gated/ and evaluation/results-gated|screens-gated/.
No existing result is overwritten.

Targets:
  deepseek-coder-6.7b  p3 t1, t2, t3
  llama3.1-8b          p2 t2, t3
  qwen2.5-coder-7b     p2 t1, t2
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
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(RUNNER))
sys.path.insert(0, str(EVAL / "tests"))

from langchain_core.messages import AIMessage, HumanMessage  # noqa: E402

import check as checkmod  # noqa: E402
import extract as extractmod  # noqa: E402
import run as runner  # noqa: E402

OUT = ROOT / "results-gated"
SUITE = {"p2": "todo", "p3": "ecommerce"}
PROMPT_DIR = {"p2": "p2-todo-react", "p3": "p3-storefront"}
TARGETS = [
    ("deepseek-coder-6.7b", "p3", 1), ("deepseek-coder-6.7b", "p3", 2),
    ("deepseek-coder-6.7b", "p3", 3),
    ("llama3.1-8b", "p2", 2), ("llama3.1-8b", "p2", 3),
    ("qwen2.5-coder-7b", "p2", 1), ("qwen2.5-coder-7b", "p2", 2),
]


def stamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def tdir(slug, pid, trial) -> Path:
    return OUT / slug / PROMPT_DIR[pid] / f"trial-{trial}"


def attempt_dir(slug, pid, trial, k) -> Path:
    return tdir(slug, pid, trial) / f"attempt-{k}"


def find_attempt1_raw(slug, pid, trial) -> tuple[str, str]:
    for base in ("results-fixed", "results"):
        p = ROOT / base / slug / PROMPT_DIR[pid] / f"trial-{trial}" / "attempt-1.raw.txt"
        if p.exists():
            return p.read_text(), base
    raise SystemExit(f"no saved attempt-1 raw for {slug} {pid} t{trial}")


def stats_of(resp, wall):
    md = getattr(resp, "response_metadata", None) or {}
    return {"eval_count": md.get("eval_count"),
            "prompt_eval_count": md.get("prompt_eval_count"),
            "total_duration_ns": md.get("total_duration"),
            "wall_seconds": round(wall, 3)}


def record(slug, pid, trial, k, raw, ex, chk, kind, stats=None, source=None):
    d = tdir(slug, pid, trial)
    d.mkdir(parents=True, exist_ok=True)
    (d / f"attempt-{k}.raw.txt").write_text(raw)
    (d / f"attempt-{k}.check.log").write_text(
        ex.log_text() + ("\n" + chk.log_text if ex.ok else ""))
    st = stats or {}
    (d / f"attempt-{k}.meta.json").write_text(json.dumps({
        "attempt": k, "kind": kind, "created_at": stamp(),
        "gate": "TEMPLATE_DEFAULT active",
        "ollama_version": runner.ollama_version(),
        "eval_count": st.get("eval_count"),
        "prompt_eval_count": st.get("prompt_eval_count"),
        "total_duration_ns": st.get("total_duration_ns"),
        "wall_seconds": st.get("wall_seconds"),
        "token_stats": "recorded" if stats else "not recorded (no generation: attempt 1 is the saved output)",
        "attempt1_source": source,
        "extraction": {"ok": ex.ok, "files": ex.files_written, "unterminated": ex.unterminated,
                       "error": ex.error},
        "check": {"ok": chk.ok, "stage": chk.stage, "console_errors": chk.console_errors,
                  "page_errors": chk.page_errors, "failed_requests": chk.failed_requests},
    }, indent=2))


def extract_and_check(raw, dest):
    if dest.exists():
        shutil.rmtree(dest)
    checkmod.prepare_react_project(dest, runner.VITE_TEMPLATE)
    ex = extractmod.extract(raw, dest, "react")
    if not ex.ok:
        return ex, checkmod.CheckResult(ok=False, stage="extract",
                                        log_text=ex.log_text(), error_text=ex.error)
    return ex, checkmod.check_react(dest, shutil.which("npm") or "npm")


def run_trial(slug, pid, trial):
    prompt = runner.prompt_by_id(pid)
    entry = next(m for m in runner.all_models() if m["slug"] == slug)
    raw1, source = find_attempt1_raw(slug, pid, trial)

    ex, chk = extract_and_check(raw1, attempt_dir(slug, pid, trial, 1))
    record(slug, pid, trial, 1, raw1, ex, chk, "initial(saved)", None, source)
    attempts = [{"attempt": 1, "check_ok": chk.ok, "stage": chk.stage,
                 "files": len(ex.files_written), "token_stats": "not recorded"}]
    print(f"  {slug} {pid} t{trial} attempt 1 (saved {source}): "
          f"{'PASS' if chk.ok else 'FAIL'} stage={chk.stage}")
    passed = chk.ok
    last_error = None if chk.ok else (chk.error_text or "")[-4000:]

    client = runner.build_client(entry, trial, "react")
    messages = [HumanMessage(content=prompt["text"]), AIMessage(content=raw1)]
    k = 1
    while not passed and k < runner.MAX_ATTEMPTS:
        k += 1
        messages.append(HumanMessage(
            content=f"{runner.REPAIR_PREFIX}\n\n{last_error or '(no output)'}"))
        t0 = time.time()
        try:
            resp = client.invoke(messages)
        except Exception as exc:
            if runner._is_timeout(exc) or runner._is_infra_error(exc):
                print(f"    attempt {k}: {type(exc).__name__} -- stopping this trial")
                break
            raise
        wall = time.time() - t0
        raw = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
        messages.append(AIMessage(content=raw))
        ex, chk = extract_and_check(raw, attempt_dir(slug, pid, trial, k))
        record(slug, pid, trial, k, raw, ex, chk, "repair", stats_of(resp, wall))
        attempts.append({"attempt": k, "check_ok": chk.ok, "stage": chk.stage,
                         "files": len(ex.files_written), **stats_of(resp, wall)})
        print(f"    attempt {k}: {'PASS' if chk.ok else 'FAIL'} stage={chk.stage} "
              f"({wall:.0f}s, eval={stats_of(resp, wall)['eval_count']})")
        if chk.ok:
            passed = True
        else:
            last_error = (chk.error_text or "")[-4000:]

    rec = {"model": entry["tag"], "slug": slug, "profile": "react",
           "thinking": runner.thinking_setting(entry), "prompt_id": pid,
           "prompt_type": "react", "trial": trial, "seed": trial,
           "attempts_used": len(attempts), "passed": passed,
           "outcome": "passed" if passed else "UNRESOLVED at cap",
           "attempts": attempts, "finished_at": stamp(),
           "gate": "TEMPLATE_DEFAULT active",
           "attempt1_source": source,
           "ollama_version": runner.ollama_version()}
    (tdir(slug, pid, trial) / "trial.json").write_text(json.dumps(rec, indent=2))
    print(f"    -> {rec['outcome']} ({len(attempts)} attempts)")
    return rec


def evaluate_passing(recs):
    """Frozen suite + screenshots for trials that passed, into gated dirs."""
    import eval_suite
    from playwright.sync_api import sync_playwright
    blind = json.loads((EVAL / "blind-map.json").read_text()) if (EVAL / "blind-map.json").exists() else {}
    b2 = {v["trial_key"]: k for k, v in blind.items()}
    out_dir = EVAL / "results-gated"
    out_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for rec in recs:
                if not rec["passed"]:
                    continue
                key = f"{rec['slug']}__{rec['prompt_id']}__trial-{rec['trial']}"
                bid = b2.get(key, key)
                adir = tdir(rec["slug"], rec["prompt_id"], rec["trial"]) / \
                    f"attempt-{rec['attempts_used']}"
                payload = {"key": key, "blind_id": bid, "source": "results-gated",
                           "suite": SUITE[rec["prompt_id"]], "features": [], "screenshots": []}
                with eval_suite.serve_website(adir, "react") as (url, note):
                    payload["url"] = url
                    payload["server"] = note
                    payload["features"] = eval_suite.run_suite(
                        SUITE[rec["prompt_id"]], url, browser)
                    payload["screenshots"] = eval_suite.capture(
                        browser, url, SUITE[rec["prompt_id"]],
                        EVAL / "screens-gated" / bid)
                (out_dir / f"{key}.tests.json").write_text(json.dumps(payload, indent=2))
                req = [f for f in payload["features"] if f.get("required")]
                print(f"  feature suite {key}: {sum(1 for f in req if f['status']=='PASS')}"
                      f"/{len(req)} PASS")
        finally:
            browser.close()


if __name__ == "__main__":
    recs = []
    for slug, pid, trial in TARGETS:
        print(f"\n=== {slug} | {pid} | trial {trial} (gated) ===")
        recs.append(run_trial(slug, pid, trial))
    (OUT / "gated-summary.json").write_text(json.dumps(recs, indent=2))
    print("\n--- feature suite on new passing artifacts ---")
    evaluate_passing(recs)
    print(f"\ngated re-run: {sum(1 for r in recs if r['passed'])}/{len(recs)} passed")
