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
NO_CHANGE_NOTE = "Your previous answer changed nothing, so the problem is still there."

# Stage 9b: tokens that identify price formatting (used for S5 / E-c file selection).
PRICE_TOKENS = ["toFixed", "toLocaleString", "Intl.NumberFormat", "price"]
# Stage 9b: identifier extractors for runtime errors (S1 / S4).
_IDENTIFIER_RES = [
    re.compile(r"reading '([A-Za-z_$][\w$]*)'"),
    re.compile(r"([A-Za-z_$][\w$]*) is not defined"),
    re.compile(r"([A-Za-z_$][\w$]*) is not a function"),
    re.compile(r"([A-Za-z_$][\w$]*) is not a constructor"),
]
_SRC_EXTS = (".js", ".jsx", ".css", ".json")


def _identifiers_from(messages: list[str]) -> list[str]:
    out: list[str] = []
    for msg in messages:
        for rx in _IDENTIFIER_RES:
            for ident in rx.findall(msg or ""):
                if ident not in out:
                    out.append(ident)
    return out


def _check_messages(details: dict, ids) -> list[str]:
    """The console/page/click messages for the given smoke check ids."""
    msgs: list[str] = []
    for cid in ids:
        d = (details or {}).get(cid) or {}
        if isinstance(d, dict):
            msgs += list(d.get("console") or []) + list(d.get("page") or [])
            msgs += list(d.get("page_errors") or [])
            if d.get("err"):
                msgs.append(d["err"])
        elif isinstance(d, list):
            msgs += [str(x) for x in d]
    return msgs


def _src_files(project: Path) -> list[str]:
    src = Path(project) / "src"
    if not src.exists():
        return []
    return sorted(str(p.relative_to(project)) for p in src.rglob("*")
                  if p.is_file() and p.suffix.lower() in _SRC_EXTS)


def _grep_counts(project: Path, ident: str) -> list[tuple[str, int]]:
    """src files containing `ident` as a whole word, most matches first."""
    rx = re.compile(r"(?<![\w$])" + re.escape(ident) + r"(?![\w$])")
    hits = []
    for rel in _src_files(project):
        try:
            text = (Path(project) / rel).read_text(errors="replace")
        except OSError:
            continue
        n = len(rx.findall(text))
        if n:
            hits.append((rel, n))
    hits.sort(key=lambda t: (-t[1], t[0]))
    return hits


def _contains(project: Path, token: str) -> list[str]:
    out = []
    for rel in _src_files(project):
        try:
            if token in (Path(project) / rel).read_text(errors="replace"):
                out.append(rel)
        except OSError:
            continue
    return out


def _app_jsx_imports(project: Path) -> list[str]:
    """src files imported by App.jsx, largest first (the fallback selection)."""
    app = Path(project) / "src" / "App.jsx"
    if not app.exists():
        return []
    text = app.read_text(errors="replace")
    rels = []
    for spec in re.findall(r"""from\s+['"](\.[^'"]+)['"]""", text):
        base = spec.lstrip("./")
        for ext in ("", ".jsx", ".js", "/index.jsx", "/index.js"):
            cand = f"src/{base}{ext}"
            if (Path(project) / cand).is_file() and cand not in rels:
                rels.append(cand)
                break
    rels.sort(key=lambda r: -(Path(project) / r).stat().st_size)
    return rels


def _failed_checks(smoke) -> list[str]:
    if not smoke:
        return []
    return [c for c, st in (smoke.get("checks") or {}).items() if st == "FAIL"]


def select_repair_files(oc, smoke, project: Path, *, max_files: int = 3,
                        max_lines: int = 400) -> list[dict]:
    """Choose the files to send for a repair round, by EVIDENCE (Stage 9b).

    Priority: runtime identifiers (S1/S4) -> S3 offending element classes/ids + index.css ->
    price-format tokens (S5/E-c) -> files named in a check error -> App.jsx imports by size.
    At most `max_files` files and `max_lines` lines in total.
    """
    project = Path(project)
    cands: list[tuple[str, str]] = []   # (rel, reason), in priority order

    def add(rel, reason):
        if rel and (rel, reason) not in cands and all(r != rel for r, _ in cands):
            cands.append((rel, reason))

    fails = _failed_checks(smoke)
    details = (smoke or {}).get("details") or {}

    # (a) runtime errors: identifiers in the console/page/click messages
    if any(c in ("S1", "S4") for c in fails):
        for ident in _identifiers_from(_check_messages(details, ("S1", "S4"))):
            for rel, n in _grep_counts(project, ident):
                add(rel, f"runtime error mentions '{ident}' ({n} match(es) in this file)")

    # (b) S3 overflow: files containing the offending element classes/ids, plus index.css
    if "S3" in fails:
        offs = ((details.get("S3") or {}).get("offenders") or [])
        for o in offs:
            for token in [o.get("id")] + (o.get("cls") or "").split():
                if not token or len(token) < 3:
                    continue
                for rel in _contains(project, token):
                    add(rel, f"S3 overflow element uses '{token}' "
                             f"({o.get('tag')} {o.get('width')}px at {o.get('viewport')}px)")
        add("src/index.css", "S3 overflow: layout/spacing lives in the stylesheet")
        if not any(r == "src/App.jsx" for r, _ in cands):
            add("src/App.jsx", "S3 overflow: the page container usually lives in App.jsx")

    # (c) price formatting: S5 / E-c — rank by formatting-token weight so files that actually
    #     format money outrank files that merely contain the word "price".
    if "S5" in fails or "E-c" in fails:
        formatting = {"toFixed", "toLocaleString", "Intl.NumberFormat"}
        weights = {t: (3 if t in formatting else 1) for t in PRICE_TOKENS}
        scored = []
        for rel in _src_files(project):
            text = (Path(project) / rel).read_text(errors="replace")
            score = sum(w * text.count(tok) for tok, w in weights.items())
            if score:
                top = next((t for t in PRICE_TOKENS if t in formatting and t in text), "price")
                scored.append((rel, score, top))
        scored.sort(key=lambda t: (-t[1], t[0]))
        for rel, _, top in scored:
            add(rel, f"price-formatting token '{top}' is in this file")

    # check problems: the files named in the check errors
    if oc is not None and not oc.ok:
        for e in (oc.errors or []):
            for m in _ERR_PATH_RE.findall(e):
                add(m, "named in the check error")

    # (d) fallback: App.jsx imports, largest first
    if not cands:
        for rel in _app_jsx_imports(project):
            add(rel, "imported by App.jsx (largest first)")
        add("src/App.jsx", "the app entry, always relevant")

    out: list[dict] = []
    lines_left = max_lines
    for rel, reason in cands:
        if len(out) >= max_files or lines_left <= 0:
            break
        p = project / rel
        if not p.is_file():
            continue
        lines = p.read_text(errors="replace").splitlines()
        take = lines[:lines_left]
        lines_left -= len(take)
        truncated = len(take) < len(lines)
        text = "\n".join(take) + ("\n... (truncated)" if truncated else "")
        if truncated:
            reason += f" (truncated to {len(take)} lines)"
        out.append({"path": rel, "reason": reason, "text": text, "truncated": truncated})
    return out


def build_repair_message(report: str, files: list[dict], rollback_note: str = "",
                         no_change_note: str = "") -> str:
    parts: list[str] = []
    if no_change_note:
        parts.append(no_change_note)   # the message BEGINS with this when the last round was a no-op
    parts.append(REPAIR_INSTRUCTION)
    if rollback_note:
        parts.append(rollback_note)
    parts.append(report)
    for f in files:
        parts.append(f"CURRENT FILE {f['path']}:\n{f['text']}")
    return "\n\n".join(parts)


# --------------------------------------------------------------------------- #
# line_patch (Stage 9c): localize in code, ask the model for ONLY that span
# --------------------------------------------------------------------------- #
PATCH_INSTRUCTION = ("Reply with ONLY the replacement for lines {start} to {end}, in one fenced "
                     "code block, same indentation, nothing else.")
CSS_LAYOUT_PROPS = ("width", "min-width", "grid-template-columns")
PATCH_CONTEXT = 3


def _context_text(lines: list[str], start: int, end: int, pad: int = PATCH_CONTEXT) -> str:
    lo = max(1, start - pad)
    hi = min(len(lines), end + pad)
    out = []
    for i in range(lo, hi + 1):
        mark = ">" if start <= i <= end else " "
        out.append(f"{mark}{i:>4}: {lines[i - 1]}")
    return "\n".join(out)


def _spec(project: Path, rel: str, start: int, end: int, problem: str, kind: str) -> dict | None:
    p = Path(project) / rel
    if not p.is_file():
        return None
    lines = p.read_text(errors="replace").splitlines()
    if not (1 <= start <= end <= len(lines)):
        return None
    return {"file": rel, "start": start, "end": end,
            "original": "\n".join(lines[start - 1:end]),
            "context": _context_text(lines, start, end),
            "problem": problem, "kind": kind}


def _locate_identifier(project: Path, ident: str, problem: str) -> dict | None:
    rx = re.compile(r"(?<![\w$])" + re.escape(ident) + r"(?![\w$])")
    for rel, _ in _grep_counts(project, ident):
        lines = (Path(project) / rel).read_text(errors="replace").splitlines()
        for i, ln in enumerate(lines):
            if rx.search(ln):
                return _spec(project, rel, i + 1, i + 1, problem, "runtime")
    return None


def _locate_css_rule(project: Path, offender: dict) -> dict | None:
    tokens = [offender.get("id")] + [t for t in (offender.get("cls") or "").split() if len(t) >= 3]
    tokens = [t for t in tokens if t and len(t) >= 3]
    css = [r for r in _src_files(project) if r.endswith(".css")]
    for tok in tokens:
        for rel in css:
            lines = (Path(project) / rel).read_text(errors="replace").splitlines()
            for i, ln in enumerate(lines):
                if tok in ln and "{" in ln:
                    depth, end = 0, None
                    for j in range(i, len(lines)):
                        depth += lines[j].count("{") - lines[j].count("}")
                        if depth <= 0 and "}" in lines[j]:
                            end = j
                            break
                    end = end if end is not None else i
                    return _spec(project, rel, i + 1, end + 1,
                                 f"S3 overflow: rule for '{tok}'", "css")
    # fallback: the first layout-property line in the stylesheet
    for rel in css:
        lines = (Path(project) / rel).read_text(errors="replace").splitlines()
        for i, ln in enumerate(lines):
            if any(prop in ln for prop in CSS_LAYOUT_PROPS):
                return _spec(project, rel, i + 1, i + 1,
                             "S3 overflow: a layout width in the stylesheet", "css")
    return None


def _locate_price_line(project: Path, cid: str) -> dict | None:
    formatting = {"toFixed", "toLocaleString", "Intl.NumberFormat"}
    best = None
    for rel in _src_files(project):
        lines = (Path(project) / rel).read_text(errors="replace").splitlines()
        for i, ln in enumerate(lines):
            if any(tok in ln for tok in formatting):
                score = sum(3 for tok in formatting if tok in ln) + (1 if "price" in ln else 0)
                if best is None or score > best[0]:
                    best = (score, rel, i + 1)
    if best is None:
        return None
    return _spec(project, best[1], best[2], best[2],
                 f"{cid}: a line that formats a price", "price")


def _locate_check_error(project: Path, oc) -> dict | None:
    for e in (oc.errors or []):
        m = re.search(r"(src/[\w./-]+?):(\d+)(?::\d+)?", e)
        if m:
            return _spec(project, m.group(1), int(m.group(2)), int(m.group(2)),
                         "the check error points at this line", "check")
    for e in (oc.errors or []):
        m = re.search(r"Could not resolve\s+'?([^'\s]+)'?\s+from\s+(src/[\w./-]+)", e)
        if m:
            target, spec_path = m.group(1), m.group(2)
            lines = (Path(project) / spec_path).read_text(errors="replace").splitlines()
            for i, ln in enumerate(lines):
                if target in ln and "import" in ln:
                    return _spec(project, spec_path, i + 1, i + 1,
                                 f"the check error: cannot resolve {target!r}", "check")
    return None


def plan_patches(oc, smoke, project: Path, *, max_patches: int = 3) -> list[dict]:
    """One patch spec per reported problem (max 3): localize the exact lines in CODE."""
    project = Path(project)
    specs: list[dict] = []

    def add(s):
        if not s or len(specs) >= max_patches:
            return
        if any(x["file"] == s["file"] and x["start"] == s["start"] for x in specs):
            return
        specs.append(s)

    fails = _failed_checks(smoke)
    details = (smoke or {}).get("details") or {}

    if any(c in ("S1", "S4") for c in fails):
        ids = [c for c in ("S1", "S4") if c in fails]
        for ident in _identifiers_from(_check_messages(details, ids)):
            add(_locate_identifier(project, ident, f"{'/'.join(ids)}: the crash mentions '{ident}'"))
    if "S3" in fails:
        for o in ((details.get("S3") or {}).get("offenders") or []):
            add(_locate_css_rule(project, o))
        if not specs:
            add(_locate_css_rule(project, {}))   # fall back to a stylesheet layout line
    for cid in ("S5", "E-c"):
        if cid in fails:
            add(_locate_price_line(project, cid))
    if oc is not None and not oc.ok:
        add(_locate_check_error(project, oc))
    return specs[:max_patches]


def build_patch_message(spec: dict, report: str) -> str:
    return "\n\n".join([
        report,
        f"The problem is in {spec['file']}, lines {spec['start']}-{spec['end']} "
        f"({spec['problem']}). Line numbers are shown for reference ('>' marks the lines to "
        f"replace); they are NOT part of the file.",
        "```\n" + spec["context"] + "\n```",
        PATCH_INSTRUCTION.format(start=spec["start"], end=spec["end"]),
    ])


def extract_replacement(text: str) -> str:
    """The replacement body: the first fenced block, else the raw text."""
    m = re.search(r"```[^\n]*\n(.*?)```", text or "", re.DOTALL)
    if m:
        return m.group(1).rstrip("\n")
    t = re.sub(r"^```[^\n]*\n?", "", (text or "").strip()).rstrip("`").strip()
    return t


def run_line_patch_round(*, runner, tracer, toolbox, project: Path, oc, smoke, last_report: str,
                         round_no: int, repair_ctx: str, repair_stage: str, repair_agent: str,
                         trial: int, num_predict: int, max_patches: int = 3) -> list[dict]:
    """Localize (code) + replace (model) + substitute (guards): one small call per problem."""
    specs = plan_patches(oc, smoke, project, max_patches=max_patches)
    results: list[dict] = []
    tracer.event("repair_files_selected", agent="controller", context_id=repair_ctx,
                 stage=repair_stage, round=round_no,
                 files=[{"path": s["file"], "reason": f"{s['kind']}: {s['problem']}",
                         "lines": s["end"] - s["start"] + 1, "truncated": False} for s in specs])
    for i, spec in enumerate(specs, 1):
        seed = int(trial) + 1000 * int(round_no) + i
        tracer.event("patch_request", agent="controller", context_id=repair_ctx, stage=repair_stage,
                     round=round_no, index=i, file=spec["file"], start=spec["start"],
                     end=spec["end"], original=spec["original"], problem=spec["problem"], seed=seed)
        messages = [{"role": "user", "content": build_patch_message(spec, last_report)}]
        resp = runner.call(messages, stage=repair_stage, agent=repair_agent, context_id=repair_ctx,
                           num_predict=num_predict, seed=seed, call_label=f"patch-r{round_no}-{i}",
                           est_tokens=sum(len(m["content"]) // 4 for m in messages))
        if resp is None:
            results.append({"file": spec["file"], "accepted": False, "reason": "budget",
                            "replacement": "", "original": spec["original"],
                            "problem": spec["problem"], "start": spec["start"], "end": spec["end"]})
            break
        replacement = extract_replacement(resp.content or "")
        outcome = toolbox.apply_patch(spec["file"], spec["start"], spec["end"],
                                      spec["original"], replacement)
        tracer.event("patch_result", agent="tool", context_id=repair_ctx, stage=repair_stage,
                     round=round_no, index=i, file=spec["file"], start=spec["start"],
                     end=spec["end"], accepted=outcome.ok, reason_code=outcome.reason_code,
                     reason=outcome.summary, original=spec["original"], replacement=replacement)
        if not outcome.ok:
            tracer.event("guard_refusal", agent="tool", context_id=repair_ctx, stage=repair_stage,
                         tool="apply_patch", reason_code=outcome.reason_code,
                         detail=outcome.summary)
        results.append({"file": spec["file"], "accepted": outcome.ok,
                        "reason": outcome.reason_code or "ok", "replacement": replacement,
                        "original": spec["original"], "problem": spec["problem"],
                        "start": spec["start"], "end": spec["end"]})
    return results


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
    patch_num_predict = int(cfgd.num_predict.get("patch", cfgd.num_predict.repair))
    repair_mode = str(cfgd.get("repair_mode", "file_rewrite"))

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
    no_change_note = ""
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
                         "files": [f["path"] for f in select_repair_files(oc, smoke, project)],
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
        patch_report = "\n\n".join(x for x in (no_change_note, rollback_note, last_report) if x)
        rn, ncn = rollback_note, no_change_note
        rollback_note = ""
        no_change_note = ""
        if repair_mode == "line_patch":
            patch_specs = plan_patches(oc, smoke, project)
            files_list = sorted({s["file"] for s in patch_specs})
        else:
            files = select_repair_files(oc, smoke, project)
            files_list = [f["path"] for f in files]
        problems_list = [ln for ln in last_report.splitlines() if ln.startswith("- ")]
        tracer.event("repair_round_start", agent=repair_agent, context_id=repair_ctx,
                     stage=repair_stage, round=rounds, problems=problems_list[:8], files=files_list)
        tracer.event("problem_report", agent="controller", context_id=repair_ctx,
                     stage=repair_stage, round=rounds, text=last_report, files=files_list)

        h_before = sandbox.src_tree_hash()
        if repair_mode == "line_patch":
            results = run_line_patch_round(
                runner=runner, tracer=tracer, toolbox=toolbox, project=project, oc=oc, smoke=smoke,
                last_report=patch_report, round_no=rounds, repair_ctx=repair_ctx,
                repair_stage=repair_stage, repair_agent=repair_agent,
                trial=int(state.opts.trial), num_predict=patch_num_predict)
            n_files = len(results)
            accepted = sum(1 for r in results if r["accepted"])
            round_seed = int(state.opts.trial) + 1000 * rounds
        else:
            tracer.event("repair_files_selected", agent="controller", context_id=repair_ctx,
                         stage=repair_stage, round=rounds,
                         files=[{"path": f["path"], "reason": f["reason"],
                                 "lines": f["text"].count("\n") + 1, "truncated": f["truncated"]}
                                for f in files])
            message = build_repair_message(last_report, files, rn, ncn)

            # Stage 9b: a distinct seed per repair round (the trial seed for round 0).
            round_seed = int(state.opts.trial) + 1000 * rounds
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
                             files_sha256={f["path"]: cfg.sha256_file(project / f["path"])
                                           for f in files},
                             report_sha256=cfg.sha256_text(last_report),
                             report_chars=len(last_report))
                built2 = cmd.build()
                if built2.overflow:
                    status = "FAIL"
                    failure_stage = "context_overflow"
                    break
                call_messages, est = built2.messages, built2.est_total

            resp2 = runner.call(call_messages, stage=repair_stage, agent=repair_agent,
                                context_id=repair_ctx, num_predict=repair_num_predict,
                                seed=round_seed, call_label=f"repair-round-{rounds}",
                                est_tokens=est)
            if resp2 is None:
                status = "BUDGET_EXHAUSTED"
                break
            rcontent = resp2.content or ""
            if share_context:
                cm.add("assistant", rcontent, tag="turn")
            applied = extract_and_apply(rcontent, sandbox, toolbox, tracer, stage=repair_stage,
                                        context_id=repair_ctx, label=f"repair-round-{rounds}")
            n_files = len(applied)
            accepted = sum(1 for a in applied if a["accepted"])

        h_after = sandbox.src_tree_hash()
        changed = h_before != h_after
        if not changed:
            tracer.event("repair_no_change", agent="controller", context_id=repair_ctx,
                         stage=repair_stage, round=rounds, seed=round_seed,
                         files=files_list,
                         note="the answer left every source file byte-identical")
            no_change_note = NO_CHANGE_NOTE
        tracer.event("repair_round_end", agent=repair_agent, context_id=repair_ctx,
                     stage=repair_stage, round=rounds, files=n_files, accepted=accepted,
                     refused=n_files - accepted, changed=changed, seed=round_seed,
                     mode=repair_mode, result=("applied" if accepted else "no_files"))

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
