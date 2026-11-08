"""Write-once result writer.

Every result file is written through here. If the target exists the write is
REFUSED (WriteOnceError) and logged as a `guard_refusal` trace event. Nothing the
harness writes is ever silently overwritten. Set DAEDALUS_FORCE=1 to bypass during
development only -- it is never set by the batch driver.
"""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path

from . import trace as trace_mod


class WriteOnceError(FileExistsError):
    pass


def _force() -> bool:
    return os.environ.get("DAEDALUS_FORCE", "").strip() == "1"


def _refuse(path: Path, tracer=None) -> None:
    msg = f"WRITE-ONCE GUARD: refusing to overwrite existing path: {path}"
    if tracer is not None:
        tracer.event("guard_refusal", agent="controller", tool="results",
                     reason_code="write_once", detail=str(path))
    raise WriteOnceError(msg)


def write_text_once(path: Path | str, data: str, *, tracer=None) -> Path:
    path = Path(path)
    if path.exists() and not _force():
        _refuse(path, tracer)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(data)
    return path


def write_json_once(path: Path | str, obj, *, indent: int = 2, tracer=None) -> Path:
    return write_text_once(path, json.dumps(obj, indent=indent), tracer=tracer)


def write_bytes_once(path: Path | str, data: bytes, *, tracer=None) -> Path:
    path = Path(path)
    if path.exists() and not _force():
        _refuse(path, tracer)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def copytree_once(src: Path | str, dst: Path | str, *, tracer=None) -> Path:
    dst = Path(dst)
    if dst.exists() and not _force():
        _refuse(dst, tracer)
    shutil.copytree(str(src), str(dst))
    return dst


# --------------------------------------------------------------------------- #
# run / trial paths
# --------------------------------------------------------------------------- #
def trial_dir(runs_root: Path | str, arm: str, task_id: str, trial: int) -> Path:
    return Path(runs_root) / arm / task_id / f"trial-{int(trial)}"


def run_id_for(arm: str, task_id: str, trial: int) -> str:
    return f"{arm}-{task_id}-t{trial}"


# --------------------------------------------------------------------------- #
# trial.json (superset of the baseline keys)
# --------------------------------------------------------------------------- #
def build_trial_json(*, arm: str, task_id: str, trial: int, model: str, slug: str,
                     prompt_sha256: str, ollama_version: str, attempts: list[dict],
                     passed: bool, outcome: str, status: str, failure_stage: str | None,
                     flagged: bool, mechanics_only: bool, timed_out: bool,
                     truncated_any: bool, context_near_limit_any: bool,
                     tokens_in: int, tokens_out: int, wall_seconds: float,
                     gate: dict | None = None, extra: dict | None = None) -> dict:
    record = {
        # baseline-compatible keys first
        "model": model,
        "slug": slug,
        "profile": "react",
        "thinking": "default",
        "timed_out": timed_out,
        "context_near_limit_any": context_near_limit_any,
        "prompt_id": task_id,
        "prompt_type": "react",
        "prompt_sha256": prompt_sha256,
        "trial": trial,
        "seed": trial,
        "attempts_used": len(attempts),
        "passed": passed,
        "outcome": outcome,
        "flagged": flagged,
        "truncated_any": truncated_any,
        "attempts": attempts,
        "finished_at": trace_mod.now_iso(),
        "experiment": "daedalus-agent",
        # superset
        "arm": arm,
        "task_id": task_id,
        "status": status,
        "failure_stage": failure_stage,
        "flags": {"mechanics_only": mechanics_only},
        "ollama_version": ollama_version,
        "tokens": {"in": tokens_in, "out": tokens_out},
        "wall_seconds": round(wall_seconds, 3),
        "gate": gate or {},
    }
    if extra:
        record.update(extra)
    return record
