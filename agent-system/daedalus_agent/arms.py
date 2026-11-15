"""The arms: A1, A2 (single_shot, baseline output format) and A3, A3m (tool_loop).

A1/A2 keep the baseline harness path (the frozen extractor + runner/check.py npm
build + TEMPLATE_DEFAULT gate + 404 rule, and the verbatim-error repair loop, max 3
attempts) so they are comparable with the baseline arms. A3/A3m use the text action
protocol and the 8 tools. This is a known confound (documented in README/DESIGN).
"""

from __future__ import annotations

import json
import shutil
import time
from dataclasses import dataclass, field, replace
from pathlib import Path

from . import checks as checks_mod
from . import config as cfg
from . import context as context_mod
from . import protocol
from . import repair
from . import results as results_mod
from . import router as router_mod
from . import stages as stages_mod
from .checks import extract_text
from . import d2_template_env
from .ollama_client import VersionDriftError
from .sandbox import Sandbox, ensure_node_modules_cache
from .stages import Budgets, ModelRunner
from .tools import Toolbox
from .trace import Tracer, read_events

ARMS = ["A1", "A2", "A3", "A3m", "B", "D", "K1", "K2", "T", "T0", "A5",
        "D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE", "D2_KB_WEB"]
# K1 uses the same single-shot baseline path as A1 (measurement-only smoke).
# The four D2 arms share A1's path (one call, no fixers) and are measured the same way, so they are
# listed here too: `_finalize` only runs the smoke measurement for arms in this list.
BASELINE_ARMS = ["A1", "A2", "B", "D", "K1", "K2", "T", "T0", "A5",
                 "D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE", "D2_KB_WEB"]

# Stage 18 (amendment 14): the panel's primary conditions and the isolated exploratory one.
D2_PRIMARY_ARMS = ["D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE"]
D2_EXPLORATORY_ARMS = ["D2_KB_WEB"]
D2_ALL_ARMS = D2_PRIMARY_ARMS + D2_EXPLORATORY_ARMS
# The primary confirmatory comparison: A1 plus the three D2 primary arms.
PANEL_PRIMARY_ARMS = ["A1"] + D2_PRIMARY_ARMS
ECOMMERCE_ONLY_ARMS = ["D"]               # D carries the e-commerce sys-domain prompt; B is generic
# Stage 10: B is the plain no-system-prompt baseline and runs on every site type (that is what
# makes the pre-registered 15 B runs); only D is e-commerce only.
REPAIR_PREFIX = ("I ran your code and got this error. Please fix it and return the complete "
                 "updated file(s) in the same format.")
MAX_ATTEMPTS = 3


class RefuseToRun(RuntimeError):
    pass


def is_exploratory(arm: str) -> bool:
    """True for an arm that may only run through the isolated exploratory path."""
    return arm in D2_EXPLORATORY_ARMS


def primary_arms_only(arms) -> list[str]:
    """Refuse any arm list that would put an exploratory condition into the primary comparison.

    The four primary arms select through the primary path; `D2_KB_WEB` needs `--exploratory`, which
    writes to a separate runs root. This is the guard the freeze relies on (amendment 14 §3, and the
    exploratory isolation required by the freeze task §4).
    """
    bad = [a for a in arms if is_exploratory(a)]
    if bad:
        raise RefuseToRun(
            f"{bad} is an exploratory condition and cannot run through the primary path; "
            f"pass --exploratory (separate runs root, reported separately)")
    return list(arms)


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def generic_system_prompt() -> str:
    return cfg.stage_prompt_text("generic").strip()


_PROTOCOL_MARKER = "[protocol block generated from tools_enabled]"


def _sub_protocol(text: str, enabled) -> str:
    return text.replace(_PROTOCOL_MARKER, protocol.protocol_text(enabled))


def code_stage_prompt(enabled=None) -> str:
    return _sub_protocol(cfg.stage_prompt_text("code"), enabled)


def debug_stage_prompt(enabled=None) -> str:
    return _sub_protocol(cfg.stage_prompt_text("debug"), enabled)


playbooks_block = context_mod.playbooks_block


@dataclass
class RunOpts:
    arm: str
    task: dict
    trial: int
    runs_root: Path
    repo_root: Path
    config: dict
    client: object
    allow_placeholders: bool = False
    echo: bool = True
    npm: str = "npm"
    nm_cache: Path | None = None
    run_set: str | None = None
    # Stage 12: "ollama" (default, version-pinned) or "openrouter" (hosted condition).
    backend: str = "ollama"
    condition: str | None = None
    # Stage 18: set only by the isolated exploratory path (--exploratory, separate runs root).
    exploratory: bool = False


@dataclass
class RunState:
    opts: RunOpts
    run_dir: Path
    tracer: Tracer
    route: dict
    version: str | None
    mechanics_only: bool
    runner: ModelRunner | None = None
    budgets: Budgets | None = None
    oneshot: bool = False
    system_prompt_id: str | None = None
    system_prompt_sha256: str | None = None


# --------------------------------------------------------------------------- #
# entry point
# --------------------------------------------------------------------------- #
def run_arm(opts: RunOpts) -> dict:
    if opts.arm not in ARMS:
        raise ValueError(f"unknown arm {opts.arm!r}")
    # Exploratory conditions are refused before any path is computed or created, so a refused cell
    # leaves nothing behind on disk.
    if is_exploratory(opts.arm) and not bool(getattr(opts, "exploratory", False)):
        raise RefuseToRun(
            f"{opts.arm} is an exploratory condition; run it through the exploratory path only "
            f"(--exploratory, separate runs root)")
    task = opts.task
    cfg.require_frozen_for([task])
    trial = int(opts.trial)
    run_dir = results_mod.trial_dir(opts.runs_root, opts.arm, task["id"], trial)
    run_id = results_mod.run_id_for(opts.arm, task["id"], trial)

    if run_dir.exists() and any(run_dir.iterdir()):
        raise results_mod.WriteOnceError(
            f"run directory already exists and is not empty: {run_dir}")
    run_dir.mkdir(parents=True, exist_ok=True)
    tracer = Tracer(run_dir, run_id, opts.arm, task["id"], trial, echo=opts.echo)
    # Stage 12: the hosted client emits provider events into this run's trace.
    if hasattr(opts.client, "tracer"):
        opts.client.tracer = tracer

    route = router_mod.route(task["prompt"])
    has_ph, ph_names = router_mod.selected_has_placeholder(route["playbooks"])
    mechanics_only = bool(has_ph and opts.allow_placeholders)

    if has_ph and not opts.allow_placeholders:
        tracer.event("run_start", agent="controller", model=opts.config.model, arm=opts.arm,
                     options=opts.config.options, seed=trial, mechanics_only=False,
                     refused=True, reason="placeholder_playbooks",
                     placeholder_playbooks=ph_names)
        tracer.event("run_end", agent="controller", status="REFUSED_PLACEHOLDER",
                     reason="placeholder playbooks selected and --allow-placeholders not set")
        _write_summary(run_dir, tracer, opts, None, None, "REFUSED_PLACEHOLDER",
                       "REFUSED_PLACEHOLDER")
        tracer.close()
        raise RefuseToRun(
            f"run refused: selected placeholder playbooks {ph_names} and --allow-placeholders "
            f"was not set")

    # Stage 12: the Ollama version pin applies to the local path only. On the hosted path the
    # provider/model string is logged per call instead (and a change raises a warning event).
    if getattr(opts, "backend", "ollama") != "ollama":
        version = None
    else:
        version = _version_or_raise(opts.client, opts.config.ollama_version_pin)
    _emit_run_start(tracer, opts, route, version, mechanics_only)

    budgets = Budgets(opts.config, tracer=tracer)
    runner = ModelRunner(opts.client, tracer, opts.config, run_dir, model=opts.config.model,
                         seed=trial, budgets=budgets, echo=opts.echo)
    runner.version = version
    state = RunState(opts=opts, run_dir=run_dir, tracer=tracer, route=route, version=version,
                     mechanics_only=mechanics_only, runner=runner, budgets=budgets)

    try:
        if opts.arm == "A1":
            result = _run_a1(state)
        elif opts.arm == "K1":
            result = _run_k1(state)
        elif opts.arm == "K2":
            result = _run_k2(state)
        elif opts.arm == "A5":
            # Stage 17: A1 + the deterministic fixer pipeline (no extra model call).
            from . import arm_fixers
            result = arm_fixers.run_a5(state)
        elif opts.arm in ("T", "T0"):
            # Stage 16: the fixed-template rung (kit + usage sheet; T also gets one example).
            from . import arm_kit
            result = arm_kit.run_kit_arm(state, with_example=(opts.arm == "T"))
        elif opts.arm == "A2":
            result = _run_a2(state)
        elif opts.arm == "B":
            result = _run_b(state)
        elif opts.arm == "D":
            result = _run_d(state)
        elif opts.arm == "A3":
            result = _run_a3(state)
        elif opts.arm in D2_ALL_ARMS:
            result = _run_d2(state)
        else:
            result = _run_a3m(state)
    except VersionDriftError:
        raise
    finally:
        pass

    record = _finalize(state, result)
    tracer.close()
    return record


def _version_or_raise(client, pin: str) -> str:
    v = client.version()
    if v != pin:
        raise VersionDriftError(
            f"Ollama version drift: server reports {v!r} but the run is pinned to {pin!r}. "
            f"STOPPING.")
    return v


def _emit_run_start(tracer, opts, route, version, mechanics_only):
    from . import config as cfgmod
    hosted = getattr(opts, "backend", "ollama") != "ollama"
    extra = ({"backend": opts.backend, "condition": opts.condition,
              "hosted_model": opts.config.model} if hosted else {})
    tracer.event("run_start", agent="controller", model=opts.config.model,
                 options=opts.config.options, seed=opts.trial,
                 ollama_version=version if not hosted else None,
                 ollama_version_pin=None if hosted else opts.config.ollama_version_pin,
                 mechanics_only=mechanics_only,
                 config_hashes=cfgmod.manifest_hashes(),
                 task_sha256=cfgmod.sha256_text(opts.task["prompt"]),
                 playbook_hashes={p: cfgmod.sha256_file(cfgmod.playbook_path(p))
                                  for p in route["playbooks"]},
                 **extra)
    tracer.event("router_decision", agent="router", playbooks=route["playbooks"],
                 site_type=route["site_type"], matched=route["matched_keywords"],
                 scores=route["scores"])


# --------------------------------------------------------------------------- #
# A1 / A2 -- baseline harness path (no tools)
# --------------------------------------------------------------------------- #
def _write_coder_message(state, *, brief=None, plan=None, palette_css=None) -> str:
    task = state.opts.task
    parts = [task["prompt"]]
    return "\n\n".join(parts)


def baseline_messages(task_prompt: str, system_prompt: str | None) -> list[dict]:
    """The baseline harness message list: an optional SystemMessage then one HumanMessage.

    Mirrors runner/run.py + runner/run_sysdomain.py exactly: arm B sends
    [Human(prompt)], arm D sends [System(sys-domain), Human(prompt)].
    """
    msgs: list[dict] = []
    if system_prompt:
        msgs.append({"role": "system", "content": system_prompt})
    msgs.append({"role": "user", "content": task_prompt})
    return msgs


def _single_shot(state: RunState, *, system_prompt: str | None, fixers=None) -> stages_mod.LoopResult:
    """The baseline harness path: one HumanMessage (+ optional SystemMessage first),
    the frozen extractor, and the verbatim-error repair loop (max 3 attempts).

    `system_prompt=None` means NO system message at all (arm B, and the baseline's
    `baseline-extra` condition).

    `fixers` (Stage 17, arm A5 only) is an optional hook called with
    `(project, content, extraction, attempt, done_reason)` between the frozen extractor and the
    build. It returns `(extraction, info)`. Default None: A1/A2/B/D/K1/K2/T/T0 are untouched.
    """
    opts, tracer, runner = state.opts, state.tracer, state.runner
    task = opts.task
    project = state.run_dir / "project"
    project.mkdir(parents=True, exist_ok=True)
    # D2_TEMPLATE_LITE / D2_KB_TEMPLATE_LITE get the library-bearing environment their usage sheet
    # describes (addendum 12 §3); every other arm gets the pristine template, byte-for-byte as before.
    template_env = None
    if d2_template_env.is_template_arm(opts.arm):
        template_env = d2_template_env.prepare(project, arm=opts.arm)
        tracer.event("note", agent="controller", context_id="ctx-main", stage="code",
                     message="template_env", overlay_digest=template_env["overlay_digest"],
                     overlay_files=len(template_env["overlay_files"]))
    else:
        checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)

    messages = baseline_messages(task["prompt"], system_prompt)
    attempts = []
    tamper_all: list[str] = []
    extra_all: list[str] = []
    passed = False
    last_errors: list[str] = []
    status = "FAIL"
    failure_stage = None
    # A1/A2 mirror the baseline sys-domain/B harness, whose react profile used
    # num_predict=8192 (Stage 6 compatibility fix; see STAGE6-RESULTS.md).
    num_predict = int(opts.config.num_predict.single_shot)

    for k in range(1, MAX_ATTEMPTS + 1):
        resp = runner.call(messages, stage="code", agent="coder", context_id="ctx-main",
                           num_predict=num_predict, est_tokens=sum(len(m["content"]) // 4
                                                                   for m in messages),
                           call_label=f"code-attempt-{k}")
        if resp is None:
            status = "BUDGET_EXHAUSTED"
            break
        content = resp.content or ""
        messages.append({"role": "assistant", "content": content})

        extraction = extract_text(content, project, "react")
        if template_env is not None:
            # library/protected files are restored byte-for-byte and every attempt is counted
            discipline = d2_template_env.restore(project, extraction.files_written)
            tamper_all.extend(discipline["tamper"])
            extra_all.extend(discipline["extra_writes"])
            if discipline["tamper"] or discipline["extra_writes"]:
                tracer.event("note", agent="controller", context_id="ctx-main", stage="code",
                             message="template_discipline", attempt=k, **discipline)
        fixer_info = None
        if fixers is not None:
            extraction, fixer_info = fixers(project, content, extraction, k, resp.done_reason)
        if not extraction.ok:
            chk = checks_mod.CheckResult(ok=False, stage="extract",
                                         log_text=extraction.log_text(),
                                         error_text=extraction.error)
        else:
            if template_env is not None:
                # the gate compares against this arm's own (library-bearing) starter page
                chk = checks_mod.check_react(project, opts.npm,
                                             template_dir=d2_template_env.OVERLAY_DIR)
            else:
                # unchanged call shape for every other arm
                chk = checks_mod.check_react(project, opts.npm)
        tracer.event("check_result", agent="controller", context_id="ctx-main", stage="code",
                     build_ok=chk.ok and chk.stage in ("ok", "runtime"),
                     gate_ok=chk.stage != "template_default", n_errors=0 if chk.ok else 1,
                     first_errors=[chk.error_text] if chk.error_text else [],
                     attempt=k, stage_failed=chk.stage, duration_ms=0)
        attempts.append({
            "attempt": k, "check_ok": chk.ok, "stage": chk.stage,
            "done_reason": resp.done_reason, "eval_count": resp.eval_count,
            "prompt_eval_count": resp.prompt_eval_count,
            "wall_seconds": round(resp.wall_seconds, 3),
            "extraction_ok": extraction.ok, "files": extraction.files_written,
            "ollama_version": state.version,
        })
        if fixer_info is not None:
            attempts[-1]["fixers"] = fixer_info
        if chk.ok:
            passed = True
            status = "PASS"
            break
        last_errors = [chk.error_text or "(no output)"]
        failure_stage = {"template_default": "gate"}.get(chk.stage, chk.stage)
        if k < MAX_ATTEMPTS:
            messages.append({"role": "user",
                             "content": f"{REPAIR_PREFIX}\n\n{chk.error_text or '(no output)'}"})

    res = stages_mod.LoopResult(passed=passed, status=status, failure_stage=failure_stage,
                                finished=passed, turns=len(attempts), repair_rounds=max(0, len(attempts) - 1),
                                rollbacks=0, invalid_streak=0, last_errors=last_errors)
    setattr(res, "attempts", attempts)
    setattr(res, "project", project)
    if template_env is not None:
        setattr(res, "template_discipline", {
            "tamper": sorted(set(tamper_all)), "extra_writes": sorted(set(extra_all)),
            "tamper_count": len(set(tamper_all)), "extra_count": len(set(extra_all)),
            "overlay_digest": template_env["overlay_digest"]})
    return res


def _plan_stage(state: RunState, *, brief_ctx: str = "ctx-main", plan_ctx: str = "ctx-main"):
    """Run the (optional) brief and then the planner.

    Stage 7: the brief stage is OFF by default (`use_brief=false`); the planner
    receives the RAW user request. The planner uses Ollama `format` when
    `plan_use_format` is true, and logs which path was used.
    """
    runner = state.runner
    raw = state.opts.task["prompt"]
    brief = ""
    if bool(state.opts.config.get("use_brief")):
        brief = stages_mod.run_brief(runner, brief_prompt=cfg.stage_prompt_text("brief"),
                                     task_text=raw, context_id=brief_ctx)
    user_text = brief if brief else raw
    plan, info = stages_mod.run_plan(
        runner, plan_prompt=cfg.stage_prompt_text("plan"), user_text=user_text,
        schema=cfg.load_json(cfg.SCHEMAS_DIR / "plan.schema.json"),
        allowed_playbooks=cfg.PLAYBOOK_NAMES, allowed_palettes=cfg.PALETTE_NAMES,
        context_id=plan_ctx, use_format=bool(state.opts.config.get("plan_use_format", True)))
    return brief, plan, info


def _run_a1(state: RunState) -> stages_mod.LoopResult:
    system = generic_system_prompt() + "\n\n" + playbooks_block(state.route["playbooks"])
    return _single_shot(state, system_prompt=system)


def _run_d2(state: RunState) -> stages_mod.LoopResult:
    """A D2 arm: A1's system prompt plus this arm's intervention, then A1's exact path.

    The intervention is assembled by `d2_prompt`, which is the only place knowledge text is produced
    and which enforces the arm policies: `component_usage` is excluded from both knowledge arms, and
    `dev_tuned` entries are excluded from every primary arm (only the exploratory `D2_KB_WEB` allows
    them). No extra model call is made and no fixer runs, so the arm differs from A1 in the prompt
    only.
    """
    from . import d2_prompt
    task = state.opts.task
    # A1's prompt, composed exactly as `_run_a1` composes it. The composition is repeated rather than
    # extracted because `_run_a1`'s source is guarded byte-for-byte by
    # tests/test_stage17.py::test_a1_and_every_other_arm_prompt_is_unchanged — extracting it would
    # change that source and weaken a frozen historical guard.
    base = generic_system_prompt() + "\n\n" + playbooks_block(state.route["playbooks"])
    assembled = d2_prompt.assemble(state.opts.arm, task["id"], state.route["site_type"], base)
    # Recorded as a `note` (an existing trace event type): the schema's event enum is part of the hashed
    # configuration, so adding a new type would have changed the config hash of every later run and put
    # the D2 runs under a different hash from A1's completed runs.
    state.tracer.event(
        "note", agent="controller", stage="start", message="d2_exposure",
        exploratory=is_exploratory(state.opts.arm),
        kb_ids=assembled.kb_ids, kb_tokens=assembled.kb_tokens, kb_method=assembled.kb_method,
        kb_limit=d2_prompt.KB_LIMIT, kb_budget_tokens=d2_prompt.KB_BUDGET_TOKENS,
        components_shown=assembled.components_shown, component_names=assembled.components,
        sheet_bytes=assembled.sheet_bytes, dev_tuned_allowed=assembled.dev_tuned_allowed,
        knowledge_policy=(d2_prompt.knowledge_policy(state.opts.arm)
                          if d2_prompt.uses_knowledge(state.opts.arm) else None))
    return _single_shot(state, system_prompt=assembled.system_prompt)


# --------------------------------------------------------------------------- #
# K1 -- A1 + the Stage 11 knowledge pack (Stage 11, tuning iteration 1)
# --------------------------------------------------------------------------- #
def _rulebook_block(base: Path, files) -> str:
    chunks = ["KNOWLEDGE PACK — follow every rule below"]
    for name in files:
        p = base / name
        body = p.read_text().strip() if p.exists() else ""
        if body:
            chunks.append(f"### {name[:-3]}\n{body}")
    return "\n\n".join(chunks)


def k1_rulebook_block() -> str:
    """The knowledge pack: the six rule files in config/playbooks_k1/, one block.

    Read only by arm K1, so A1/B/D/A2 prompts are unchanged. The rule text was authored by
    Claude (Sonnet 5.5) from evaluation_agent/error-catalog.md + a2-diagnosis.md and is used
    verbatim (see addendum 5).
    """
    return _rulebook_block(cfg.PLAYBOOKS_K1_DIR, cfg.K1_RULE_FILES)


def _run_k1(state: RunState) -> stages_mod.LoopResult:
    """K1 = A1 (same router, playbooks and generic prompt) + the always-on knowledge pack."""
    pack = k1_rulebook_block()
    state.tracer.event("playbook_inject", agent="controller", context_id="ctx-main",
                       names=[f"K1:{n[:-3]}" for n in cfg.K1_RULE_FILES],
                       token_estimate=context_mod.estimate_tokens(pack))
    system = "\n\n".join([generic_system_prompt(),
                          playbooks_block(state.route["playbooks"]),
                          pack])
    return _single_shot(state, system_prompt=system)


def k2_rulebook_block() -> str:
    """The Stage 15 knowledge pack (K2): five rule files, read only by arm K2."""
    return _rulebook_block(cfg.PLAYBOOKS_K2_DIR, cfg.K2_RULE_FILES)


def _run_k2(state: RunState) -> stages_mod.LoopResult:
    """K2 = A1 (same router, playbooks and generic prompt) + the always-on K2 pack."""
    pack = k2_rulebook_block()
    state.tracer.event("playbook_inject", agent="controller", context_id="ctx-main",
                       names=[f"K2:{n[:-3]}" for n in cfg.K2_RULE_FILES],
                       token_estimate=context_mod.estimate_tokens(pack))
    system = "\n\n".join([generic_system_prompt(),
                          playbooks_block(state.route["playbooks"]),
                          pack])
    return _single_shot(state, system_prompt=system)


def _run_a2(state: RunState) -> stages_mod.LoopResult:
    tracer = state.tracer
    brief, plan, info = _plan_stage(state)
    playbooks = (plan or {}).get("playbooks") or state.route["playbooks"]
    palette = (plan or {}).get("palette")
    try:
        palette_css = cfg.palette_css(palette) if palette in cfg.PALETTE_NAMES else ""
    except KeyError:
        palette_css = ""
    tracer.event("playbook_inject", agent="controller", context_id="ctx-main",
                 names=playbooks, token_estimate=0)
    system = "\n\n".join([
        generic_system_prompt(),
        f"Site plan (JSON):\n{json.dumps(plan, indent=2) if plan else '(planner returned no plan)'}",
        f"Palette CSS variables: {palette_css}" if palette_css else "",
        playbooks_block(playbooks),
    ])
    return _single_shot(state, system_prompt=system)


# --------------------------------------------------------------------------- #
# B / D -- thin wrappers over the baseline harness path (e-commerce only)
# --------------------------------------------------------------------------- #
def _baseline_arm(state: RunState, system_prompt: str | None, *,
                  system_prompt_id: str | None) -> stages_mod.LoopResult:
    """Arms B and D: exactly the baseline harness (single shot, frozen extractor,
    verbatim-error repair loop, num_predict 8192). D is e-commerce only; B runs on any site type."""
    if state.opts.arm in ECOMMERCE_ONLY_ARMS and state.route["site_type"] != "ecommerce":
        raise RefuseToRun(
            f"arm {state.opts.arm} is e-commerce only; task {state.opts.task['id']!r} routes to "
            f"site_type={state.route['site_type']!r}")
    state.system_prompt_id = system_prompt_id
    state.system_prompt_sha256 = (cfg.sha256_text(system_prompt) if system_prompt else None)
    state.tracer.event("note", agent="controller",
                       message=f"baseline arm {state.opts.arm}",
                       system_prompt=system_prompt_id or "none",
                       system_prompt_sha256=state.system_prompt_sha256)
    return _single_shot(state, system_prompt=system_prompt)


def _run_b(state: RunState) -> stages_mod.LoopResult:
    """B = no system prompt (the baseline `baseline-extra` condition)."""
    return _baseline_arm(state, None, system_prompt_id=None)


def _run_d(state: RunState) -> stages_mod.LoopResult:
    """D = the sys-domain system prompt exactly as stored in config/system_prompts.json."""
    return _baseline_arm(state, cfg.sys_domain_text(), system_prompt_id="sys-domain")


# --------------------------------------------------------------------------- #
# A3 -- tool loop, one shared context
# --------------------------------------------------------------------------- #
def _make_toolbox(state: RunState, *, agent: str, context_id: str, stage: str,
                  palette_css: str = "") -> Toolbox:
    return Toolbox(_sandbox_of(state), state.tracer, state.opts.config,
                   site_type=state.route["site_type"], palette_css=palette_css,
                   template_dir=checks_mod.DEFAULT_TEMPLATE, npm=state.opts.npm,
                   context_id=context_id, agent=agent, stage=stage,
                   allow_placeholder_playbooks=state.opts.allow_placeholders)


def _sandbox_of(state: RunState) -> Sandbox:
    if not hasattr(state, "_sandbox"):
        sb = Sandbox(state.run_dir / "project", checks_mod.DEFAULT_TEMPLATE,
                     npm=state.opts.npm, run_install=True,
                     node_modules_cache=state.opts.nm_cache)
        sb.create()
        state._sandbox = sb
    return state._sandbox


def _run_a3(state: RunState) -> stages_mod.LoopResult:
    if str(state.opts.config.get("generation_mode", "oneshot")) == "tool_loop":
        return _run_a3_tool_loop(state)
    return _run_a3_oneshot(state, share_context=True)


def _run_a3m(state: RunState) -> stages_mod.LoopResult:
    if str(state.opts.config.get("generation_mode", "oneshot")) == "tool_loop":
        return _run_a3m_tool_loop(state)
    return _run_a3_oneshot(state, share_context=False)


def _run_a3_oneshot(state: RunState, *, share_context: bool) -> stages_mod.LoopResult:
    """Stage 8: planner -> ONE-shot generation (the A2 path) -> controller repair loop."""
    brief, plan, info = _plan_stage(
        state,
        brief_ctx=("ctx-main" if share_context else "ctx-brief"),
        plan_ctx=("ctx-main" if share_context else "ctx-plan"))
    playbooks = (plan or {}).get("playbooks") or state.route["playbooks"]
    palette = (plan or {}).get("palette", "calm-indigo")
    try:
        palette_css = cfg.palette_css(palette)
    except KeyError:
        palette_css = ""
    ctx_id = "ctx-main" if share_context else "ctx-code"
    toolbox = _make_toolbox(state, agent="coder", context_id=ctx_id, stage="code",
                            palette_css=palette_css)
    state.toolbox = toolbox
    state.oneshot = True
    result = repair.run_oneshot_repair(state, plan=plan, playbooks=playbooks,
                                       palette_css=palette_css, toolbox=toolbox,
                                       share_context=share_context)
    setattr(result, "project", state.run_dir / "project")
    return result


def _run_a3_tool_loop(state: RunState) -> stages_mod.LoopResult:
    runner, tracer, budgets = state.runner, state.tracer, state.budgets
    enabled = state.opts.config.get("tools_enabled")

    brief, plan, info = _plan_stage(state)
    playbooks = (plan or {}).get("playbooks") or state.route["playbooks"]
    palette = (plan or {}).get("palette", "calm-indigo")
    try:
        palette_css = cfg.palette_css(palette)
    except KeyError:
        palette_css = ""
    tracer.event("playbook_inject", agent="controller", context_id="ctx-main",
                 names=playbooks, token_estimate=0)

    cm = context_mod.ContextManager(num_ctx=int(state.opts.config.options.num_ctx),
                                    num_predict=int(state.opts.config.num_predict.code),
                                    reserve=int(state.opts.config.context.reserve_tokens),
                                    chars_per_token=int(state.opts.config.context.chars_per_token),
                                    tracer=tracer, context_id="ctx-main", stage="code",
                                    agent="coder")
    cm.set_sticky("stage_prompt", code_stage_prompt(enabled))
    cm.set_sticky("brief", f"BRIEF\n{brief}" if brief else "")
    cm.set_sticky("plan", f"SITE PLAN (JSON)\n{json.dumps(plan, indent=2)}" if plan else "")
    cm.set_sticky("palette", f"PALETTE (use only these variables)\n:root {{ {palette_css} }}"
                  if palette_css else "")
    cm.set_sticky("playbooks", playbooks_block(playbooks))
    cm.set_sticky("file_list", _file_list_text(state))
    cm.add("user", state.opts.task["prompt"], tag="task")

    toolbox = _make_toolbox(state, agent="coder", context_id="ctx-main", stage="code",
                            palette_css=palette_css)
    res = stages_mod.run_tool_loop(runner=runner, tracer=tracer, toolbox=toolbox, cm=cm,
                                   agent="coder", context_id="ctx-main", stage_name="code",
                                   num_predict=int(state.opts.config.num_predict.code),
                                   budgets=budgets,
                                   repair_message=cfg.stage_prompt_text("repair").strip())
    state.toolbox = toolbox
    return res


def _run_a3m_tool_loop(state: RunState) -> stages_mod.LoopResult:
    runner, tracer, budgets = state.runner, state.tracer, state.budgets
    task_text = state.opts.task["prompt"]

    # ctx-brief (optional) and ctx-plan
    brief, plan, info = _plan_stage(state, brief_ctx="ctx-brief", plan_ctx="ctx-plan")
    playbooks = (plan or {}).get("playbooks") or state.route["playbooks"]
    palette = (plan or {}).get("palette", "calm-indigo")
    try:
        palette_css = cfg.palette_css(palette)
    except KeyError:
        palette_css = ""
    tracer.event("playbook_inject", agent="controller", context_id="ctx-code",
                 names=playbooks, token_estimate=0)

    toolbox = _make_toolbox(state, agent="coder", context_id="ctx-code", stage="code",
                            palette_css=palette_css)
    state.toolbox = toolbox

    # handoff plan -> code (structured: the plan JSON)
    tracer.event("handoff", agent="controller", context_id="ctx-code",
                 from_context="ctx-plan", to_context="ctx-code",
                 passed="plan_json", plan_sha256=cfg.sha256_text(json.dumps(plan, sort_keys=True)))

    enabled = state.opts.config.get("tools_enabled")
    cmc = context_mod.ContextManager(num_ctx=int(state.opts.config.options.num_ctx),
                                     num_predict=int(state.opts.config.num_predict.code),
                                     reserve=int(state.opts.config.context.reserve_tokens),
                                     tracer=tracer, context_id="ctx-code", stage="code",
                                     agent="coder")
    cmc.set_sticky("stage_prompt", code_stage_prompt(enabled))
    cmc.set_sticky("plan", f"SITE PLAN (JSON)\n{json.dumps(plan, indent=2)}" if plan else "")
    cmc.set_sticky("palette", f"PALETTE (use only these variables)\n:root {{ {palette_css} }}"
                   if palette_css else "")
    cmc.set_sticky("playbooks", playbooks_block(playbooks))
    cmc.set_sticky("file_list", _file_list_text(state))
    cmc.add("user", task_text, tag="task")
    state.contexts = {"ctx-code": cmc}

    res = stages_mod.run_tool_loop(runner=runner, tracer=tracer, toolbox=toolbox, cm=cmc,
                                   agent="coder", context_id="ctx-code", stage_name="code",
                                   num_predict=int(state.opts.config.num_predict.code),
                                   budgets=budgets,
                                   repair_message=cfg.stage_prompt_text("repair").strip(),
                                   max_repair_rounds=0)

    # repair cycles: hand off to a SEPARATE debug context.
    rounds = 0
    while not res.passed and rounds < budgets.max_repair_rounds and not budgets.exhausted():
        rounds += 1
        report = _check_report_text(toolbox)
        tracer.event("handoff", agent="controller", context_id="ctx-debug",
                     from_context="ctx-code", to_context="ctx-debug",
                     passed="plan+files+check_report",
                     files_sha256=_files_hashes(state), check_report_sha256=cfg.sha256_text(report))
        cmd = context_mod.ContextManager(num_ctx=int(state.opts.config.options.num_ctx),
                                         num_predict=int(state.opts.config.num_predict.debug),
                                         reserve=int(state.opts.config.context.reserve_tokens),
                                         tracer=tracer, context_id="ctx-debug", stage="debug",
                                         agent="debugger")
        cmd.set_sticky("stage_prompt", debug_stage_prompt(enabled))
        cmd.set_sticky("check_report", report)
        cmd.add("user", _debug_user_text(state, plan, report), tag="task")
        state.contexts["ctx-debug"] = cmd
        dbg = stages_mod.run_tool_loop(runner=runner, tracer=tracer, toolbox=toolbox, cm=cmd,
                                       agent="debugger", context_id="ctx-debug", stage_name="debug",
                                       num_predict=int(state.opts.config.num_predict.debug),
                                       budgets=budgets,
                                       repair_message=cfg.stage_prompt_text("repair").strip(),
                                       max_repair_rounds=0)
        if dbg.passed:
            res = dbg
            break
        res = stage_result_combine(res, dbg)
    return res


def stage_result_combine(a: stages_mod.LoopResult, b: stages_mod.LoopResult) -> stages_mod.LoopResult:
    return stages_mod.LoopResult(
        passed=b.passed, status=b.status, failure_stage=b.failure_stage or a.failure_stage,
        finished=b.finished, turns=a.turns + b.turns, repair_rounds=a.repair_rounds + b.repair_rounds,
        rollbacks=a.rollbacks + b.rollbacks, invalid_streak=b.invalid_streak, last_errors=b.last_errors)


def _file_list_text(state: RunState) -> str:
    files = _sandbox_of(state).list_src()
    if not files:
        return ""
    lines = [f"FILES UNDER src/ (path bytes sha8)"] + \
            [f"  {f['path']} {f['bytes']} {f['sha8']}" for f in files]
    return "\n".join(lines)


def _files_hashes(state: RunState) -> dict:
    return {f["path"]: f["sha8"] for f in _sandbox_of(state).list_src()}


def _check_report_text(toolbox) -> str:
    oc = getattr(toolbox, "last_check", None)
    if oc is None:
        return "(no check has run yet)"
    return f"build_ok={oc.build_ok} gate_ok={oc.gate_ok} stage={oc.stage}\n" + oc.error_text


def _debug_user_text(state: RunState, plan, report: str) -> str:
    files = _sandbox_of(state).list_src()
    listing = "\n".join(f"{f['path']} ({f['bytes']}B, {f['sha8']})" for f in files) or "(none)"
    return ("Fix the reported problems in this React + Vite project.\n\n"
            f"SITE PLAN (JSON):\n{json.dumps(plan, indent=2) if plan else '(none)'}\n\n"
            f"FILES:\n{listing}\n\nCHECK REPORT:\n{report}\n")


# --------------------------------------------------------------------------- #
# finalisation
# --------------------------------------------------------------------------- #
def apply_template_discipline(valid, smoke_score, smoke_fraction, smoke_pass, discipline):
    """Addendum 12 §5a as a pure rule: any tamper event makes the run invalid and scores it 0.

    Kept separate from `_finalize` so the rule can be tested without a full run.
    """
    if discipline and int(discipline.get("tamper_count") or 0) > 0:
        return False, 0, 0.0, False
    return valid, smoke_score, smoke_fraction, smoke_pass


def _finalize(state: RunState, result: stages_mod.LoopResult) -> dict:
    opts, tracer, runner = state.opts, state.tracer, state.runner
    task = opts.task
    run_dir = state.run_dir

    project = getattr(result, "project", None) or (state.run_dir / "project")
    project = Path(project)

    # Budget exhaustion: the artifact is the last passing snapshot (or the last
    # state if none), and the run stays flagged BUDGET_EXHAUSTED.
    budget_exhausted = result.status == "BUDGET_EXHAUSTED"
    if budget_exhausted and not getattr(state, "oneshot", False):
        tb = getattr(state, "toolbox", None)
        if tb is not None:
            snap = tb.sandbox.last_passing_snapshot()
            if snap is not None:
                tb.sandbox.rollback(snap["id"])
                tracer.event("note", agent="controller", message="budget: restored last passing snapshot",
                             snapshot_id=snap["id"])

    # definitive final check to produce dist/ and validity
    final_oc = checks_mod.check_project(
        project,
        template_dir=getattr(state, "template_dir", None) or checks_mod.DEFAULT_TEMPLATE,
        npm=opts.npm, with_runtime=True)
    tracer.event("check_result", agent="controller", context_id="ctx-main", stage="final",
                 build_ok=final_oc.build_ok, gate_ok=final_oc.gate_ok,
                 forbidden_ok=final_oc.forbidden_ok, runtime_ok=final_oc.runtime_ok,
                 n_errors=final_oc.n_errors, first_errors=final_oc.errors[:3],
                 duration_ms=final_oc.duration_ms, stage_failed=final_oc.stage)

    # Stage 9a: MEASUREMENT-ONLY smoke for the arms that do not gate on it (B, D, A1, A2).
    # It never changes the status/valid flags; it only records the numbers.
    measure = None
    smoke_error = None
    if opts.arm in BASELINE_ARMS and (project / "dist" / "index.html").exists():
        try:
            measure = checks_mod.run_smoke(project / "dist", site_type=state.route["site_type"],
                                           check_ids=state.opts.task.get("checks"),
                                           task_id=state.opts.task["id"],
                                           timeout_ms=int(opts.config.smoke.timeout_ms))
            tracer.event("smoke_result", agent="controller", context_id="ctx-main", stage="final",
                         score=measure["score"], applicable=measure["applicable"],
                         not_found=measure["not_found"], results=measure["checks"],
                         measurement=True)
        except Exception as exc:
            # Visible on the record, not only in the trace: a smoke measurement that raised must never
            # look like "this arm was not measured" when it is read from trial.json (the Stage 15
            # import bug and the pilot's own v1.1 import bug were both invisible this way).
            smoke_error = f"{type(exc).__name__}: {exc}"
            tracer.event("note", agent="controller", context_id="ctx-main", stage="final",
                         message="smoke_measurement_failed", error=smoke_error)

    if measure is not None:
        smoke_score, smoke_applicable = measure["score"], measure["applicable"]
        smoke_not_found = measure["not_found"]
    elif getattr(result, "smoke_score", None) is not None:
        smoke_score, smoke_applicable = result.smoke_score, result.smoke_applicable
        smoke_not_found = getattr(result, "smoke_not_found", None)
    else:
        smoke_score = smoke_applicable = smoke_not_found = None
    smoke_fraction = (round(smoke_score / smoke_applicable, 4)
                      if smoke_score is not None and smoke_applicable else None)
    smoke_pass = ((smoke_score == smoke_applicable)
                  if smoke_score is not None and smoke_applicable else None)

    # `valid` is the uniform definition across arms: it builds, passes the gate and has no 404.
    valid = bool(final_oc.ok)
    # Addendum 12 §5a: a write to a protected library/template file in a template arm makes the run
    # INVALID and scores 0 - it is not dropped from the denominator, so the attempt costs the arm a cell.
    discipline = getattr(result, "template_discipline", None)
    valid, smoke_score, smoke_fraction, smoke_pass = apply_template_discipline(
        valid, smoke_score, smoke_fraction, smoke_pass, discipline)

    passed = bool(final_oc.ok)
    # Stage 8: on the oneshot path smoke_v2 gates PASS (check + smoke must both be clean).
    smoke_ok = getattr(result, "smoke_ok", None)
    if passed and smoke_ok is False:
        passed = False
    if budget_exhausted:
        status = "BUDGET_EXHAUSTED"
    elif passed:
        status = "PASS"
    else:
        status = "FAIL"
    failure_stage = result.failure_stage
    if not passed and failure_stage is None and smoke_ok is False:
        failure_stage = "smoke"
    if not passed and failure_stage is None:
        failure_stage = {"template_default": "gate", "extract": "format"}.get(final_oc.stage,
                                                                             final_oc.stage)

    # write final/src and final/dist
    final = run_dir / "final"
    if (project / "src").exists():
        dest_src = final / "src"
        if dest_src.exists():
            shutil.rmtree(dest_src)
        shutil.copytree(project / "src", dest_src)
    if (project / "dist" / "index.html").exists():
        dest_dist = final / "dist"
        if dest_dist.exists():
            shutil.rmtree(dest_dist)
        shutil.copytree(project / "dist", dest_dist)

    attempts = getattr(result, "attempts", None) or [{
        "attempt": 1, "check_ok": passed, "stage": final_oc.stage,
        "done_reason": None, "eval_count": runner.tokens_out,
        "prompt_eval_count": runner.tokens_in,
        "wall_seconds": None, "extraction_ok": None,
        "files": [p.name for p in (project / "src").glob("*")] if (project / "src").exists() else [],
        "ollama_version": state.version,
    }]

    record = results_mod.build_trial_json(
        arm=opts.arm, task_id=task["id"], trial=int(opts.trial), model=opts.config.model,
        slug=opts.config.model_slug, prompt_sha256=cfg.sha256_text(task["prompt"]),
        ollama_version=state.version, attempts=attempts, passed=passed, outcome=status,
        status=status, failure_stage=failure_stage, flagged=not passed,
        mechanics_only=state.mechanics_only, timed_out=False, truncated_any=False,
        context_near_limit_any=False, tokens_in=runner.tokens_in, tokens_out=runner.tokens_out,
        wall_seconds=state.tracer.elapsed_ms / 1000.0,
        gate={"template_default_flagged": final_oc.gate.get("template_default", None),
              "stage": final_oc.stage},
        extra={
            "site_type": state.route["site_type"],
            "playbooks": state.route["playbooks"],
            "set": opts.run_set or task.get("set"),
            "generation_mode": str(opts.config.get("generation_mode", "oneshot")),
            "repair_mode": str(opts.config.get("repair_mode", "file_rewrite")),
            "system_prompt_id": getattr(state, "system_prompt_id", None),
            "system_prompt_sha256": getattr(state, "system_prompt_sha256", None),
            # Stage 9a: a uniform comparison field + measurement-only smoke numbers.
            "valid": valid,
            "smoke_score": smoke_score,
            "smoke_applicable": smoke_applicable,
            "smoke_fraction": smoke_fraction,
            "smoke_pass": smoke_pass,
            "smoke_not_found": smoke_not_found,
            "smoke_error": smoke_error,
            "template_discipline": discipline,
            "model_calls": state.budgets.model_calls,
            "tool_actions": state.budgets.tool_actions,
            "repair_rounds": result.repair_rounds,
            "rollbacks": result.rollbacks,
            "finished": result.finished,
            "ollama_version_pin": opts.config.ollama_version_pin,
            "trace": "trace.jsonl", "summary": "summary.json",
        })
    if getattr(opts, "backend", "ollama") != "ollama":
        # Stage 12: hosted accounting, aggregated from the per-call events.
        hosted_calls = [e for e in read_events(run_dir / "trace.jsonl")
                        if e.get("type") == "model_call_end" and e.get("hosted")]
        record["backend"] = opts.backend
        record["condition"] = opts.condition
        record["ollama_version"] = None
        record["hosted"] = {
            "providers": sorted({(c["hosted"].get("provider") or "?") for c in hosted_calls}),
            "models": sorted({(c["hosted"].get("model") or "?") for c in hosted_calls}),
            "reasoning_tokens": sum(int(c["hosted"].get("reasoning_tokens") or 0)
                                    for c in hosted_calls),
            "cost_usd": round(sum(float(c["hosted"].get("cost_usd") or 0)
                                  for c in hosted_calls), 6),
            "cost_unreported_calls": sum(1 for c in hosted_calls
                                         if c["hosted"].get("cost_usd") is None),
            "truncated_calls": sum(1 for c in hosted_calls if c["hosted"].get("truncated")),
            "calls": len(hosted_calls),
        }
    results_mod.write_json_once(run_dir / "trial.json", record, tracer=tracer)

    if state.mechanics_only:
        tracer.event("note", agent="controller", message="MECHANICS_ONLY run; not for analysis")

    tracer.event("run_end", agent="controller", status=status,
                 reason=result.summary_text or "", failure_stage=failure_stage,
                 model_calls=state.budgets.model_calls, tool_actions=state.budgets.tool_actions,
                 tokens_in=runner.tokens_in, tokens_out=runner.tokens_out,
                 wall_seconds=round(state.tracer.elapsed_ms / 1000.0, 3))
    _write_summary(run_dir, tracer, opts, runner, state, status, failure_stage)
    return record


def _write_summary(run_dir: Path, tracer, opts, runner, state, status, failure_stage):
    events = read_events(run_dir / "trace.jsonl")
    from .trace import summarize_events
    s = summarize_events(events)
    payload = {
        "run_id": getattr(tracer, "run_id", None),
        "arm": opts.arm, "task_id": opts.task["id"], "trial": int(opts.trial),
        "status": status, "failure_stage": failure_stage,
        "mechanics_only": bool(getattr(state, "mechanics_only", False)),
        "per_agent": s["by_agent"], "per_stage": s["by_stage"],
        "refusals_by_reason": s["refusals_total"],
        "check_rounds": s["check_rounds"], "smoke_runs": s["smoke_runs"],
        "rollbacks": s["rollbacks"], "snapshots": s["snapshots"],
        "n_events": s["n_events"],
        "tokens": {"in": runner.tokens_in if runner else 0, "out": runner.tokens_out if runner else 0},
        "model_calls": runner.call_seq if runner else 0,
        "artifacts": {
            "trace": "trace.jsonl", "run_log": "run.log", "calls": "calls/",
            "final_src": "final/src", "final_dist": "final/dist",
        },
    }
    if not (run_dir / "summary.json").exists():
        results_mod.write_json_once(run_dir / "summary.json", payload)
