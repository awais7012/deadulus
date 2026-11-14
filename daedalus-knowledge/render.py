#!/usr/bin/env python3
"""The model-facing rendering of a knowledge entry — the only form an arm ever injects.

Editors and reviewers see the full entry (why, evidence, verification, sources, wrong/right examples).
The **model** sees exactly this:

    [PB-XXX-000] Title
    <principle, one sentence>
    do: step one | step two | step three          (at most three)
    don't: trap one | trap two                    (at most two)
    <the RIGHT snippet only, at most six lines>

Excluded on purpose: rationale, evidence, verification steps, source URLs, retrieval keywords, related
ids, and the wrong example. Those are for the researcher; in a 1,600-token budget they are cost without
benefit, and a wrong/right pair invites copying (the measured lesson of arm T).

Deterministic: given an entry, the output is byte-identical every time. The function's source is hashed
into addendum 12 before any run, so the exact rendering can be identified later.

  python3 render.py --stats        # mean tokens per entry, and how many fit in 1600
  python3 render.py --show PB-REACT-003
"""
from __future__ import annotations

import argparse
import hashlib
import inspect
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MAX_DO = 3
MAX_DONT = 2
MAX_SNIPPET_LINES = 6
MODEL_BUDGET_TOKENS = 1600


def tokens(text: str) -> int:
    """The project's context estimator: characters / 4, rounded up."""
    return math.ceil(len(text or "") / 4)


def _clip_lines(text: str, limit: int) -> str:
    lines = [ln.rstrip() for ln in (text or "").splitlines()]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines[:limit])


def render_model_facing(entry: dict) -> str:
    """Render one entry for the model. See the module docstring for exactly what is kept."""
    title = f"[{entry['id']}] {entry['title']}"
    lines = [title, entry["principle"].strip()]

    do = [s.strip() for s in entry.get("implementation", []) if s.strip()][:MAX_DO]
    if do:
        lines.append("do: " + " | ".join(do))

    dont = [s.strip() for s in entry.get("anti_patterns", []) if s.strip()][:MAX_DONT]
    if dont:
        lines.append("don't: " + " | ".join(dont))

    examples = entry.get("examples") or []
    snippet = _clip_lines(examples[0].get("right", ""), MAX_SNIPPET_LINES) if examples else ""
    if snippet:
        lines.append(snippet)
    return "\n".join(lines)


def render_block(entries: list[dict]) -> str:
    """Several entries, separated by a blank line, in the order given."""
    return "\n\n".join(render_model_facing(e) for e in entries)


def hash_renderer() -> str:
    """sha256 of the rendering function's source — the exact code that produced the prompt text."""
    return hashlib.sha256(inspect.getsource(render_model_facing).encode()).hexdigest()


def load_entries() -> list[dict]:
    out = []
    for path in sorted((HERE / "entries").glob("*.jsonl")):
        for line in path.read_text().splitlines():
            if line.strip() and not line.startswith("//"):
                out.append(json.loads(line))
    return out


def stats() -> dict:
    entries = load_entries()
    sizes = [(e["id"], tokens(render_model_facing(e))) for e in entries]
    values = [n for _, n in sizes]
    values_sorted = sorted(values)
    # how many entries fit in the budget: the mean, and the best case (shortest first)
    running, fits = 0, 0
    for n in values_sorted:
        if running + n > MODEL_BUDGET_TOKENS:
            break
        running += n
        fits += 1
    return {
        "entries": len(entries),
        "mean_tokens": round(sum(values) / len(values), 1),
        "min_tokens": min(values),
        "max_tokens": max(values),
        "median_tokens": values_sorted[len(values) // 2],
        "budget": MODEL_BUDGET_TOKENS,
        "fit_mean": int(MODEL_BUDGET_TOKENS // (sum(values) / len(values))),
        "fit_best_case": fits,
        "largest": sorted(sizes, key=lambda kv: -kv[1])[:3],
        "renderer_sha256": hash_renderer(),
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stats", action="store_true")
    ap.add_argument("--show", default=None)
    args = ap.parse_args()

    if args.show:
        for e in load_entries():
            if e["id"] == args.show:
                text = render_model_facing(e)
                print(text)
                print(f"\n[{tokens(text)} tokens at chars/4]")
                return 0
        print(f"no entry {args.show}")
        return 1

    s = stats()
    print(f"model-facing render — {s['entries']} entries")
    print(f"  tokens per entry: mean {s['mean_tokens']}, median {s['median_tokens']}, "
          f"min {s['min_tokens']}, max {s['max_tokens']}")
    print(f"  budget {s['budget']} tokens -> about {s['fit_mean']} entries at the mean, "
          f"{s['fit_best_case']} if the shortest are chosen")
    print(f"  largest: {', '.join(f'{i} ({n}t)' for i, n in s['largest'])}")
    print(f"  renderer sha256: {s['renderer_sha256']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
