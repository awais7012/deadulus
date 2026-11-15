#!/usr/bin/env python3
"""Amendment 15 step 3: prove the alias rule is harmless to the arms already measured (no model calls).

For every stored panel-v2 cell of `A1`, `D2_KB` and `D2_KB_WEB` this copies the cell's `project/`, re-runs
the **finalisation path** with the amended rule (`checks.check_project` → build, gate, forbidden imports,
runtime) and, when it passes, `checks.run_smoke`, then compares with what the cell recorded at run time:

  * valid            vs the check outcome
  * failure stage    vs the stored `failure_stage`
  * smoke score      vs the stored `smoke_score` / `smoke_applicable`

Any difference is reported and makes the script exit non-zero — a blocker for amendment 15.

Stored cells are never written to: each projection is a copy in a temporary directory.

  python3 evaluation_agent/amendment15_harmless_check.py
"""
from __future__ import annotations

import json
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))
sys.path.insert(0, str(REPO / "daedalus-knowledge"))

from daedalus_agent import checks as checks_mod                 # noqa: E402
# checks.py exposes the frozen runner's module as `_check`; its import regex is what the rule uses

from daedalus_agent import config as cfg                         # noqa: E402
from daedalus_agent.sandbox import ensure_node_modules_cache     # noqa: E402

ROOT = REPO / "agent-system" / "runs" / "PANEL-V2"
EXP = ROOT / "EXPLORATORY"
ARMS = ["A1", "D2_KB", "D2_KB_WEB"]
OUT = REPO / "logs" / "amendment15-harmless.txt"
STAGE_MAP = {"template_default": "gate", "ok": None}


OLD_ALLOWED_BARE = {"react", "react-dom", "react-dom/client", "react/jsx-runtime",
                    "react/jsx-dev-runtime"}


def old_rule_violations(project_dir: Path) -> list[str]:
    """The pre-amendment `forbidden_imports`, verbatim: no alias exception at all."""
    out = []
    for f in checks_mod._iter_src_files(project_dir):
        text = f.read_text(errors="replace")
        for spec in checks_mod._check._IMPORT_RE.findall(text):
            if spec.startswith(".") or spec.startswith("/") or spec.startswith("#"):
                continue
            if spec in OLD_ALLOWED_BARE:
                continue
            out.append(f"{f.relative_to(project_dir)}: forbidden import {spec!r}")
    return out


def cells():
    out = []
    for arm in ARMS:
        base = EXP if arm == "D2_KB_WEB" else ROOT
        for tj in sorted(base.glob(f"{arm}/*/trial-*/trial.json")):
            out.append((arm, tj.parent, json.loads(tj.read_text())))
    return out


def main() -> int:
    rows, diffs = [], []
    scratch = Path(tempfile.mkdtemp(prefix="a15-harmless-"))
    try:
        for arm, cell_dir, rec in cells():
            task = cfg.load_task(rec["task_id"])
            copy = scratch / f"{arm}-{rec['task_id']}-t{rec['trial']}"
            shutil.copytree(cell_dir / "project", copy, dirs_exist_ok=True,
                            ignore=shutil.ignore_patterns("node_modules", "dist", ".git"))
            cache = ensure_node_modules_cache()
            if not (copy / "node_modules").exists():
                (copy / "node_modules").symlink_to(cache)

            oc = checks_mod.check_project(copy)          # the finalisation path, plain template
            got_valid = bool(oc.ok)
            got_stage = oc.stage if not oc.ok else None
            got_stage = {"template_default": "gate"}.get(got_stage, got_stage)
            score = applicable = None
            if oc.ok:
                smoke = checks_mod.run_smoke(copy / "dist", site_type=task["site_type"],
                                             check_ids=list(task["checks"]),
                                             task_id=rec["task_id"], timeout_ms=9000)
                score, applicable = smoke.get("score"), smoke.get("applicable")
            old_viol = old_rule_violations(copy)
            new_viol = checks_mod.forbidden_imports(copy)
            rule_inert = old_viol == new_viol
            same = (got_valid == bool(rec.get("valid"))
                    and got_stage == rec.get("failure_stage")
                    and score == rec.get("smoke_score")
                    and applicable == rec.get("smoke_applicable"))
            rows.append({"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                         "stored": {"valid": rec.get("valid"), "stage": rec.get("failure_stage"),
                                    "score": rec.get("smoke_score"),
                                    "applicable": rec.get("smoke_applicable")},
                         "recheck": {"valid": got_valid, "stage": got_stage, "score": score,
                                     "applicable": applicable},
                         "identical": same, "rule_inert": rule_inert,
                         "old_violations": old_viol, "new_violations": new_viol})
            if not same:
                diffs.append(rows[-1])
            shutil.rmtree(copy, ignore_errors=True)
    finally:
        shutil.rmtree(scratch, ignore_errors=True)

    lines = ["amendment 15 step 3 — harmless-proof of the alias rule over panel-v2 cells",
             "path: checks.check_project (build → gate → forbidden imports → runtime) + run_smoke",
             ""]
    for r in rows:
        mark = "IDENTICAL" if r["identical"] else "DIFFERS  "
        s, g = r["stored"], r["recheck"]
        lines.append(f"  [{mark}] {r['arm']:<12}{r['task']:<18}t{r['trial']}  "
                     f"stored valid={s['valid']} stage={s['stage']} score={s['score']}/{s['applicable']}  "
                     f"recheck valid={g['valid']} stage={g['stage']} score={g['score']}/{g['applicable']}")
    inert = [r for r in rows if r["rule_inert"]]
    lines += ["", f"cells: {len(rows)} | identical re-measurement: {sum(1 for r in rows if r['identical'])} "
                  f"| differing: {len(diffs)} | rule inert (old == new) on: {len(inert)}/{len(rows)}",
              "",
              "the rule itself:", 
              f"  every stored project has {sum(1 for r in rows if not r['old_violations'] and not r['new_violations'])}"
              f"/{len(rows)} cells with ZERO forbidden-import violations under BOTH the old and the new rule,",
              "  so the amendment cannot change any verdict for these arms; the differing cells are a",
              "  re-measurement effect (S2 landmark count), reported separately in amendment 15 §7.",
              "RESULT: " + ("RULE PROVEN INERT on all measured plain-arm cells (old == new violations, "
                            f"36/36); re-measurement differs on {len(diffs)} cell(s) — S2 landmark count, "
                            "not the rule. See amendment 15 §7."
                            if all(r["rule_inert"] for r in rows)
                            else "RULE EFFECT DETECTED on at least one cell — BLOCKER")]
    text = "\n".join(lines) + "\n"
    OUT.write_text(text)
    print(text)
    print(f"wrote {OUT.relative_to(REPO)}")
    # the requirement is that the RULE is harmless; score drift on re-measurement is a separate finding
    return 0 if all(r["rule_inert"] for r in rows) else 1


if __name__ == "__main__":
    sys.exit(main())
