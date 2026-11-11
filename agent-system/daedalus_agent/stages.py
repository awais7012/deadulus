"""Stage runners: brief, plan, and the shared tool loop (code / repair / debug).

Control flow is entirely in code (build spec rule 1). The model fills stages; it
never chooses the next stage. Every model call goes through ModelRunner, which
writes the exact request/response artifacts into calls/ and emits model_call_start
/ model_call_end with the Ollama timing block and the estimate error.
"""

from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from pathlib import Path

from . import protocol
from . import results as results_mod
from . import trace as trace_mod
from .protocol import MAX_ACTIONS_PER_TURN


# --------------------------------------------------------------------------- #
# budgets
# --------------------------------------------------------------------------- #
class Budgets:
    def __init__(self, cfg, tracer=None, start: float | None = None):
        b = cfg.budgets
        self.max_model_calls = int(b.max_model_calls)
        self.max_tool_actions = int(b.max_tool_actions)
        self.max_repair_rounds = int(b.max_repair_rounds)
        self.max_turns_per_stage = int(b.max_turns_per_stage)
        self.max_wall_seconds = float(b.max_wall_seconds)
        self.rollback_after = int(b.rollback_after_same_error)
        self.model_calls = 0
        self.tool_actions = 0
        self.tracer = tracer
        self.start = time.monotonic() if start is None else start

    def wall_seconds(self) -> float:
        return time.monotonic() - self.start

    def _emit(self, counter: str, used: int, limit: int) -> None:
        if self.tracer is not None:
            self.tracer.event("budget_update", agent="controller", counter=counter,
                              used=used, limit=limit)

    def take_model_call(self) -> bool:
        if self.model_calls >= self.max_model_calls:
            self._emit("model_calls", self.model_calls, self.max_model_calls)
            return False
        self.model_calls += 1
        self._emit("model_calls", self.model_calls, self.max_model_calls)
        return True

    def take_tool_action(self) -> bool:
        if self.tool_actions >= self.max_tool_actions:
            self._emit("tool_actions", self.tool_actions, self.max_tool_actions)
            return False
        self.tool_actions += 1
        self._emit("tool_actions", self.tool_actions, self.max_tool_actions)
        return True

    def wall_exceeded(self) -> bool:
        return self.wall_seconds() > self.max_wall_seconds

    def exhausted(self) -> bool:
        return (self.model_calls >= self.max_model_calls
                or self.tool_actions >= self.max_tool_actions
                or self.wall_exceeded())


# --------------------------------------------------------------------------- #
# model runner
# --------------------------------------------------------------------------- #
class ModelRunner:
    def __init__(self, client, tracer, config, run_dir: Path, *, model: str, seed: int,
                 budgets: Budgets | None = None, echo: bool = True):
        self.client = client
        self.tracer = tracer
        self.cfg = config
        self.run_dir = Path(run_dir)
        self.model = model
        self.seed = seed
        self.budgets = budgets
        self.echo = echo
        self.calls_dir = self.run_dir / "calls"
        self.calls_dir.mkdir(parents=True, exist_ok=True)
        self.call_seq = 0
        self.tokens_in = 0
        self.tokens_out = 0
        self.model_ms = 0

    def _options(self, num_predict: int, stop=None, seed: int | None = None) -> dict:
        opts = {
            "temperature": float(self.cfg.options.temperature),
            "num_ctx": int(self.cfg.options.num_ctx),
            "num_predict": int(num_predict),
            "seed": int(self.seed if seed is None else seed),
        }
        if stop:
            opts["stop"] = list(stop)
        return opts

    def call(self, messages: list[dict], *, stage: str, agent: str, context_id: str,
             num_predict: int, fmt=None, est_tokens: int | None = None,
             call_label: str | None = None, stop=None, seed: int | None = None):
        if self.budgets is not None and not self.budgets.take_model_call():
            return None
        self.call_seq += 1
        cid = f"{self.call_seq:04d}"
        label = call_label or stage
        req_path = self.calls_dir / f"{cid}-{label}-request.json"
        resp_path = self.calls_dir / f"{cid}-{label}-response.txt"
        call_seed = int(self.seed if seed is None else seed)
        options = self._options(num_predict, stop, seed=call_seed)

        parent = self.tracer.event("model_call_start", agent=agent, context_id=context_id,
                                   stage=stage, call_id=cid, num_predict=num_predict,
                                   n_messages=len(messages), model=self.model,
                                   seed=call_seed, est_tokens=est_tokens,
                                   stop=stop,
                                   request_file=str(req_path.relative_to(self.run_dir)))
        results_mod.write_json_once(req_path, {
            "call_id": cid, "label": label, "model": self.model, "options": options,
            "format": fmt, "messages": messages,
        }, tracer=None)

        t0 = time.monotonic()
        try:
            resp = self.client.chat(messages, model=self.model, options=options, fmt=fmt)
        except Exception as exc:
            wall_ms = int((time.monotonic() - t0) * 1000)
            self.tracer.event("model_error", agent=agent, context_id=context_id, stage=stage,
                              parent_seq=parent["seq"], call_id=cid,
                              error_type=type(exc).__name__, error=str(exc), wall_ms=wall_ms)
            raise
        wall_ms = int((time.monotonic() - t0) * 1000)

        results_mod.write_text_once(resp_path, resp.content, tracer=None)

        self.tokens_in += resp.prompt_eval_count or 0
        self.tokens_out += resp.eval_count or 0
        self.model_ms += resp.total_duration_ms or 0
        estimate_error = None
        if est_tokens is not None and resp.prompt_eval_count is not None:
            estimate_error = est_tokens - resp.prompt_eval_count
        self.tracer.event("model_call_end", agent=agent, context_id=context_id, stage=stage,
                          parent_seq=parent["seq"], call_id=cid,
                          request_file=str(req_path.relative_to(self.run_dir)),
                          response_file=str(resp_path.relative_to(self.run_dir)),
                          prompt_eval_count=resp.prompt_eval_count, eval_count=resp.eval_count,
                          eval_duration_ms=resp.eval_duration_ms,
                          load_duration_ms=resp.load_duration_ms,
                          total_ms=resp.total_duration_ms, wall_ms=wall_ms,
                          done_reason=resp.done_reason, estimate_error=estimate_error,
                          **({"hosted": resp.hosted} if resp.hosted else {}))
        return resp


# --------------------------------------------------------------------------- #
# brief + plan (single calls)
# --------------------------------------------------------------------------- #
def normalize_brief(text: str) -> str:
    """Tolerant brief parser (Stage 6).

    The small model often ignores the brief instruction and starts writing the app.
    Keep only the structured brief block (SITE_TYPE .. STYLE); if there is none,
    drop fenced code blocks and return the first few non-empty lines.
    """
    import re
    t = text or ""
    # Strip fenced code blocks (the runaway case: the model emitted App.jsx).
    t = re.sub(r"```[^\n]*\n.*?(?:```|\Z)", "", t, flags=re.DOTALL)
    t = t.replace("```", "")
    lines = t.splitlines()
    start = next((i for i, l in enumerate(lines)
                  if l.strip().upper().startswith("SITE_TYPE:")), None)
    if start is not None:
        keep: list[str] = []
        for l in lines[start:]:
            keep.append(l.rstrip())
            if l.strip().upper().startswith("STYLE:"):
                break
        block = "\n".join(keep).strip()
        if block:
            return block
    kept = [l.rstrip() for l in lines if l.strip()][:12]
    return "\n".join(kept).strip() or "(no brief produced)"


def run_brief(runner: ModelRunner, *, brief_prompt: str, task_text: str,
              context_id: str = "ctx-brief", stage: str = "brief") -> str:
    runner.tracer.event("stage_start", agent="brief", context_id=context_id, stage=stage)
    t0 = time.monotonic()
    messages = [
        {"role": "system", "content": brief_prompt},
        {"role": "user", "content": task_text},
    ]
    stop = list(runner.cfg.get("brief_stop_sequences") or []) or None
    resp = runner.call(messages, stage=stage, agent="brief", context_id=context_id,
                       num_predict=int(runner.cfg.num_predict.brief),
                       stop=stop,
                       est_tokens=sum(len(m["content"]) // 4 for m in messages))
    raw = (resp.content if resp else "")
    text = normalize_brief(raw)
    runner.tracer.event("stage_end", agent="brief", context_id=context_id, stage=stage,
                        status="ok" if text else "empty",
                        done_reason=(resp.done_reason if resp else None),
                        raw_chars=len(raw), chars=len(text),
                        duration_ms=int((time.monotonic() - t0) * 1000))
    return text


def run_plan(runner: ModelRunner, *, plan_prompt: str, user_text: str,
             schema: dict, allowed_playbooks: list[str], allowed_palettes: list[str],
             context_id: str = "ctx-plan", stage: str = "plan",
             use_format: bool = False) -> tuple[dict | None, dict]:
    """Return (plan_dict | None, info). Validates with jsonschema; retries once.

    `user_text` is the RAW user request (Stage 7) or a brief when use_brief is on.
    """
    import jsonschema

    runner.tracer.event("stage_start", agent="planner", context_id=context_id, stage=stage)
    t0 = time.monotonic()
    hint = (f"Allowed playbooks: {', '.join(allowed_playbooks)}.\n"
            f"Allowed palettes: {', '.join(allowed_palettes)}.\n"
            f"Schema:\n{json.dumps(schema, indent=2)}")
    messages = [
        {"role": "system", "content": plan_prompt},
        {"role": "user", "content": user_text + "\n\n" + hint},
    ]
    fmt = schema if use_format else None
    info: dict = {"via": "format" if use_format else "text", "attempts": []}
    plan = None
    for attempt in (1, 2):
        resp = runner.call(messages, stage=stage, agent="planner", context_id=context_id,
                           num_predict=int(runner.cfg.num_predict.plan), fmt=fmt,
                           call_label=f"plan{'' if attempt == 1 else '-retry'}",
                           est_tokens=sum(len(m["content"]) // 4 for m in messages))
        raw = (resp.content if resp else "")
        errs = []
        candidate = None
        if fmt is not None:
            try:
                candidate = json.loads(raw)
            except json.JSONDecodeError as exc:
                errs.append(f"not valid JSON: {exc}")
        else:
            candidate = _extract_json(raw)
            if candidate is None:
                errs.append("no JSON object found in the response")
        if candidate is not None:
            normalise_plan_paths(candidate, runner.tracer, context_id, stage)
            try:
                jsonschema.validate(candidate, schema)
                plan = candidate
            except jsonschema.ValidationError as exc:
                errs.append(f"{'/'.join(str(p) for p in exc.absolute_path)}: {exc.message}")
        info["attempts"].append({"attempt": attempt, "ok": plan is not None, "errors": errs})
        runner.tracer.event("plan_validation", agent="planner", context_id=context_id,
                            stage=stage, schema_ok=plan is not None, n_errors=len(errs),
                            errors=errs[:5], via=info["via"], attempt=attempt)
        if plan is not None:
            break
        messages.append({"role": "assistant", "content": raw[:4000]})
        messages.append({"role": "user", "content":
                         "That JSON was invalid:\n- " + "\n- ".join(errs) +
                         "\nReturn ONLY corrected JSON matching the schema."})
    runner.tracer.event("stage_end", agent="planner", context_id=context_id, stage=stage,
                        status="ok" if plan is not None else "invalid",
                        duration_ms=int((time.monotonic() - t0) * 1000))
    return plan, info


def _extract_json(text: str):
    import re
    text = text.strip()
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fence:
        text = fence.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end < start:
        return None
    try:
        return json.loads(text[start:end + 1])
    except json.JSONDecodeError:
        return None


# --------------------------------------------------------------------------- #
# plan path normalisation (Stage 8, section 6)
# --------------------------------------------------------------------------- #
_PLAN_PATH_STRIP_RE = re.compile(
    r"^\s*(?://\s*)?(?:/\*\s*)?(?:<!--\s*)?(?:filepath\s*:|file\s*:)?\s*", re.IGNORECASE)


def normalise_plan_path(raw) -> str:
    """Strip label decoration the model copies into plan.files[].path.

    Handles `// filepath: src/App.jsx`, `filepath: src/App.jsx`, `File: src/App.jsx`,
    backticks and quotes, backslashes and a leading `./`.
    """
    p = str(raw if raw is not None else "").strip()
    p = p.strip("`'\"")
    p = _PLAN_PATH_STRIP_RE.sub("", p)
    p = p.strip("`'\"*/ ")
    p = p.replace("\\", "/")
    if p.startswith("./"):
        p = p[2:]
    return p


def normalise_plan_paths(plan, tracer, context_id: str, stage: str) -> list[dict]:
    """Normalise plan.files[].path in place; log every change as plan_path_normalised."""
    if not isinstance(plan, dict):
        return []
    changes: list[dict] = []
    files = plan.get("files")
    if isinstance(files, list):
        for i, f in enumerate(files):
            if isinstance(f, dict) and "path" in f:
                before = f["path"]
                after = normalise_plan_path(before)
                if after != before:
                    f["path"] = after
                    changes.append({"index": i, "before": before, "after": after})
    for c in changes:
        tracer.event("plan_path_normalised", agent="planner", context_id=context_id, stage=stage,
                     index=c["index"], before=c["before"], after=c["after"])
    return changes


# --------------------------------------------------------------------------- #
# the tool loop
# --------------------------------------------------------------------------- #
@dataclass
class LoopResult:
    passed: bool
    status: str
    failure_stage: str | None
    finished: bool
    turns: int
    repair_rounds: int
    rollbacks: int
    invalid_streak: int
    last_errors: list[str] = field(default_factory=list)
    summary_text: str = ""
    # Stage 8 (oneshot + controller repair): the smoke outcome now gates PASS.
    smoke_ok: bool | None = None
    smoke_score: int | None = None
    smoke_applicable: int | None = None
    smoke_not_found: int | None = None


def format_tool_results(lines: list[str]) -> str:
    return "TOOL RESULTS\n" + "\n".join(lines)


def run_tool_loop(*, runner: ModelRunner, tracer, toolbox, cm, agent: str, context_id: str,
                  stage_name: str, num_predict: int, budgets: Budgets,
                  repair_message: str, has_snapshot_fn=None,
                  max_repair_rounds: int | None = None) -> LoopResult:
    """One tool loop over a single context. Returns a LoopResult."""
    max_repair = budgets.max_repair_rounds if max_repair_rounds is None else max_repair_rounds
    t_stage = time.monotonic()
    tracer.event("stage_start", agent=agent, context_id=context_id, stage=stage_name)
    invalid_streak = 0
    repair_rounds = 0
    rollbacks = 0
    finish_ok = False
    stage_failed_stage = None
    turns = 0
    last_status = "FAIL"
    last_sig = None
    same_sig = 0
    last_errors: list[str] = []
    summary_text = ""

    while turns < budgets.max_turns_per_stage:
        if budgets.exhausted():
            last_status = "BUDGET_EXHAUSTED"
            break
        turns += 1
        built = cm.build()
        if built.overflow:
            stage_failed_stage = "context_overflow"
            last_status = "FAIL"
            break
        resp = runner.call(built.messages, stage=stage_name, agent=agent, context_id=context_id,
                           num_predict=num_predict, est_tokens=built.est_total)
        if resp is None:
            last_status = "BUDGET_EXHAUSTED"
            break
        content = resp.content or ""

        pr = protocol.parse(content, done_reason=resp.done_reason)
        tracer.event("parse_result", agent="controller", context_id=context_id, stage=stage_name,
                     ok=pr.ok, n_actions=len(pr.actions), n_errors=len(pr.errors),
                     errors=pr.errors[:5], tolerant_pass_used=pr.tolerant_pass_used,
                     stray_text_chars=pr.stray_text_chars,
                     tolerant_terminators=pr.tolerant_terminators)
        for rule in pr.tolerant_terminators:
            tracer.event("tolerant_terminator", agent="controller", context_id=context_id,
                         stage=stage_name, rule=rule, key=rule.split("_")[0])

        # Truncated turn: last BODY unterminated and the call ran out of room.
        if resp.done_reason == "length" and pr.unterminated:
            tracer.event("truncated_turn", agent="controller", context_id=context_id,
                         stage=stage_name, call_id=None, payload="last BODY unterminated")
            cm.add("assistant", content, tag="turn")
            cm.add("user",
                   "Your last file was cut off because the response hit the length limit. "
                   "Rewrite ONLY that file, more compactly, and do not repeat the files you "
                   "already wrote. Then continue.", tag="turn")
            invalid_streak = 0
            continue

        if not pr.ok:
            invalid_streak += 1
            tracer.event("format_retry", agent="controller", context_id=context_id,
                         stage=stage_name, attempt=invalid_streak, problem=pr.errors[:3])
            cm.add("assistant", content, tag="turn")
            cm.add("user", protocol.format_help(pr.errors), tag="turn")
            if invalid_streak >= int(runner.cfg.protocol.invalid_turns_to_fail_stage):
                stage_failed_stage = "format"
                last_status = "FAIL"
                break
            continue
        invalid_streak = 0

        cm.add("assistant", content, tag="turn")
        exec_actions = pr.actions[:MAX_ACTIONS_PER_TURN]
        truncated_count = max(0, len(pr.actions) - MAX_ACTIONS_PER_TURN)
        if truncated_count:
            tracer.event("actions_truncated", agent="controller", context_id=context_id,
                         stage=stage_name, count=truncated_count, kept=len(exec_actions),
                         total=len(pr.actions))
        lines: list[str] = []
        finish_called = False
        finish_refused = False
        checked_failed = False
        for idx, action in enumerate(exec_actions, start=1):
            # Stage 7 (section 1.6): an <<<OLD with no <<<NEW is answered with a
            # controller message, not a format-failure strike.
            if action.type == "edit_file" and action.old is not None and action.new is None:
                tracer.event("edit_redirect", agent="controller", context_id=context_id,
                             stage=stage_name, path=action.path)
                lines.append(f"[{idx}] Use write_file with the whole file instead. "
                             f"(edit_file had an <<<OLD block but no <<<NEW block.)")
                continue
            if not budgets.take_tool_action():
                last_status = "BUDGET_EXHAUSTED"
                break
            outcome = toolbox.execute(action)
            line = f"[{idx}] " + outcome.result_line(action.type)
            if (action.type == "edit_file" and outcome.reason_code == "no_exact_match"
                    and outcome.detail):
                line += "\n" + outcome.detail
            lines.append(line)
            if action.type == "check":
                if outcome.ok:
                    last_errors = []
                else:
                    checked_failed = True
                    last_errors = outcome.payload.get("errors") or [outcome.summary]
            if action.type == "finish":
                finish_called = True
                if outcome.ok:
                    finish_ok = True
                    summary_text = outcome.payload.get("summary") or (action.summary or "")
                else:
                    finish_refused = True
                break  # finish ends the turn's action list
            if not outcome.ok:
                break  # execution stops at the first refused action
        if truncated_count:
            lines.append(f"{truncated_count} further actions were ignored; "
                         f"send them in your next turn.")
        if last_status == "BUDGET_EXHAUSTED":
            break

        # rollback when the same error signature appears twice in a row after edits
        if checked_failed:
            sig = " | ".join(last_errors)[:300]
            sig = _norm_sig(sig)
            if sig == last_sig:
                same_sig += 1
            else:
                same_sig = 1
                last_sig = sig
            if same_sig >= budgets.rollback_after:
                rec = toolbox.sandbox.last_passing_snapshot()
                if rec is not None:
                    toolbox.sandbox.rollback(rec["id"])
                    toolbox.dirty = True
                    rollbacks += 1
                    tracer.event("rollback", agent="controller", context_id=context_id,
                                 stage=stage_name, from_snapshot="(current)", to_snapshot=rec["id"],
                                 error_signature=sig)
                    lines.append(f"CONTROLLER: the same error appeared {same_sig} times in a row, "
                                 f"so your files were rolled back to the last passing state "
                                 f"({rec['id']}). Make a different fix this time.")
                else:
                    tracer.event("note", agent="controller", context_id=context_id,
                                 stage=stage_name, message="rollback_unavailable",
                                 error_signature=sig)
                    lines.append("CONTROLLER: the same error appeared again and there is no "
                                 "passing snapshot to roll back to. Change approach.")
                same_sig = 0

        cm.add("user", format_tool_results(lines), tag="tool_results")

        if finish_ok:
            break
        if finish_refused:
            repair_rounds += 1
            if repair_rounds > max_repair:
                stage_failed_stage = (toolbox.last_check.stage if toolbox.last_check else "build")
                last_status = "FAIL"
                break
            errs = "\n".join(last_errors[:5]) or "(no errors reported)"
            cm.add("user", f"{repair_message}\n\n{errs}", tag="turn")

    passed = bool(toolbox.last_check_ok and not toolbox.dirty)
    if finish_ok and passed:
        last_status = "PASS"
    elif last_status not in ("BUDGET_EXHAUSTED",):
        last_status = "PASS" if passed else "FAIL"
        if not passed and stage_failed_stage is None and toolbox.last_check is not None:
            stage_failed_stage = toolbox.last_check.stage
    tracer.event("stage_end", agent=agent, context_id=context_id, stage=stage_name,
                 status=last_status, duration_ms=int((time.monotonic() - t_stage) * 1000))
    return LoopResult(passed=passed, status=last_status, failure_stage=stage_failed_stage,
                      finished=finish_ok, turns=turns, repair_rounds=repair_rounds,
                      rollbacks=rollbacks, invalid_streak=invalid_streak,
                      last_errors=last_errors, summary_text=summary_text)


def _norm_sig(s: str) -> str:
    import re
    s = re.sub(r"\d+", "N", s)
    s = re.sub(r"\s+", " ", s).strip().lower()
    return s[:300]
