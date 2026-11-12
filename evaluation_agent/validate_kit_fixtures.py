#!/usr/bin/env python3
"""Stage 16 — put the five hand-written kit examples through the REAL pipeline, before any run.

For each example the script builds the project exactly as an arm-T run does (pristine starter +
kit overlay + the example's App.jsx/data.js as the model's answer) and runs:

  * the real build + the TEMPLATE_DEFAULT gate, against the composed kit template;
  * the real `smoke_v2` checks and `smoke_crud`, with the checks of the dev task that resembles
    the example (so `tasks` and `lms` also get C1-C5).

A correct example must pass everything. If one fails, the integration or the checker is wrong:
report which check and why — do NOT change any checker.

  python evaluation_agent/validate_kit_fixtures.py [--workdir DIR]
"""
from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

AGENT_SYSTEM = HERE.parent / "agent-system"
sys.path.insert(0, str(AGENT_SYSTEM))

from daedalus_agent import arm_kit, checks as checks_mod, config as cfg  # noqa: E402
import smoke_v2  # noqa: E402

# example -> (site_type the router would give, dev task whose checks we apply)
CASES = [
    ("ecommerce", "ecommerce", "dev-ecom-V1"),
    ("portfolio", "portfolio", "dev-portfolio-1"),
    ("landing", "landing", "dev-landing-1"),
    ("tasks", "other", "dev-tasks-1"),
    ("lms", "other", "dev-lms-1"),
]


def build_case(name: str, workdir: Path) -> tuple[Path, Path]:
    case = workdir / name
    if case.exists():
        shutil.rmtree(case)
    case.mkdir(parents=True)
    template = arm_kit.build_template(case)              # starter + kit overlay
    project = case / "project"
    checks_mod.prepare_react_project(project, checks_mod.DEFAULT_TEMPLATE)
    arm_kit.overlay_kit(project)
    nm = project / "node_modules"
    if not nm.exists():
        nm.symlink_to(ensure_nm_cache())
    for rel in arm_kit.example_files(name):              # the example IS the answer
        shutil.copyfile(arm_kit.kit_file(rel), project / "src" / Path(rel).name)
    return project, template


def ensure_nm_cache() -> Path:
    from daedalus_agent.sandbox import ensure_node_modules_cache
    return ensure_node_modules_cache()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--workdir", default=None)
    ap.add_argument("--crud-version", default="v2", choices=["v1", "v2"])
    args = ap.parse_args()
    global CRUD_VERSION
    CRUD_VERSION = args.crud_version
    workdir = Path(args.workdir) if args.workdir else (HERE.parent / "logs" / ".kit-fixtures")
    workdir.mkdir(parents=True, exist_ok=True)

    failures = 0
    print(f"kit: {arm_kit.KIT_DIR}")
    print(f"kit exports: {len(arm_kit.kit_exports())} names")
    for name, site_type, task_id in CASES:
        task = cfg.load_task(task_id)
        project, template = build_case(name, workdir)
        chk = checks_mod.check_project(project, template_dir=template, with_runtime=True)
        gate = checks_mod.template_default_gate(project, template)
        smoke = smoke_v2.run_smoke(project / "dist", site_type=site_type,
                                   check_ids=list(task["checks"]), timeout_ms=9000,
                                   task_id=task_id, crud_version=CRUD_VERSION)
        failed = [c for c, v in smoke["checks"].items() if v != "PASS"]
        ok = chk.ok and not gate["flagged"] and not failed
        failures += 0 if ok else 1
        print(f"\n=== examples/{name}  (as {task_id}, site_type={site_type})")
        print(f"  build+gate+runtime: ok={chk.ok} stage={chk.stage}"
              + (f" errors={chk.errors[:2]}" if chk.errors else ""))
        print(f"  gate: flagged={gate['flagged']} template_app={gate['template_app']} "
              f"unreachable={gate['unreachable_code']}")
        print(f"  forbidden imports: {chk.forbidden_ok}")
        print(f"  smoke: {smoke['score']}/{smoke['applicable']} (nf={smoke['not_found']})  "
              f"{smoke['checks']}")
        if failed:
            for c in failed:
                print(f"    !! {c}: {smoke['details'].get(c)}")
        print(f"  RESULT: {'OK' if ok else 'FAILED'}")
    print(f"\n{len(CASES) - failures}/{len(CASES)} examples pass the real pipeline")
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
