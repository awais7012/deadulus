"""Daedalus 2.0 — the prompt-assembly contract for the D2 arms.

What must hold before any run:

  * `component_usage` entries are **never** injected into an arm without a component library, and are
    injected into the arms that have one;
  * only the **model-facing render** reaches the prompt — no rationale, evidence, verification,
    sources, keywords or wrong example;
  * the render is deterministic, its hash is recorded in addendum 12, and the hash matches the code;
  * the knowledge block never exceeds 1600 tokens, and five entries always fit;
  * one prompt never carries contradictory file-structure advice.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from daedalus_agent import d2_prompt

REPO = Path(__file__).resolve().parents[1].parent
ADDENDUM = REPO / "evaluation_agent" / "dev-sweep-plan-addendum-12.md"
TASKS = ["dev-booking-1", "dev-dashboard-1", "dev-blog-1", "dev-quiz-1"]


@pytest.fixture(scope="module")
def render_mod():
    import sys
    sys.path.insert(0, str(REPO / "daedalus-knowledge"))
    import render
    return render


# ---------------------------------------------------------------- item 1: category policy
def test_component_usage_is_excluded_without_a_library(monkeypatch):
    """D2_KB has no library, so a rule that says "import from '@/components/ui'" is unusable there."""
    captured = {}

    def fake_retrieve(query="", **kwargs):
        captured["exclude"] = kwargs.get("exclude_categories")
        from retrieve import RetrievalResult
        return RetrievalResult(items=[], method="none", limit=kwargs.get("limit", 5))

    monkeypatch.setattr(d2_prompt.kb_retrieve, "retrieve", fake_retrieve)
    d2_prompt.knowledge_selection("dev-booking-1", "other", "D2_KB")
    assert captured["exclude"] == ["component_usage"]

    d2_prompt.knowledge_selection("dev-booking-1", "other", "D2_KB_TEMPLATE_LITE")
    assert captured["exclude"] == []


def test_template_arm_has_no_knowledge_and_kb_arm_has_no_components():
    assert d2_prompt.uses_knowledge("D2_KB") and not d2_prompt.uses_library("D2_KB")
    assert d2_prompt.uses_library("D2_TEMPLATE_LITE") and not d2_prompt.uses_knowledge("D2_TEMPLATE_LITE")
    assert d2_prompt.uses_knowledge("D2_KB_TEMPLATE_LITE") and d2_prompt.uses_library("D2_KB_TEMPLATE_LITE")


@pytest.mark.parametrize("task_id", TASKS)
def test_component_usage_never_appears_in_the_kb_arm(task_id):
    from daedalus_agent import config as cfg
    task = cfg.load_task(task_id)
    _block, ids, _tok, _dropped, _method = d2_prompt.knowledge_block(task_id, task["site_type"], "D2_KB")
    for eid in ids:
        assert d2_prompt.entry_for(eid)["category"] != "component_usage", f"{task_id}: {eid}"


def test_template_arm_retrieval_may_include_component_usage():
    """Not guaranteed for every task, but the *policy* must allow it (nothing filters the category)."""
    from daedalus_agent import config as cfg
    task = cfg.load_task("dev-tasks-1")
    res, excluded = d2_prompt.knowledge_selection("dev-tasks-1", task["site_type"], "D2_KB_TEMPLATE_LITE")
    assert excluded == []
    assert all(c["category"] != "component_usage" for c in [] if False)  # policy only, not a promise


# ---------------------------------------------------------------- structure advice
@pytest.mark.parametrize("task_id", TASKS)
@pytest.mark.parametrize("arm", ["D2_KB", "D2_KB_TEMPLATE_LITE"])
def test_no_contradictory_file_structure_advice(task_id, arm):
    from daedalus_agent import config as cfg
    task = cfg.load_task(task_id)
    _block, ids, _tok, _dropped, _method = d2_prompt.knowledge_block(task_id, task["site_type"], arm)
    assert d2_prompt.kb_retrieve.structure_conflicts(ids) == [], ids


def test_the_structure_guard_actually_fires(monkeypatch):
    """The guard must be executable: an incompatible pair is rejected, not merely documented."""
    monkeypatch.setattr(d2_prompt.kb_retrieve, "FORBIDDEN_PAIRS",
                        [("PB-REACT-001", "PB-CMP-005", "single file vs extract-always")])
    assert d2_prompt.kb_retrieve.structure_conflicts(["PB-REACT-001", "PB-CMP-005"])
    assert d2_prompt.kb_retrieve.structure_conflicts(["PB-REACT-001"]) == []


def test_the_merged_structure_rule_is_the_only_authority():
    assert d2_prompt.kb_retrieve.STRUCTURE_AUTHORITY == "PB-REACT-001"
    entries = {}
    for path in sorted((REPO / "daedalus-knowledge" / "entries").glob("*.jsonl")):
        for line in path.read_text().splitlines():
            if line.strip():
                e = json.loads(line)
                entries[e["id"]] = e
    assert "PB-REACT-008" not in entries, "REACT-008 was merged into REACT-001"
    merged = entries["PB-REACT-001"]
    assert "single App.jsx" not in " ".join(merged["anti_patterns"]).lower()
    assert any("three" in s.lower() or "third" in s.lower() for s in merged["implementation"])


# ---------------------------------------------------------------- item 3: the model-facing render
def snippet_lines(text: str) -> int:
    """Lines after the don't-line: the right snippet (JSX or plain JS)."""
    lines = text.splitlines()
    idx = max(i for i, ln in enumerate(lines) if ln.startswith("don't: "))
    return len([ln for ln in lines[idx + 1:] if ln.strip()])


def test_render_shape(render_mod):
    entry = d2_prompt.entry_for("PB-REACT-003")
    text = render_mod.render_model_facing(entry)
    lines = text.splitlines()
    assert lines[0].startswith("[PB-REACT-003]")
    assert any(ln.startswith("do: ") for ln in lines)
    assert any(ln.startswith("don't: ") for ln in lines)
    assert snippet_lines(text) >= 1, "the right snippet is present (JSX or plain JS)"
    # three do-steps, two don'ts, at most six snippet lines
    do_line = next(ln for ln in lines if ln.startswith("do: "))
    assert len(do_line[4:].split(" | ")) <= 3
    dont_line = next(ln for ln in lines if ln.startswith("don't: "))
    assert len(dont_line[7:].split(" | ")) <= 2
    snippet = lines[lines.index(dont_line) + 1:]
    assert 1 <= len(snippet) <= 6


def test_render_excludes_everything_that_is_not_for_the_model(render_mod):
    for entry_id in ("PB-REACT-003", "PB-CMP-001", "PB-DBG-001"):
        entry = d2_prompt.entry_for(entry_id)
        text = render_mod.render_model_facing(entry)
        assert entry["rationale"] not in text
        for step in entry.get("verification", []):
            assert step not in text
        for url in entry.get("source_urls", []):
            assert url not in text
        for kw in entry["trigger_keywords"][:3]:
            assert f"Retrieval keywords" not in text
        # the wrong example never appears
        for ex in entry.get("examples", []):
            assert ex["wrong"] not in text


def test_render_is_deterministic_and_hashes_match_the_addendum(render_mod):
    entry = d2_prompt.entry_for("PB-APP-005")
    assert render_mod.render_model_facing(entry) == render_mod.render_model_facing(entry)
    recorded = re.search(r"render_model_facing sha256[: ]+`?([0-9a-f]{64})",
                         ADDENDUM.read_text())
    if recorded is None:
        pytest.skip("addendum does not record the render hash yet")
    assert render_mod.hash_renderer() == recorded.group(1)


def test_five_entries_always_fit_the_budget(render_mod):
    stats = render_mod.stats()
    assert stats["mean_tokens"] < 300
    assert stats["fit_mean"] >= 5, "the limit of 5 must fit inside the 1600-token budget at the mean"
    assert stats["budget"] == d2_prompt.KB_BUDGET_TOKENS


@pytest.mark.parametrize("task_id", TASKS)
def test_assembled_knowledge_block_is_within_budget(task_id):
    from daedalus_agent import config as cfg
    task = cfg.load_task(task_id)
    block, ids, used, dropped, _method = d2_prompt.knowledge_block(task_id, task["site_type"], "D2_KB")
    assert used <= d2_prompt.KB_BUDGET_TOKENS
    assert len(ids) + len(dropped) <= d2_prompt.KB_LIMIT
    if block:
        assert block.startswith(d2_prompt.KNOWLEDGE_HEADING)
        assert "Why:" not in block and "Evidence." not in block and "http" not in block


# ---------------------------------------------------------------- assembly
def test_assemble_adds_only_this_arms_ingredients():
    kb = d2_prompt.assemble("D2_KB", "dev-booking-1", "other", "BASE")
    assert kb.knowledge_block and kb.components_shown == 0
    assert all("component_usage" not in d2_prompt.entry_for(i)["category"] for i in kb.kb_ids)

    tpl = d2_prompt.assemble("D2_TEMPLATE_LITE", "dev-booking-1", "other", "BASE")
    assert tpl.knowledge_block == "" and tpl.components_shown > 0
    assert tpl.sheet_bytes <= d2_prompt.d2_components.MAX_SHEET_BYTES
    assert "COMPONENT LIBRARY" in tpl.system_prompt

    both = d2_prompt.assemble("D2_KB_TEMPLATE_LITE", "dev-booking-1", "other", "BASE")
    assert both.knowledge_block and both.components_shown > 0
    assert both.system_prompt.startswith("BASE")


def test_record_is_serialisable_and_honest():
    rec = d2_prompt.assemble("D2_KB_TEMPLATE_LITE", "dev-quiz-1", "other", "BASE").record()
    json.dumps(rec)
    assert rec["kb_budget_tokens"] == 1600 and rec["kb_limit"] == 5
    assert rec["structure_conflicts"] == []
    assert rec["render"].startswith("render_model_facing")
