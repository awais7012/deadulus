#!/usr/bin/env python3
"""Verify the model-facing payloads for every task and every arm.

Arms: `A1` (no intervention), `D2_KB`, `D2_TEMPLATE_LITE`, `D2_KB_TEMPLATE_LITE` (primary), and
`D2_KB_WEB` (exploratory, reported separately).

Checks:
  1. `D2_KB` and `D2_KB_TEMPLATE_LITE` receive an **identical** knowledge payload per task
  2. `D2_TEMPLATE_LITE` receives no knowledge payload
  3. `A1` receives neither intervention
  4. the combined arm receives the same knowledge payload as `D2_KB`, plus the sheet
  5. the knowledge token budget is respected (<= 1600 tokens)
  6. no `component_usage` entry reaches either knowledge arm (decision D2, option C)
  7. the component sheet stays within its limits (<= 15 components, <= 3072 bytes)
  8. no wrong/right worked example appears in any payload
  9. no `dev_tuned` entry reaches a primary arm (leakage control, amendment 14)
 10. the strongest acceptance test: removing the sheet from the combined prompt leaves it
     **byte-for-byte identical** to the corresponding `D2_KB` prompt (sha256 compared)

`A1` is the harness's existing baseline arm, not a D2 arm, so it is assembled here as the
zero-intervention case rather than passed to `d2_prompt.assemble`.

  python evaluation_agent/d2_prompt_verify.py --out logs/d2-prompt-verify-amendment14.txt
"""
from __future__ import annotations

import argparse
import hashlib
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
DEFAULT_OUT = REPO / "logs" / "d2-prompt-verify-amendment14.txt"


def sha(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def payload(arm: str, task_id: str, site_type: str) -> dict:
    """What this arm would actually send, plus the record of its exposure."""
    if arm == "A1":
        return {"knowledge": "", "kb_ids": [], "kb_tokens": 0, "components": [],
                "components_shown": 0, "sheet_bytes": 0, "system": "", "parts": [],
                "dev_tuned_allowed": False}
    a = d2_prompt.assemble(arm, task_id, site_type, "BASE")
    return {"knowledge": a.knowledge_block, "kb_ids": a.kb_ids, "kb_tokens": a.kb_tokens,
            "components": a.components, "components_shown": a.components_shown,
            "sheet_bytes": a.sheet_bytes, "system": a.system_prompt, "parts": a.parts,
            "dev_tuned_allowed": a.dev_tuned_allowed}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    args = ap.parse_args()
    out = Path(args.out)

    lines: list[str] = [
        "payload verification — four primary arms plus the exploratory arm",
        "ordering: keyword matches ordered by bm25 before top-k truncation; dev_tuned entries are",
        "excluded from every primary arm (amendment 14)", ""]
    failures: list[str] = []
    for task_id in TASKS:
        site = cfg.load_task(task_id)["site_type"]
        got = {arm: payload(arm, task_id, site) for arm in ARMS}
        web = payload("D2_KB_WEB", task_id, site)

        def check(cond, label, detail=""):
            lines.append(f"    [{'PASS' if cond else 'FAIL'}] {label}{' — ' + detail if detail else ''}")
            if not cond:
                failures.append(f"{task_id}: {label} {detail}")

        lines.append(f"=== {task_id} (site_type={site}) " + "=" * 24)
        kb, comb = got["D2_KB"], got["D2_KB_TEMPLATE_LITE"]
        check(kb["knowledge"] == comb["knowledge"] and kb["kb_ids"] == comb["kb_ids"]
              and sha(kb["knowledge"]) == sha(comb["knowledge"]),
              "1 identical knowledge payload (text + ids + sha256)",
              f"ids={kb['kb_ids']} sha={sha(kb['knowledge'])}")
        check(got["D2_TEMPLATE_LITE"]["knowledge"] == "" and not got["D2_TEMPLATE_LITE"]["kb_ids"],
              "2 D2_TEMPLATE_LITE gets no knowledge payload")
        check(got["A1"]["knowledge"] == "" and got["A1"]["components_shown"] == 0,
              "3 A1 gets neither intervention")
        check(comb["kb_ids"] == kb["kb_ids"] and comb["components_shown"] > 0,
              "4 combined arm = same knowledge as D2_KB + a component sheet",
              f"components={comb['components_shown']}")
        check(comb["kb_tokens"] <= d2_prompt.KB_BUDGET_TOKENS,
              "5 knowledge within the token budget",
              f"{comb['kb_tokens']} <= {d2_prompt.KB_BUDGET_TOKENS}")
        cats = {d2_prompt.entry_for(i)["category"] for arm in ("D2_KB", "D2_KB_TEMPLATE_LITE")
                for i in got[arm]["kb_ids"]}
        check("component_usage" not in cats, "6 no component_usage in either knowledge arm (D2 option C)")
        tpl = got["D2_TEMPLATE_LITE"]
        check(tpl["components_shown"] <= d2_prompt.d2_components.MAX_COMPONENTS
              and tpl["sheet_bytes"] <= d2_prompt.d2_components.MAX_SHEET_BYTES,
              "7 sheet within 15 components and 3 KB",
              f"{tpl['components_shown']} components, {tpl['sheet_bytes']} bytes")
        leaks = [(arm, i) for arm in ARMS for i in got[arm]["kb_ids"]
                 if any(x["wrong"] and x["wrong"] in got[arm]["knowledge"]
                        for x in d2_prompt.entry_for(i).get("examples", []))]
        check(not leaks, "8 no wrong/right worked example in any payload")
        tuned = [i for arm in ARMS for i in got[arm]["kb_ids"]
                 if d2_prompt.kb_retrieve.entry_is_dev_tuned(i)]
        check(not tuned, "9 no dev_tuned entry reaches a primary arm", f"leaked={tuned}")
        rest = "\n\n".join(comb["parts"][:-1])
        check(bool(comb["parts"]) and comb["parts"][-1].startswith("COMPONENT LIBRARY")
              and rest == kb["system"] and sha(rest) == sha(kb["system"]),
              "10 combined prompt minus the sheet is byte-identical to D2_KB",
              f"sha256 {sha(rest)} == {sha(kb['system'])}")
        lines.append(f"    (exploratory D2_KB_WEB: ids={web['kb_ids']} tokens={web['kb_tokens']}, "
                     f"dev_tuned_allowed={web['dev_tuned_allowed']})")
        lines.append("")

    lines.append("comparison table (knowledge ids and component count per task and arm):")
    lines.append(f"{'task':<18}{'arm':<22}{'kb ids':<52}{'kb tok':>7}{'comps':>7}")
    for task_id in TASKS:
        site = cfg.load_task(task_id)["site_type"]
        for arm in ARMS + ["D2_KB_WEB"]:
            p = payload(arm, task_id, site)
            lines.append(f"{task_id:<18}{arm:<22}{','.join(p['kb_ids']) or '-':<52}"
                         f"{p['kb_tokens']:>7}{p['components_shown']:>7}")
    lines.append("")
    lines.append("dev_tuned entries (never in a primary arm): "
                 + ",".join(sorted(d2_prompt.kb_retrieve.dev_tuned_ids())))

    text = "\n".join(lines) + "\n"
    out.write_text(text)
    print(text)
    print(f"wrote {out.relative_to(REPO)}")
    if failures:
        print("FAILURES:")
        for f in failures:
            print(f"  {f}")
        return 1
    print(f"all 10 checks pass for all {len(TASKS)} tasks ({len(TASKS) * 10} checks)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
