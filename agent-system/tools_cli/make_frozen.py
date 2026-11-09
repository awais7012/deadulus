#!/usr/bin/env python3
"""Write agent-system/FROZEN.json: the sha256 of every run-affecting file (Stage 9a).

Run this AFTER the dev sweep and any tuning iterations. Once it exists, test-set tasks
(`set=test`) are allowed to run; before it exists they are refused in code.

  python tools_cli/make_frozen.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent import config as cfg  # noqa: E402
from daedalus_agent import results as results_mod  # noqa: E402


def main(argv=None) -> int:
    plan = cfg.EVALUATION_AGENT_DIR / "dev-sweep-plan.md"
    payload = {
        "frozen_at": __import__("datetime").datetime.now(
            __import__("datetime").timezone.utc).isoformat(timespec="seconds"),
        "note": ("Hashes of every config, stage prompt, playbook, schema, task and the smoke "
                 "suite. Test-set tasks must not run before this file exists."),
        "model": cfg.load_config().model,
        "files": cfg.manifest_hashes_flat(),
        "dev_sweep_plan_sha256": (cfg.sha256_file(plan) if plan.exists() else None),
    }
    out = results_mod.write_json_once(cfg.FROZEN_PATH, payload)
    print(f"wrote {out} ({len(payload['files'])} file hashes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
