"""Stage 8: controller-driven feedback repair for A3 / A3m.

The model no longer drives a tool loop. The controller owns the control flow:

  1. generate the site in ONE shot -- the exact A2 path (same system prompt, same
     user prompt, the baseline output format with `// filepath:` labels and fenced
     blocks, the frozen extractor);
  2. run check() and smoke_v2() ITSELF (they are controller functions now, not model
     tools) and turn the failures into a plain-words problem report;
  3. send the report plus the current content of the files involved and ask for the
     corrected files in the same output format;
  4. apply each returned file through the SAME guards as write_file;
  5. snapshot after every passing check and roll back to the best snapshot when a
     round makes things worse.

The final artifact is the best snapshot ranked by (build ok, gate ok, smoke fraction).

A3 and A3m are identical here except for context sharing:
  * A3  -- ONE conversation: system, user request, the model's own previous output,
           then each repair message.
  * A3m -- the repair runs in a FRESH context each round (debug.md + plan JSON +
           problem report + the files involved); a `handoff` event records sizes and
           hashes. No messages are shared with the generation context.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

from . import checks as checks_mod
from . import config as cfg
from . import context as context_mod
from .checks import extract_text
from .stages import LoopResult

# The format the model must answer in on a repair turn.
REPAIR_INSTRUCTION = (
    "Fix only these problems. Return the complete corrected file(s) in the SAME format as "
    "before: for each file, one line `// filepath: src/<name>` followed by a fenced code "
    "block containing the WHOLE file. Return nothing else.")

_ERR_PATH_RE = re.compile(r"(src/[A-Za-z0-9_./-]+\.(?:jsx|js|css|json))")


def a2_system_prompt(plan, playbooks, palette_css: str) -> str:
    """The exact A2 coder system prompt (same message construction as _run_a2)."""
    return "\n\n".join([
        cfg.stage_prompt_text("generic").strip(),
        f"Site plan (JSON):\n{json.dumps(plan, indent=2) if plan else '(planner returned no plan)'}",
        f"Palette CSS variables: {palette_css}" if palette_css else "",
        context_mod.playbooks_block(playbooks),
    ])


# --------------------------------------------------------------------------- #
# extract (frozen extractor) -> apply (write_file guards)
# --------------------------------------------------------------------------- #
def extract_and_apply(content: str, sandbox, toolbox, tracer, *, stage: str,
                      context_id: str, label: str) -> list[dict]:
    """Extract fenced blocks with the frozen extractor, then apply each through the
    write_file guards. Returns one dict per file (accepted / refused and why)."""
    scratch = sandbox.project_dir.parent / ".extract" / label
    if scratch.exists():
        shutil.rmtree(scratch)
    res = extract_text(content or "", scratch, "react")

    files: dict[str, str] = {}
    for rel in res.files_written:
        p = scratch / rel
        if p.exists():
            files[rel] = p.read_text()  # last write wins, as the extractor notes

    applied: list[dict] = []
    for rel, body in files.items():
        oc = toolbox.apply_file(rel, body)
        tracer.event("apply_result", agent="tool", context_id=context_id, stage=stage,
                     path=rel, accepted=oc.ok, reason_code=oc.reason_code,
                     bytes=len(body.encode("utf-8")))
        if not oc.ok:
            tracer.event("guard_refusal", agent="tool", context_id=context_id, stage=stage,
                         tool="apply_file", reason_code=oc.reason_code,
                         detail=oc.detail or oc.summary)
        applied.append({"path": rel, "accepted": oc.ok, "reason": oc.reason_code,
                        "bytes": len(body.encode("utf-8"))})

    tracer.event("note", agent="controller", context_id=context_id, stage=stage,
                 message="extraction", extract_ok=res.ok, blocks=res.blocks_total,
                 extracted=len(files), applied=sum(1 for a in applied if a["accepted"]),
                 error=res.error)
    shutil.rmtree(scratch, ignore_errors=True)   # scratch only; the run keeps calls/ + project/
    return applied


# --------------------------------------------------------------------------- #
# files involved + repair message
# --------------------------------------------------------------------------- #
def involved_files(oc, smoke, project: Path, *, max_files: int = 3,
                   max_lines: int = 400) -> list[tuple[str, str]]:
    """The current content of the files involved, at most `max_files` and `max_lines`.

    For a check problem: the files named in the errors (filled from src/App.jsx,
    src/index.css, src/data.js). For a smoke problem: src/App.jsx and src/index.css.
    """
    project = Path(project)
    cands: list[str] = []
    if oc is not None and not oc.ok:
        for e in (oc.errors or []):
            for m in _ERR_PATH_RE.findall(e):
                if m not in cands:
                    cands.append(m)
        fill = ["src/App.jsx", "src/index.css", "src/data.js"]
    else:
        fill = ["src/App.jsx", "src/index.css"]
    for d in fill:
        if d not in cands:
            cands.append(d)

    out: list[tuple[str, str]] = []
    lines_left = max_lines
    for rel in cands:
        if len(out) >= max_files or lines_left <= 0:
            break
        p = project / rel
        if not p.exists():
            continue
        lines = p.read_text(errors="replace").splitlines()
        take = lines[:lines_left]
        lines_left -= len(take)
        text = "\n".join(take)
        if len(take) < len(lines):
            text += "\n... (truncated)"
        out.append((rel, text))
    return out


def build_repair_message(report: str, files: list[tuple[str, str]],
                         rollback_note: str = "") -> str:
    parts = [REPAIR_INSTRUCTION]
    if rollback_note:
        parts.append(rollback_note)
    parts.append(report)
    for rel, text in files:
        parts.append(f"CURRENT FILE {rel}:\n{text}")
    return "\n\n".join(parts)


# --------------------------------------------------------------------------- #
# best-snapshot ranking
# --------------------------------------------------------------------------- #
def _rank(cand: dict):
    return (1 if cand.get("build_ok") else 0, 1 if cand.get("gate_ok") else 0,
            cand.get("frac") if cand.get("frac") is not None else -1.0)


def _worse_than(cand: dict, best: dict | None) -> bool:
    if best is None:
        return False
    return _rank(cand) < _rank(best)


# --------------------------------------------------------------------------- #
# the loop
# --------------------------------------------------------------------------- #
def run_oneshot_repair(state, *, plan, playbooks, palette_css: str, toolbox,
                       share_context: bool) -> LoopResult:
    runner, tracer, budgets = state.runner, state.tracer, state.budgets
    cfgd = state.opts.config
    sandbox = toolbox.sandbox
    project = sandbox.project_dir
    site_type = state.route["site_type"]
    task = state.opts.task
    max_rounds = int(cfgd.budgets.max_repair_rounds)
    # Generation gets a large output budget (whole site, the A2 path). A repair call
    # reserves less output so the accumulated conversation still fits num_ctx.
    gen_num_predict = int(cfgd.num_predict.single_shot)
    repair_num_predict = int(cfgd.num_predict.repair)

    gen_ctx = "ctx-main" if share_context else "ctx-code"
    repair_ctx = gen_ctx if share_context else "ctx-debug"
    repair_agent = "repairer" if share_context else "debugger"
    repair_stage = "repair" if share_context else "debug"

    if not share_context:
        tracer.event("handoff", agent="controller", context_id=gen_ctx,
                     from_context="ctx-plan", to_context=gen_ctx, passed="plan_json",
                     plan_sha256=cfg.sha256_text(json.dumps(plan, sort_keys=True)))

    cm = context_mod.ContextManager(num_ctx=int(cfgd.options.num_ctx), num_predict=gen_num_predict,
                                    reserve=int(cfgd.context.reserve_tokens), tracer=tracer,
                                    context_id=gen_ctx, stage="code", agent="coder")
    cm.set_sticky("a2_system", a2_system_prompt(plan, playbooks, palette_css))
    cm.add("user", task["prompt"], tag="task")
    tracer.event("playbook_inject", agent="controller", context_id=gen_ctx, names=playbooks,
                 token_estimate=0)

    # -- generation (one shot), the exact A2 path ---------------------------------- #
    tracer.event("stage_start", agent="coder", context_id=gen_ctx, stage="code")
    built = cm.build()
    if built.overflow:
        tracer.event("stage_end", agent="coder", context_id=gen_ctx, stage="code",
                     status="FAIL", reason="context_overflow")
        return LoopResult(False, "FAIL", "context_overflow", False, 0, 0, 0, 0)
    resp = runner.call(built.messages, stage="code", agent="coder", context_id=gen_ctx,
                       num_predict=gen_num_predict, call_label="code-generation",
                       est_tokens=built.est_total)
    if resp is None:
        tracer.event("stage_end", agent="coder", context_id=gen_ctx, stage="code",
                     status="BUDGET_EXHAUSTED")
        return LoopResult(False, "BUDGET_EXHAUSTED", None, False, 0, 0, 0, 0)
    content = resp.content or ""
    cm.add("assistant", content, tag="turn")
    gen_applied = extract_and_apply(content, sandbox, toolbox, tracer, stage="code",
                                    context_id=gen_ctx, label="generation")
    tracer.event("stage_end", agent="coder", context_id=gen_ctx, stage="code",
                 status="ok" if any(a["accepted"] for a in gen_applied) else "no_files",
                 files=len(gen_applied))

    attempts = [{"attempt": 0, "check_ok": False, "stage": "generation",
                 "done_reason": resp.done_reason, "eval_count": resp.eval_count,
                 "prompt_eval_count": resp.prompt_eval_count,
                 "wall_seconds": round(resp.wall_seconds, 3), "extraction_ok": True,
                 "files": [a["path"] for a in gen_applied if a["accepted"]],
                 "ollama_version": state.version}]

    best: dict | None = None
    status = "FAIL"
    failure_stage = None
    rounds = 0
    rollbacks = 0
    last_report = ""
    rollback_note = ""
    smoke_ok: bool | None = None
    smoke_score: int | None = None
    smoke_applicable: int | None = None
    smoke_not_found: int | None = None

    for rnd in range(0, max_rounds + 1):
        if budgets.exhausted():
            status = "BUDGET_EXHAUSTED"
            break
        oc = checks_mod.check_project(project, template_dir=toolbox.template_dir, npm=toolbox.npm)
        toolbox.last_check = oc
        toolbox.last_check_ok = oc.ok
        tracer.event("check_result", agent="controller", context_id=repair_ctx, stage=repair_stage,
                     build_ok=oc.build_ok, gate_ok=oc.gate_ok, forbidden_ok=oc.forbidden_ok,
                     runtime_ok=oc.runtime_ok, n_errors=oc.n_errors, first_errors=oc.errors[:3],
                     duration_ms=oc.duration_ms, stage_failed=oc.stage, round=rnd)

        smoke = None
        if oc.ok:
            smoke = checks_mod.run_smoke(sandbox.dist_dir, site_type=site_type, check_ids=None,
                                         timeout_ms=int(cfgd.smoke.timeout_ms))
            smoke_score = int(smoke["score"])
            smoke_applicable = int(smoke["applicable"])
            smoke_not_found = int(smoke["not_found"])
            smoke_ok = smoke_applicable > 0 and smoke_score == smoke_applicable
            frac = (smoke_score / smoke_applicable) if smoke_applicable else 1.0
            tracer.event("smoke_result", agent="controller", context_id=repair_ctx,
                         stage=repair_stage, score=smoke_score, applicable=smoke_applicable,
                         not_found=smoke["not_found"], results=smoke["checks"], round=rnd)
            snap = sandbox.snapshot()
            tracer.event("snapshot", agent="controller", context_id=repair_ctx,
                         stage=repair_stage, snapshot_id=snap["id"], tree_hash=snap["tree_hash"],
                         round=rnd)
            problems = checks_mod.smoke_problem_report(smoke)
            cand = {"id": snap["id"], "build_ok": True, "gate_ok": True, "frac": frac,
                    "problems": problems,
                    "smoke": {"score": smoke_score, "applicable": smoke_applicable,
                              "not_found": smoke["not_found"]}}
        else:
            problems = checks_mod.check_problem_report(oc)
            cand = {"id": None, "build_ok": oc.build_ok, "gate_ok": False, "frac": None,
                    "problems": problems}

        attempts.append({"attempt": rnd + 1, "check_ok": oc.ok, "stage": oc.stage,
                         "done_reason": None, "eval_count": None, "prompt_eval_count": None,
                         "wall_seconds": None, "extraction_ok": None,
                         "files": [f for f, _ in involved_files(oc, smoke, project)],
                         "ollama_version": state.version})

        worse = _worse_than(cand, best)
        # Only a state with a snapshot can be the "best" (rollback target + final artifact).
        if cand.get("id") and (best is None or _rank(cand) > _rank(best)):
            best = cand
        if worse and best is not None and best.get("id"):
            sandbox.rollback(best["id"])
            toolbox.dirty = True
            rollbacks += 1
            tracer.event("rollback", agent="controller", context_id=repair_ctx, stage=repair_stage,
                         from_snapshot="(current)", to_snapshot=best["id"],
                         error_signature=cfg.sha256_text(problems)[:16], round=rnd,
                         reason="round made things worse; restored the best snapshot")
            rollback_note = ("Your last change made things worse than before, so the files were "
                             "rolled back to the last good state. The problems there are below. "
                             "Make a different fix this time.")

        # success: check passed AND smoke fully passed
        if oc.ok and smoke_ok:
            status = "PASS"
            break

        last_report = best["problems"] if (worse and best) else problems
        if rnd == max_rounds:
            status = "FAIL"
            if oc.ok:
                failure_stage = "smoke"
            else:
                failure_stage = {"template_default": "gate"}.get(oc.stage, oc.stage)
            break

        rounds += 1
        files = involved_files(oc, smoke, project)
        problems_list = [ln for ln in last_report.splitlines() if ln.startswith("- ")]
        tracer.event("repair_round_start", agent=repair_agent, context_id=repair_ctx,
                     stage=repair_stage, round=rounds, problems=problems_list[:8],
                     files=[f for f, _ in files])
        tracer.event("problem_report", agent="controller", context_id=repair_ctx,
                     stage=repair_stage, round=rounds, text=last_report,
                     files=[f for f, _ in files])
        message = build_repair_message(last_report, files, rollback_note)
        rollback_note = ""

        if share_context:
            cm.num_predict = repair_num_predict   # less output reserved for a repair
            cm.add("user", message, tag="turn")
            messages = cm.build()
            if messages.overflow:
                status = "FAIL"
                failure_stage = "context_overflow"
                break
            call_messages, est = messages.messages, messages.est_total
        else:
            cmd = context_mod.ContextManager(num_ctx=int(cfgd.options.num_ctx),
                                             num_predict=repair_num_predict,
                                             reserve=int(cfgd.context.reserve_tokens),
                                             tracer=tracer, context_id="ctx-debug",
                                             stage="debug", agent="debugger")
            cmd.set_sticky("stage_prompt", cfg.stage_prompt_text("debug").strip())
            cmd.set_sticky("plan", f"SITE PLAN (JSON)\n{json.dumps(plan, indent=2)}")
            cmd.add("user", message, tag="task")
            tracer.event("handoff", agent="controller", context_id="ctx-debug",
                         from_context=gen_ctx, to_context="ctx-debug",
                         passed="plan+problem_report+files", round=rounds,
                         files_sha256={f: cfg.sha256_file(project / f) for f, _ in files},
                         report_sha256=cfg.sha256_text(last_report), report_chars=len(last_report))
            built2 = cmd.build()
            if built2.overflow:
                status = "FAIL"
                failure_stage = "context_overflow"
                break
            call_messages, est = built2.messages, built2.est_total

        resp2 = runner.call(call_messages, stage=repair_stage, agent=repair_agent,
                            context_id=repair_ctx, num_predict=repair_num_predict,
                            call_label=f"repair-round-{rounds}", est_tokens=est)
        if resp2 is None:
            status = "BUDGET_EXHAUSTED"
            break
        rcontent = resp2.content or ""
        if share_context:
            cm.add("assistant", rcontent, tag="turn")
        applied = extract_and_apply(rcontent, sandbox, toolbox, tracer, stage=repair_stage,
                                    context_id=repair_ctx, label=f"repair-round-{rounds}")
        accepted = sum(1 for a in applied if a["accepted"])
        tracer.event("repair_round_end", agent=repair_agent, context_id=repair_ctx,
                     stage=repair_stage, round=rounds, files=len(applied), accepted=accepted,
                     refused=len(applied) - accepted,
                     result=("applied" if accepted else "no_files"))

    # final artifact = the best snapshot
    if best is not None and best.get("id"):
        sandbox.rollback(best["id"])
    # report the smoke numbers of the FINAL artifact (the best snapshot)
    if best is not None and best.get("smoke"):
        smoke_score = int(best["smoke"]["score"])
        smoke_applicable = int(best["smoke"]["applicable"])
        smoke_not_found = int(best["smoke"]["not_found"])
        smoke_ok = smoke_applicable > 0 and smoke_score == smoke_applicable
    tracer.event("stage_end", agent=repair_agent, context_id=repair_ctx, stage=repair_stage,
                 status=status, rounds=rounds)

    res = LoopResult(passed=(status == "PASS"), status=status, failure_stage=failure_stage,
                     finished=(status == "PASS"), turns=1 + rounds, repair_rounds=rounds,
                     rollbacks=rollbacks, invalid_streak=0,
                     last_errors=[last_report] if last_report else [],
                     smoke_ok=smoke_ok, smoke_score=smoke_score,
                     smoke_applicable=smoke_applicable, smoke_not_found=smoke_not_found)
    setattr(res, "attempts", attempts)
    return res
