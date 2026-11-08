#!/usr/bin/env python3
"""Regenerate agent-system/MANIFEST.json: sha256 of every new file that affects a run."""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent import config as cfg  # noqa: E402


def main():
    flat = cfg.manifest_hashes_flat()
    # also hash the tooling and docs that define behaviour
    for rel in ("README.md", "DESIGN.md", "LOGGING.md", "STAGE5-RESULTS.md", "STAGE6-RESULTS.md",
                "tools_cli/summarize_trace.py", "tools_cli/trace_to_html.py",
                "tools_cli/runs_to_csv.py"):
        p = cfg.AGENT_DIR / rel
        if p.exists():
            flat[f"tooling/{rel}"] = cfg.sha256_file(p)
    manifest = {
        "generated_by": "tools_cli/make_manifest.py",
        "note": "sha256 of every new file that can affect a run's result. The smoke "
                "suite, config, stage prompts, playbooks, schemas and tasks are hashed "
                "into every run's run_start event as well.",
        "ollama_version_pin": cfg.load_config().ollama_version_pin,
        "files": dict(sorted(flat.items())),
    }
    out = cfg.AGENT_DIR / "MANIFEST.json"
    out.write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"wrote {out} ({len(flat)} files)")


if __name__ == "__main__":
    main()
