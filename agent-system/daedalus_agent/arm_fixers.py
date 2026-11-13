"""Stage 17 — arm A5: A1 plus the deterministic fixer pipeline.

A5 is A1's own single-shot loop (`arms._single_shot`) called with A1's exact system prompt and one
added hook: after the frozen extractor and **before** the build, the extracted files pass through
`daedalus_agent.fixers.run_pipeline`. The repair round re-extracts and re-fixes, exactly as A1's
repair round re-extracts.

Nothing about the model's task changes — same prompt bytes, same router, same playbooks, same caps,
same check, same smoke. That is the point of the arm: the model's burden stays at A1's level and the
mechanical failures are repaired in code.

Kept in its own module so that no existing arm config, and nothing in `runner/`, is touched.
"""

from __future__ import annotations

from pathlib import Path

from . import checks as checks_mod
from . import fixers
from . import stages as stages_mod

ARM = "A5"
HARM_KEY = "fixer_harm"


def a5_system_prompt(state) -> str:
    """Byte-identical to A1's system prompt (`arms._run_a1`)."""
    from .arms import generic_system_prompt, playbooks_block
    return generic_system_prompt() + "\n\n" + playbooks_block(state.route["playbooks"])


def _harm_check(state, project: Path, attempt: int, before: dict) -> dict | None:
    """Build the PRE-fixer version of this attempt through A1's own check.

    This is condition 5 of addendum 11: a fixer must never turn a passing build into a failing one.
    It costs one extra `check_react` and only runs when the pipeline actually changed a file.
    """
    if not before:
        return None
    scratch = Path(state.run_dir) / "fixers" / f"attempt-{attempt}" / "pre-build"
    try:
        fixers.copy_project(project, scratch)
        for rel, text in before.items():
            p = scratch / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(text)
        oc = checks_mod.check_react(scratch, state.opts.npm)
        return {"ok": bool(oc.ok), "stage": oc.stage}
    except Exception as exc:                                   # pragma: no cover - environment
        state.tracer.event("note", agent="controller", message="fixer_harm_check_failed",
                           error=f"{type(exc).__name__}: {exc}")
        return None


def make_hook(state):
    """The fixer hook handed to A1's loop: (project, content, extraction, attempt, done_reason)."""
    tracer = state.tracer
    run_dir = Path(state.run_dir)

    def hook(project: Path, content: str, extraction, attempt: int, done_reason: str | None):
        project = Path(project)
        before_snapshot = fixers.collect_sources(project) if getattr(extraction, "ok", False) else {}
        extraction, info = fixers.run_pipeline(project, content, extraction, run_dir=run_dir,
                                               attempt=attempt, done_reason=done_reason)
        for ev in info["events"]:
            tracer.event("fixer", agent="controller", context_id="ctx-main", stage="code",
                         attempt=attempt, fixer=ev.get("fixer"), file=ev.get("file"),
                         summary=ev.get("summary"), kind=ev.get("kind"),
                         before_sha256=ev.get("before_sha256"), after_sha256=ev.get("after_sha256"))
        for det in info["detections"]:
            tracer.event("fixer_detect", agent="controller", context_id="ctx-main", stage="code",
                         attempt=attempt, **det)
        # condition 5: build the pre-fixer version through A1's own check
        pre = None
        if info.get("changed") and before_snapshot:
            pre = _harm_check(state, project, attempt, before_snapshot)
            info["pre_check"] = pre
            if pre and pre["ok"]:
                tracer.event("fixer_harm_watch", agent="controller", context_id="ctx-main",
                             stage="code", attempt=attempt,
                             message="pre-fixer version passed this check; watching the post-fixer one")
        return extraction, info

    return hook


def run_a5(state) -> stages_mod.LoopResult:
    """A1's loop, with the fixer pipeline between extraction and build."""
    from .arms import _single_shot
    res = _single_shot(state, system_prompt=a5_system_prompt(state), fixers=make_hook(state))
    attempts = getattr(res, "attempts", None) or []
    harmed = [a["attempt"] for a in attempts
              if (a.get("fixers") or {}).get("pre_check", {}) and
              (a["fixers"]["pre_check"] or {}).get("ok") and not a.get("check_ok")]
    fired: dict[str, int] = {}
    for a in attempts:
        for name, n in ((a.get("fixers") or {}).get("fired") or {}).items():
            fired[name] = fired.get(name, 0) + int(n)
    setattr(res, "fixer_info", {
        "version": fixers.VERSION,
        "fires": fired,
        "changed_attempts": [a["attempt"] for a in attempts if (a.get("fixers") or {}).get("changed")],
        "detections": [d for a in attempts for d in ((a.get("fixers") or {}).get("detections") or [])],
        HARM_KEY: harmed,
    })
    return res


def summarize_fixers(result) -> str:
    info = getattr(result, "fixer_info", None) or {}
    if not info:
        return "no fixer info"
    return (f"fires={info.get('fires')} changed_attempts={info.get('changed_attempts')} "
            f"{HARM_KEY}={info.get(HARM_KEY)} detections={len(info.get('detections') or [])}")
