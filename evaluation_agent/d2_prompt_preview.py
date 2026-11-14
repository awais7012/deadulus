#!/usr/bin/env python3
"""Print exactly what the knowledge arms would inject, per new dev task — before any run.

For each of the four new tasks and for both knowledge arms (`D2_KB`, `D2_KB_TEMPLATE_LITE`) this prints:

  * the five retrieved entry ids,
  * the **model-facing rendered text** for each (the only form an arm ever sends),
  * the token cost of the block and the ids dropped for the 1600-token budget,
  * any contradictory file-structure advice (must be none),
  * for the template arm: the components the sheet shows.

Writes `logs/d2-prompt-preview.txt`.

  python evaluation_agent/d2_prompt_preview.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))
sys.path.insert(0, str(REPO / "daedalus-knowledge"))

from daedalus_agent import config as cfg          # noqa: E402
from daedalus_agent import d2_prompt              # noqa: E402
from render import render_model_facing, tokens    # noqa: E402
import retrieve as kb_retrieve                    # noqa: E402

TASKS = ["dev-booking-1", "dev-dashboard-1", "dev-blog-1", "dev-quiz-1"]
ARMS = ["D2_KB", "D2_KB_TEMPLATE_LITE"]
OUT = REPO / "logs" / "d2-prompt-preview.txt"


def main() -> int:
    lines = ["D2 arm prompt preview — what each knowledge arm injects, per task",
             f"render: render_model_facing (sha256 {d2_prompt_knowledge_hash()})",
             f"limit={d2_prompt.KB_LIMIT} entries, budget={d2_prompt.KB_BUDGET_TOKENS} tokens, "
             f"component cap={d2_prompt.d2_components.MAX_COMPONENTS}, "
             f"sheet cap={d2_prompt.d2_components.MAX_SHEET_BYTES} bytes",
             ""]

    for task_id in TASKS:
        task = cfg.load_task(task_id)
        site = task["site_type"]
        lines.append(f"===== {task_id}  (site_type={site}) " + "=" * 20)
        for arm in ARMS:
            res, excluded = d2_prompt.knowledge_selection(task_id, site, arm)
            block, ids, used, dropped, method = d2_prompt.knowledge_block(task_id, site, arm)
            conflicts = kb_retrieve.structure_conflicts(ids)
            lines.append(f"\n--- {arm} ---")
            lines.append(f"retrieval: method={method} ids={ids} tokens={used} "
                         f"dropped_for_budget={dropped or 'none'} "
                         f"excluded_categories={excluded or 'none'} conflicts={conflicts or 'none'}")
            for item in res.items:
                if item.id not in ids:
                    dirs = f"(dropped: would exceed {d2_prompt.KB_BUDGET_TOKENS} tokens)"
                    lines.append(f"\n[{item.id}] {item.title}  {dirs}")
                    continue
                text = render_model_facing(d2_prompt.entry_for(item.id))
                lines.append(f"\n[{item.id}] {item.title}  ({tokens(text)} tokens)")
                lines.append(text)

            if d2_prompt.uses_library(arm):
                sel = d2_prompt.d2_components.select(site)
                lines.append(f"\ncomponents shown ({sel.count}, sheet {sel.sheet_bytes} bytes): "
                             f"{', '.join(sel.manifest_names())}")
            else:
                lines.append("\ncomponents shown: 0 (this arm has no component library)")
        lines.append("")

    text = "\n".join(lines) + "\n"
    OUT.write_text(text)
    # print a compact index; the full text lives in the log so it can be reviewed line by line
    print(text[:2500])
    print(f"...\nfull preview ({len(text)} chars) -> {OUT.relative_to(REPO)}")
    return 0


def d2_prompt_knowledge_hash() -> str:
    from render import hash_renderer
    return hash_renderer()


if __name__ == "__main__":
    sys.exit(main())
