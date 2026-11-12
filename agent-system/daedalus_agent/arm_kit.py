"""Stage 16 — arms T and T0: the fixed-template (kit) rung.

T  = A1 (same router, playbooks, generic prompt) + the ready-made project kit + KIT-USAGE.md
     + ONE worked example chosen by the routed site type.
T0 = A1 + the kit + KIT-USAGE.md, with NO example (the ablation that separates the kit from
     example-copying).

Kept in its own module: nothing in `runner/` (frozen), and no existing arm config, is touched.
The router, A1's playbooks, the extractor, the repair loop, the caps, `smoke_v2` and `smoke_crud`
are all used exactly as A1 uses them; the only differences are the project (starter + kit
overlay) and the template the TEMPLATE_DEFAULT gate compares against.

The kit itself (`templates/daedalus-kit/`) was authored and tested by Claude (Sonnet 5.5) and is
unzipped byte-for-byte; this module never edits it.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

from . import checks as checks_mod
from . import config as cfg
from . import stages as stages_mod
from .checks import extract_text
from .sandbox import ensure_node_modules_cache

MAX_ATTEMPTS = 3
REPAIR_PREFIX = ("I ran your code and got this error. Please fix it and return the complete "
                 "updated file(s) in the same format.")

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"
KIT_DIR = TEMPLATES_DIR / "daedalus-kit"

# The model may write these; everything else is the kit's / the template's business.
ALLOWED_WRITES = ("src/App.jsx", "src/data.js", "src/index.css")
# Restored byte-for-byte after every answer, and counted as `kit_tamper` when the answer wrote one.
KIT_FILES = ("src/kit.jsx", "src/kit.css", "src/main.jsx")
# Other template-owned files: restored too, but reported as extra files, not as kit tampering.
TEMPLATE_FILES = ("index.html", "package.json", "vite.config.js", "src/index.css",
                  "src/App.jsx", "README.md", ".oxlintrc.json")

EXAMPLE_BY_SITE = {"ecommerce": "ecommerce", "portfolio": "portfolio", "landing": "landing"}
DEFAULT_EXAMPLE = "tasks"          # the "other" bucket (site-generic fallback)
NEVER_INJECTED = ("lms",)          # held out: dev-lms-1 is a held-out genre for T


# --------------------------------------------------------------------------- #
# the kit on disk
# --------------------------------------------------------------------------- #
def kit_file(rel: str) -> Path:
    return KIT_DIR / rel


def kit_usage_block() -> str:
    """KIT-USAGE.md verbatim."""
    return kit_file("KIT-USAGE.md").read_text()


def example_for_site(site_type: str) -> str:
    """ecommerce -> ecommerce, portfolio -> portfolio, landing -> landing, anything else -> tasks.

    `lms` is never returned: it exists only as a fixture, so dev-lms-1 stays held out.
    """
    name = EXAMPLE_BY_SITE.get(site_type, DEFAULT_EXAMPLE)
    if name in NEVER_INJECTED:
        raise AssertionError(f"{name} must never be injected")
    return name


def example_files(name: str) -> list[str]:
    return [f"examples/{name}/App.jsx", f"examples/{name}/data.js"]


def example_block(name: str) -> str:
    """The worked example as fenced blocks, each starting with the filepath label the task
    prompt already requires (`// filepath: src/App.jsx`)."""
    parts = []
    for rel in example_files(name):
        target = f"src/{Path(rel).name}"          # examples/<name>/App.jsx -> src/App.jsx
        lang = "jsx" if target.endswith(".jsx") else "js"
        body = kit_file(rel).read_text().rstrip()
        parts.append(f"```{lang}\n// filepath: {target}\n{body}\n```")
    return ("Here is a complete worked example for a similar project. "
            "Adapt it; do not copy it blindly.\n\n" + "\n\n".join(parts))


def kit_exports() -> set[str]:
    """Every name src/kit.jsx exports (for the imported-vs-invented report)."""
    text = kit_file("src/kit.jsx").read_text()
    names = set()
    for m in re.finditer(r"^export\s+(?:default\s+)?(?:function|const|class|let|var)\s+([A-Za-z_$][\w$]*)",
                         text, re.M):
        names.add(m.group(1))
    for m in re.finditer(r"^export\s*\{([^}]*)\}", text, re.M):
        for part in m.group(1).split(","):
            part = part.strip().split(" as ")[-1].strip()
            if part:
                names.add(part)
    return names


def kit_imported_names(app_text: str) -> dict:
    """What the model imported from './kit.jsx', split into known and invented names."""
    known, invented = [], []
    exports = kit_exports()
    for m in re.finditer(r"import\s*\{([^}]*)\}\s*from\s*['\"]\./kit\.jsx['\"]", app_text):
        for raw in m.group(1).split(","):
            name = raw.strip().split(" as ")[-1].strip()
            if not name:
                continue
            (known if name in exports else invented).append(name)
    return {"known": sorted(set(known)), "invented": sorted(set(invented))}


# --------------------------------------------------------------------------- #
# the composed template: the pristine starter WITH the kit overlaid
# --------------------------------------------------------------------------- #
def build_template(run_dir: Path) -> Path:
    """Materialise `starter + kit` as a template dir (idempotent).

    This is what the frozen `template_default_gate` compares a T project against, so an unchanged
    kit placeholder `src/App.jsx` fails exactly like the unchanged starter page did. The frozen
    gate is already parameterised by `template_dir`, so no runner/ file is edited.
    """
    dest = Path(run_dir) / "kit-template"
    if (dest / "src" / "App.jsx").exists():
        return dest
    checks_mod.prepare_react_project(dest, checks_mod.DEFAULT_TEMPLATE)
    for rel in ("src/kit.jsx", "src/kit.css", "src/index.css", "src/App.jsx"):
        shutil.copyfile(kit_file(rel), dest / rel)
    return dest


def overlay_kit(project: Path) -> None:
    """Copy the kit's files over a prepared project."""
    for rel in ("src/kit.jsx", "src/kit.css", "src/index.css", "src/App.jsx"):
        shutil.copyfile(kit_file(rel), project / rel)


def restore_template_files(project: Path, template: Path, written) -> dict:
    """Undo any write to a file the kit/template owns; report what happened.

    Every written path outside ALLOWED_WRITES is reported. The three kit-critical files
    (kit.jsx, kit.css, main.jsx) are `kit_tamper`; other template-owned files are restored and
    reported as extra files; genuinely new files are kept (reported as extra files, not restored).
    """
    tampered, extras = [], []
    allowed = set(ALLOWED_WRITES)
    for rel in written:
        rel = str(rel).lstrip("./")
        if rel in allowed:
            continue
        if rel in KIT_FILES:
            shutil.copyfile(kit_file(rel) if rel.startswith("src/kit") else template / rel,
                            project / rel)
            tampered.append(rel)
        elif rel in TEMPLATE_FILES and (template / rel).exists():
            shutil.copyfile(template / rel, project / rel)
            extras.append({"file": rel, "restored": True})
        else:
            extras.append({"file": rel, "restored": False})
    return {"kit_tamper": tampered, "extra_files": extras}


# --------------------------------------------------------------------------- #
# example similarity
# --------------------------------------------------------------------------- #
def example_similarity(app_text: str, example_name: str) -> float | None:
    """Fraction of the model's non-blank App.jsx lines that appear verbatim in the example.

    None when no example was injected (T0). Lines are compared stripped; the filepath label and
    fence lines of the injected example are not part of examples/<name>/App.jsx, so nothing is
    excluded on purpose.
    """
    if not example_name:
        return None
    example = kit_file(f"examples/{example_name}/App.jsx").read_text()
    ex_lines = {ln.strip() for ln in example.splitlines() if ln.strip()}
    model_lines = [ln.strip() for ln in (app_text or "").splitlines() if ln.strip()]
    if not model_lines:
        return None
    hits = sum(1 for ln in model_lines if ln in ex_lines)
    return round(hits / len(model_lines), 4)


# --------------------------------------------------------------------------- #
# the arm
# --------------------------------------------------------------------------- #
def system_prompt_for(state, *, with_example: bool) -> tuple[str, str | None]:
    """A1's system prompt + KIT-USAGE.md verbatim (+ the example, for T)."""
    from .arms import generic_system_prompt, playbooks_block
    parts = [generic_system_prompt(), playbooks_block(state.route["playbooks"]),
             kit_usage_block()]
    example_name = None
    if with_example:
        example_name = example_for_site(state.route["site_type"])
        parts.append(example_block(example_name))
    return "\n\n".join(parts), example_name


def run_kit_arm(state, *, with_example: bool) -> stages_mod.LoopResult:
    """The T / T0 path: A1's single-shot loop over a project that already contains the kit."""
    from .arms import baseline_messages

    opts, tracer, runner = state.opts, state.tracer, state.runner
    task = opts.task
    project = state.run_dir / "project"
    project.mkdir(parents=True, exist_ok=True)

    template = build_template(state.run_dir)
    checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)
    overlay_kit(project)
    # the same node_modules the sandbox arms use (no install step: nothing the model can write
    # changes the dependency set)
    try:
        nm = ensure_node_modules_cache()
        link = project / "node_modules"
        if not link.exists():
            link.symlink_to(nm)
    except Exception as exc:      # pragma: no cover - fallback for an odd environment
        tracer.event("note", agent="controller", message="nm_cache_unavailable",
                     error=f"{type(exc).__name__}: {exc}")

    system_prompt, example_name = system_prompt_for(state, with_example=with_example)
    tracer.event("playbook_inject", agent="controller", context_id="ctx-main",
                 names=[f"{state.opts.arm}:KIT-USAGE.md"] +
                       ([f"{state.opts.arm}:examples/{example_name}"] if example_name else []),
                 token_estimate=len(kit_usage_block()) // 4)
    tracer.event("kit_overlay", agent="controller", context_id="ctx-main",
                 kit_dir=str(KIT_DIR.relative_to(cfg.REPO_ROOT)),
                 files=list(KIT_FILES), example=example_name,
                 allowed_writes=list(ALLOWED_WRITES))

    messages = baseline_messages(task["prompt"], system_prompt)
    attempts = []
    passed = False
    last_errors: list[str] = []
    status = "FAIL"
    failure_stage = None
    tamper_counts: dict[str, int] = {}
    extra_files: list[dict] = []
    app_text = ""
    num_predict = int(opts.config.num_predict.single_shot)

    for k in range(1, MAX_ATTEMPTS + 1):
        resp = runner.call(messages, stage="code", agent="coder", context_id="ctx-main",
                           num_predict=num_predict,
                           est_tokens=sum(len(m["content"]) // 4 for m in messages),
                           call_label=f"code-attempt-{k}")
        if resp is None:
            status = "BUDGET_EXHAUSTED"
            break
        content = resp.content or ""
        messages.append({"role": "assistant", "content": content})

        extraction = extract_text(content, project, "react")
        tamper = {"kit_tamper": [], "extra_files": []}
        if extraction.ok:
            tamper = restore_template_files(project, template, extraction.files_written or [])
            for rel in tamper["kit_tamper"]:
                tamper_counts[rel] = tamper_counts.get(rel, 0) + 1
                tracer.event("kit_tamper", agent="controller", context_id="ctx-main", stage="code",
                             file=rel, attempt=k)
            for item in tamper["extra_files"]:
                extra_files.append({**item, "attempt": k})
                tracer.event("kit_extra_file", agent="controller", context_id="ctx-main",
                             stage="code", attempt=k, **item)
            app_path = project / "src" / "App.jsx"
            if app_path.exists():
                app_text = app_path.read_text(errors="replace")

        if not extraction.ok:
            chk = checks_mod.CheckResult(ok=False, stage="extract",
                                         log_text=extraction.log_text(),
                                         error_text=extraction.error)
        else:
            chk = checks_mod.check_project(project, template_dir=template, npm=opts.npm,
                                           with_runtime=True)
        tracer.event("check_result", agent="controller", context_id="ctx-main", stage="code",
                     build_ok=chk.ok and chk.stage in ("ok", "runtime"),
                     gate_ok=chk.stage != "gate", n_errors=0 if chk.ok else 1,
                     first_errors=[chk.error_text] if chk.error_text else [],
                     attempt=k, stage_failed=chk.stage, duration_ms=0)
        attempts.append({
            "attempt": k, "check_ok": chk.ok, "stage": chk.stage,
            "done_reason": resp.done_reason, "eval_count": resp.eval_count,
            "prompt_eval_count": resp.prompt_eval_count,
            "wall_seconds": round(resp.wall_seconds, 3),
            "extraction_ok": extraction.ok, "files": extraction.files_written,
            "kit_tamper": tamper["kit_tamper"], "ollama_version": state.version,
        })
        if chk.ok:
            passed = True
            status = "PASS"
            break
        last_errors = [chk.error_text or "(no output)"]
        failure_stage = {"template_default": "gate", "gate": "gate"}.get(chk.stage, chk.stage)
        if k < MAX_ATTEMPTS:
            messages.append({"role": "user",
                             "content": f"{REPAIR_PREFIX}\n\n{chk.error_text or '(no output)'}"})

    res = stages_mod.LoopResult(passed=passed, status=status, failure_stage=failure_stage,
                                finished=passed, turns=len(attempts),
                                repair_rounds=max(0, len(attempts) - 1), rollbacks=0,
                                invalid_streak=0, last_errors=last_errors)
    imports = kit_imported_names(app_text)
    kit_info = {
        "example": example_name,
        "example_similarity": example_similarity(app_text, example_name),
        "kit_tamper_events": sum(tamper_counts.values()),
        "kit_tamper_counts": tamper_counts,
        "extra_files": extra_files,
        "kit_imported_known": imports["known"],
        "kit_imported_invented": imports["invented"],
        "kit_exports_available": len(kit_exports()),
    }
    setattr(res, "attempts", attempts)
    setattr(res, "project", project)
    setattr(res, "kit", kit_info)
    setattr(res, "template_dir", template)
    # `_finalize` uses this for its definitive check (default: the pristine starter)
    state.template_dir = template
    return res


def summarize_kit(result) -> str:
    info = getattr(result, "kit", None) or {}
    if not info:
        return "no kit fields"
    return json.dumps({k: v for k, v in info.items() if k != "extra_files"}, sort_keys=True)
