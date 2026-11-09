"""Command line: run, batch, unload, capabilities, version.

  python -m daedalus_agent run  --arm A3 --task dev-ecom-V1 --trial 1 --allow-placeholders
  python -m daedalus_agent batch --arms A1,A2,A3,A3m --tasks dev-ecom-V1 --trials 1
  python -m daedalus_agent unload
  python -m daedalus_agent capabilities
"""

from __future__ import annotations

import argparse
import datetime as _dt
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

from . import arms as arms_mod
from . import config as cfg
from . import results as results_mod
from .ollama_client import OllamaClient, VersionDriftError, unload_model

LOGS_DIR = cfg.REPO_ROOT / "logs"
# Stage 9a: the batch runner starts nothing new while this file exists.
STOP_FILE = cfg.AGENT_DIR / "STOP"


def _write_paused_event(runs_root: Path, reason: str, detail: str) -> Path:
    """Append a `paused` event (same envelope as a trace event) to runs/paused.jsonl."""
    path = Path(runs_root) / "paused.jsonl"
    path.parent.mkdir(parents=True, exist_ok=True)
    ev = {
        "seq": 1, "ts": _dt.datetime.now(_dt.timezone.utc).isoformat(timespec="milliseconds"),
        "t_ms": 0, "run_id": "batch", "arm": "batch", "task_id": "batch", "trial": 1,
        "agent": "controller", "context_id": "ctx-main", "stage": None, "type": "paused",
        "parent_seq": None, "reason": reason, "detail": detail,
    }
    with path.open("a") as fh:
        fh.write(json.dumps(ev) + "\n")
    return path


def _pause(args, config, reason: str, detail: str) -> int:
    print(f"\nPAUSED ({reason}): {detail}")
    path = _write_paused_event(cfg.RUNS_DIR, reason, detail)
    print(f"  paused event: {path}")
    if getattr(args, "unload", True):
        ok, msg = unload_model(config.model, config.ollama_base_url)
        print(f"unload {config.model}: {ok} {msg}")
    return 0


def _client(config) -> OllamaClient:
    return OllamaClient(config.ollama_base_url,
                        timeout=float(config.request.timeout_seconds),
                        transport_retries=int(config.request.transport_retries))


# --------------------------------------------------------------------------- #
# run
# --------------------------------------------------------------------------- #
def _apply_overrides(args, config):
    """Stage 9c: a run can override config switches from the command line."""
    if getattr(args, "repair_mode", None):
        config["repair_mode"] = args.repair_mode
    return config


def _prepare_opts(args, config, task):
    config = _apply_overrides(args, config)
    nm_cache = None
    if args.arm in ("A3", "A3m"):
        from .sandbox import ensure_node_modules_cache
        nm_cache = ensure_node_modules_cache()
    return arms_mod.RunOpts(
        arm=args.arm, task=task, trial=args.trial, runs_root=cfg.RUNS_DIR,
        repo_root=cfg.REPO_ROOT, config=config, client=_client(config),
        allow_placeholders=args.allow_placeholders, echo=True, npm=shutil.which("npm") or "npm",
        nm_cache=nm_cache, run_set=getattr(args, "set", None))


def cmd_run(args) -> int:
    config = cfg.load_config()
    task = cfg.load_task(args.task)
    cfg.require_final_for([task], args.final)
    opts = _prepare_opts(args, config, task)
    try:
        rec = arms_mod.run_arm(opts)
    except VersionDriftError as exc:
        print(f"\n!! STOPPING: {exc}")
        return 3
    except results_mod.WriteOnceError as exc:
        print(f"\n!! STOPPING: {exc}")
        return 4
    except arms_mod.RefuseToRun as exc:
        print(f"\n!! {exc}")
        return 5
    print(f"\nstatus={rec['status']} passed={rec['passed']} "
          f"calls={rec['model_calls']} tools={rec['tool_actions']}")
    print(f"run: {results_mod.trial_dir(cfg.RUNS_DIR, args.arm, task['id'], args.trial)}")
    return 0


# --------------------------------------------------------------------------- #
# batch
# --------------------------------------------------------------------------- #
def _plan_cells(arms, tasks, trials):
    """Stage 10: interleave by task and trial (task -> trial -> arm) so that a pause leaves
    balanced data — a prefix of the schedule holds whole (task, trial) blocks across arms."""
    for task in tasks:
        for tr in trials:
            for arm in arms:
                yield arm, task, tr


def _handle_resume(run_dir: Path, resume: bool) -> bool:
    """Return True if the cell should be skipped (already complete)."""
    trial_json = run_dir / "trial.json"
    if trial_json.exists():
        return True
    if run_dir.exists() and any(run_dir.iterdir()):
        if not resume:
            raise results_mod.WriteOnceError(
                f"half-written run exists and --resume was not given: {run_dir}")
        stamp = _dt.datetime.now(_dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        moved = run_dir.with_name(f"{run_dir.name}.incomplete-{stamp}")
        run_dir.rename(moved)
        print(f"  [resume] renamed half-written {run_dir.name} -> {moved.name}")
    return False


def cmd_batch(args) -> int:
    config = _apply_overrides(args, cfg.load_config())
    arms = [a.strip() for a in args.arms.split(",") if a.strip()]
    bad = [a for a in arms if a not in arms_mod.ARMS]
    if bad:
        print(f"unknown arms {bad}; known {arms_mod.ARMS}")
        return 2
    if args.tasks:
        tasks = [cfg.load_task(t.strip()) for t in args.tasks.split(",") if t.strip()]
    else:
        tasks = list(cfg.iter_tasks())
    cfg.require_final_for(tasks, args.final)
    cfg.require_frozen_for(tasks)
    trials = [int(x) for x in str(args.trials).split(",") if x.strip()]

    nm_cache = None
    if any(a in ("A3", "A3m") for a in arms):
        from .sandbox import ensure_node_modules_cache
        nm_cache = ensure_node_modules_cache()

    cells = list(_plan_cells(arms, tasks, trials))
    print(f"batch: {len(cells)} cells | arms={arms} | cooldown={args.cooldown}s | "
          f"resume={args.resume} | allow_placeholders={args.allow_placeholders} | "
          f"max_minutes={args.max_minutes}")
    done = 0
    first = True
    started = time.monotonic()
    for arm, task, trial in cells:
        # Graceful pause: start nothing new while STOP exists or the time budget is spent.
        if STOP_FILE.exists():
            return _pause(args, config, "stop_file", f"{STOP_FILE} present")
        if args.max_minutes is not None and (time.monotonic() - started) / 60.0 >= args.max_minutes:
            return _pause(args, config, "max_minutes",
                          f"elapsed >= {args.max_minutes} min")
        run_dir = results_mod.trial_dir(cfg.RUNS_DIR, arm, task["id"], trial)
        try:
            if _handle_resume(run_dir, args.resume):
                print(f"[skip] {arm} {task['id']} trial {trial} (complete)")
                continue
        except results_mod.WriteOnceError as exc:
            print(f"\n!! STOPPING: {exc}")
            return 4
        if not first and args.cooldown > 0:
            print(f"  cooldown {args.cooldown}s ...")
            time.sleep(args.cooldown)
        first = False
        opts = arms_mod.RunOpts(arm=arm, task=task, trial=trial, runs_root=cfg.RUNS_DIR,
                                repo_root=cfg.REPO_ROOT, config=config, client=_client(config),
                                allow_placeholders=args.allow_placeholders, echo=True,
                                npm=shutil.which("npm") or "npm", nm_cache=nm_cache,
                                run_set=args.set)
        print(f"\n=== {arm} | {task['id']} | trial {trial} ===")
        try:
            rec = arms_mod.run_arm(opts)
        except VersionDriftError as exc:
            print(f"\n!! STOPPING (version drift): {exc}")
            return 3
        except results_mod.WriteOnceError as exc:
            print(f"\n!! STOPPING: {exc}")
            return 4
        except arms_mod.RefuseToRun as exc:
            print(f"\n!! {exc}")
            continue
        except Exception as exc:
            print(f"  run crashed: {type(exc).__name__}: {exc}")
            continue
        done += 1
        print(f"  -> {rec['status']} calls={rec['model_calls']} tools={rec['tool_actions']}")
    if args.unload:
        ok, msg = unload_model(config.model, config.ollama_base_url)
        print(f"unload {config.model}: {ok} {msg}")
    print(f"\nbatch done: {done} runs")
    return 0


# --------------------------------------------------------------------------- #
# unload
# --------------------------------------------------------------------------- #
def cmd_unload(args) -> int:
    config = cfg.load_config()
    model = args.model or config.model
    ok, msg = unload_model(model, config.ollama_base_url)
    print(f"ollama stop {model}: {'OK' if ok else 'FAILED'} ({msg})")
    return 0 if ok else 1


# --------------------------------------------------------------------------- #
# capabilities
# --------------------------------------------------------------------------- #
def cmd_capabilities(args) -> int:
    config = cfg.load_config()
    client = _client(config)
    models = ["qwen2.5-coder:7b", "qwen3:8b", "llama3.1:8b", "deepseek-coder:6.7b"]
    lines = [f"# Ollama capabilities probe -- {_dt.date.today().isoformat()}", ""]
    try:
        version = client.version()
    except Exception as exc:
        print(f"Ollama unreachable: {exc}")
        return 1
    lines += [f"- ollama /api/version: {version}",
              f"- pinned version: {config.ollama_version_pin}",
              f"- using model: {config.model}", ""]

    # (a) structured outputs: does `format` accept a JSON schema?
    schema = {
        "type": "object", "additionalProperties": False,
        "required": ["ok"],
        "properties": {"ok": {"type": "boolean"}, "n": {"type": "integer"}},
    }
    lines.append("## (a) `format` accepts a JSON schema?")
    try:
        resp = client.chat([{"role": "user", "content": "Return {\"ok\": true, \"n\": 3} as JSON."}],
                           model=config.model, options={"num_ctx": 4096, "num_predict": 64},
                           fmt=schema)
        parsed = None
        try:
            parsed = json.loads(resp.content)
        except Exception:
            parsed = None
        ok = isinstance(parsed, dict) and "ok" in parsed
        lines += [f"- supported: **{ok}**",
                  f"- raw content: `{resp.content[:200]!r}`",
                  f"- done_reason: {resp.done_reason}", ""]
    except Exception as exc:
        lines += [f"- supported: **False** (error: {type(exc).__name__}: {exc})", ""]
    lines.append("(informational; native tool calling is NOT used by this build)")

    # (b) `ollama show` capabilities
    lines.append("")
    lines.append("## (b) `ollama show` capabilities per model (informational)")
    exe = shutil.which("ollama")
    for m in models:
        if not exe:
            lines.append(f"- {m}: ollama CLI not found")
            continue
        try:
            r = subprocess.run([exe, "show", m], capture_output=True, text=True, timeout=60)
            cap = [ln.strip() for ln in r.stdout.splitlines()
                   if ln.strip() and not ln.startswith("  ")]
            lines.append(f"- {m}: {r.stdout.strip().splitlines()[:12]}")
        except Exception as exc:
            lines.append(f"- {m}: failed ({type(exc).__name__}: {exc})")

    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    out = LOGS_DIR / f"ollama-capabilities-{_dt.date.today().isoformat()}.md"
    out.write_text("\n".join(lines) + "\n")
    print(f"wrote {out}")
    print("\n".join(lines))
    return 0


def cmd_version(args) -> int:
    config = cfg.load_config()
    print(f"daedalus-agent {__import__('daedalus_agent').__version__}")
    print(f"model: {config.model}  pin: {config.ollama_version_pin}")
    try:
        print(f"ollama server: {_client(config).version()}")
    except Exception as exc:
        print(f"ollama server: unreachable ({exc})")
    return 0


# --------------------------------------------------------------------------- #
def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="daedalus_agent")
    sub = ap.add_subparsers(dest="cmd", required=True)

    r = sub.add_parser("run")
    r.add_argument("--arm", required=True, choices=arms_mod.ARMS)
    r.add_argument("--task", required=True)
    r.add_argument("--trial", type=int, default=1)
    r.add_argument("--allow-placeholders", action="store_true")
    r.add_argument("--final", action="store_true")
    r.add_argument("--set", dest="set", help="override the run's set label, e.g. smoke")
    r.add_argument("--repair-mode", choices=["file_rewrite", "line_patch"], default=None,
                   help="override config.repair_mode for this run")
    r.set_defaults(fn=cmd_run)

    b = sub.add_parser("batch")
    b.add_argument("--arms", required=True)
    b.add_argument("--tasks", help="comma-separated task ids; default all dev+test tasks")
    b.add_argument("--trials", default="1")
    b.add_argument("--allow-placeholders", action="store_true")
    b.add_argument("--final", action="store_true")
    b.add_argument("--resume", action="store_true")
    b.add_argument("--cooldown", type=int, default=None)
    b.add_argument("--max-minutes", type=float, default=None,
                   help="finish the current run, then pause (exit 0)")
    b.add_argument("--unload", action="store_true", default=True)
    b.add_argument("--set", dest="set", help="override the run's set label, e.g. smoke")
    b.add_argument("--repair-mode", choices=["file_rewrite", "line_patch"], default=None,
                   help="override config.repair_mode for these runs")
    b.set_defaults(fn=cmd_batch)

    u = sub.add_parser("unload")
    u.add_argument("--model")
    u.set_defaults(fn=cmd_unload)

    sub.add_parser("capabilities").set_defaults(fn=cmd_capabilities)
    sub.add_parser("version").set_defaults(fn=cmd_version)
    return ap


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    if getattr(args, "cooldown", None) is None and hasattr(args, "cooldown"):
        args.cooldown = int(cfg.load_config().batch.cooldown_seconds)
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
