#!/usr/bin/env python3
"""Copy-through check (Stage 9c, read-only, no model run).

For each repair round of a run, byte-compares every file the model RETURNED with
  (a) the file as SENT that round (the "CURRENT FILE" block in the request), and
  (b) the previous round's returned file.

  python tools_cli/copy_through.py <run_dir>
"""

from __future__ import annotations

import re
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent import checks as checks_mod  # noqa: E402

SENT_RE = re.compile(r"CURRENT FILE (src/[A-Za-z0-9_./-]+):\n(.*?)(?=\n\nCURRENT FILE |\Z)",
                     re.DOTALL)


def sent_files(request_json: dict) -> dict[str, str]:
    """path -> the exact text the controller sent in the CURRENT FILE block."""
    out: dict[str, str] = {}
    for m in (request_json.get("messages") or []):
        if m.get("role") != "user":
            continue
        for path, body in SENT_RE.findall(m.get("content") or ""):
            out[path] = body
    return out


def returned_files(response_text: str, scratch: Path) -> dict[str, str]:
    if scratch.exists():
        shutil.rmtree(scratch)
    res = checks_mod.extract_text(response_text or "", scratch, "react")
    out: dict[str, str] = {}
    for rel in res.files_written:
        p = scratch / rel
        if p.exists():
            out[rel] = p.read_text()
    shutil.rmtree(scratch, ignore_errors=True)
    return out


def report(run_dir: Path) -> tuple[str, bool]:
    run_dir = Path(run_dir)
    calls = sorted(run_dir.glob("calls/*repair-round-*-request.json"))
    rounds = []
    for req in calls:
        m = re.search(r"repair-round-(\d+)-request", req.name)
        rnd = int(m.group(1))
        resp = req.with_name(req.name.replace("-request.json", "-response.txt"))
        if not resp.exists():
            continue
        import json
        reqd = json.loads(req.read_text())
        sent = sent_files(reqd)
        got = returned_files(resp.read_text(), run_dir / ".scratch_copy_through")
        rounds.append({"round": rnd, "sent": sent, "returned": got})

    lines = [f"### {run_dir.parent.parent.name}/{run_dir.parent.name}", ""]
    if not rounds:
        lines.append("_No repair rounds._")
        return "\n".join(lines), True
    lines.append("| round | file | returned == sent? | returned == previous round's returned? | bytes |")
    lines.append("|---|---|---|---|---|")
    all_copy = True
    prev_returned: dict[str, str] = {}
    for r in rounds:
        for path, body in sorted(r["returned"].items()):
            # the controller sends file text with no trailing newline; compare content,
            # not the final newline.
            norm = lambda t: (t or "").rstrip("\n")
            same_sent = (path in r["sent"]) and norm(r["sent"][path]) == norm(body)
            same_prev = (path in prev_returned) and norm(prev_returned[path]) == norm(body)
            all_copy = all_copy and same_sent
            lines.append(f"| {r['round']} | `{path}` | {'YES' if same_sent else 'no'} | "
                         f"{'YES' if same_prev else 'n/a' if not prev_returned else 'no'} | "
                         f"{len(body.encode())} |")
        prev_returned = r["returned"]
    lines.append("")
    lines.append(f"**Copy-through in every round (content, ignoring the final newline): "
                 f"{'YES' if all_copy else 'NO'}**")
    return "\n".join(lines), all_copy


def main(argv=None):
    argv = argv or sys.argv[1:]
    if not argv:
        print(__doc__)
        return 2
    text, _ = report(Path(argv[0]))
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
