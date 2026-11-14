#!/usr/bin/env python3
"""Verify the actual model-facing payloads for every task and every arm — the eight Phase E checks.

Arms: `A1` (no intervention), `D2_KB`, `D2_TEMPLATE_LITE`, `D2_KB_TEMPLATE_LITE`.

Checks:
  1. `D2_KB` and `D2_KB_TEMPLATE_LITE` receive an **identical** knowledge payload per task
  2. `D2_TEMPLATE_LITE` receives no knowledge payload
  3. `A1` receives neither intervention
  4. the combined arm receives the same knowledge payload as `D2_KB`, plus the component sheet
  5. the knowledge token budget is respected (<= 1600 tokens)
  6. no `component_usage` entry leaks into `D2_KB` (that arm has no library)
  7. the component sheet stays within its limits (<= 15 components, <= 3072 bytes)
  8. no worked example appears in any payload

`A1` is the harness's existing baseline arm, not a D2 arm, so it is assembled here as the
zero-intervention case rather than passed to `d2_prompt.assemble`.

  python evaluation_agent/d2_prompt_verify.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))
sys.path.insert(0, str(REPO / "daedalus-knowledge"))

from daedalus_agent import config as cfg          # noqa: E402
from daedalus_agent import d2_prompt              # noqa: E402

TASKS = ["dev-booking-1", "dev-dashboard-1", "dev-blog-1", "dev-quiz-1"]
ARMS = ["A1", "D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE"]
OUT = REPO / "logs" / "d2-prompt-verify.txt"


def payload(arm: str, task_id: str, site_type: str) -> dict:
    """What this arm would actually send, plus the record of its exposure."""
    if arm == "A1":
        return {"knowledge": "", "kb_ids": [], "kb_tokens": 0, "components": [],
                "components_shown": 0, "sheet_bytes": 0, "system": ""}
    a = d2_prompt.assemble(arm, task_id, site_type, "BASE")
    return {"knowledge": a.knowledge_block, "kb_ids": a.kb_ids, "kb_tokens": a.kb_tokens,
            "components": a.components, "components_shown": a.components_shown,
            "sheet_bytes": a.sheet_bytes, "system": a.system_prompt}


def main() -> int:
    lines, failures = [], []
    for task_id in TASKS:
        site = cfg.load_task(task_id)["site_type"]
        got = {arm: payload(arm, task_id, site) for arm in ARMS}

        def check(cond, label, detail=""):
            lines.append(f"    [{'PASS' if cond else 'FAIL'}] {label}{' — ' + detail if detail else ''}")
            if not cond:
                failures.append(f"{task_id}: {label} {detail}")

        lines.append(f"=== {task_id} (site_type={site}) " + "=" * 24)
        # 1
        check(got["D2_KB"]["knowledge"] == got["D2_KB_TEMPLATE_LITE"]["knowledge"]
              and got["D2_KB"]["kb_ids"] == got["D2_KB_TEMPLATE_LITE"]["kb_ids"],
              "1 D2_KB and D2_KB_TEMPLATE_LITE get identical knowledge",
              f"ids={got['D2_KB']['kb_ids']}")
        # 2
        check(got["D2_TEMPLATE_LITE"]["knowledge"] == "" and not got["D2_TEMPLATE_LITE"]["kb_ids"],
              "2 D2_TEMPLATE_LITE gets no knowledge payload")
        # 3
        check(got["A1"]["knowledge"] == "" and got["A1"]["components_shown"] == 0,
              "3 A1 gets neither intervention")
        # 4
        check(got["D2_KB_TEMPLATE_LITE"]["kb_ids"] == got["D2_KB"]["kb_ids"]
              and got["D2_KB_TEMPLATE_LITE"]["components_shown"] > 0,
              "4 combined arm = same knowledge as D2_KB + a component sheet",
              f"components={got['D2_KB_TEMPLATE_LITE']['components_shown']}")
        # 5
        check(got["D2_KB_TEMPLATE_LITE"]["kb_tokens"] <= d2_prompt.KB_BUDGET_TOKENS,
              "5 knowledge within the token budget",
              f"{got['D2_KB_TEMPLATE_LITE']['kb_tokens']} <= {d2_prompt.KB_BUDGET_TOKENS}")
        # 6
        leaked = [i for i in got["D2_KB"]["kb_ids"]
                  if d2_prompt.entry_for(i)["category"] == "component_usage"]
        check(not leaked, "6 no component_usage entry in D2_KB", f"leaked={leaked}")
        # 7
        tpl = got["D2_TEMPLATE_LITE"]
        check(tpl["components_shown"] <= d2_prompt.d2_components.MAX_COMPONENTS
              and tpl["sheet_bytes"] <= d2_prompt.d2_components.MAX_SHEET_BYTES,
              "7 component sheet within 15 components and 3 KB",
              f"{tpl['components_shown']} components, {tpl['sheet_bytes']} bytes")
        # 8
        ex = [i for arm in ARMS for i in got[arm]["kb_ids"]
              if d2_prompt.entry_for(i).get("examples")]
        # a rendered block must contain no wrong/right pair; the renderer drops them by construction
        bad = []
        for arm in ARMS:
            for entry in got[arm]["kb_ids"]:
                e = d2_prompt.entry_for(entry)
                for item in e.get("examples", []):
                    if item["wrong"].strip() and item["wrong"] in got[arm]["knowledge"]:
                        bad.append((arm, entry))
        check(not bad, "8 no wrong/right worked example in any payload",
              f"entries carrying examples at all: {len(ex)} (dropped by the renderer)")
        lines.append("")

    # comparison table
    lines.append("comparison table (knowledge ids and component count per task and arm):")
    lines.append(f"{'task':<18}{'arm':<22}{'kb ids':<46}{'kb tok':>7}{'components':>11}")
    for task_id in TASKS:
        site = cfg.load_task(task_id)["site_type"]
        for arm in ARMS:
            p = payload(arm, task_id, site)
            ids = ",".join(p["kb_ids"]) or "-"
            lines.append(f"{task_id:<18}{arm:<22}{ids:<46}{p['kb_tokens']:>7}{p['components_shown']:>11}")

    text = "\n".join(lines) + "\n"
    OUT.write_text(text)
    print(text)
    print(f"wrote {OUT.relative_to(REPO)}")
    if failures:
        print("\nFAILURES:")
        for f in failures:
            print(f"  {f}")
        return 1
    print(f"\nall 8 checks pass for all {len(TASKS)} tasks ({len(TASKS) * 8} checks)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
