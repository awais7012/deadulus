#!/usr/bin/env python3
"""Build the agent-system evidence zip (written OUTSIDE the repo, like demo/).

Includes agent-system/ and evaluation_agent/ (each excluding .cache/, __pycache__, the
pristine example `project/` tree, `.snapshots/` and node_modules) plus the touched
top-level docs. The run tree (agent-system/runs/) IS included — its `trial.json`,
`trace.jsonl`, `calls/`, `run.log`, `final/{src,dist}` are evidence. Build output under
each run's `final/dist/` and `project/*/node_modules` are the only bulky parts.

  python tools_cli/make_evidence_zip.py [out.zip]
"""

from __future__ import annotations

import datetime as dt
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from daedalus_agent import config as cfg  # noqa: E402

EXCLUDE_DIRS = {".cache", "__pycache__", "project", ".snapshots", "node_modules"}
INCLUDE_TOP = ["EVIDENCE.md", "REPRODUCE.md", "run-manifest.json",
               "logs/challenges.md", "logs/methodology-changes.md"]


def _skip(path: Path) -> bool:
    return any(part in EXCLUDE_DIRS for part in path.parts)


def build(out: Path) -> Path:
    root = cfg.REPO_ROOT
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for base in (cfg.AGENT_DIR, cfg.EVALUATION_AGENT_DIR):
            for p in sorted(base.rglob("*")):
                if p.is_file() and not _skip(p.relative_to(root)):
                    z.write(p, str(p.relative_to(root)))
        for rel in INCLUDE_TOP:
            p = root / rel
            if p.exists():
                z.write(p, rel)
    return out


def main(argv=None):
    argv = argv or sys.argv[1:]
    default = cfg.REPO_ROOT.parent / f"langchain-baseline-evidence-agent-system-{dt.date.today().isoformat()}.zip"
    out = Path(argv[0]) if argv else default
    build(out)
    print(f"wrote {out} ({out.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
