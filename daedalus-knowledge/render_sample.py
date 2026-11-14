#!/usr/bin/env python3
"""Render a reviewable sample of the knowledge base to docs/KB-SAMPLE-FOR-REVIEW.md.

The advisor's question is "is the *text* right?", so this renders the entries in full — including the
examples, the anti-patterns, the verification steps and the provenance — rather than a summary table.
Regenerate after any entry changes:

    python3 daedalus-knowledge/render_sample.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "docs" / "KB-SAMPLE-FOR-REVIEW.md"

# Twelve entries, component_usage and react_architecture first, as requested.
SAMPLE = {
    "component_usage": ["PB-CMP-001", "PB-CMP-002", "PB-CMP-003", "PB-CMP-004", "PB-CMP-005", "PB-CMP-006"],
    "react_architecture": ["PB-REACT-001", "PB-REACT-002", "PB-REACT-003", "PB-REACT-006",
                           "PB-REACT-004", "PB-REACT-007"],
}

HEADER = """# Knowledge base — sample for review

Twelve entries, in full, for the advisor to review before any experiment uses them. The categories are
the two the plan prioritises first: **component usage** (the rules the template arm depends on) and
**React architecture**.

## What to check (and what to challenge)

1. **Is the claim right?** Each entry states one rule. If any statement is wrong or overstated, it should
   be corrected before a run — a wrong rule is worse than a missing one.
2. **Is the provenance honest?** `measured` = this project's own recorded runs (the evidence names the
   counts and the artefact); `verified` = canonical public documentation (the URL is listed, and it was
   used only for the claim it makes); `convention` = accepted practice, labelled as no stronger than that.
3. **Is it actionable?** The implementation steps should be followed by a junior developer without
   further explanation, and the verification steps should be checkable — ideally by a command this
   project already runs.
4. **Are the examples a contrast?** Each pair shows a wrong and a right version of the same idea. Flag
   any pair where the "right" version is not actually better, or where the code is not valid JSX/CSS.
5. **Would this rule help a 7B model?** A rule that requires judgement ("make it beautiful") is wasted
   context; a rule that names an artefact and a check ("one source array; the count is derived") is not.

The full corpus is 59 entries in `daedalus-knowledge/entries/*.jsonl`, validated by
`daedalus-knowledge/validate.py` (structure, taxonomy, provenance, duplicates). Nothing in this sample
has been reworded for presentation: it is generated from the entries the experiment would use.

---
"""


def load() -> dict[str, dict]:
    out = {}
    for path in sorted((HERE / "entries").glob("*.jsonl")):
        for line in path.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("//"):
                e = json.loads(line)
                out[e["id"]] = e
    return out


def render(entry: dict) -> str:
    e = entry
    status = e["evidence_status"]
    badge = {"measured": "MEASURED", "verified": "VERIFIED (cited)", "convention": "CONVENTION"}[status]
    lines = [
        f"## {e['id']} — {e['title']}",
        "",
        f"`{e['category']}` / `{e['subcategory']}` · **{badge}** · severity `{e.get('severity', 'n/a')}` "
        f"· framework `{e['framework']}` · applies to {', '.join(e['website_types'])}",
        "",
        f"**Principle.** {e['principle']}",
        "",
        f"**Why.** {e['rationale']}",
        "",
        "**When it applies**",
    ]
    lines += [f"- {w}" for w in e["when_to_apply"]]
    lines += ["", "**Implementation**"]
    lines += [f"{i}. {step}" for i, step in enumerate(e["implementation"], 1)]
    lines += ["", "**Anti-patterns**"]
    lines += [f"- {a}" for a in e["anti_patterns"]]
    for ex in e.get("examples", []):
        lines += ["", f"**Example — {ex['caption']}** ({ex['language']})", "",
                  "```" + ex["language"], ex["wrong"], "```", "",
                  "```" + ex["language"], ex["right"], "```"]
        if ex.get("note"):
            lines += ["", f"_{ex['note']}_"]
    lines += ["", "**Verification**"]
    lines += [f"- {v}" for v in e["verification"]]
    if e.get("evidence_signatures"):
        pass
    if e.get("error_signatures"):
        lines += ["", "**Error signatures this repairs**"]
        lines += [f"- `{s}`" for s in e["error_signatures"]]
    if e.get("evidence"):
        lines += ["", f"**Evidence.** {e['evidence']}"]
    if e.get("source_urls"):
        lines += ["", "**Sources**"]
        lines += [f"- {u}" for u in e["source_urls"]]
    lines += ["", f"**Retrieval keywords.** {', '.join(e['trigger_keywords'])}"]
    if e.get("related"):
        lines += ["", f"**Related.** {', '.join(e['related'])}"]
    lines += ["", "---", ""]
    return "\n".join(lines)


def main() -> int:
    entries = load()
    missing = [i for ids in SAMPLE.values() for i in ids if i not in entries]
    if missing:
        print(f"missing entries: {missing}")
        return 1

    out = [HEADER]
    for category, ids in SAMPLE.items():
        out.append(f"# Category: {category}  ({len(ids)} entries)\n")
        for eid in ids:
            out.append(render(entries[eid]))

    text = "\n".join(out).rstrip() + "\n"
    OUT.write_text(text)
    print(f"wrote {OUT.relative_to(HERE.parent)} — {len(SAMPLE['component_usage']) + len(SAMPLE['react_architecture'])} "
          f"entries, {len(text)} chars, {text.count(chr(10))} lines")
    return 0


if __name__ == "__main__":
    sys.exit(main())
