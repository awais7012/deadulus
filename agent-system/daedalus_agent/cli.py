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
    if getattr(args, "unload", True) and _backend(args) != "openrouter":
        ok, msg = unload_model(config.model, config.ollama_base_url)
        print(f"unload {config.model}: {ok} {msg}")
    return 0


def _backend(args) -> str:
    return (getattr(args, "backend", None) or "ollama").lower()


def _client(config, args=None, ledger=None):
    """The local Ollama client, or the Stage 12 hosted (OpenRouter) client."""
    if _backend(args) == "openrouter":
        from .hosted_client import DEFAULT_CONDITION, DEFAULT_MAX_TOKENS, HostedClient
        return HostedClient(
            config.model,
            timeout=float(config.request.timeout_seconds),
            transport_retries=int(config.request.transport_retries),
            max_tokens=int(getattr(args, "max_tokens", None) or DEFAULT_MAX_TOKENS),
            ledger=ledger,
            condition=getattr(args, "condition", None) or DEFAULT_CONDITION,
        )
    return OllamaClient(config.ollama_base_url,
                        timeout=float(config.request.timeout_seconds),
                        transport_retries=int(config.request.transport_retries))


def _hosted_runs_root(config, args):
    """Where the hosted condition writes: a SIBLING of runs/, so nothing pools the two."""
    explicit = getattr(args, "runs_root", None)
    if explicit:
        return Path(explicit).resolve()
    slug = str(config.model).split("/")[-1].replace(":", "-")
    return cfg.AGENT_DIR / "runs-hosted" / slug


def _condition_name(args, config) -> str | None:
    """The condition label. Derived from the MODEL unless given, so a second model can never be
    labelled with the first one's condition (Stage 13: the default used to be a fixed string)."""
    if _backend(args) != "openrouter":
        return None
    explicit = getattr(args, "condition", None)
    if explicit:
        return explicit
    return "hosted-" + str(config.model).replace("/", "-")


# --------------------------------------------------------------------------- #
# run
# --------------------------------------------------------------------------- #
def _apply_overrides(args, config):
    """Stage 9c/12: a run can override config switches from the command line."""
    if getattr(args, "repair_mode", None):
        config["repair_mode"] = args.repair_mode
    model = getattr(args, "model", None) or (config.model if _backend(args) != "openrouter"
                                             else None)
    if model and model != config.model:
        config["model"] = model
        config["model_slug"] = str(model).replace("/", "-").replace(":", "-")
    return config


def _exploratory_root() -> Path:
    """The isolated runs root for the exploratory condition (never pooled with the primary runs)."""
    return cfg.RUNS_DIR / "EXPLORATORY"


def _resolve_runs_root(args, config, *, exploratory: bool) -> Path:
    """Primary runs go to RUNS_DIR; exploratory runs to a sibling EXPLORATORY/ directory.

    An explicit --runs-root is honoured, and the exploratory condition stays isolated *under* it
    (e.g. runs/PANEL-V2 for the primary panel, runs/PANEL-V2/EXPLORATORY for the exploratory arm).
    """
    explicit = getattr(args, "runs_root", None)
    if explicit:
        root = Path(explicit).resolve()
        return root / "EXPLORATORY" if exploratory else root
    if _backend(args) == "openrouter":
        return _hosted_runs_root(config, args)
    return _exploratory_root() if exploratory else cfg.RUNS_DIR


def _prepare_opts(args, config, task, *, client=None, runs_root=None, ledger=None):
    config = _apply_overrides(args, config)
    exploratory = bool(getattr(args, "exploratory", False))
    if exploratory:
        # the exploratory path runs the exploratory condition and nothing else
        if args.arm not in arms_mod.D2_EXPLORATORY_ARMS:
            raise arms_mod.RefuseToRun(
                f"--exploratory runs {arms_mod.D2_EXPLORATORY_ARMS} only, not {args.arm!r}")
    else:
        arms_mod.primary_arms_only([args.arm])
    nm_cache = None
    if args.arm in ("A3", "A3m"):
        from .sandbox import ensure_node_modules_cache
        nm_cache = ensure_node_modules_cache()
    if runs_root is None:
        # An explicit --runs-root is honoured for local runs too: the checker-validation pilot writes
        # to runs/PILOT/ so its runs can never pool with the experiment's (addendum 12, §2c).
        runs_root = _resolve_runs_root(args, config, exploratory=exploratory)
    if client is None:
        client = _client(config, args, ledger)
    return arms_mod.RunOpts(
        arm=args.arm, task=task, trial=args.trial, runs_root=runs_root,
        repo_root=cfg.REPO_ROOT, config=config, client=client,
        allow_placeholders=args.allow_placeholders, echo=True, npm=shutil.which("npm") or "npm",
        nm_cache=nm_cache, run_set=getattr(args, "set", None),
        backend=_backend(args),
        condition=_condition_name(args, config) or ("exploratory" if exploratory else None),
        exploratory=exploratory)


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
    explicit = getattr(args, "runs_root", None)
    root = Path(explicit).resolve() if explicit else cfg.RUNS_DIR
    print(f"run: {results_mod.trial_dir(root, args.arm, task['id'], args.trial)}")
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
    exploratory = bool(getattr(args, "exploratory", False))
    if exploratory:
        bad = [a for a in arms if a not in arms_mod.D2_EXPLORATORY_ARMS]
        if bad:
            print(f"--exploratory runs {arms_mod.D2_EXPLORATORY_ARMS} only; got {bad}")
            return 2
    else:
        try:
            arms_mod.primary_arms_only(arms)      # refuses D2_KB_WEB on the primary path
        except arms_mod.RefuseToRun as exc:
            print(f"!! {exc}")
            return 2

    nm_cache = None
    if any(a in ("A3", "A3m") for a in arms):
        from .sandbox import ensure_node_modules_cache
        nm_cache = ensure_node_modules_cache()

    cells = list(_plan_cells(arms, tasks, trials))
    hosted = _backend(args) == "openrouter"
    runs_root = _resolve_runs_root(args, config, exploratory=exploratory)
    condition = _condition_name(args, config)
    ledger = None
    if hosted:
        from .hosted_client import CostLedger, HostedBudgetExhausted
        ledger = CostLedger(cap_usd=getattr(args, "max_usd", None))
    client = _client(config, args, ledger)
    print(f"batch: {len(cells)} cells | arms={arms} | exploratory={exploratory} | "
          f"runs_root={runs_root} | cooldown={args.cooldown}s | "
          f"resume={args.resume} | allow_placeholders={args.allow_placeholders} | "
          f"max_minutes={args.max_minutes}"
          + (f" | backend=openrouter model={config.model} condition={condition} "
             f"max_usd={ledger.cap_usd} runs_root={runs_root}" if hosted else ""))
    done = 0
    first = True
    started = time.monotonic()
    for arm, task, trial in cells:
        # Graceful pause: start nothing new while STOP exists or a budget is spent.
        if STOP_FILE.exists():
            return _pause(args, config, "stop_file", f"{STOP_FILE} present")
        if args.max_minutes is not None and (time.monotonic() - started) / 60.0 >= args.max_minutes:
            return _pause(args, config, "max_minutes",
                          f"elapsed >= {args.max_minutes} min")
        if ledger is not None and ledger.exhausted():
            return _pause(args, config, "max_usd",
                          f"spent ${ledger.spent_usd:.6f} of ${ledger.cap_usd}")
        run_dir = results_mod.trial_dir(runs_root, arm, task["id"], trial)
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
        opts = arms_mod.RunOpts(arm=arm, task=task, trial=trial, runs_root=runs_root,
                                exploratory=exploratory,
                                repo_root=cfg.REPO_ROOT, config=config, client=client,
                                allow_placeholders=args.allow_placeholders, echo=True,
                                npm=shutil.which("npm") or "npm", nm_cache=nm_cache,
                                run_set=args.set, backend=_backend(args), condition=condition)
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
            if hosted and type(exc).__name__ in ("HostedBudgetExhausted", "HostedAccessDenied"):
                reason = ("max_usd" if type(exc).__name__ == "HostedBudgetExhausted"
                          else "hosted_access_denied")
                # A key/credit rejection is not a per-run failure: every further cell would fail
                # the same way, so stop gracefully instead of burning the schedule.
                return _pause(args, config, reason, str(exc)[:600])
            print(f"  run crashed: {type(exc).__name__}: {exc}")
            continue
        done += 1
        print(f"  -> {rec['status']} calls={rec['model_calls']} tools={rec['tool_actions']}")
    if hosted:
        print(f"\nhosted spend: ${ledger.spent_usd:.6f} of ${ledger.cap_usd} over "
              f"{ledger.calls} calls ({ledger.calls_without_cost} without a reported cost)")
    if args.unload and not hosted:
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
def _add_hosted_args(p) -> None:
    """Stage 12: the hosted-condition switches (no effect on the local path)."""
    p.add_argument("--backend", choices=["ollama", "openrouter"], default="ollama",
                   help="model backend; openrouter = the labelled hosted condition")
    p.add_argument("--model", default=None,
                   help="override the model id (e.g. deepseek/deepseek-v4.1-flash)")
    p.add_argument("--max-usd", type=float, default=None,
                   help="hard cost cap for a hosted batch: stop gracefully before exceeding it")
    p.add_argument("--runs-root", default=None,
                   help="where to write results (hosted default: agent-system/runs-hosted/<model>)")
    p.add_argument("--condition", default=None,
                   help="condition label recorded in every trace/trial.json (hosted only)")


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="daedalus_agent")
    sub = ap.add_subparsers(dest="cmd", required=True)

    r = sub.add_parser("run")
    r.add_argument("--arm", required=True, choices=arms_mod.ARMS)
    r.add_argument("--task", required=True)
    r.add_argument("--trial", type=int, default=1)
    r.add_argument("--max-tokens", type=int, default=None,
                   help="hosted only: max_tokens per request (addendum 17 fixes it at 16384)")
    r.add_argument("--allow-placeholders", action="store_true")
    r.add_argument("--final", action="store_true")
    r.add_argument("--set", dest="set", help="override the run's set label, e.g. smoke")
    r.add_argument("--exploratory", action="store_true",
                   help="run the isolated exploratory condition (D2_KB_WEB) into runs/EXPLORATORY/")
    r.add_argument("--repair-mode", choices=["file_rewrite", "line_patch"], default=None,
                   help="override config.repair_mode for this run")
    _add_hosted_args(r)
    r.set_defaults(fn=cmd_run)

    b = sub.add_parser("batch")
    b.add_argument("--arms", required=True)
    b.add_argument("--tasks", help="comma-separated task ids; default all dev+test tasks")
    b.add_argument("--trials", default="1")
    b.add_argument("--max-tokens", type=int, default=None,
                   help="hosted only: max_tokens per request (addendum 17 fixes it at 16384)")
    b.add_argument("--allow-placeholders", action="store_true")
    b.add_argument("--final", action="store_true")
    b.add_argument("--resume", action="store_true")
    b.add_argument("--cooldown", type=int, default=None)
    b.add_argument("--max-minutes", type=float, default=None,
                   help="finish the current run, then pause (exit 0)")
    b.add_argument("--unload", action="store_true", default=True)
    b.add_argument("--set", dest="set", help="override the run's set label, e.g. smoke")
    b.add_argument("--exploratory", action="store_true",
                   help="run the isolated exploratory condition (D2_KB_WEB) into runs/EXPLORATORY/")
    b.add_argument("--repair-mode", choices=["file_rewrite", "line_patch"], default=None,
                   help="override config.repair_mode for these runs")
    _add_hosted_args(b)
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
