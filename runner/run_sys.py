#!/usr/bin/env python3
"""sys-generic experiment driver.

Identical to the React baseline stage EXCEPT that the `sys-generic` condition sends a
SystemMessage before the single HumanMessage on the first attempt and keeps it in the
conversation on repair attempts. The `baseline-extra` condition is the baseline with no
system prompt, run to bring the baseline to n=5 per model.

Writes only into NEW trees:
  results-sys/<model-slug>/<condition>/trial-<n>/
  logs/sys-generic-2026-10-25.md          (append-only problem log)

Nothing under results/, results-fixed/, results-gated/, results-paid/, evaluation/tests/
or evaluation/v2/ is read for writing or modified in any way.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
sys.path.insert(0, str(RUNNER))

import check as checkmod  # noqa: E402
import extract as extractmod  # noqa: E402
import run as runner  # noqa: E402

OUT = ROOT / "results-sys"
LOG = ROOT / "logs" / "sys-generic-2026-10-25.md"
PINNED_OLLAMA_VERSION = "0.40.8"
SYS_PROMPT_ID = "sys-generic"

MODEL_ORDER = ["qwen2.5-coder-7b", "qwen3-8b"]
CONDITIONS = {
    "sys-generic": {"system_prompt": SYS_PROMPT_ID, "trials": [1, 2, 3, 4, 5]},
    "baseline-extra": {"system_prompt": None, "trials": [4, 5]},
}
DEFAULT_ORDER = [("sys-generic", None), ("baseline-extra", None)]


# --------------------------------------------------------------------------- #
# logging (append-only, never rewrites history)
# --------------------------------------------------------------------------- #
def log(text: str):
    LOG.parent.mkdir(parents=True, exist_ok=True)
    if not LOG.exists():
        LOG.write_text("# sys-generic experiment -- problem log\n\n"
                       "Append-only. One entry per event. Never rewritten.\n")
    with LOG.open("a") as fh:
        fh.write(f"\n### {datetime.now(timezone.utc).isoformat(timespec='seconds')}\n\n"
                 f"{text.rstrip()}\n")


def abort(reason: str):
    print(f"\n!! STOPPING: {reason}")
    log(f"**STOP** — {reason}")
    sys.exit(2)


# --------------------------------------------------------------------------- #
# config
# --------------------------------------------------------------------------- #
def load_system_prompt(pid: str) -> dict:
    data = runner.load_json(ROOT / "config" / "system_prompts.json")
    for p in data["system_prompts"]:
        if p["id"] == pid:
            return p
    sys.exit(f"unknown system prompt id {pid!r}")


def check_ollama_version():
    import urllib.request
    try:
        with urllib.request.urlopen("http://localhost:11434/api/version", timeout=5) as r:
            v = json.loads(r.read().decode()).get("version")
    except Exception as exc:
        abort(f"Ollama not reachable ({type(exc).__name__}: {exc})")
        return
    if v != PINNED_OLLAMA_VERSION:
        abort(f"Ollama version drifted: {v} != pinned {PINNED_OLLAMA_VERSION}")
    return v


def disk_free_gb() -> float:
    return shutil.disk_usage(str(ROOT)).free / 1e9


def trial_dir(slug: str, condition: str, trial: int) -> Path:
    return OUT / slug / condition / f"trial-{trial}"


# --------------------------------------------------------------------------- #
# one trial
# --------------------------------------------------------------------------- #
def run_trial(entry, prompt, condition, trial, sys_prompt, force=False, verbose=True) -> dict:
    from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

    tdir = trial_dir(entry["slug"], condition, trial)
    tjson = tdir / "trial.json"
    if tjson.exists() and not force:
        if verbose:
            print(f"  [skip] {tdir.relative_to(ROOT)} already exists")
        return runner.load_json(tjson)
    if tdir.exists() and force:
        shutil.rmtree(tdir)
    tdir.mkdir(parents=True, exist_ok=True)

    profile = "react"
    client = runner.build_client(entry, trial, profile)

    sys_text = sys_prompt["text"] if sys_prompt else None
    base_messages = []
    if sys_text is not None:
        base_messages.append(SystemMessage(content=sys_text))

    messages = list(base_messages)
    attempts = []
    passed = False
    truncated_any = False
    timed_out = False
    repair_message = None
    last_error = None

    for k in range(1, runner.MAX_ATTEMPTS + 1):
        sent = prompt["text"] if k == 1 else repair_message
        messages.append(HumanMessage(content=sent))

        t0 = time.time()
        try:
            resp = client.invoke(messages)
            wall = time.time() - t0
        except Exception as exc:
            wall = time.time() - t0
            if not (runner._is_timeout(exc) or runner._is_infra_error(exc)):
                raise
            if runner._is_infra_error(exc):
                (tdir / f"attempt-{k}.raw.txt").write_text("")
                (tdir / f"attempt-{k}.check.log").write_text(
                    f"INFRASTRUCTURE ERROR after {wall:.0f}s "
                    f"(ollama {runner.ollama_version()})\n{type(exc).__name__}: {exc}\n")
                attempts.append({
                    "attempt": k, "check_ok": False, "stage": "infra_error",
                    "infra_error": True, "timeout": False, "truncated": False,
                    "done_reason": None, "eval_count": None, "prompt_eval_count": None,
                    "total_duration_ns": None, "wall_seconds": round(wall, 3),
                    "extraction_ok": False, "unterminated_blocks": 0, "files": [],
                    "network_only_failures": 0, "context_near_limit": False,
                    "ollama_version": runner.ollama_version(),
                })
                log(f"INFRASTRUCTURE ERROR: {entry['slug']} {condition} trial {trial} "
                    f"attempt {k} after {wall:.0f}s — {type(exc).__name__}: {exc}")
                if verbose:
                    print(f"  attempt {k}: INFRASTRUCTURE ERROR after {wall:.0f}s "
                          f"({type(exc).__name__}) -- retrying once")
                if sum(1 for a in attempts if a.get("infra_error")) >= 2:
                    raise runner.InfrastructureError(
                        f"Ollama failed twice in a row ({type(exc).__name__}: {exc})")
                continue
            prof = runner.PROFILES[profile]
            (tdir / f"attempt-{k}.raw.txt").write_text("")
            (tdir / f"attempt-{k}.check.log").write_text(
                f"TIMEOUT after {wall:.0f}s (limit {runner.CALL_TIMEOUT_SECONDS}s)\n"
                f"{type(exc).__name__}: {exc}\n")
            (tdir / f"attempt-{k}.meta.json").write_text(json.dumps({
                "model": entry["tag"], "slug": entry["slug"], "provider": entry["provider"],
                "profile": profile, "condition": condition,
                "thinking": runner.thinking_setting(entry),
                "prompt_id": prompt["id"], "prompt_type": prompt["type"], "trial": trial,
                "attempt": k, "kind": "initial" if k == 1 else "repair",
                "created_at": runner.now_iso(), "timeout": True,
                "wall_seconds": round(wall, 3), "content_chars": 0,
                "truncated": False, "truncated_inferred": False, "context_near_limit": False,
                "system_prompt_id": sys_prompt["id"] if sys_prompt else None,
                "system_prompt_sha256": sys_prompt["sha256"] if sys_prompt else None,
                "message_roles": [type(m).__name__ for m in messages],
                "prompt_token_count": None,
                "ollama_version": runner.ollama_version(),
                "params": {"profile": profile, "temperature": prof["temperature"], "seed": trial,
                           "num_ctx": prof["num_ctx"], "num_predict": prof["num_predict"],
                           "think": entry.get("reasoning", None),
                           "system_prompt": sys_prompt["id"] if sys_prompt else None},
            }, indent=2))
            attempts.append({
                "attempt": k, "check_ok": False, "stage": "timeout", "timeout": True,
                "truncated": False, "done_reason": None, "eval_count": None,
                "prompt_eval_count": None, "total_duration_ns": None,
                "wall_seconds": round(wall, 3), "extraction_ok": False,
                "unterminated_blocks": 0, "files": [], "network_only_failures": 0,
                "context_near_limit": False, "ollama_version": runner.ollama_version(),
            })
            log(f"TIMEOUT: {entry['slug']} {condition} trial {trial} attempt {k} "
                f"after {wall:.0f}s")
            timed_out = True
            break

        content = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
        messages.append(AIMessage(content=content))

        (tdir / f"attempt-{k}.raw.txt").write_text(content)
        thinking, _ = runner._thinking_of(resp)
        if thinking:
            (tdir / f"attempt-{k}.thinking.txt").write_text(thinking)

        adir = tdir / f"attempt-{k}"
        if prompt["type"] == "react":
            checkmod.prepare_react_project(adir, runner.VITE_TEMPLATE)
        extraction = extractmod.extract(content, adir, prompt["type"])

        if not extraction.ok:
            chk = checkmod.CheckResult(ok=False, stage="extract",
                                       log_text=extraction.log_text(),
                                       error_text=extraction.error)
        elif prompt["type"] == "vanilla":
            chk = checkmod.check_vanilla(adir)
        else:
            chk = checkmod.check_react(adir, shutil.which("npm") or "npm")

        full_log = extraction.log_text() if not extraction.ok \
            else extraction.log_text() + "\n" + chk.log_text
        (tdir / f"attempt-{k}.check.log").write_text(full_log)

        meta = runner.build_meta(resp, entry, prompt, trial, k,
                                 "initial" if k == 1 else "repair",
                                 sent, extraction, chk, profile)
        meta["wall_seconds"] = round(wall, 3)
        meta["condition"] = condition
        meta["system_prompt_id"] = sys_prompt["id"] if sys_prompt else None
        meta["system_prompt_sha256"] = sys_prompt["sha256"] if sys_prompt else None
        meta["message_roles"] = [type(m).__name__ for m in messages]
        meta["prompt_token_count"] = meta["token_counts"]["prompt_eval_count"]
        meta["ollama_version"] = runner.ollama_version()
        meta["params"]["system_prompt"] = sys_prompt["id"] if sys_prompt else None
        (tdir / f"attempt-{k}.meta.json").write_text(json.dumps(meta, indent=2))

        attempts.append({
            "attempt": k,
            "check_ok": chk.ok,
            "stage": chk.stage,
            "truncated": meta["truncated"],
            "truncated_inferred": meta["truncated_inferred"],
            "done_reason": meta["done_reason"],
            "eval_count": meta["token_counts"]["eval_count"],
            "prompt_eval_count": meta["token_counts"]["prompt_eval_count"],
            "total_duration_ns": meta["durations"]["total_duration_ns"],
            "wall_seconds": meta["wall_seconds"],
            "extraction_ok": extraction.ok,
            "unterminated_blocks": extraction.unterminated,
            "files": extraction.files_written,
            "network_only_failures": chk.network_only_failures,
            "context_near_limit": meta.get("context_near_limit", False),
            "timeout": False,
            "ollama_version": meta.get("ollama_version"),
        })
        truncated_any = truncated_any or meta["truncated"]

        flag = " TRUNCATED" if meta["truncated"] else ""
        if verbose:
            print(f"  attempt {k}: check={'PASS' if chk.ok else 'FAIL'}"
                  f" stage={chk.stage}{flag} files={len(extraction.files_written)}"
                  f" in={meta['token_counts']['prompt_eval_count']}"
                  f" out={meta['token_counts']['eval_count']} ({wall:.1f}s)")

        if chk.ok:
            passed = True
            break
        if k < runner.MAX_ATTEMPTS:
            last_error = chk.error_text or "(no output)"
            repair_message = f"{runner.REPAIR_PREFIX}\n\n{last_error}"

    if passed:
        outcome = "passed"
    elif timed_out:
        outcome = "TIMEOUT"
    else:
        outcome = "UNRESOLVED at cap"

    if attempts and (tdir / f"attempt-{attempts[-1]['attempt']}" / "dist" / "index.html").exists():
        dest = tdir / "final" / "dist"
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists():
            shutil.rmtree(dest)
        shutil.copytree(tdir / f"attempt-{attempts[-1]['attempt']}" / "dist", dest)

    record = {
        "model": entry["tag"],
        "slug": entry["slug"],
        "profile": profile,
        "condition": condition,
        "system_prompt_id": sys_prompt["id"] if sys_prompt else None,
        "system_prompt_sha256": sys_prompt["sha256"] if sys_prompt else None,
        "thinking": runner.thinking_setting(entry),
        "timed_out": timed_out,
        "context_near_limit_any": any(a.get("context_near_limit") for a in attempts),
        "prompt_id": prompt["id"],
        "prompt_type": prompt["type"],
        "trial": trial,
        "seed": trial,
        "attempts_used": len(attempts),
        "passed": passed,
        "outcome": outcome,
        "truncated_any": truncated_any,
        "attempts": attempts,
        "finished_at": runner.now_iso(),
        "experiment": "sys-generic",
    }
    tjson.write_text(json.dumps(record, indent=2))
    if verbose:
        print(f"  -> {outcome} ({len(attempts)} attempt(s))")
    return record


# --------------------------------------------------------------------------- #
# stage
# --------------------------------------------------------------------------- #
def run_stage(order, only_model=None, force=False, dry_run=False):
    prompt = runner.prompt_by_id("p3")
    models = [m for m in runner.all_models()
              if m["slug"] in MODEL_ORDER and m.get("enabled") and m["provider"] == "ollama"]
    by_slug = {m["slug"]: m for m in models}
    for slug in MODEL_ORDER:
        if only_model and slug != only_model:
            continue
        entry = by_slug.get(slug)
        if entry is None:
            abort(f"model {slug} not found/enabled in config/models.json")
            continue
        for condition, _ in order:
            spec = CONDITIONS[condition]
            sys_prompt = load_system_prompt(spec["system_prompt"]) if spec["system_prompt"] else None
            for trial in spec["trials"]:
                if disk_free_gb() < 5.0:
                    abort(f"free disk {disk_free_gb():.1f} GB < 5 GB")
                if dry_run:
                    roles = (["SystemMessage"] if sys_prompt else []) + ["HumanMessage"]
                    print(f"[dry-run] {entry['tag']} | {condition} | trial {trial} | "
                          f"roles={roles} sys={sys_prompt['id'] if sys_prompt else None} "
                          f"sys_sha={(sys_prompt['sha256'][:12] if sys_prompt else '-')} "
                          f"human_chars={len(prompt['text'])}")
                    continue
                check_ollama_version()
                print(f"\n=== {entry['tag']} | {condition} | trial {trial} | "
                      f"sys={sys_prompt['id'] if sys_prompt else 'none'} ===")
                try:
                    run_trial(entry, prompt, condition, trial, sys_prompt, force=force)
                except runner.InfrastructureError as exc:
                    abort(f"Ollama infrastructure failure: {exc}")
                check_ollama_version()
    if dry_run:
        return
    print(f"\nresults: {OUT.relative_to(ROOT)}")
    print(f"log    : {LOG.relative_to(ROOT)}")


def main():
    ap = argparse.ArgumentParser(prog="run_sys.py")
    ap.add_argument("--model", choices=MODEL_ORDER, help="limit to one model")
    ap.add_argument("--condition", choices=sorted(CONDITIONS))
    ap.add_argument("--trials", help="comma-separated seeds, overriding the condition default")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    order = list(DEFAULT_ORDER)
    if a.condition:
        order = [(a.condition, None)]
        if a.trials:
            CONDITIONS[a.condition] = dict(CONDITIONS[a.condition],
                                           trials=[int(x) for x in a.trials.split(",")])
    print(f"sys-generic experiment | prompt=p3 | models={MODEL_ORDER} | "
          f"conditions={[c for c, _ in order]} | at {runner.now_iso()}")
    log(f"stage start: models={MODEL_ORDER} conditions={[c for c, _ in order]} "
        f"prompt=p3 dry_run={a.dry_run}")
    run_stage(order, only_model=a.model, force=a.force, dry_run=a.dry_run)


if __name__ == "__main__":
    main()
