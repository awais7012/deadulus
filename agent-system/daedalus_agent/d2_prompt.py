"""Daedalus 2.0 — the prompt assembly for the D2 arms (the only place knowledge text is produced).

Three arms, two ingredients:

| arm | knowledge entries | component sheet |
|---|---|---|
| `D2_KB` | yes — **without** `component_usage` (there is no library in this arm) | no |
| `D2_TEMPLATE_LITE` | no | yes — ≤15 components, ≤3 KB, no example |
| `D2_KB_TEMPLATE_LITE` | yes — **including** `component_usage` | yes |

Rules enforced here rather than in prose:

* **Only the model-facing render is injected** (`daedalus_knowledge.render.render_model_facing`):
  principle, ≤3 do-steps, ≤2 don'ts, the right snippet (≤6 lines) — never the rationale, the evidence,
  the verification steps, the sources, the keywords or the wrong example.
* The knowledge block is capped at **1600 tokens**; entries are added in rank order until the next one
  would exceed the budget, and the ones that did not fit are recorded.
* `component_usage` is excluded from an arm that has no component library: injecting "import from
  '@/components/ui'" into a plain A1 project would be advice the model cannot follow.
* The assembled block is checked for **contradictory file-structure advice** before it is returned.

No model call, no file writes; deterministic for a given task, site type, arm and database.
"""
from __future__ import annotations

import sys
from dataclasses import dataclass, field
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
KNOWLEDGE_DIR = REPO / "daedalus-knowledge"
for _p in (KNOWLEDGE_DIR, str(REPO)):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from render import render_model_facing, tokens  # noqa: E402  (the model-facing render)
import retrieve as kb_retrieve                  # noqa: E402
from . import d2_components                      # noqa: E402

ARMS = ("D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE")
KB_LIMIT = 5
KB_BUDGET_TOKENS = 1600
KNOWLEDGE_HEADING = "RELEVANT ENGINEERING KNOWLEDGE"


def uses_knowledge(arm: str) -> bool:
    return arm in ("D2_KB", "D2_KB_TEMPLATE_LITE")


def uses_library(arm: str) -> bool:
    return arm in ("D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE")


@dataclass
class Assembled:
    arm: str
    task_id: str
    site_type: str
    system_prompt: str = ""
    knowledge_block: str = ""
    kb_ids: list[str] = field(default_factory=list)
    kb_tokens: int = 0
    kb_method: str = ""
    kb_dropped_for_budget: list[str] = field(default_factory=list)
    structure_conflicts: list[str] = field(default_factory=list)
    components: list[str] = field(default_factory=list)
    components_shown: int = 0
    sheet_bytes: int = 0

    def record(self) -> dict:
        """What goes into the run's trace: the exposure, not the prose."""
        return {
            "arm": self.arm,
            "task_id": self.task_id,
            "site_type": self.site_type,
            "kb_ids": self.kb_ids,
            "kb_tokens": self.kb_tokens,
            "kb_method": self.kb_method,
            "kb_limit": KB_LIMIT,
            "kb_budget_tokens": KB_BUDGET_TOKENS,
            "kb_dropped_for_budget": self.kb_dropped_for_budget,
            "structure_conflicts": self.structure_conflicts,
            "components_shown": self.components_shown,
            "component_names": self.components,
            "sheet_bytes": self.sheet_bytes,
            "render": "render_model_facing (hashed in addendum 12)",
        }


def knowledge_selection(task_id: str, site_type: str, arm: str, *, limit: int = KB_LIMIT):
    """Retrieve the entries for this arm, with the category policy applied as a predicate."""
    if not uses_knowledge(arm):
        return kb_retrieve.RetrievalResult(items=[], method="none", limit=limit), []
    exclude = [] if uses_library(arm) else ["component_usage"]
    res = kb_retrieve.retrieve(task_id_text(task_id), site_type=site_type, limit=limit,
                               exclude_categories=exclude, log=False)
    return res, exclude


def task_id_text(task_id: str) -> str:
    """The retrieval query: the task's own prompt, so the entries answer this task."""
    from . import config as cfg
    try:
        return cfg.load_task(task_id)["prompt"]
    except Exception:
        return task_id


def knowledge_block(task_id: str, site_type: str, arm: str, *,
                    budget_tokens: int = KB_BUDGET_TOKENS) -> tuple[str, list[str], int, list[str], str]:
    """(block, ids, tokens, dropped_for_budget, method). Only the model-facing render is used."""
    res, _excluded = knowledge_selection(task_id, site_type, arm)
    if not res.items:
        return "", [], 0, [], "none"

    chunks, ids, used, dropped = [], [], 0, []
    for item in res.items:
        text = render_model_facing(entry_for(item.id))
        cost = tokens(text)
        if used + cost > budget_tokens:
            dropped.append(item.id)
            continue
        chunks.append(text)
        ids.append(item.id)
        used += cost

    block = ""
    if chunks:
        block = (f"{KNOWLEDGE_HEADING} — engineering rules for this task "
                 f"({len(chunks)} entries)\n\n" + "\n\n".join(chunks))
    return block, ids, used, dropped, res.method


_ENTRY_CACHE: dict[str, dict] = {}


def entry_for(entry_id: str) -> dict:
    """The full entry for an id (the renderer takes the full entry; the prompt never sees it)."""
    if not _ENTRY_CACHE:
        import json
        for path in sorted((KNOWLEDGE_DIR / "entries").glob("*.jsonl")):
            for line in path.read_text().splitlines():
                if line.strip() and not line.startswith("//"):
                    e = json.loads(line)
                    _ENTRY_CACHE[e["id"]] = e
    return _ENTRY_CACHE[entry_id]


def assemble(arm: str, task_id: str, site_type: str, base_system_prompt: str) -> Assembled:
    """A1's system prompt plus this arm's addition, and the record of what was added."""
    if arm not in ARMS:
        raise ValueError(f"unknown D2 arm {arm!r}")
    out = Assembled(arm=arm, task_id=task_id, site_type=site_type)
    parts = [base_system_prompt] if base_system_prompt else []

    if uses_knowledge(arm):
        block, ids, used, dropped, method = knowledge_block(task_id, site_type, arm)
        out.knowledge_block, out.kb_ids, out.kb_tokens = block, ids, used
        out.kb_dropped_for_budget, out.kb_method = dropped, method
        out.structure_conflicts = kb_retrieve.structure_conflicts(ids)
        if out.structure_conflicts:
            raise ValueError(f"contradictory file-structure advice in one prompt: {out.structure_conflicts}")
        if block:
            parts.append(block)

    if uses_library(arm):
        sel = d2_components.select(site_type)
        out.components = sel.manifest_names()
        out.components_shown = sel.count
        out.sheet_bytes = sel.sheet_bytes
        parts.append(sel.sheet.strip())

    out.system_prompt = "\n\n".join(p for p in parts if p)
    return out
