#!/usr/bin/env python3
"""Store the sys-generic system prompt byte-for-byte in config/system_prompts.json.

The text is built from an explicit line list and joined with "\n", so there is no
trailing newline and no leading whitespace introduced by the source file. The
sha256 recorded in the JSON is the sha256 of that exact string.

Writes ONE new file. Nothing existing is read or modified.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "config" / "system_prompts.json"

SYS_GENERIC_ID = "sys-generic"

SYS_GENERIC_LINES = [
    "You are an expert front-end software engineer. You write complete, working, "
    "professional-quality code.",
    "",
    "Rules:",
    "1. Do exactly what the user asks and follow the output format the user gives you. "
    "Return every file in full, in fenced code blocks, with the file path as instructed. "
    "Never leave a file half-written: if you are running out of space, simplify the design "
    "instead of cutting a file short.",
    "2. The application must actually run. Every file you create must be imported and used, "
    "every import must resolve, and the entry component must render your app.",
    "3. Use only the libraries the user allows and do not add dependencies. Do not call APIs, "
    "servers or databases that do not exist. Keep data in the page (local state) unless the "
    "user provides a backend.",
    "4. Make the interface look professional: consistent spacing, a coherent colour palette, "
    "readable typography, clear buttons with hover and focus states, and a responsive layout.",
    "5. Make every interaction complete: each button does what its label says, handle empty "
    "states, validate input, and never show NaN or undefined.",
    "6. Think briefly, then write the code. Do not add explanations outside the code blocks.",
]


def main():
    text = "\n".join(SYS_GENERIC_LINES)
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()

    payload = {
        "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "note": ("System prompts for the sys-generic experiment. Stored byte-for-byte; the "
                 "sha256 covers the exact string kept in 'text', which has no trailing newline. "
                 "Used only by runner/run_sys.py, which sends it as a SystemMessage before the "
                 "single HumanMessage on the first attempt and keeps it for repair attempts."),
        "system_prompts": [
            {
                "id": SYS_GENERIC_ID,
                "text": text,
                "chars": len(text),
                "sha256": digest,
            }
        ],
    }
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")

    file_digest = hashlib.sha256(OUT.read_bytes()).hexdigest()
    print(f"wrote {OUT.relative_to(ROOT)}")
    print(f"  id        : {SYS_GENERIC_ID}")
    print(f"  chars     : {len(text)}")
    print(f"  sha256    : {digest}")
    print(f"  file sha  : {file_digest}")
    print(f"  first 40  : {text[:40]!r}")
    print(f"  last 40   : {text[-40:]!r}")


if __name__ == "__main__":
    main()
