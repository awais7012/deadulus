"""Daedalus 2.0 — the prompt assembly for the D2 arms (the only place knowledge text is produced).

Four arms, two ingredients:

| arm | knowledge entries | component sheet | role |
|---|---|---|---|
| `D2_KB` | yes — `component_usage` excluded | no | primary |
| `D2_TEMPLATE_LITE` | no | yes — ≤15 components, ≤3 KB, no example | primary |
| `D2_KB_TEMPLATE_LITE` | **the same payload as `D2_KB`** | yes | primary |
| `D2_KB_WEB` | the same payload as `D2_KB` **plus `dev_tuned` entries** | no | exploratory only |

The two knowledge arms share **one** retrieval-and-render operation per task (`shared_knowledge`), so
their knowledge payload is identical by construction, not by coincidence: the component sheet is the only
intended difference between them (amendment 13 D2, option C). `component_usage` is excluded from both,
because an arm without the library cannot act on advice about it, and an arm *with* the library must not
receive different knowledge for that reason.

`D2_KB_WEB` exists to bound the effect of the four `dev_tuned` entries (written from the same tasks'
pilot failures: amendment 14). It is never eligible for arm selection; the primary arms can never
retrieve a `dev_tuned` entry, because `allow_dev_tuned` is a predicate in the engine.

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

ARMS = ("D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE", "D2_KB_WEB")
PRIMARY_ARMS = ("D2_KB", "D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE")
EXPLORATORY_ARMS = ("D2_KB_WEB",)
KB_LIMIT = 5
KB_BUDGET_TOKENS = 1600
KNOWLEDGE_HEADING = "RELEVANT ENGINEERING KNOWLEDGE"


def uses_knowledge(arm: str) -> bool:
    return arm in ("D2_KB", "D2_KB_TEMPLATE_LITE", "D2_KB_WEB")


def uses_library(arm: str) -> bool:
    return arm in ("D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE")


def allows_dev_tuned(arm: str) -> bool:
    """Only the exploratory arm may see entries derived from the development tasks' own checks."""
    return arm in EXPLORATORY_ARMS


def knowledge_policy(arm: str) -> dict:
    """The one knowledge configuration, shared by every arm that receives knowledge."""
    return {"exclude_categories": ["component_usage"], "allow_dev_tuned": allows_dev_tuned(arm)}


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
    parts: list[str] = field(default_factory=list)      # base, knowledge, sheet — in that order
    dev_tuned_allowed: bool = False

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
            "dev_tuned_allowed": self.dev_tuned_allowed,
            "knowledge_policy": knowledge_policy(self.arm) if uses_knowledge(self.arm) else None,
        }


def knowledge_selection(task_id: str, site_type: str, arm: str, *, limit: int = KB_LIMIT):
    """Retrieve the entries for this arm under the shared knowledge policy."""
    if not uses_knowledge(arm):
        return kb_retrieve.RetrievalResult(items=[], method="none", limit=limit), []
    pol = knowledge_policy(arm)
    res = kb_retrieve.retrieve(task_id_text(task_id), site_type=site_type, limit=limit,
                               exclude_categories=pol["exclude_categories"],
                               allow_dev_tuned=pol["allow_dev_tuned"], log=False)
    return res, pol["exclude_categories"]


def task_id_text(task_id: str) -> str:
    """The retrieval query: the task's own prompt, so the entries answer this task."""
    from . import config as cfg
    try:
        return cfg.load_task(task_id)["prompt"]
    except Exception:
        return task_id


_SHARED_KB: dict[tuple, tuple] = {}


def shared_knowledge(task_id: str, site_type: str, *,
                     budget_tokens: int = KB_BUDGET_TOKENS) -> tuple[str, list[str], int, list[str], str]:
    """The one knowledge payload for a task, used by every knowledge arm.

    Keyed on (task, site type, budget) and deliberately NOT on the arm: the same block, the same ids
    and the same token count go to `D2_KB` and to `D2_KB_TEMPLATE_LITE`. `allow_dev_tuned` is part of the
    key because the exploratory arm is a different configuration by design.
    """
    return knowledge_block(task_id, site_type, "D2_KB", budget_tokens=budget_tokens)


def knowledge_block(task_id: str, site_type: str, arm: str, *,
                    budget_tokens: int = KB_BUDGET_TOKENS) -> tuple[str, list[str], int, list[str], str]:
    """(block, ids, tokens, dropped_for_budget, method). Only the model-facing render is used."""
    key = (task_id, site_type, budget_tokens, allows_dev_tuned(arm))
    if key in _SHARED_KB:
        return _SHARED_KB[key]
    res, _excluded = knowledge_selection(task_id, site_type, arm)
    if not res.items:
        _SHARED_KB[key] = ("", [], 0, [], "none")
        return _SHARED_KB[key]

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
    _SHARED_KB[key] = (block, ids, used, dropped, res.method)
    return _SHARED_KB[key]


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

    out.dev_tuned_allowed = allows_dev_tuned(arm)
    out.parts = [p for p in parts if p]
    out.system_prompt = "\n\n".join(out.parts)
    return out
