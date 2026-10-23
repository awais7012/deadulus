#!/usr/bin/env python3
"""Raw-prompt LangChain baseline -- provider-agnostic runner.

Each call is ONE HumanMessage and nothing else: no system prompt, no agent, no
tools, no chain, no retrieval. On a repair attempt the same conversation gets
the verbatim error as a new human message. Model output is never edited, patched
or rewritten -- extraction only splits what the model already produced, and a
broken result is a result.

Commands
--------
  doctor [--probe] [--selftest]   recon: models, server, node, playwright, template
  stage1 [--dry-run] [--force]    P1, trial 1, all enabled models
  stage2 [--dry-run] [--force]    P1, trials 2 and 3
  stage3 --prompt pN [--dry-run]  one prompt (p2..p5), all models, trials 1-3
  verdict --run <dir> ...         write a trial's verdict.json (from human input)
  report                          regenerate REPORT.md from results/
  list                            show the run matrix and outcomes

Fake mode (tests only): set env LCB_FAKE=1 with LCB_FAKE_FILE pointing at a JSON
list of response strings to run the whole loop with no model contact.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check as checkmod  # noqa: E402
import extract as extractmod  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent          # langchain-baseline/
CONFIG_DIR = ROOT / "config"
RESULTS_DIR = ROOT / "results"
LOGS_DIR = ROOT / "logs"
CACHE_DIR = ROOT / "runner" / ".cache"
VITE_TEMPLATE = CACHE_DIR / "vite-react"
MAX_ATTEMPTS = 3

# --- generation profiles -----------------------------------------------------
# Single source of truth is config/models.json["profiles"]. P1 keeps its ORIGINAL
# profile; the react profile was lowered to num_ctx=12288 on 2026-10-22 because
# deepseek-coder:6.7b did not fit 100% on GPU at 16384 on this 16 GB machine
# (pre-flight, operator-approved). See logs/methodology-changes.md.
_PROFILE_FALLBACK = {
    "p1":    {"temperature": 0.2, "num_ctx": 8192,  "num_predict": 4096},
    "react": {"temperature": 0.2, "num_ctx": 12288, "num_predict": 8192},
}


def _load_profiles() -> dict:
    try:
        raw = json.loads((CONFIG_DIR / "models.json").read_text())["profiles"]
        return {k: v for k, v in raw.items()}
    except Exception:
        return _PROFILE_FALLBACK


PROFILES = _load_profiles()
# seed = the trial number for every run. No `think` field is sent unless a model
# entry explicitly defines `reasoning` (only the qwen3-8b-nothink config).
CALL_TIMEOUT_SECONDS = 45 * 60          # per-call timeout (React stage spec)


def profile_name_for(prompt) -> str:
    return "p1" if prompt["type"] == "vanilla" else "react"


def thinking_setting(entry) -> str:
    """'off' when the model entry disables reasoning, otherwise 'default'."""
    return "off" if entry.get("reasoning") is False else "default"


def _is_timeout(exc: BaseException) -> bool:
    name = type(exc).__name__.lower()
    text = str(exc).lower()
    return "timeout" in name or "timed out" in text or "timeout" in text


class InfrastructureError(RuntimeError):
    """Raised when Ollama itself fails twice in a row, so the stage should stop."""


def _is_infra_error(exc: BaseException) -> bool:
    """Connection-level failures (Ollama restarted / dropped the socket)."""
    name = type(exc).__name__.lower()
    return any(k in name for k in ("remoteprotocol", "connecterror", "readerror",
                                   "connectionerror", "writeerror", "remoteerror",
                                   "protocolerror", "brokenpipe"))


_OLLAMA_VERSION = None


def ollama_version():
    """Cached Ollama server version -- recorded per attempt because it changed
    mid-experiment (0.40.6 -> 0.40.8 on 2026-10-23)."""
    global _OLLAMA_VERSION
    if _OLLAMA_VERSION is None:
        try:
            _OLLAMA_VERSION = http_json("/api/version", timeout=5).get("version")
        except Exception:
            _OLLAMA_VERSION = "unknown"
    return _OLLAMA_VERSION


REPAIR_PREFIX = (
    "I ran your code and got this error. Please fix it and return the complete "
    "updated file(s) in the same format."
)

load_dotenv(ROOT / ".env")


# --------------------------------------------------------------------------- #
# config helpers
# --------------------------------------------------------------------------- #
def load_json(p: Path):
    return json.loads(Path(p).read_text())


def all_models():
    return load_json(CONFIG_DIR / "models.json")["models"]


def enabled_ollama_models():
    return [m for m in all_models() if m.get("enabled") and m["provider"] == "ollama"]


def prompt_by_id(pid: str):
    for p in load_json(CONFIG_DIR / "prompts.json")["prompts"]:
        if p["id"] == pid:
            return p
    sys.exit(f"unknown prompt id {pid!r}")


def all_prompts():
    return load_json(CONFIG_DIR / "prompts.json")["prompts"]


def prompt_dir(prompt) -> str:
    return f"{prompt['id']}-{prompt['slug']}"


def trial_dir(model, prompt, trial: int) -> Path:
    return RESULTS_DIR / model["slug"] / prompt_dir(prompt) / f"trial-{trial}"


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def today():
    return datetime.now().strftime("%Y-%m-%d")


# --------------------------------------------------------------------------- #
# qualitative log (append-only)
# --------------------------------------------------------------------------- #
def qual_log(text: str):
    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    path = LOGS_DIR / f"qualitative-{today()}.md"
    if not path.exists():
        path.write_text(f"# Qualitative log -- {today()}\n\n"
                        "Append-only. One section per working session. Do not rewrite history.\n")
    with path.open("a") as fh:
        fh.write(text.rstrip() + "\n")


def qual_section(title: str, body: str):
    qual_log(f"\n## {title} @ {now_iso()}\n\n{body.rstrip()}\n")


# --------------------------------------------------------------------------- #
# clients
# --------------------------------------------------------------------------- #
_FAKE_QUEUE: list[str] = []


class _FakeChat:
    def __init__(self):
        self.calls = 0

    def invoke(self, messages):
        from langchain_core.messages import AIMessage
        self.calls += 1
        if not _FAKE_QUEUE:
            content = "```html\n<!DOCTYPE html><html><body>done</body></html>\n```"
        else:
            content = _FAKE_QUEUE.pop(0)
        return AIMessage(content=content,
                         response_metadata={"done_reason": "stop", "eval_count": 10,
                                            "prompt_eval_count": 5, "total_duration": 100,
                                            "model": "fake"}, usage_metadata=None)


def build_client(entry, seed: int, profile: str = "p1"):
    if os.environ.get("LCB_FAKE") == "1":
        return _FakeChat()
    prof = PROFILES[profile]
    if entry["provider"] == "ollama":
        from langchain_ollama import ChatOllama
        kwargs = dict(
            model=entry["tag"],
            base_url=entry.get("base_url", "http://localhost:11434"),
            temperature=prof["temperature"],
            seed=seed,
            num_ctx=prof["num_ctx"],
            num_predict=prof["num_predict"],
            client_kwargs={"timeout": CALL_TIMEOUT_SECONDS},
        )
        # Only sent when the model entry defines it -> the four original models
        # keep their exact previous behaviour (Ollama default thinking).
        if "reasoning" in entry:
            kwargs["reasoning"] = entry["reasoning"]
        return ChatOllama(**kwargs)
    if entry["provider"] == "openrouter":
        from langchain_openai import ChatOpenAI
        key = os.environ.get(entry.get("api_key_env", "OPENROUTER_API_KEY"))
        if not key:
            sys.exit(f"{entry['api_key_env']} not set; cannot build an OpenRouter client")
        return ChatOpenAI(model=entry["tag"], base_url=entry["base_url"],
                          api_key=key, temperature=prof["temperature"], seed=seed)
    sys.exit(f"unknown provider {entry['provider']!r}")


# --------------------------------------------------------------------------- #
# metadata / response handling
# --------------------------------------------------------------------------- #
def _thinking_of(resp) -> tuple[str, str | None]:
    ak = getattr(resp, "additional_kwargs", None) or {}
    meta = getattr(resp, "response_metadata", None) or {}
    for key in ("thinking", "reasoning_content", "reasoning"):
        for src, label in ((ak, "additional_kwargs"), (meta, "response_metadata")):
            val = src.get(key)
            if isinstance(val, str) and val.strip():
                return val, f"{label}.{key}"
    return "", None


def build_meta(resp, entry, prompt, trial, attempt, kind, sent, extraction, chk,
               profile="p1"):
    prof = PROFILES[profile]
    meta = dict(getattr(resp, "response_metadata", None) or {})
    usage = getattr(resp, "usage_metadata", None)
    content = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
    thinking, thinking_src = _thinking_of(resp)

    done_reason = meta.get("done_reason")
    eval_count = meta.get("eval_count")
    truncated = done_reason == "length"
    truncated_inferred = False
    if done_reason is None:
        if isinstance(eval_count, int) and eval_count >= prof["num_predict"]:
            truncated, truncated_inferred = True, True

    # Ollama silently drops the oldest context when the window overflows, so a
    # prompt+output that fills the window is flagged rather than trusted.
    window_used = (meta.get("prompt_eval_count") or 0) + (eval_count or 0)
    context_near_limit = bool(prof.get("num_ctx")) and \
        window_used > 0.9 * prof["num_ctx"]

    return {
        "model": entry["tag"],
        "slug": entry["slug"],
        "provider": entry["provider"],
        "ollama_version": ollama_version() if entry["provider"] == "ollama" else None,
        "profile": profile,
        "thinking": thinking_setting(entry),
        "prompt_id": prompt["id"],
        "prompt_type": prompt["type"],
        "trial": trial,
        "attempt": attempt,
        "kind": kind,
        "created_at": now_iso(),
        "params": {
            "profile": profile,
            "temperature": prof["temperature"],
            "seed": trial,
            "num_ctx": prof["num_ctx"],
            "num_predict": prof["num_predict"],
            "think": entry.get("reasoning", None),
            "system_prompt": None,
        },
        "sent_chars": len(sent),
        "content_chars": len(content),
        "response_metadata": meta,
        "usage_metadata": usage,
        "token_counts": {
            "prompt_eval_count": meta.get("prompt_eval_count"),
            "eval_count": eval_count,
            "input_tokens": (usage or {}).get("input_tokens"),
            "output_tokens": (usage or {}).get("output_tokens"),
        },
        "durations": {
            "total_duration_ns": meta.get("total_duration"),
            "load_duration_ns": meta.get("load_duration"),
            "prompt_eval_duration_ns": meta.get("prompt_eval_duration"),
            "eval_duration_ns": meta.get("eval_duration"),
        },
        "done_reason": done_reason,
        "truncated": truncated,
        "truncated_inferred": truncated_inferred,
        "context_near_limit": context_near_limit,
        "window_used_tokens": window_used,
        "thinking": {
            "present": bool(thinking),
            "source": thinking_src,
            "chars": len(thinking),
            "inline_think_tag": "<think" in content.lower(),
        },
        "extraction": {
            "ok": extraction.ok if extraction else None,
            "files": extraction.files_written if extraction else [],
            "blocks_total": extraction.blocks_total if extraction else None,
            "unterminated_blocks": extraction.unterminated if extraction else None,
            "error": extraction.error if extraction else None,
        },
        "check": {
            "ok": chk.ok if chk else None,
            "stage": chk.stage if chk else None,
            "network_only_failures": chk.network_only_failures if chk else None,
            "console_errors": chk.console_errors if chk else [],
            "page_errors": chk.page_errors if chk else [],
            "failed_requests": chk.failed_requests if chk else [],
            "bad_responses": chk.bad_responses if chk else [],
        },
    }


def verdict_stub(prompt) -> dict:
    crud = ({"create": None, "read": None, "update": None, "delete": None}
            if prompt["crud"] else
            {"create": "n/a", "read": "n/a", "update": "n/a", "delete": "n/a"})
    return {
        "status": "pending-human",
        "prompt_id": prompt["id"],
        "prompt_type": prompt["type"],
        "crud": crud,
        "features_present": [],
        "features_missing": [],
        "ui_score": None,
        "ux_score": None,
        "notes": "",
    }


# --------------------------------------------------------------------------- #
# the trial loop
# --------------------------------------------------------------------------- #
def run_trial(entry, prompt, trial, force=False, verbose=True) -> dict:
    from langchain_core.messages import AIMessage, HumanMessage

    tdir = trial_dir(entry, prompt, trial)
    profile = profile_name_for(prompt)
    tjson = tdir / "trial.json"
    if tjson.exists() and not force:
        if verbose:
            print(f"  [skip] {tdir.relative_to(ROOT)} already exists (use --force to redo)")
        return load_json(tjson)

    if tdir.exists() and force:
        shutil.rmtree(tdir)
    tdir.mkdir(parents=True, exist_ok=True)

    client = build_client(entry, trial, profile)
    messages = []
    attempts = []
    passed = False
    last_open = None
    truncated_any = False
    timed_out = False

    for k in range(1, MAX_ATTEMPTS + 1):
        if k == 1:
            sent = prompt["text"]
        else:
            sent = repair_message
        messages.append(HumanMessage(content=sent))

        t0 = time.time()
        try:
            resp = client.invoke(messages)
            wall = time.time() - t0
        except Exception as exc:
            wall = time.time() - t0
            if not (_is_timeout(exc) or _is_infra_error(exc)):
                raise
            if _is_infra_error(exc):
                # Ollama dropped the connection (e.g. it restarted). This is NOT a model
                # failure. Record it, retry once, and abort the stage if it happens twice
                # in a row -- the spec's stop condition.
                (tdir / f"attempt-{k}.raw.txt").write_text("")
                (tdir / f"attempt-{k}.check.log").write_text(
                    f"INFRASTRUCTURE ERROR after {wall:.0f}s (ollama {ollama_version()})\n"
                    f"{type(exc).__name__}: {exc}\n")
                attempts.append({
                    "attempt": k, "check_ok": False, "stage": "infra_error", "infra_error": True,
                    "timeout": False, "truncated": False, "truncated_inferred": False,
                    "done_reason": None, "eval_count": None, "prompt_eval_count": None,
                    "total_duration_ns": None, "wall_seconds": round(wall, 3),
                    "extraction_ok": False, "unterminated_blocks": 0, "files": [],
                    "network_only_failures": 0, "context_near_limit": False,
                    "ollama_version": ollama_version(),
                })
                if verbose:
                    print(f"  attempt {k}: INFRASTRUCTURE ERROR after {wall:.0f}s "
                          f"({type(exc).__name__}) -- ollama {ollama_version()}, retrying once")
                if sum(1 for a in attempts if a.get("infra_error")) >= 2:
                    raise InfrastructureError(
                        f"Ollama failed twice in a row ({type(exc).__name__}: {exc}); "
                        f"stopping the stage")
                continue
            # Per spec: record TIMEOUT with whatever arrived (nothing, for a
            # non-streaming call), count it as a failed attempt, and DO NOT retry it.
            (tdir / f"attempt-{k}.raw.txt").write_text("")
            (tdir / f"attempt-{k}.check.log").write_text(
                f"TIMEOUT after {wall:.0f}s (limit {CALL_TIMEOUT_SECONDS}s)\n"
                f"{type(exc).__name__}: {exc}\n")
            prof = PROFILES[profile]
            (tdir / f"attempt-{k}.meta.json").write_text(json.dumps({
                "model": entry["tag"], "slug": entry["slug"], "provider": entry["provider"],
                "profile": profile, "thinking": thinking_setting(entry),
                "prompt_id": prompt["id"], "prompt_type": prompt["type"], "trial": trial,
                "attempt": k, "kind": "initial" if k == 1 else "repair", "created_at": now_iso(),
                "timeout": True, "wall_seconds": round(wall, 3), "content_chars": 0,
                "truncated": False, "truncated_inferred": False, "context_near_limit": False,
                "params": {"profile": profile, "temperature": prof["temperature"], "seed": trial,
                           "num_ctx": prof["num_ctx"], "num_predict": prof["num_predict"],
                           "think": entry.get("reasoning", None), "system_prompt": None},
            }, indent=2))
            attempts.append({
                "attempt": k, "check_ok": False, "stage": "timeout", "timeout": True,
                "truncated": False, "truncated_inferred": False, "done_reason": None,
                "eval_count": None, "prompt_eval_count": None, "total_duration_ns": None,
                "wall_seconds": round(wall, 3), "extraction_ok": False,
                "unterminated_blocks": 0, "files": [], "network_only_failures": 0,
                "context_near_limit": False,
            })
            timed_out = True
            if verbose:
                print(f"  attempt {k}: TIMEOUT after {wall:.0f}s "
                      f"(limit {CALL_TIMEOUT_SECONDS}s) -- recorded, not retried")
            break
        content = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
        messages.append(AIMessage(content=content))

        (tdir / f"attempt-{k}.raw.txt").write_text(content)
        thinking, _ = _thinking_of(resp)
        if thinking:
            (tdir / f"attempt-{k}.thinking.txt").write_text(thinking)

        adir = tdir / f"attempt-{k}"
        if prompt["type"] == "react":
            checkmod.prepare_react_project(adir, VITE_TEMPLATE)
        extraction = extractmod.extract(content, adir, prompt["type"])

        if not extraction.ok:
            chk = checkmod.CheckResult(ok=False, stage="extract",
                                       log_text=extraction.log_text(),
                                       error_text=extraction.error)
        elif prompt["type"] == "vanilla":
            chk = checkmod.check_vanilla(adir)
        else:
            chk = checkmod.check_react(adir, shutil.which("npm") or "npm")

        # When extraction fails, chk.log_text already IS the extraction log, so
        # only prepend it when the run actually reached a check.
        full_log = extraction.log_text() if not extraction.ok \
            else extraction.log_text() + "\n" + chk.log_text
        (tdir / f"attempt-{k}.check.log").write_text(full_log)

        meta = build_meta(resp, entry, prompt, trial, k, "initial" if k == 1 else "repair",
                          sent, extraction, chk, profile)
        meta["wall_seconds"] = round(wall, 3)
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
                  f" ({wall:.1f}s)")
            if meta["truncated_inferred"]:
                print("    note: truncated inferred from eval_count>=num_predict")

        last_open = open_hint(entry, prompt, trial, k)

        if chk.ok:
            passed = True
            break
        if k < MAX_ATTEMPTS:
            repair_message = f"{REPAIR_PREFIX}\n\n{chk.error_text or '(no output)'}"

    if passed:
        outcome = "passed"
    elif timed_out:
        outcome = "TIMEOUT"
    else:
        outcome = "UNRESOLVED at cap"

    # React trials keep their built output at trial/final/dist (spec folder layout).
    if prompt["type"] == "react" and attempts:
        last = tdir / f"attempt-{attempts[-1]['attempt']}"
        if (last / "dist" / "index.html").exists():
            dest = tdir / "final" / "dist"
            dest.parent.mkdir(parents=True, exist_ok=True)
            if dest.exists():
                shutil.rmtree(dest)
            shutil.copytree(last / "dist", dest)
    trial_record = {
        "model": entry["tag"],
        "slug": entry["slug"],
        "profile": profile,
        "thinking": thinking_setting(entry),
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
        "finished_at": now_iso(),
        "open_path": last_open,
    }
    tjson.write_text(json.dumps(trial_record, indent=2))
    vpath = tdir / "verdict.json"
    if not vpath.exists():
        vpath.write_text(json.dumps(verdict_stub(prompt), indent=2))

    if verbose:
        print(f"  -> {outcome} ({len(attempts)} attempt(s))")
        print(f"  open: {last_open}")
    return trial_record


def _rel(p: Path) -> str:
    try:
        return str(p.relative_to(ROOT))
    except ValueError:
        return str(p)


def open_hint(entry, prompt, trial, attempt) -> str:
    p = trial_dir(entry, prompt, trial) / f"attempt-{attempt}"
    if prompt["type"] == "vanilla":
        return _rel(p / "index.html")
    return (f"{_rel(p)}/dist  "
            f"(serve: python3 -m http.server 8899 --directory {p})")


# --------------------------------------------------------------------------- #
# stages
# --------------------------------------------------------------------------- #
def run_matrix(prompts, trials, dry_run=False, force=False, only_model=None, post=None):
    models = enabled_ollama_models()
    if only_model:
        models = [m for m in models if only_model in (m["tag"], m["slug"])]
        if not models:
            sys.exit(f"no enabled ollama model matches {only_model!r}")
    if not models:
        sys.exit("no enabled ollama models in config/models.json")
    counts = {"passed": 0, "unresolved": 0, "trials": 0}
    gate = []
    for prompt in prompts:
        for model in models:
            for trial in trials:
                counts["trials"] += 1
                if dry_run:
                    prof_name = profile_name_for(prompt)
                    prof = PROFILES[prof_name]
                    print(f"[dry-run] {model['tag']}  {prompt['id']}  trial {trial}"
                          f"  profile={prof_name}")
                    print(f"[dry-run]   params: temperature={prof['temperature']} seed={trial} "
                          f"num_ctx={prof['num_ctx']} num_predict={prof['num_predict']} "
                          f"think={model.get('reasoning')} system_prompt=<none>")
                    print(f"[dry-run]   messages: [HumanMessage({len(prompt['text'])} chars)]")
                    continue
                print(f"\n=== {model['tag']} ({model['slug']}) | {prompt['id']} "
                      f"({prompt['slug']}) | trial {trial} | profile={profile_name_for(prompt)} ===")
                rec = run_trial(model, prompt, trial, force=force)
                if post:
                    try:
                        post(model, prompt, trial, rec)
                    except Exception as exc:  # never let evaluation kill generation
                        print(f"  [post] evaluation failed: {type(exc).__name__}: {exc}")
                if rec["passed"]:
                    counts["passed"] += 1
                else:
                    counts["unresolved"] += 1
                gate.append(rec)

    if not dry_run:
        print("\n" + "=" * 70)
        print(f"stage summary: {counts['passed']} passed, {counts['unresolved']} UNRESOLVED "
              f"at cap, {counts['trials']} trials")
        print("=" * 70)
        for rec in gate:
            print(f"  {rec['slug']:<22} {rec['prompt_id']:<4} trial {rec['trial']}  "
                  f"{rec['outcome']:<18} attempts={rec['attempts_used']}"
                  f"{'  TRUNCATED' if rec['truncated_any'] else ''}")
            print(f"      open: {rec['open_path']}")
        print("\nGATE: stopping here. Give your verdicts, then run the next stage.")


def verify_react_load():
    """Load every enabled model at the react profile context and confirm from
    /api/ps that it actually loaded at that context. Returns False if any fails."""
    want = PROFILES["react"]["num_ctx"]
    print(f"\n-- react profile load check (num_ctx={want}) --")
    ok = True
    seen = set()
    for m in enabled_ollama_models():
        tag = m["tag"]
        if tag in seen:
            continue
        seen.add(tag)
        t0 = time.time()
        try:
            body = {"model": tag, "messages": [{"role": "user", "content": "hi"}],
                    "stream": False, "options": {"num_ctx": want, "num_predict": 1}}
            req = urllib.request.Request("http://localhost:11434/api/chat",
                                         data=json.dumps(body).encode(),
                                         headers={"Content-Type": "application/json"},
                                         method="POST")
            with urllib.request.urlopen(req, timeout=900) as r:
                json.loads(r.read().decode())
            ps = http_json("/api/ps")
        except Exception as exc:
            print(f"  {tag:<22} LOAD FAILED: {type(exc).__name__}: {exc}")
            ok = False
            continue
        ctx = next((e.get("context_length") for e in ps.get("models", [])
                    if e.get("name") == tag or e.get("model") == tag), None)
        good = ctx == want
        print(f"  {tag:<22} context_length={ctx} {'OK' if good else 'MISMATCH'}"
              f" ({time.time() - t0:.1f}s)")
        ok = ok and good
    return ok


def cmd_stage3_all(args):
    """P2 -> P3 -> P4, all model entries x 3 trials, then the variant's P1 trials.
    Runs feature tests and screenshots after every trial."""
    if not args.skip_load_check and not verify_react_load():
        sys.exit("BLOCKER: a model will not load at the react profile context "
                 f"(num_ctx={PROFILES['react']['num_ctx']}). Stopping and reporting "
                 "instead of lowering it for one model.")

    import featcheck  # noqa: E402

    def post(model, prompt, trial, rec):
        featcheck.evaluate_trial(model, prompt, trial, rec, force=args.force)
        print(f"  progress: {model['slug']} {prompt['id']} trial {trial} -> "
              f"{rec['outcome']} | features+screenshots done")

    for prompt in [p for p in all_prompts() if p["id"] in ("p2", "p3", "p4", "p5")]:
        if prompt.get("deferred"):
            label = "skipping (deferred)" if not args.include_deferred else "running (deferred overridden)"
            print(f"\n[{prompt['id']}] {label}")
            if not args.include_deferred:
                continue
        print(f"\n########## PROMPT {prompt['id']} ({prompt['slug']}) ##########")
        run_matrix([prompt], [1, 2, 3], False, args.force, args.model, post)

    if not args.model or args.model in ("qwen3-8b-think-off", "qwen3:8b"):
        print("\n########## PROMPT p1 (todo-vanilla) | qwen3-8b-think-off ##########")
        run_matrix([prompt_by_id("p1")], [1, 2, 3], False, args.force,
                   "qwen3-8b-think-off", post)

    gen_report()


def _stage3_one(a):
    prompt = prompt_by_id(a.prompt)
    if prompt.get("deferred") and not a.include_deferred:
        sys.exit(f"{prompt['id']} ({prompt['slug']}) is deferred (P5). "
                 f"Pass --include-deferred to run it anyway.")
    run_matrix([prompt], [int(x) for x in a.trials.split(",")],
               a.dry_run, a.force, a.model)


# --------------------------------------------------------------------------- #
# doctor
# --------------------------------------------------------------------------- #
def http_json(path, timeout=10):
    with urllib.request.urlopen("http://localhost:11434" + path, timeout=timeout) as r:
        return json.loads(r.read().decode())


def doctor(probe=False, selftest=False, build_template=True) -> int:
    print("== doctor ==")
    problems = []

    # 1. ollama models
    try:
        listing = subprocess.run(["ollama", "list"], capture_output=True, text=True,
                                 timeout=30).stdout
    except Exception as exc:
        listing = ""
        problems.append(f"`ollama list` failed: {exc}")
    present = {ln.split()[0] for ln in listing.splitlines()[1:] if ln.strip()}
    print(f"ollama list: {sorted(present) or '(empty)'}")
    for m in enabled_ollama_models():
        if m["tag"] in present:
            print(f"  ok  {m['tag']}")
        else:
            print(f"  MISSING {m['tag']}")
            problems.append(f"model not present: {m['tag']} (do not pull without asking)")

    # 2. server
    try:
        v = http_json("/api/version")
        print(f"ollama server: {v.get('version')} OK")
    except Exception as exc:
        print(f"ollama server: UNREACHABLE ({exc})")
        problems.append(f"ollama server unreachable at http://localhost:11434: {exc}")

    # 3. node/npm
    for tool in ("node", "npm"):
        p = shutil.which(tool)
        if p:
            out = subprocess.run([tool, "--version"], capture_output=True, text=True).stdout.strip()
            print(f"{tool}: {out} ({p})")
        else:
            print(f"{tool}: NOT FOUND")
            problems.append(f"{tool} not found on PATH (required for the React check)")

    # 4. playwright + chromium
    try:
        import playwright  # noqa: F401
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            b.close()
        print("playwright chromium: launches OK")
    except Exception as exc:
        print(f"playwright chromium: FAILED ({type(exc).__name__}: {exc})")
        problems.append("python playwright chromium cannot launch "
                        f"({type(exc).__name__}); run `python -m playwright install chromium`")

    # 5. ChatOllama field check
    try:
        from langchain_ollama import ChatOllama
        fields = set(ChatOllama.model_fields.keys())
        want = {"num_ctx", "num_predict", "seed", "temperature", "base_url"}
        missing = want - fields
        print(f"ChatOllama fields: {'all present' if not missing else 'MISSING ' + str(missing)}")
        if missing:
            problems.append(f"ChatOllama lacks fields {missing}; params may not be sent")
    except Exception as exc:
        print(f"langchain_ollama import: FAILED ({exc})")
        problems.append(f"langchain_ollama import failed: {exc}")

    # 6. vite template
    if build_template:
        if VITE_TEMPLATE.exists():
            print(f"vite template: present ({VITE_TEMPLATE.relative_to(ROOT)})")
        else:
            print("vite template: creating ...")
            rc = make_vite_template()
            if rc != 0:
                problems.append("failed to create the pristine Vite template")

    # 7. probe call
    if probe:
        probe_metadata()

    # 8. selftest
    if selftest:
        run_selftest()

    print("\n== doctor result ==")
    if problems:
        for p in problems:
            print(f"  BLOCKER: {p}")
        return 1
    print("  all checks passed")
    return 0


def make_vite_template() -> int:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    if VITE_TEMPLATE.exists():
        return 0
    tmp = CACHE_DIR / "vite-create"
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir(parents=True)
    npm = shutil.which("npm") or "npm"
    print("  npm create vite@latest vite-react -- --template react")
    r = subprocess.run([npm, "create", "vite@latest", "vite-react", "--", "--template", "react"],
                       cwd=tmp, capture_output=True, text=True, timeout=600)
    print("   ", r.stdout.strip().splitlines()[-1] if r.stdout.strip() else "(no output)")
    if r.returncode != 0:
        print(r.stderr[-2000:])
        return r.returncode
    created = tmp / "vite-react"
    # sanity build once (also warms the npm cache), then keep only clean source
    code, out = checkmod._run([npm, "install"], created, checkmod.INSTALL_TIMEOUT)
    if code != 0:
        print("  template npm install failed:\n", out[-2000:])
        return code
    code, out = checkmod._run([npm, "run", "build"], created, checkmod.BUILD_TIMEOUT)
    if code != 0:
        print("  template build failed:\n", out[-2000:])
        return code
    for junk in ("node_modules", "dist"):
        shutil.rmtree(created / junk, ignore_errors=True)
    shutil.move(str(created), str(VITE_TEMPLATE))
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"  template ready (clean source) at {VITE_TEMPLATE.relative_to(ROOT)}")
    qual_section("Vite template created", f"Source: npm create vite@latest --template react\n"
                                          f"Kept without node_modules/dist; npm install runs per trial.")
    return 0


def probe_metadata():
    print("\n-- probe call (dumps response_metadata field set) --")
    from langchain_core.messages import HumanMessage
    entry = enabled_ollama_models()[0]
    client = build_client(entry, 1, "p1")
    resp = client.invoke([HumanMessage(content="Reply with the single word: ok")])
    meta = getattr(resp, "response_metadata", None) or {}
    print(f"model: {entry['tag']}")
    print(f"response_metadata keys: {sorted(meta.keys())}")
    print(f"done_reason: {meta.get('done_reason')!r}")
    print(f"usage_metadata: {getattr(resp, 'usage_metadata', None)}")
    print(f"additional_kwargs keys: {sorted((getattr(resp, 'additional_kwargs', None) or {}).keys())}")
    print(f"content: {resp.content!r}")
    qual_section("Probe call -- response_metadata field set",
                 f"model: {entry['tag']}\n"
                 f"response_metadata keys: {sorted(meta.keys())}\n"
                 f"done_reason: {meta.get('done_reason')!r}\n"
                 f"usage_metadata: {getattr(resp, 'usage_metadata', None)}\n"
                 f"additional_kwargs keys: {sorted((getattr(resp, 'additional_kwargs', None) or {}).keys())}")


def run_selftest():
    import tempfile
    print("\n-- selftest: extraction --")
    tmp = Path(tempfile.mkdtemp())
    # vanilla multi-block
    r = extractmod.extract("```html\n<!DOCTYPE html><html><body>hi</body></html>\n```", tmp / "v1", "vanilla")
    assert r.ok and r.files_written == ["index.html"], r
    print("  vanilla html block -> index.html OK")
    # react path variants
    txt = ("```jsx\n// filepath: src/App.jsx\nexport default function App(){return <div/>}\n```\n"
           "```js\n/* filepath: src/main.jsx */\nconsole.log(1)\n```\n"
           "```css\n/* src/index.css */\nbody{}\n```\n")
    r = extractmod.extract(txt, tmp / "r1", "react")
    assert r.ok and "src/App.jsx" in r.files_written and "src/main.jsx" in r.files_written, r
    assert (tmp / "r1" / "src" / "App.jsx").read_text().startswith("export default"), "body strip"
    print(f"  react path variants -> {r.files_written} OK")
    # traversal rejected
    r = extractmod.extract("```js\n// filepath: ../../etc/evil.js\nx\n```", tmp / "r2", "react")
    assert not r.ok, "traversal must not be written"
    print("  traversal rejected -> FAIL as expected OK")
    # no fence
    r = extractmod.extract("here is your app, no code fence", tmp / "r3", "react")
    assert not r.ok and r.error == extractmod.NO_BLOCKS
    print("  no fences -> failure OK")
    # unterminated fence (truncated output) is still read, and flagged
    r = extractmod.extract("```html\n<!DOCTYPE html><html><body>cut off mid", tmp / "v2", "vanilla")
    written = (tmp / "v2" / "index.html").read_text()
    assert r.ok and r.unterminated == 1 and written.endswith("cut off mid"), r
    r = extractmod.extract("```jsx\n// filepath: src/App.jsx\nexport default () => (", tmp / "r4", "react")
    assert r.ok and r.unterminated == 1 and "src/App.jsx" in r.files_written, r
    print("  unterminated fence -> read to EOF + flagged OK")

    print("\n-- selftest: fake trial loop (pass / repair / cap) --")
    os.environ["LCB_FAKE"] = "1"
    global _FAKE_QUEUE
    with tempfile.TemporaryDirectory() as td:
        global RESULTS_DIR
        orig = RESULTS_DIR
        RESULTS_DIR = Path(td) / "results"
        try:
            prompt = prompt_by_id("p1")
            # pass on attempt 1
            _FAKE_QUEUE[:] = ["```html\n<!DOCTYPE html><html><body>ok</body></html>\n```"]
            import check as c
            c.check_vanilla = lambda d: c.CheckResult(ok=True, stage="ok", log_text="fake ok\n")
            rec = run_trial(enabled_ollama_models()[0], prompt, 1, verbose=False)
            assert rec["passed"] and rec["attempts_used"] == 1, rec
            print("  pass on attempt 1 OK")
            # cap: always fail
            _FAKE_QUEUE[:] = ["bad output {}".format(i) for i in range(5)]
            c.check_vanilla = lambda d: c.CheckResult(ok=False, stage="runtime",
                                                      log_text="fake fail\n",
                                                      error_text="Error: boom")
            rec = run_trial(enabled_ollama_models()[0], prompt, 2, verbose=False)
            assert not rec["passed"] and rec["attempts_used"] == 3, rec
            assert rec["outcome"] == "UNRESOLVED at cap", rec
            sent = (RESULTS_DIR / "qwen2.5-coder-7b" / "p1-todo-vanilla" /
                    "trial-2" / "attempt-2.meta.json")
            assert sent.exists()
            print("  repair loop reached 3-attempt cap OK")
        finally:
            RESULTS_DIR = orig
    os.environ.pop("LCB_FAKE", None)
    print("  selftest OK")


# --------------------------------------------------------------------------- #
# verdicts + report
# --------------------------------------------------------------------------- #
def cmd_verdict(args):
    tdir = Path(args.run)
    vpath = tdir / "verdict.json"
    if not vpath.exists():
        sys.exit(f"no verdict.json at {tdir}")
    v = load_json(vpath)
    if args.create is not None:
        v["crud"]["create"] = args.create
    if args.read is not None:
        v["crud"]["read"] = args.read
    if args.update is not None:
        v["crud"]["update"] = args.update
    if args.delete is not None:
        v["crud"]["delete"] = args.delete
    if args.present is not None:
        v["features_present"] = [s.strip() for s in args.present.split(";") if s.strip()]
    if args.missing is not None:
        v["features_missing"] = [s.strip() for s in args.missing.split(";") if s.strip()]
    if args.ui is not None:
        v["ui_score"] = args.ui
    if args.ux is not None:
        v["ux_score"] = args.ux
    if args.notes is not None:
        v["notes"] = args.notes
    v["status"] = "recorded"
    v["recorded_at"] = now_iso()
    vpath.write_text(json.dumps(v, indent=2))
    print(f"wrote {vpath}")


def collect_trials():
    out = []
    if not RESULTS_DIR.exists():
        return out
    for tjson in sorted(RESULTS_DIR.glob("*/p*/trial-*/trial.json")):
        rec = load_json(tjson)
        vpath = tjson.parent / "verdict.json"
        rec["_verdict"] = load_json(vpath) if vpath.exists() else None
        rec["_dir"] = tjson.parent
        out.append(rec)
    return out


def gen_report():
    trials = collect_trials()
    lines = ["# langchain-baseline — REPORT", "",
             f"_Regenerated {now_iso()} from `results/`. Every trial is listed; none are dropped._", "",
             "Raw-prompt baseline: one `HumanMessage`, no system prompt, no agent, no tools, no "
             "chain, no retrieval. Repair loop = verbatim mechanical error fed back, max 3 attempts.",
             "",
             "## Fixed parameters (all models, all prompts)", "",
             f"- `temperature={TEMPERATURE}`, `seed=trial number`, "
             f"`num_ctx={NUM_CTX}`, `num_predict={NUM_PREDICT}`, no `think` field (qwen3 default = thinking ON).",
             "- `pass` below means only **ran without errors** in headless Chromium — not CRUD, not design.",
             ""]

    models = [m for m in all_models() if m.get("enabled")]
    models = [m for m in models if any(t["slug"] == m["slug"] for t in trials)] or models
    prompts = all_prompts()

    anomalies = []

    def trials_for(model, prompt, trial):
        return next((t for t in trials if t["slug"] == model["slug"]
                     and t["prompt_id"] == prompt["id"] and t["trial"] == trial), None)

    for model in models:
        if not any(t["slug"] == model["slug"] for t in trials):
            continue
        lines.append(f"## {model['tag']}")
        lines.append("")
        lines.append("| prompt | trial | outcome | attempts used | truncated attempts | "
                     "tokens in/out | total time (s) | verdict (UI/UX) |")
        lines.append("|---|---|---|---|---|---|---|---|")
        for prompt in prompts:
            for trial in (1, 2, 3):
                rec = trials_for(model, prompt, trial)
                if not rec:
                    continue
                attempts = rec["attempts"]
                tin = sum(a.get("prompt_eval_count") or 0 for a in attempts)
                tout = sum(a.get("eval_count") or 0 for a in attempts)
                ttime = round(sum(a.get("wall_seconds") or 0 for a in attempts), 1)
                ntrunc = sum(1 for a in attempts if a.get("truncated"))
                att = "UNRESOLVED" if not rec["passed"] else str(rec["attempts_used"])
                v = rec.get("_verdict") or {}
                vcell = (f"{v.get('ui_score')}/{v.get('ux_score')}"
                         if v.get("ui_score") is not None else "—")
                lines.append(f"| {prompt['id']} | {trial} | {rec['outcome']} | {att} | "
                             f"{ntrunc} | {tin}/{tout} | {ttime} | {vcell} |")
                for a in attempts:
                    if a.get("truncated"):
                        anomalies.append(f"TRUNCATED: {model['slug']} {prompt['id']} trial {trial} "
                                         f"attempt {a['attempt']} (done_reason={a['done_reason']}) — "
                                         f"results/{model['slug']}/{prompt_dir(prompt)}/trial-{trial}/"
                                         f"attempt-{a['attempt']}.meta.json")
                    if a.get("extraction_ok") is False:
                        anomalies.append(f"EXTRACTION FAILURE: {model['slug']} {prompt['id']} trial {trial} "
                                         f"attempt {a['attempt']} — "
                                         f"results/{model['slug']}/{prompt_dir(prompt)}/trial-{trial}/"
                                         f"attempt-{a['attempt']}.check.log")
                    if a.get("network_only_failures"):
                        anomalies.append(f"NETWORK-ONLY RESOURCE FAILURES ({a['network_only_failures']}): "
                                         f"{model['slug']} {prompt['id']} trial {trial} attempt {a['attempt']} — "
                                         f"results/{model['slug']}/{prompt_dir(prompt)}/trial-{trial}/"
                                         f"attempt-{a['attempt']}.meta.json")
        lines.append("")
        lines.append("### attempt detail")
        lines.append("")
        lines.append("| prompt | trial | attempt | check | stage | done_reason | truncated | "
                     "open fence | eval_count | prompt_eval_count | wall (s) | files |")
        lines.append("|---|---|---|---|---|---|---|---|---|---|---|---|")
        for prompt in prompts:
            for trial in (1, 2, 3):
                rec = trials_for(model, prompt, trial)
                if not rec:
                    continue
                for a in rec["attempts"]:
                    lines.append(f"| {prompt['id']} | {trial} | {a['attempt']} | "
                                 f"{'PASS' if a['check_ok'] else 'FAIL'} | {a['stage']} | "
                                 f"{a.get('done_reason')} | {'YES' if a.get('truncated') else 'no'} | "
                                 f"{'unterminated' if a.get('unterminated_blocks') else 'closed'} | "
                                 f"{a.get('eval_count')} | {a.get('prompt_eval_count')} | "
                                 f"{a.get('wall_seconds')} | {'; '.join(a.get('files') or []) or '—'} |")
        lines.append("")

    lines.append("## Summary across models")
    lines.append("")
    lines.append("| model | trials | passed | UNRESOLVED at cap | passed on attempt 1 | truncated outputs |")
    lines.append("|---|---|---|---|---|---|")
    for model in models:
        mt = [t for t in trials if t["slug"] == model["slug"]]
        if not mt:
            continue
        passed = sum(1 for t in mt if t["passed"])
        unresolved = len(mt) - passed
        first = sum(1 for t in mt if t["passed"] and t["attempts_used"] == 1)
        trunc = sum(1 for t in mt if t["truncated_any"])
        lines.append(f"| {model['tag']} | {len(mt)} | {passed} | {unresolved} | {first} | {trunc} |")
    lines.append("")

    lines.append("## Verdict scores (human)")
    lines.append("")
    lines.append("| model | prompt | trial | create | read | update | delete | UI | UX | features missing |")
    lines.append("|---|---|---|---|---|---|---|---|---|---|")
    any_v = False
    for t in trials:
        v = t.get("_verdict") or {}
        if v.get("status") != "recorded":
            continue
        any_v = True
        c = v.get("crud", {})
        lines.append(f"| {t['slug']} | {t['prompt_id']} | {t['trial']} | {c.get('create')} | "
                     f"{c.get('read')} | {c.get('update')} | {c.get('delete')} | "
                     f"{v.get('ui_score')} | {v.get('ux_score')} | "
                     f"{'; '.join(v.get('features_missing', []))} |")
    if not any_v:
        lines.append("| _(no verdicts recorded yet)_ | | | | | | | | | |")
    lines.append("")

    lines.append("## Anomalies")
    lines.append("")
    if anomalies:
        lines.extend(f"- {a}" for a in anomalies)
    else:
        lines.append("- none recorded")
    lines.append("")
    lines.append("Known, disclosed environment caveats: failed off-machine resources count as "
                 "failures (strict rule) and are additionally counted as `network_only_failures`; "
                 "the pristine Vite template's default `index.css`/`App.css` are kept, so leftover "
                 "template styling can appear in the human's visual scores; qwen3:8b thinking mode "
                 "is left at its default (ON). A truncated response whose closing fence never "
                 "arrived is still READ (to end-of-file) and mechanically checked, and is flagged "
                 "TRUNCATED / 'unterminated' rather than being discarded as an extraction failure.")

    out = ROOT / "REPORT.md"
    out.write_text("\n".join(lines) + "\n")
    print(f"wrote {out} ({len(trials)} trials)")
    return out


def cmd_list(_args):
    trials = collect_trials()
    print(f"{'model':<22} {'prompt':<18} {'trial':<6} {'outcome':<18} attempts truncated")
    print("-" * 90)
    for t in trials:
        print(f"{t['slug']:<22} {t['prompt_id']:<18} {t['trial']:<6} {t['outcome']:<18} "
              f"{t['attempts_used']:<8} {'YES' if t['truncated_any'] else 'no'}")
    if not trials:
        print("(no trials yet)")


# --------------------------------------------------------------------------- #
# cli
# --------------------------------------------------------------------------- #
def main():
    ap = argparse.ArgumentParser(prog="run.py", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    d = sub.add_parser("doctor")
    d.add_argument("--probe", action="store_true")
    d.add_argument("--selftest", action="store_true")
    d.add_argument("--no-template", action="store_true")
    d.set_defaults(fn=lambda a: sys.exit(doctor(a.probe, a.selftest, not a.no_template)))

    s1 = sub.add_parser("stage1")
    s1.add_argument("--dry-run", action="store_true")
    s1.add_argument("--force", action="store_true")
    s1.add_argument("--model", help="limit to one model (tag or slug)")
    s1.set_defaults(fn=lambda a: run_matrix([prompt_by_id("p1")], [1], a.dry_run, a.force, a.model))

    s2 = sub.add_parser("stage2")
    s2.add_argument("--dry-run", action="store_true")
    s2.add_argument("--force", action="store_true")
    s2.add_argument("--model", help="limit to one model (tag or slug)")
    s2.set_defaults(fn=lambda a: run_matrix([prompt_by_id("p1")], [2, 3], a.dry_run, a.force, a.model))

    s3 = sub.add_parser("stage3")
    s3.add_argument("--prompt", required=True, help="p2, p3, p4 or p5")
    s3.add_argument("--trials", default="1,2,3")
    s3.add_argument("--dry-run", action="store_true")
    s3.add_argument("--force", action="store_true")
    s3.add_argument("--model", help="limit to one model (tag or slug)")
    s3.add_argument("--include-deferred", action="store_true")
    s3.set_defaults(fn=_stage3_one)

    s3a = sub.add_parser("stage3-all",
                         help="P2->P3->P4 all models x3 trials, then the variant's P1 trials")
    s3a.add_argument("--force", action="store_true")
    s3a.add_argument("--model", help="limit to one model (tag or slug)")
    s3a.add_argument("--include-deferred", action="store_true")
    s3a.add_argument("--skip-load-check", action="store_true")
    s3a.set_defaults(fn=cmd_stage3_all)

    sub.add_parser("verify-load",
                   help=f"load every model at num_ctx={PROFILES['react']['num_ctx']} and confirm").\
        set_defaults(fn=lambda a: sys.exit(0 if verify_react_load() else 1))

    v = sub.add_parser("verdict")
    v.add_argument("--run", required=True)
    v.add_argument("--create"); v.add_argument("--read")
    v.add_argument("--update"); v.add_argument("--delete")
    v.add_argument("--present"); v.add_argument("--missing")
    v.add_argument("--ui", type=int); v.add_argument("--ux", type=int)
    v.add_argument("--notes")
    v.set_defaults(fn=cmd_verdict)

    sub.add_parser("report").set_defaults(fn=lambda a: gen_report())
    sub.add_parser("list").set_defaults(fn=cmd_list)

    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
