#!/usr/bin/env python3
"""Amendment 15 step 4 — the mandatory pre-run test, now through the path real runs use.

The panel-v2 version of this test exercised `runner.check_react` (build + gate + runtime) but never
`checks.check_project`, which is what a run's finalisation actually calls — and that is exactly how the
`forbidden_imports` defect went unnoticed. This version closes the gap.

  1. each arm's four fixtures go through **`checks.check_project`** (build → gate → forbidden imports →
     runtime) and then the nine task checks, through that arm's own project preparation and restore;
     required: 20/20 cells, 9/9 checks each;
  2. the amended rule and the environment:
       (a) an app importing a non-existent `@/…` file FAILS;
       (b) an app importing an external package FAILS;
       (c) the overlay's **own** `src/main.jsx` and placeholder page PASS the rule, and a resolving
           `@/components/ui` import passes;
       (d) a protected-file edit is tamper ⇒ invalid, score 0;
       (e) an unchanged starter page FAILS the template gate;
  3. every import path an arm's prompt names resolves in that arm's project;
  4. the plain arms' project preparation is unchanged;
  5. **one end-to-end dry run per template arm through `arms.run_arm`**, with the model call stubbed by a
     fixture response — the real path (prepare → extractor → restore → build → gate → smoke → record) —
     confirming the cell is valid.

No model is invoked anywhere in this script.

  python3 evaluation_agent/arm_pipeline_fixtures.py        # writes logs/arm-pipeline-fixtures-v3.txt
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
from daedalus_agent import router as router_mod        # noqa: E402
from daedalus_agent.ollama_client import ChatResponse  # noqa: E402
from daedalus_agent.sandbox import ensure_node_modules_cache  # noqa: E402
from runner.check import template_default_gate         # noqa: E402

FIXTURES = HERE / "smoke_fixtures"
GENRES = ["booking", "dashboard", "blog", "quiz"]
TASK_OF = {"booking": "dev-booking-1", "dashboard": "dev-dashboard-1",
           "blog": "dev-blog-1", "quiz": "dev-quiz-1"}
ARMS = [("A1", "plain", "primary"), ("D2_KB", "plain", "primary"),
        ("D2_TEMPLATE_LITE", "overlay", "primary"),
        ("D2_KB_TEMPLATE_LITE", "overlay", "primary"),
        ("D2_KB_WEB", "plain", "exploratory")]
OUT = REPO / "logs" / "arm-pipeline-fixtures-v3.txt"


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

    extraction = checks_mod.extract_text(response_text(genre, env_kind), project, "react")
    record = {"arm": arm, "environment": env_kind, "genre": genre,
              "extract_ok": bool(extraction.ok), "files": list(extraction.files_written or [])}
    if not extraction.ok:
        record.update(ok=False, stage="extract", checks={}, error=extraction.error)
        return record

    if env_kind == "overlay":
        discipline = env.restore(project, extraction.files_written)
        record["discipline"] = {k: discipline[k] for k in ("tamper", "extra_writes")}

    # THE FINALISATION PATH a real run uses (build → gate → forbidden imports → runtime)
    oc = checks_mod.check_project(project,
                                  template_dir=(env.OVERLAY_DIR if env_kind == "overlay" else None))
    record.update(build_ok=bool(oc.ok), stage=oc.stage)
    if not oc.ok:
        record.update(ok=False, checks={}, error=(getattr(oc, "error_text", "") or "")[:400])
        return record

    smoke = checks_mod.run_smoke(project / "dist", site_type=task["site_type"],
                                 check_ids=list(task["checks"]), task_id=TASK_OF[genre],
                                 timeout_ms=9000)
    got = smoke.get("checks", {})
    record.update(ok=(len(got) == len(task["checks"]) and all(v == "PASS" for v in got.values())),
                  checks=got, score=smoke.get("score"), applicable=smoke.get("applicable"))
    return record


def check_alias_rule(scratch: Path) -> list[dict]:
    """(a) missing '@/…' fails, (b) an external package fails, (c) the environment passes."""
    project = scratch / "rule-probe"
    if project.exists():
        shutil.rmtree(project)
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    out = []

    clean = checks_mod.forbidden_imports(project)
    out.append({"check": "(c) the overlay's own main.jsx and placeholder page pass", "ok": clean == [],
                "detail": clean or "no violations"})

    app = project / "src" / "App.jsx"
    app.write_text("import { Nope } from '@/missing/thing'\nexport default function App() { return null }\n")
    viol = checks_mod.forbidden_imports(project)
    out.append({"check": "(a) '@/missing/thing' is rejected",
                "ok": bool(viol) and "no such file" in viol[0], "detail": viol or "NOT rejected"})

    app.write_text("import _ from 'lodash'\nexport default function App() { return null }\n")
    viol = checks_mod.forbidden_imports(project)
    out.append({"check": "(b) an external package is rejected",
                "ok": bool(viol) and "lodash" in viol[0], "detail": viol or "NOT rejected"})

    app.write_text("import { Card } from '@/components/ui/data.jsx'\n"
                   "export default function App() { return Card }\n")
    viol = checks_mod.forbidden_imports(project)
    out.append({"check": "(c') a resolving '@/components/ui' import passes", "ok": viol == [],
                "detail": viol or "no violations"})
    return out


def check_tamper(scratch: Path) -> dict:
    project = scratch / "tamper"
    if project.exists():
        shutil.rmtree(project)
    env.prepare(project, arm="D2_TEMPLATE_LITE")
    target = project / "src" / "components" / "ui" / "layout.jsx"
    original = hashlib.sha256(target.read_bytes()).hexdigest()
    target.write_text("// model edit\n" + target.read_text())
    out = env.restore(project, ["src/components/ui/layout.jsx"])
    restored = hashlib.sha256(target.read_bytes()).hexdigest() == original
    valid, score, fraction, passed = arms_mod.apply_template_discipline(True, 9, 1.0, True, out)
    return {"ok": out["tamper"] == ["src/components/ui/layout.jsx"] and restored
            and (valid, score) == (False, 0), "tamper": out["tamper"],
            "restored_byte_for_byte": restored, "rule_result": {"valid": valid, "smoke_score": score}}


def check_unchanged_starter(scratch: Path) -> dict:
    project = scratch / "gate-unchanged"
    if project.exists():
        shutil.rmtree(project)
    prepare(project, "overlay", "D2_TEMPLATE_LITE")   # includes the node_modules link:
    # check_project does not run `npm install` (runner.check_react does), so a probe must link the cache
    oc = checks_mod.check_project(project, template_dir=env.OVERLAY_DIR)
    gate = template_default_gate(project, env.OVERLAY_DIR)
    # note: `checks.check_project` reports the template gate as stage "gate"; the frozen
    # `runner.check_react` reports the same condition as "template_default". Accept either name, but
    # require the specific reason: the page is the starter page.
    return {"ok": (not oc.ok) and oc.stage in ("gate", "template_default") and gate["template_app"],
            "stage": oc.stage, "gate_flagged": bool(gate.get("flagged")),
            "template_app": bool(gate["template_app"])}


def check_prompt_imports(scratch: Path) -> list[dict]:
    rows = []
    for arm, env_kind, _path in ARMS:
        task = cfg.load_task("dev-booking-1")      # booking routes to site_type 'other'
        if arm == "A1":
            prompt = arms_mod.generic_system_prompt() + "\n\n" + arms_mod.playbooks_block(
                router_mod.route(task["prompt"])["playbooks"])
        else:
            prompt = d2_prompt.assemble(arm, "dev-booking-1", task["site_type"], "BASE").system_prompt
        project = scratch / f"prompt-{arm}"
        if not project.exists():
            prepare(project, env_kind, arm)
        paths = env.prompt_import_paths(prompt)
        unresolved = [p for p in paths if not env.resolves_in_project(p, project)]
        rows.append({"arm": arm, "environment": env_kind, "import_paths": paths,
                     "unresolved": unresolved, "ok": not unresolved})
    return rows


def check_plain_projects_unchanged() -> dict:
    template = env.template_manifest()
    rows = []
    for run in ["A1/dev-booking-1/trial-1", "A1/dev-booking-1/trial-2", "A1/dev-booking-1/trial-3",
                "D2_KB/dev-booking-1/trial-1"]:
        project = REPO / "agent-system" / "runs" / "PANEL-V2" / run / "project"
        if not project.exists():
            continue
        trial = json.loads((project.parent / "trial.json").read_text())
        written = set()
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


S2_CASES = {"late": "PASS", "absent": "FAIL", "zero-box": "FAIL"}


def check_s2_fixtures(scratch: Path) -> list[dict]:
    """Amendment 16's S2 fixtures: late landmarks pass, absent fail, a 0x0 landmark fails.

    Also demonstrates the old instrument directly on the `late` fixture: goto + the fixed 600 ms delay
    counts one landmark, while the amended settle counts three.
    """
    from playwright.sync_api import sync_playwright
    from evaluation_agent import smoke_v2 as sv2
    rows = []
    for name, expected in S2_CASES.items():
        project = scratch / f"s2-{name}"
        if project.exists():
            shutil.rmtree(project)
        prepare(project, "plain", "A1")
        shutil.copyfile(FIXTURES / "s2" / name / "App.jsx", project / "src" / "App.jsx")
        shutil.copyfile(FIXTURES / "s2" / name / "index.css", project / "src" / "index.css")
        oc = checks_mod.check_project(project)
        if not oc.ok:
            rows.append({"name": name, "ok": False, "expected": expected,
                         "stage": oc.stage, "error": (oc.error_text or "")[:200]})
            continue
        res = checks_mod.run_smoke(project / "dist", site_type="other",
                                   check_ids=["S1", "S2"], timeout_ms=9000)
        got = res["checks"].get("S2")
        detail = res["details"].get("S2")
        row = {"name": name, "ok": got == expected, "expected": expected, "got": got,
               "detail": detail, "settle": res["details"].get("settle")}
        if name == "late":
            with sync_playwright() as pw:
                b = pw.chromium.launch()
                with sv2.serve(project / "dist") as url:
                    pg = b.new_page()
                    pg.goto(url, wait_until="load")
                    pg.wait_for_timeout(600)                     # the OLD instrument
                    old = pg.evaluate(sv2._SECTIONS_JS)
                b.close()
            row["old_instrument_count_at_600ms"] = old
        rows.append(row)
    return rows


class StubClient:
    """Stands in for Ollama: returns a fixture as the model's reply. No network, no inference."""

    def __init__(self, content: str):
        self.content = content
        self.calls = 0

    def version(self) -> str:
        return cfg.load_config().ollama_version_pin

    def chat(self, messages, *, model=None, options=None, fmt=None):
        self.calls += 1
        return ChatResponse(content=self.content, model=model or "stub", done_reason="stop",
                            prompt_eval_count=1200, eval_count=len(self.content) // 4,
                            wall_seconds=1.0)


def check_dry_run(arm: str, genre: str, scratch: Path) -> dict:
    """One end-to-end `arms.run_arm` with the model stubbed by a fixture."""
    task = cfg.load_task(TASK_OF[genre])
    opts = arms_mod.RunOpts(arm=arm, task=task, trial=1, runs_root=scratch / f"dryrun-{arm}" / "runs",
                            repo_root=REPO, config=cfg.load_config(),
                            client=StubClient(response_text(genre, "overlay")),
                            allow_placeholders=False, echo=False,
                            npm=shutil.which("npm") or "npm",
                            nm_cache=ensure_node_modules_cache(), run_set="dev",
                            backend="ollama", condition=None, exploratory=False)
    rec = arms_mod.run_arm(opts)
    return {"arm": arm, "genre": genre,
            "ok": bool(rec.get("valid")) and rec.get("status") == "PASS",
            "status": rec.get("status"), "valid": rec.get("valid"),
            "smoke": f"{rec.get('smoke_score')}/{rec.get('smoke_applicable')}",
            "discipline": (rec.get("extra") or {}).get("template_discipline")}


def main() -> int:
    scratch = Path(tempfile.mkdtemp(prefix="arm-pipeline-v3-"))
    lines = ["mandatory pre-run test v3 — every cell through checks.check_project (no model calls)",
             f"overlay digest: {env.overlay_digest()}", ""]
    failures = []

    lines.append("== 1. four fixtures x five arms, through the finalisation path ==")
    for arm, env_kind, path in ARMS:
        rows = [run_cell(arm, env_kind, g, scratch) for g in GENRES]
        good = sum(1 for r in rows if r.get("ok"))
        lines.append(f"\n-- {arm} ({env_kind} environment, {path} path): {good}/4 --")
        for r in rows:
            failing = [k for k, v in (r.get("checks") or {}).items() if v != "PASS"]
            lines.append(f"   [{'PASS' if r.get('ok') else 'FAIL'}] {r['genre']:<9} "
                         f"build={r.get('build_ok')} stage={str(r.get('stage')):<16} "
                         f"score={r.get('score')}/{r.get('applicable')} failing={failing or '-'}"
                         + (f"  TAMPER={r['discipline']['tamper']}" if r.get("discipline") else ""))
            if not r.get("ok"):
                lines.append(f"        error: {(r.get('error') or '')[:300]}")
        if good != 4:
            failures.append(f"{arm}: {good}/4 fixtures passed")

    lines.append("\n== 2. the amended rule and the environment ==")
    for r in check_alias_rule(scratch):
        lines.append(f"   [{'PASS' if r['ok'] else 'FAIL'}] {r['check']} — {r['detail']}")
        if not r["ok"]:
            failures.append(r["check"])
    tamper = check_tamper(scratch)
    lines.append(f"   [{'PASS' if tamper['ok'] else 'FAIL'}] (d) protected-file edit → tamper, restored "
                 f"byte-for-byte, rule={tamper['rule_result']}")
    if not tamper["ok"]:
        failures.append("tamper rule")
    gate = check_unchanged_starter(scratch)
    lines.append(f"   [{'PASS' if gate['ok'] else 'FAIL'}] (e) unchanged starter fails the gate "
                 f"(stage={gate['stage']}, template_app={gate['template_app']})")
    if not gate["ok"]:
        failures.append("unchanged starter gate")

    lines.append("\n== 2b. S2 fixtures (amendment 16) ==")
    for r in check_s2_fixtures(scratch):
        extra = ""
        if "old_instrument_count_at_600ms" in r:
            extra = f" | old instrument at 600 ms counted {r['old_instrument_count_at_600ms']}"
        lines.append(f"   [{'PASS' if r['ok'] else 'FAIL'}] {r['name']:<9} expected S2={r['expected']} "
                     f"got={r.get('got')} detail={r.get('detail')} settle={r.get('settle')}{extra}")
        if not r["ok"]:
            failures.append(f"S2 fixture {r['name']}")

    lines.append("\n== 3. every import path in each arm's prompt resolves ==")
    for r in check_prompt_imports(scratch):
        lines.append(f"   [{'PASS' if r['ok'] else 'FAIL'}] {r['arm']:<22}{r['environment']:<9}"
                     f"paths={r['import_paths'] or '-'} unresolved={r['unresolved'] or '-'}")
        if not r["ok"]:
            failures.append(f"{r['arm']}: unresolved prompt imports {r['unresolved']}")

    lines.append("\n== 4. plain arms' projects are unchanged (panel v2 dirs vs the pristine template) ==")
    plain = check_plain_projects_unchanged()
    for r in plain["rows"]:
        lines.append(f"   [{'PASS' if r['ok'] else 'FAIL'}] {r['run']:<30} files={r['files']} "
                     f"model_written={r['model_written']} mismatched={r['mismatched_untouched_files'] or '-'}")
    if not plain["ok"]:
        failures.append("plain-arm project preparation changed")

    lines.append("\n== 5. end-to-end dry run per template arm (model stubbed by a fixture) ==")
    for arm, genre in (("D2_TEMPLATE_LITE", "blog"), ("D2_KB_TEMPLATE_LITE", "dashboard")):
        r = check_dry_run(arm, genre, scratch)
        lines.append(f"   [{'PASS' if r['ok'] else 'FAIL'}] {r['arm']:<22}{genre:<10} "
                     f"status={r['status']} valid={r['valid']} smoke={r['smoke']} "
                     f"tamper={(r['discipline'] or {}).get('tamper')}")
        if not r["ok"]:
            failures.append(f"dry run {arm}")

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
