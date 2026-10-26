#!/usr/bin/env python3
"""sys-domain experiment driver: conditions B (no system prompt) and D (sys-domain).

Same harness as the baseline: one HumanMessage, same extractor, same TEMPLATE_DEFAULT
gate, same strict 404 rule, 3-attempt repair fed the verbatim mechanical error only.
Condition D additionally sends SystemMessage(sys-domain) first and keeps it on repairs.

5 variants x 2 conditions x 3 trials = 30 generations, interleaved, 20 s apart.

Writes only into results-sys-domain/<variant>/<B|D>/trial-<n>/ (new tree).
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
sys.path.insert(0, str(RUNNER))

import check as checkmod  # noqa: E402
import extract as extractmod  # noqa: E402
import run as runner  # noqa: E402

OUT = ROOT / "results-sys-domain"
LOG = ROOT / "logs" / "sys-domain-2026-10-26.md"
# Pin amended 2026-10-26: Ollama auto-updated 0.40.8 -> 0.40.11 during the thermal pause.
# See evaluation/sys-domain-plan-addendum-2.md. The pin is NOT removed; cells run after the
# amendment are generated on 0.40.11 and the pinned value is recorded per cell.
PINNED_OLLAMA_VERSION = "0.40.11"
MODEL_SLUG = "qwen2.5-coder-7b"
SYSPROMPT_ID = "sys-domain"
VARIANTS = ["V1", "V2", "V3", "V4", "V5"]
CONDITIONS = ["B", "D"]
TRIALS = [1, 2, 3]
SLEEP_BETWEEN = 20


def log(text: str):
    LOG.parent.mkdir(parents=True, exist_ok=True)
    if not LOG.exists():
        LOG.write_text("# sys-domain experiment -- log\n\nAppend-only.\n")
    with LOG.open("a") as fh:
        fh.write(f"\n### {runner.now_iso()}\n\n{text.rstrip()}\n")


def abort(reason: str):
    print(f"\n!! STOPPING: {reason}")
    log(f"**STOP** -- {reason}")
    sys.exit(2)


def check_ollama_version():
    import urllib.request
    try:
        with urllib.request.urlopen("http://localhost:11434/api/version", timeout=5) as r:
            v = json.loads(r.read().decode()).get("version")
    except Exception as exc:
        abort(f"Ollama not reachable ({type(exc).__name__}: {exc})")
    if v != PINNED_OLLAMA_VERSION:
        abort(f"Ollama version drifted: {v} != pinned {PINNED_OLLAMA_VERSION}")


def disk_free_gb() -> float:
    return shutil.disk_usage(str(ROOT)).free / 1e9


def variant_prompt(vid: str) -> dict:
    data = runner.load_json(ROOT / "config" / "prompts_v2set.json")
    for p in data["prompts"]:
        if p["id"] == vid:
            return p
    sys.exit(f"unknown variant {vid!r}")


def sys_prompt():
    data = runner.load_json(ROOT / "config" / "system_prompts.json")
    for p in data["system_prompts"]:
        if p["id"] == SYSPROMPT_ID:
            return p
    sys.exit(f"unknown system prompt {SYSPROMPT_ID!r}")


def trial_dir(vid: str, condition: str, trial: int) -> Path:
    return OUT / vid / condition / f"trial-{trial}"


def in_domain_wall_baseline(condition: str):
    """Median mean-generation wall (s) over the in-domain cells V1-V3 for this condition.

    Used only for the '2x slower than in-domain' log rule; never a stop condition.
    """
    vals = []
    for v in ("V1", "V2", "V3"):
        for t in TRIALS:
            tj = trial_dir(v, condition, t) / "trial.json"
            if tj.exists():
                r = runner.load_json(tj)
                w = [a.get("wall_seconds") or 0 for a in r.get("attempts", [])]
                if w:
                    vals.append(sum(w) / len(w))
    vals.sort()
    return vals[len(vals) // 2] if vals else None


def run_trial(entry, prompt, condition, trial, sp, force=False, verbose=True,
              baseline_wall=None) -> dict:
    from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

    tdir = trial_dir(prompt["id"], condition, trial)
    tjson = tdir / "trial.json"
    if tjson.exists() and not force:
        print(f"  [skip] {tdir.relative_to(ROOT)} exists")
        return runner.load_json(tjson)
    if tdir.exists() and force:
        shutil.rmtree(tdir)
    tdir.mkdir(parents=True, exist_ok=True)

    profile = "react"
    client = runner.build_client(entry, trial, profile)

    messages = [SystemMessage(content=sp["text"])] if sp else []
    attempts, passed, truncated_any, timed_out = [], False, False, False
    repair_message = None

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
            (tdir / f"attempt-{k}.raw.txt").write_text("")
            (tdir / f"attempt-{k}.check.log").write_text(
                f"{'TIMEOUT' if runner._is_timeout(exc) else 'INFRASTRUCTURE ERROR'} after "
                f"{wall:.0f}s (ollama {runner.ollama_version()})\n{type(exc).__name__}: {exc}\n")
            attempts.append({"attempt": k, "check_ok": False,
                             "stage": "timeout" if runner._is_timeout(exc) else "infra_error",
                             "timeout": runner._is_timeout(exc), "truncated": False,
                             "done_reason": None, "eval_count": None,
                             "prompt_eval_count": None, "wall_seconds": round(wall, 3),
                             "extraction_ok": False, "files": [], "context_near_limit": False,
                             "network_only_failures": 0, "ollama_version": runner.ollama_version()})
            log(f"{attempts[-1]['stage']}: {prompt['id']} {condition} trial {trial} attempt {k} "
                f"after {wall:.0f}s -- {type(exc).__name__}: {exc}")
            timed_out = True
            break

        content = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
        messages.append(AIMessage(content=content))
        (tdir / f"attempt-{k}.raw.txt").write_text(content)
        thinking, _ = runner._thinking_of(resp)
        if thinking:
            (tdir / f"attempt-{k}.thinking.txt").write_text(thinking)

        adir = tdir / f"attempt-{k}"
        checkmod.prepare_react_project(adir, runner.VITE_TEMPLATE)
        extraction = extractmod.extract(content, adir, "react")
        if not extraction.ok:
            chk = checkmod.CheckResult(ok=False, stage="extract",
                                       log_text=extraction.log_text(),
                                       error_text=extraction.error)
        else:
            chk = checkmod.check_react(adir, shutil.which("npm") or "npm")

        (tdir / f"attempt-{k}.check.log").write_text(
            extraction.log_text() if not extraction.ok
            else extraction.log_text() + "\n" + chk.log_text)

        meta = runner.build_meta(resp, entry, prompt, trial, k,
                                 "initial" if k == 1 else "repair", sent, extraction, chk, profile)
        meta["wall_seconds"] = round(wall, 3)
        meta["condition"] = condition
        meta["variant"] = prompt["id"]
        meta["prompt_sha256"] = prompt["sha256"]
        meta["system_prompt_id"] = sp["id"] if sp else None
        meta["system_prompt_sha256"] = sp["sha256"] if sp else None
        meta["message_roles"] = [type(m).__name__ for m in messages]
        meta["prompt_token_count"] = meta["token_counts"]["prompt_eval_count"]
        meta["ollama_version"] = runner.ollama_version()
        meta["ollama_version_pinned"] = PINNED_OLLAMA_VERSION
        (tdir / f"attempt-{k}.meta.json").write_text(json.dumps(meta, indent=2))

        attempts.append({"attempt": k, "check_ok": chk.ok, "stage": chk.stage,
                         "truncated": meta["truncated"], "done_reason": meta["done_reason"],
                         "eval_count": meta["token_counts"]["eval_count"],
                         "prompt_eval_count": meta["token_counts"]["prompt_eval_count"],
                         "wall_seconds": meta["wall_seconds"], "extraction_ok": extraction.ok,
                         "files": extraction.files_written,
                         "network_only_failures": chk.network_only_failures,
                         "context_near_limit": meta.get("context_near_limit", False),
                         "ollama_version": meta.get("ollama_version")})
        truncated_any = truncated_any or meta["truncated"]
        print(f"  {prompt['id']}-{condition}-t{trial} attempt {k}: "
              f"{'PASS' if chk.ok else 'FAIL'} stage={chk.stage}"
              f"{' TRUNCATED' if meta['truncated'] else ''} "
              f"out={meta['token_counts']['eval_count']} ({wall:.0f}s)")

        # Thermal/slow-generation rule: logged only, never a stop condition.
        if baseline_wall and wall > 2 * baseline_wall:
            log(f"SLOW (2x rule, logged only): {prompt['id']}-{condition}-t{trial} attempt {k} "
                f"took {wall:.0f}s vs the in-domain baseline {baseline_wall:.0f}s "
                f"(ollama {meta['ollama_version']})")

        if chk.ok:
            passed = True
            break
        if k < runner.MAX_ATTEMPTS:
            repair_message = f"{runner.REPAIR_PREFIX}\n\n{chk.error_text or '(no output)'}"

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

    record = {"model": entry["tag"], "slug": entry["slug"], "profile": profile,
              "condition": condition, "variant": prompt["id"], "variant_slug": prompt["slug"],
              "prompt_id": prompt["id"], "prompt": prompt["id"], "prompt_type": "react",
              "prompt_sha256": prompt["sha256"],
              "system_prompt_id": sp["id"] if sp else None,
              "system_prompt_sha256": sp["sha256"] if sp else None,
              "thinking": runner.thinking_setting(entry),
              "timed_out": timed_out,
              "context_near_limit_any": any(a.get("context_near_limit") for a in attempts),
              "trial": trial, "seed": trial, "attempts_used": len(attempts), "passed": passed,
              "outcome": outcome, "truncated_any": truncated_any, "attempts": attempts,
              "finished_at": runner.now_iso(), "experiment": "sys-domain",
              "ollama_version": runner.ollama_version(),
              "ollama_version_pinned": PINNED_OLLAMA_VERSION}
    tjson.write_text(json.dumps(record, indent=2))
    print(f"  -> {record['outcome']} ({len(attempts)} attempt(s))")
    return record


def quarantine_incomplete(variants, conditions, trials) -> list[str]:
    """Move any half-written cell dir aside instead of overwriting it.

    A cell is complete when trial.json exists (written after final/dist is copied, so a
    completed cell is fully on disk). A dir without trial.json is a cell that was
    interrupted; its partial files are renamed to ``trial-N.incomplete-<ts>`` and the cell
    is regenerated from scratch. Nothing is ever deleted or overwritten.
    """
    moved = []
    ts = runner.now_iso().replace(":", "").replace("-", "")
    for v in variants:
        for c in conditions:
            for t in trials:
                d = trial_dir(v, c, t)
                if d.is_dir() and not (d / "trial.json").exists():
                    dest = d.parent / f"{d.name}.incomplete-{ts}"
                    if dest.exists():
                        abort(f"refusing to clash with existing {dest}")
                    d.rename(dest)
                    moved.append(f"{d.relative_to(ROOT)} -> {dest.relative_to(ROOT)}")
    return moved


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--variants", default=",".join(VARIANTS))
    ap.add_argument("--conditions", default=",".join(CONDITIONS))
    ap.add_argument("--trials", default=",".join(str(t) for t in TRIALS))
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--resume", action="store_true",
                    help="skip cells that already have trial.json; quarantine any "
                         "half-written cell instead of overwriting it")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--out-dir", help="override the output tree (used by the drift probe)")
    a = ap.parse_args()

    if a.out_dir:
        global OUT
        OUT = Path(a.out_dir) if Path(a.out_dir).is_absolute() else ROOT / a.out_dir
        try:
            OUT.resolve().relative_to(ROOT)
        except ValueError:
            sys.exit(f"--out-dir must stay inside the repo: {OUT}")

    variants = a.variants.split(",")
    conditions = a.conditions.split(",")
    trials = [int(x) for x in a.trials.split(",")]

    if a.resume and a.force:
        sys.exit("--resume and --force are mutually exclusive: --force would overwrite results")

    done = sum(1 for v in variants for c in conditions for t in trials
               if (trial_dir(v, c, t) / "trial.json").exists())
    if a.resume:
        moved = quarantine_incomplete(variants, conditions, trials)
        for m in moved:
            print(f"  quarantined {m}")
            log(f"resume: quarantined half-written cell {m}")
        print(f"resume: {done} cell(s) already complete and will be skipped, "
              f"{len(moved)} half-written cell(s) set aside")
        log(f"resume: {done} complete cell(s) skipped, {len(moved)} half-written quarantined")

    entry = next(m for m in runner.all_models() if m["slug"] == MODEL_SLUG)
    sp = sys_prompt()

    print(f"sys-domain experiment | model={entry['tag']} | variants={variants} | "
          f"conditions={conditions} | trials={trials} | at {runner.now_iso()}")
    print(f"sys-domain sha256 {sp['sha256']}")
    log(f"stage start: model={MODEL_SLUG} variants={variants} conditions={conditions} "
        f"trials={trials} sys-domain={sp['sha256']}")

    # Interleaved: variant -> trial -> condition, so a crash leaves balanced cells.
    plan = [(v, c, t) for v in variants for t in trials for c in conditions]
    if a.dry_run:
        for v, c, t in plan:
            p = variant_prompt(v)
            roles = ["SystemMessage", "HumanMessage"] if c == "D" else ["HumanMessage"]
            print(f"[dry-run] {v}-{c}-t{t} roles={roles} prompt_chars={p['chars']}")
        return

    check_ollama_version()
    crash_streak = 0
    for i, (v, c, t) in enumerate(plan):
        if disk_free_gb() < 5.0:
            abort(f"free disk {disk_free_gb():.1f} GB < 5 GB")
        check_ollama_version()
        prompt = variant_prompt(v)
        print(f"\n=== {v} {prompt['slug']} | {c} | trial {t} | "
              f"sys={'sys-domain' if c == 'D' else 'none'} ===")
        try:
            run_trial(entry, prompt, c, t, sp if c == "D" else None, force=a.force,
                      baseline_wall=in_domain_wall_baseline(c))
            crash_streak = 0
        except runner.InfrastructureError as exc:
            crash_streak += 1
            log(f"infrastructure error: {v}-{c}-t{t}: {exc}")
            print(f"  infrastructure error: {exc}")
            if crash_streak >= 3:
                abort("3 consecutive generations crashed")
        except Exception as exc:
            crash_streak += 1
            log(f"harness crash: {v}-{c}-t{t}: {type(exc).__name__}: {exc}")
            print(f"  harness crash: {type(exc).__name__}: {exc}")
            if crash_streak >= 3:
                abort("3 consecutive generations crashed")
        if i < len(plan) - 1:
            time.sleep(SLEEP_BETWEEN)

    print("\nunloading model ...")
    subprocess.run(["ollama", "stop", entry["tag"]], capture_output=True, text=True)
    log("stage finished; model unloaded with `ollama stop`")
    print(f"results: {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
