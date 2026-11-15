#!/usr/bin/env python3
"""Mandatory pre-panel test: push the hand-written fixtures through EVERY arm's own pipeline.

For each arm — `A1`, `D2_KB`, `D2_TEMPLATE_LITE`, `D2_KB_TEMPLATE_LITE`, and `D2_KB_WEB` (through the
exploratory path) — and each of the four genres, this runs that arm's real pipeline, with **no model
call**:

    arm's project preparation -> frozen extractor -> (template arms: protected-file restore)
      -> check_react (build, template gate, forbidden imports, runtime) -> the nine task checks

The template arms get fixtures written **against the library** (`@/components/ui/...`); the plain arms get
the react-only fixtures. A cell passes only if the build+gate+runtime check passes **and** all nine
checks PASS (no FAIL, no NOT_FOUND).

It also verifies, once each:
  * an **unchanged starter** project fails the template gate (real build, real gate);
  * a **protected-file edit** is restored byte-for-byte and, by the registered rule, invalidates the run
    and scores it 0;
  * every import path referenced by each arm's **model-facing prompt** resolves in that arm's prepared
    project — and the plain arms' prompts reference no library path at all;
  * A1's and D2_KB's project directories from panel v1 still match the pristine template byte-for-byte
    in every file the model did not write, i.e. the plain preparation did not change.

  python3 evaluation_agent/arm_pipeline_fixtures.py        # writes logs/arm-pipeline-fixtures.txt
"""
from __future__ import annotations

import hashlib
import json
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))
sys.path.insert(0, str(REPO / "daedalus-knowledge"))

from daedalus_agent import arms as arms_mod            # noqa: E402
from daedalus_agent import checks as checks_mod        # noqa: E402
from daedalus_agent import config as cfg               # noqa: E402
from daedalus_agent import d2_prompt                   # noqa: E402
from daedalus_agent import d2_template_env as env      # noqa: E402
from daedalus_agent.sandbox import ensure_node_modules_cache  # noqa: E402
from runner.check import template_default_gate  # noqa: E402

FIXTURES = HERE / "smoke_fixtures"
GENRES = ["booking", "dashboard", "blog", "quiz"]
TASK_OF = {"booking": "dev-booking-1", "dashboard": "dev-dashboard-1",
           "blog": "dev-blog-1", "quiz": "dev-quiz-1"}
ARMS = [("A1", "plain", "primary"), ("D2_KB", "plain", "primary"),
        ("D2_TEMPLATE_LITE", "overlay", "primary"),
        ("D2_KB_TEMPLATE_LITE", "overlay", "primary"),
        ("D2_KB_WEB", "plain", "exploratory")]
OUT = REPO / "logs" / "arm-pipeline-fixtures.txt"


def response_text(genre: str, env_kind: str) -> str:
    """A synthetic model response in the frozen extractor's format."""
    if env_kind == "overlay":
        app = FIXTURES / "react_library" / genre / "App.jsx"
    else:
        app = FIXTURES / "react" / genre / "semantic" / "App.jsx"
    plain = FIXTURES / "react" / genre / "semantic"
    blocks = [(app, "src/App.jsx"), (plain / "data.js", "src/data.js"),
              (plain / "index.css", "src/index.css")]
    parts = []
    for path, target in blocks:
        parts.append(f"```jsx\n// filepath: {target}\n{path.read_text().rstrip()}\n```")
    return "\n\n".join(parts) + "\n"


def prepare(project: Path, env_kind: str, arm: str) -> None:
    if env_kind == "overlay":
        env.prepare(project, arm=arm)
    else:
        checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)
    cache = ensure_node_modules_cache()
    if not (project / "node_modules").exists():
        (project / "node_modules").symlink_to(cache)


def run_cell(arm: str, env_kind: str, genre: str, scratch: Path) -> dict:
    task = cfg.load_task(TASK_OF[genre])
    project = scratch / f"{arm}-{genre}"
    if project.exists():
        shutil.rmtree(project)
    prepare(project, env_kind, arm)

    text = response_text(genre, env_kind)
    extraction = checks_mod.extract_text(text, project, "react")
    record = {"arm": arm, "environment": env_kind, "genre": genre,
              "extract_ok": bool(extraction.ok), "files": list(extraction.files_written or [])}
    if not extraction.ok:
        record.update(ok=False, stage="extract", checks={}, error=extraction.error)
        return record

    discipline = None
    if env_kind == "overlay":
        discipline = env.restore(project, extraction.files_written)
        record["discipline"] = {k: discipline[k] for k in ("tamper", "extra_writes")}

    oc = checks_mod.check_react(project, "npm",
                                template_dir=(env.OVERLAY_DIR if env_kind == "overlay" else None))
    gate = template_default_gate(project, env.OVERLAY_DIR if env_kind == "overlay"
                                 else checks_mod.DEFAULT_TEMPLATE)
    record.update(build_ok=bool(oc.ok), stage=oc.stage,
                  gate_flagged=bool(gate.get("flagged")))
    if not oc.ok:
        record.update(ok=False, checks={},
                      error=(getattr(oc, "error_text", "") or "")[:400])
        return record

    smoke = checks_mod.run_smoke(project / "dist", site_type=task["site_type"],
                                 check_ids=list(task["checks"]), task_id=TASK_OF[genre],
                                 timeout_ms=9000)
    checks = smoke.get("checks", {})
    all_pass = (len(checks) == len(task["checks"])
                and all(v == "PASS" for v in checks.values()))
    record.update(ok=all_pass, checks=checks, score=smoke.get("score"),
                  applicable=smoke.get("applicable"))
    return record


def check_unchanged_starter_fails(scratch: Path) -> dict:
    """A real build + the real gate: the prepared placeholder must be flagged."""
    project = scratch / "gate-unchanged"
    if project.exists():
        shutil.rmtree(project)
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    oc = checks_mod.check_react(project, "npm", template_dir=env.OVERLAY_DIR)
    gate = template_default_gate(project, env.OVERLAY_DIR)
    return {"ok": (not oc.ok) and oc.stage == "template_default",
            "stage": oc.stage, "gate_flagged": bool(gate.get("flagged")),
            "template_app": bool(gate.get("template_app"))}


def check_tamper(scratch: Path) -> dict:
    """A protected-file edit is restored byte-for-byte and, by the rule, invalidates the run."""
    project = scratch / "tamper"
    if project.exists():
        shutil.rmtree(project)
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    target = project / "src" / "components" / "ui" / "layout.jsx"
    original = hashlib.sha256(target.read_bytes()).hexdigest()
    target.write_text("// model edit\n" + target.read_text())
    out = env.restore(project, ["src/components/ui/layout.jsx"])
    restored = hashlib.sha256(target.read_bytes()).hexdigest() == original
    valid, score, fraction, passed = arms_mod.apply_template_discipline(
        True, 9, 1.0, True, out)
    return {"ok": out["tamper"] == ["src/components/ui/layout.jsx"] and restored
            and (valid, score) == (False, 0),
            "tamper": out["tamper"], "restored_byte_for_byte": restored,
            "rule_result": {"valid": valid, "smoke_score": score}}


def check_prompt_imports(scratch: Path) -> list[dict]:
    """Every import path an arm's prompt names must resolve in that arm's prepared project."""
    rows = []
    for arm, env_kind, _path in ARMS:
        task_id = "dev-booking-1"                     # the sheet is chosen by site type; booking = 'other'
        task = cfg.load_task(task_id)
        if arm == "A1":
            prompt = arms_mod.generic_system_prompt() + "\n\n" + arms_mod.playbooks_block(
                __import__("daedalus_agent.router", fromlist=["route"]).route(task["prompt"])["playbooks"])
        else:
            prompt = d2_prompt.assemble(arm, task_id, task["site_type"], "BASE").system_prompt
        project = scratch / f"prompt-{arm}"
        if not project.exists():
            prepare(project, env_kind, arm)
        paths = env.prompt_import_paths(prompt)
        unresolved = [p for p in paths if not env.resolves_in_project(p, project)]
        rows.append({"arm": arm, "environment": env_kind, "import_paths": paths,
                     "unresolved": unresolved, "ok": not unresolved})
    return rows


def check_plain_projects_unchanged() -> dict:
    """Panel v1's A1/D2_KB projects: every file the model did NOT write still equals the template."""
    template = env.template_manifest()
    rows = []
    for run in ["A1/dev-booking-1/trial-1", "A1/dev-booking-1/trial-2", "A1/dev-booking-1/trial-3",
                "D2_KB/dev-booking-1/trial-1"]:
        project = REPO / "agent-system" / "runs" / run / "project"
        if not project.exists():
            continue
        written = set()
        trial = json.loads((project.parent / "trial.json").read_text())
        for a in trial.get("attempts") or []:
            written.update(a.get("files") or [])
        manifest = env.file_manifest(project)
        mismatched = [rel for rel, digest in manifest.items()
                      if rel not in written and template.get(rel) not in (None, digest)]
        missing = [rel for rel in template if rel not in manifest and rel not in written]
        rows.append({"run": run, "files": len(manifest), "model_written": len(written),
                     "mismatched_untouched_files": mismatched, "missing_template_files": missing,
                     "ok": not mismatched and not missing})
    return {"ok": bool(rows) and all(r["ok"] for r in rows), "rows": rows}


def main() -> int:
    scratch = Path(tempfile.mkdtemp(prefix="arm-pipeline-"))
    lines = ["mandatory pre-panel arm-pipeline fixture test (no model calls)",
             f"library overlay digest: {env.overlay_digest()}", ""]
    failures = []

    lines.append("== 1. four fixtures x five arms ==")
    for arm, env_kind, path in ARMS:
        rows = [run_cell(arm, env_kind, g, scratch) for g in GENRES]
        good = sum(1 for r in rows if r.get("ok"))
        lines.append(f"\n-- {arm} ({env_kind} environment, {path} path): {good}/4 --")
        for r in rows:
            verdict = "PASS" if r.get("ok") else "FAIL"
            checks = r.get("checks") or {}
            failing = [k for k, v in checks.items() if v != "PASS"]
            lines.append(f"   [{verdict}] {r['genre']:<9} build={r.get('build_ok')} "
                         f"stage={r.get('stage'):<16} extract={r.get('extract_ok')} "
                         f"score={r.get('score')}/{r.get('applicable')} "
                         f"failing={failing or '-'}"
                         + (f"  TAMPER={r['discipline']['tamper']}" if r.get("discipline") else ""))
            if not r.get("ok"):
                lines.append(f"        error: {(r.get('error') or '')[:300]}")
        if good != 4:
            failures.append(f"{arm}: {good}/4 fixtures passed")

    lines.append("\n== 2. an unchanged starter page must fail the gate ==")
    gate = check_unchanged_starter_fails(scratch)
    lines.append(f"   [{'PASS' if gate['ok'] else 'FAIL'}] stage={gate['stage']} "
                 f"gate_flagged={gate['gate_flagged']} template_app={gate['template_app']}")
    if not gate["ok"]:
        failures.append("unchanged starter did not fail the gate")

    lines.append("\n== 3. a protected-file edit is restored and invalidates the run ==")
    tamper = check_tamper(scratch)
    lines.append(f"   [{'PASS' if tamper['ok'] else 'FAIL'}] tamper={tamper['tamper']} "
                 f"restored_byte_for_byte={tamper['restored_byte_for_byte']} "
                 f"rule={tamper['rule_result']}")
    if not tamper["ok"]:
        failures.append("tamper detection/restore/invalidation failed")

    lines.append("\n== 4. every import path in each arm's prompt resolves in its project ==")
    for row in check_prompt_imports(scratch):
        lines.append(f"   [{'PASS' if row['ok'] else 'FAIL'}] {row['arm']:<22}{row['environment']:<9}"
                     f"paths={row['import_paths'] or '-'} unresolved={row['unresolved'] or '-'}")
        if not row["ok"]:
            failures.append(f"{row['arm']}: unresolved prompt imports {row['unresolved']}")

    lines.append("\n== 5. plain arms' projects are unchanged (panel v1 dirs vs the pristine template) ==")
    plain = check_plain_projects_unchanged()
    for r in plain["rows"]:
        lines.append(f"   [{'PASS' if r['ok'] else 'FAIL'}] {r['run']:<34} files={r['files']} "
                     f"model_written={r['model_written']} "
                     f"mismatched={r['mismatched_untouched_files'] or '-'} "
                     f"missing={r['missing_template_files'] or '-'}")
    if not plain["ok"]:
        failures.append("plain-arm project preparation changed")

    lines.append("")
    lines.append("RESULT: " + ("ALL GATES PASS" if not failures else "FAILURES: " + "; ".join(failures)))
    text = "\n".join(lines) + "\n"
    OUT.write_text(text)
    print(text)
    print(f"wrote {OUT.relative_to(REPO)}")
    shutil.rmtree(scratch, ignore_errors=True)
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
