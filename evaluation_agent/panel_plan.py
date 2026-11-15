#!/usr/bin/env python3
"""The frozen panel allocation: exactly 48 primary cells and 12 exploratory cells.

Deterministic and model-free. It enumerates the schedule the harness's `_plan_cells` will produce for
each invocation, and for every cell records the exposure the arm will receive (knowledge ids, token
count, component count), so the freeze manifest can carry an auditable allocation rather than a claim.

Primary  : A1, D2_KB, D2_TEMPLATE_LITE, D2_KB_TEMPLATE_LITE  x 4 dev tasks x 3 trials = 48
Exploratory: D2_KB_WEB                                        x 4 dev tasks x 3 trials = 12
Total    : 60

  python3 evaluation_agent/panel_plan.py            # writes logs/panel-plan.txt and .json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))
sys.path.insert(0, str(REPO / "daedalus-knowledge"))

from daedalus_agent import arms as arms_mod      # noqa: E402
from daedalus_agent import cli as cli_mod        # noqa: E402
from daedalus_agent import config as cfg         # noqa: E402
from daedalus_agent import d2_prompt             # noqa: E402

TASKS = ["dev-booking-1", "dev-dashboard-1", "dev-blog-1", "dev-quiz-1"]
TRIALS = [1, 2, 3]
OUT_TXT = REPO / "logs" / "panel-plan.txt"
OUT_JSON = REPO / "logs" / "panel-plan.json"


def exposure(arm: str, task_id: str, site_type: str) -> dict:
    if arm == "A1":
        return {"kb_ids": [], "kb_tokens": 0, "components_shown": 0, "kb_strategy": "none"}
    a = d2_prompt.assemble(arm, task_id, site_type, "BASE")
    return {"kb_ids": a.kb_ids, "kb_tokens": a.kb_tokens, "components_shown": a.components_shown,
            "kb_strategy": ("knowledge+sheet" if d2_prompt.uses_knowledge(arm) and d2_prompt.uses_library(arm)
                            else "knowledge" if d2_prompt.uses_knowledge(arm) else "sheet")}


def cells(arms: list[str]) -> list[dict]:
    out = []
    for task_id in TASKS:
        site = cfg.load_task(task_id)["site_type"]
        for trial in TRIALS:
            for arm in arms:
                out.append({"arm": arm, "task_id": task_id, "trial": trial, "seed": trial,
                            "site_type": site, **exposure(arm, task_id, site)})
    return out


def main() -> int:
    primary_arms = arms_mod.PANEL_PRIMARY_ARMS
    exploratory_arms = arms_mod.D2_EXPLORATORY_ARMS
    primary = cells(primary_arms)
    exploratory = cells(exploratory_arms)

    # the same enumeration the harness uses, to prove the counts agree with it
    harness_primary = sum(1 for _ in cli_mod._plan_cells(primary_arms,
                                                         [cfg.load_task(t) for t in TASKS], TRIALS))
    harness_exploratory = sum(1 for _ in cli_mod._plan_cells(exploratory_arms,
                                                             [cfg.load_task(t) for t in TASKS], TRIALS))
    assert harness_primary == 48 and harness_exploratory == 12, (harness_primary, harness_exploratory)
    assert len(primary) == 48 and len(exploratory) == 12

    lines = ["frozen panel allocation (deterministic, no model calls)",
             f"primary arms : {primary_arms}",
             f"exploratory  : {exploratory_arms} (isolated runs root, never selectable on the primary path)",
             f"tasks        : {TASKS}",
             f"trials/seeds : {TRIALS}  (seed = trial number, per config.agent_config.json options.seed_rule)",
             f"primary cells: {len(primary)}   exploratory cells: {len(exploratory)}   total: "
             f"{len(primary) + len(exploratory)}",
             f"harness enumeration agrees: {harness_primary} + {harness_exploratory}",
             "",
             f"{'#':>3}  {'arm':<22}{'task':<18}{'trial':>5}{'seed':>5}  {'kb tok':>7}{'comps':>6}  kb ids"]
    for n, c in enumerate(primary, 1):
        ids = ",".join(c["kb_ids"]) or "-"
        lines.append(f"{n:>3}  {c['arm']:<22}{c['task_id']:<18}{c['trial']:>5}{c['seed']:>5}  "
                     f"{c['kb_tokens']:>7}{c['components_shown']:>6}  {ids}")
    lines.append("")
    lines.append("exploratory (separate runs root runs/EXPLORATORY/, reported separately, never pooled):")
    for n, c in enumerate(exploratory, 1):
        ids = ",".join(c["kb_ids"]) or "-"
        lines.append(f"E{n:>2}  {c['arm']:<22}{c['task_id']:<18}{c['trial']:>5}{c['seed']:>5}  "
                     f"{c['kb_tokens']:>7}{c['components_shown']:>6}  {ids}")

    OUT_TXT.write_text("\n".join(lines) + "\n")
    OUT_JSON.write_text(json.dumps({"tasks": TASKS, "trials": TRIALS,
                                    "primary_arms": primary_arms,
                                    "exploratory_arms": exploratory_arms,
                                    "primary_cells": primary, "exploratory_cells": exploratory,
                                    "counts": {"primary": len(primary),
                                               "exploratory": len(exploratory),
                                               "total": len(primary) + len(exploratory)}},
                                   indent=2) + "\n")
    print("\n".join(lines[:9]))
    print(f"\n... full schedule in {OUT_TXT.relative_to(REPO)} and {OUT_JSON.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
