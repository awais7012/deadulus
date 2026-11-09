#!/usr/bin/env python3
"""Repair diagnostics for a Stage-8/9 oneshot run (read-only).

For each repair round it prints, as markdown:
  * the problem report text the controller sent, and the files it sent;
  * the files the model returned (per-file, applied or refused);
  * per file the added/removed lines versus the previous round (difflib);
  * the exact lines containing `toFixed` before and after;
  * whether the 375 px overflow-related CSS changed (max-width, overflow, flex-wrap,
    grid-template-columns);
  * the smoke result before and after;
  * one factual sentence: did the model change the code the report pointed at?

  python tools_cli/repair_diag.py <run_dir>
"""

from __future__ import annotations

import difflib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent.trace import read_events  # noqa: E402

OVERFLOW_TOKENS = ["max-width", "overflow", "flex-wrap", "grid-template-columns"]


def _snapshot_src(run_dir: Path, snap_id: str) -> Path:
    return run_dir / ".snapshots" / snap_id / "src"


def _read(base: Path, rel: str) -> str | None:
    """rel is 'src/App.jsx'; snapshot src dirs hold the project's src/ contents."""
    name = rel.split("src/", 1)[1] if rel.startswith("src/") else rel
    p = base / name
    return p.read_text(errors="replace") if p.exists() else None


def _diff(before: str | None, after: str | None) -> tuple[int, int, list[str]]:
    if before is None and after is None:
        return 0, 0, []
    b = (before or "").splitlines(keepends=True)
    a = (after or "").splitlines(keepends=True)
    diff = list(difflib.unified_diff(b, a, n=0, lineterm=""))
    added = sum(1 for ln in diff if ln.startswith("+") and not ln.startswith("+++"))
    removed = sum(1 for ln in diff if ln.startswith("-") and not ln.startswith("---"))
    return added, removed, diff


def _lines_with(text: str | None, needle: str) -> list[str]:
    if not text:
        return []
    return [f"{i + 1}: {ln.strip()}" for i, ln in enumerate(text.splitlines())
            if needle in ln]


def _overflow_counts(files: dict[str, str | None]) -> dict[str, int]:
    counts = {t: 0 for t in OVERFLOW_TOKENS}
    for text in files.values():
        if not text:
            continue
        for t in OVERFLOW_TOKENS:
            counts[t] += text.count(t)
    return counts


def report(run_dir: Path) -> str:
    run_dir = Path(run_dir)
    evs = read_events(run_dir / "trace.jsonl")
    snaps = [e["snapshot_id"] for e in evs if e["type"] == "snapshot"]
    reports = {e["round"]: e for e in evs if e["type"] == "problem_report"}
    starts = {e["round"]: e for e in evs if e["type"] == "repair_round_start"}
    ends = {e["round"]: e for e in evs if e["type"] == "repair_round_end"}
    selected = {e["round"]: (e.get("files") or []) for e in evs
                if e["type"] == "repair_files_selected"}
    nochange = {e.get("round") for e in evs if e["type"] == "repair_no_change"}
    applies = [e for e in evs if e["type"] == "apply_result"]
    smokes = {e.get("round"): e for e in evs if e["type"] == "smoke_result"}
    rollbacks = [e for e in evs if e["type"] == "rollback"]

    out: list[str] = []
    out.append(f"### {run_dir.parent.parent.name}/{run_dir.parent.name} "
               f"(snapshots: {len(snaps)}, repair rounds: {len(starts)})")
    if not starts:
        out.append("\n_No repair rounds in this run._")
        return "\n".join(out)

    for r in sorted(starts):
        rep = reports.get(r, {})
        start = starts[r]
        files_sent = list(start.get("files") or [])
        # files returned in this round: apply_result events between the two events
        lo, hi = start["seq"], ends.get(r, {}).get("seq", 10 ** 9)
        returned = [e for e in applies if lo < e["seq"] < hi]
        before_id = snaps[r - 1] if r - 1 < len(snaps) else None
        after_id = snaps[r] if r < len(snaps) else None
        before_base = _snapshot_src(run_dir, before_id) if before_id else None
        after_base = _snapshot_src(run_dir, after_id) if after_id else run_dir / "project" / "src"

        out.append(f"\n#### Round {r}")
        out.append(f"\n**Problems sent** ({len(rep.get('text','').splitlines())} lines)")
        out.append("\n```\n" + (rep.get("text") or "(none)") + "\n```")
        out.append("**Files sent (and why)**")
        if selected.get(r):
            for f in selected[r]:
                out.append(f"- `{f.get('path')}` — {f.get('reason')}"
                           f"{' [truncated]' if f.get('truncated') else ''} ({f.get('lines')} lines)")
        else:
            out.append("- " + (", ".join(f"`{x}`" for x in files_sent) or "(none)"))
        out.append("**Files the model returned**: " +
                   (", ".join(f"`{e['path']}` ({'applied' if e['accepted'] else 'REFUSED ' + str(e.get('reason_code'))})"
                              for e in returned) or "(none)"))

        # before/after for the files sent AND any returned file
        watch = sorted(set(files_sent) | {e["path"] for e in returned})
        changed_files = []
        all_before, all_after = {}, {}
        for rel in watch:
            b = _read(before_base, rel) if before_base else None
            a = _read(after_base, rel) if after_base else None
            all_before[rel], all_after[rel] = b, a
            added, removed, _ = _diff(b, a)
            changed = (added + removed) > 0 or (b is None) != (a is None)
            if changed:
                changed_files.append(rel)
            out.append(f"\n- `{rel}`: +{added}/-{removed} lines "
                       f"({'changed' if changed else 'unchanged'})")

        # toFixed lines
        out.append("\n**Lines containing `toFixed`**")
        for rel in watch:
            b_line = _lines_with(all_before[rel], "toFixed")
            a_line = _lines_with(all_after[rel], "toFixed")
            out.append(f"- `{rel}` before: {b_line or '(none)'}  ->  after: {a_line or '(none)'}")

        # 375 px overflow CSS
        cb, ca = _overflow_counts(all_before), _overflow_counts(all_after)
        out.append("\n**375 px overflow CSS token counts (max-width / overflow / flex-wrap / "
                   "grid-template-columns)**")
        out.append(f"- before: {cb}  ->  after: {ca}  "
                   f"({'CHANGED' if cb != ca else 'unchanged'})")

        # smoke before/after
        sb, sa = smokes.get(r - 1), smokes.get(r)
        out.append("\n**Smoke**")
        if sb:
            out.append(f"- before: {sb['score']}/{sb['applicable']} {sb['results']}")
        else:
            out.append("- before: (no smoke result)")
        if sa:
            out.append(f"- after:  {sa['score']}/{sa['applicable']} {sa['results']}")
        else:
            out.append("- after:  (no smoke result)")

        no_change = r in nochange
        verdict = ("did NOT change" if (not changed_files or no_change) else "changed")
        out.append(f"\n**Conclusion:** Round {r}: the model {verdict} the code the report "
                   f"pointed at ({', '.join(changed_files) if changed_files else 'no watched file changed'})"
                   + (" — `repair_no_change` (byte-identical answer)." if no_change else "."))

    if rollbacks:
        out.append("\n**Rollbacks:** " + "; ".join(
            f"{e.get('to_snapshot')} (round {e.get('round')})" for e in rollbacks))
    else:
        out.append("\n**Rollbacks:** none")
    return "\n".join(out)


def main(argv=None):
    argv = argv or sys.argv[1:]
    if not argv:
        print(__doc__)
        return 2
    print(report(Path(argv[0])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
