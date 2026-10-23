#!/usr/bin/env python3
"""React stage driver -- R1..R4.

Order is fixed by the spec: qwen2.5-coder, llama3.1, deepseek-coder, qwen3-nothink,
qwen3 default LAST. Strictly serial: one Ollama call, then npm/Playwright, never both
at once (16 GB machine).

For every trial: generate (mechanical check + up to 3 attempts) -> feature tests ->
screenshots -> a blind id recorded in evaluation/blind-map.json.

Stop conditions (spec section 9): free disk < 5 GB; Ollama unresponsive twice in a row;
3 consecutive TIMEOUTs; a harness crash that cannot be recorded; NOT_FOUND in more than
30% of one prompt's trials.
"""

from __future__ import annotations

import json
import random
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(RUNNER))

import run as runner  # noqa: E402
import eval_suite  # noqa: E402

CONFIG_ORDER = ["qwen2.5-coder-7b", "llama3.1-8b", "deepseek-coder-6.7b",
                "qwen3-8b-nothink", "qwen3-8b"]
PROMPT_SUITE = {"p1": "todo", "p2": "todo", "p3": "ecommerce", "p4": "portfolio"}
MAP_PATH = EVAL / "blind-map.json"
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"
PINNED_OLLAMA_VERSION = "0.40.8"


def check_ollama_version():
    """Stop the stage if the server version drifts from the pinned one.

    A hard pin is not possible on this machine (GUI app, self-updating, refuses
    scripted quit), so the guard is the mitigation: the version is recorded per
    attempt AND checked before the stage and after every trial.
    """
    import urllib.request
    try:
        with urllib.request.urlopen("http://localhost:11434/api/version", timeout=5) as r:
            v = json.loads(r.read().decode()).get("version")
    except Exception as exc:
        abort(f"Ollama not reachable ({type(exc).__name__}: {exc})")
        return
    if v != PINNED_OLLAMA_VERSION:
        abort(f"Ollama version drifted: {v} != pinned {PINNED_OLLAMA_VERSION}")


def load_map() -> dict:
    return json.loads(MAP_PATH.read_text()) if MAP_PATH.exists() else {}


def save_map(m: dict):
    MAP_PATH.parent.mkdir(parents=True, exist_ok=True)
    MAP_PATH.write_text(json.dumps(m, indent=2))


def blind_id_for(trial_key: str, mapping: dict) -> str:
    for bid, rec in mapping.items():
        if rec.get("trial_key") == trial_key:
            return bid
    rnd = random.Random(hash(trial_key) & 0xFFFFFFFF)
    while True:
        bid = rnd.choice(ALPHABET) + str(rnd.randint(10, 99))
        if bid not in mapping:
            break
    slug, prompt_id, trial = trial_key.split("__")
    mapping[bid] = {"trial_key": trial_key, "slug": slug, "prompt_id": prompt_id,
                    "trial": int(trial.replace("trial-", ""))}
    return bid


def disk_free_gb() -> float:
    return shutil.disk_usage(str(ROOT)).free / 1e9


def abort(reason: str):
    print(f"\n!! STOPPING: {reason}")
    runner.qual_section("React stage STOPPED", f"Reason: {reason}")
    sys.exit(2)


def run_stage(prompt_id: str, trials: list[int], force=False, only=None):
    prompt = runner.prompt_by_id(prompt_id)
    suite = PROMPT_SUITE[prompt_id]
    mapping = load_map()
    consecutive_timeouts = 0
    not_found_counts = {"nf": 0, "total": 0}

    order = [s for s in CONFIG_ORDER if (not only or s in only)]
    check_ollama_version()
    for slug in order:
        entry = next((m for m in runner.all_models() if m["slug"] == slug), None)
        if entry is None:
            print(f"  [skip] config {slug} not in models.json -- marking NOT RUN")
            continue
        for trial in trials:
            if disk_free_gb() < 5.0:
                abort(f"free disk {disk_free_gb():.1f} GB < 5 GB")
            tkey = f"{slug}__{prompt_id}__trial-{trial}"
            bid = blind_id_for(tkey, mapping)
            save_map(mapping)
            print(f"\n=== {slug} | {prompt_id} | trial {trial} | blind {bid} ===")
            try:
                rec = runner.run_trial(entry, prompt, trial, force=force)
            except runner.InfrastructureError as exc:
                abort(f"Ollama infrastructure failure: {exc}")

            if rec.get("outcome") == "TIMEOUT":
                consecutive_timeouts += 1
                if consecutive_timeouts >= 3:
                    abort("3 consecutive TIMEOUTs")
            else:
                consecutive_timeouts = 0

            if rec.get("passed"):
                tdir = runner.trial_dir(entry, prompt, trial)
                try:
                    res = eval_suite.evaluate(tdir, suite, tkey, mode="react",
                                              screen_key=bid)
                except Exception as exc:
                    abort(f"harness crash that cannot be recorded: {type(exc).__name__}: {exc}")
                req = [f for f in res.get("features", []) if f.get("required")]
                npass = sum(1 for f in req if f["status"] == "PASS")
                nnf = sum(1 for f in req if f["status"] == "NOT_FOUND")
                not_found_counts["nf"] += nnf
                not_found_counts["total"] += len(req)
                print(f"  progress: {slug} {prompt_id} trial {trial} -> {rec['outcome']}, "
                      f"required {npass}/{len(req)} PASS, {nnf} NOT_FOUND, "
                      f"truncated={rec.get('truncated_any')} "
                      f"context_near_limit={rec.get('context_near_limit_any')}")
            else:
                print(f"  progress: {slug} {prompt_id} trial {trial} -> "
                      f"{rec.get('outcome')} (no artifact to test)")
            check_ollama_version()

    if not_found_counts["total"]:
        pct = 100.0 * not_found_counts["nf"] / not_found_counts["total"]
        print(f"\nNOT_FOUND rate for {prompt_id}: {not_found_counts['nf']}/"
              f"{not_found_counts['total']} = {pct:.1f}%")
        if pct > 30.0:
            abort(f"NOT_FOUND {pct:.1f}% > 30% for prompt {prompt_id} -- tests may be too brittle")
    save_map(mapping)
    print(f"\nblind map: {MAP_PATH.relative_to(ROOT)} ({len(mapping)} entries)")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--prompt", default="p2", choices=sorted(PROMPT_SUITE))
    ap.add_argument("--trials", default="1")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", help="comma-separated config slugs to run")
    a = ap.parse_args()
    only = [s.strip() for s in a.only.split(",")] if a.only else None
    print(f"React stage: prompt={a.prompt} trials={a.trials} only={only or 'ALL'} "
          f"order={CONFIG_ORDER} at {datetime.now(timezone.utc).isoformat(timespec='seconds')}")
    run_stage(a.prompt, [int(x) for x in a.trials.split(",")], force=a.force, only=only)
