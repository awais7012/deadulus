"""Detections that are logged, never fixed (addendum 11 §2).

These are the failure signatures a deterministic fixer must NOT silently repair: a forbidden package
import means the answer reached outside the allow-list, `fetch('/api` means the answer assumed a
server that does not exist, and a token-cap truncation is a model-budget event. All three are
recorded for the report and left in place, so the checker can still see them.
"""

from __future__ import annotations

import re

ALLOWED_BARE = {"react", "react-dom", "react-dom/client", "react/jsx-runtime",
                "react/jsx-dev-runtime"}

_IMPORT_RE = re.compile(r"""(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]""")
_FETCH_RE = re.compile(r"""fetch\(\s*['"`](/api[^'"`]*)["'`]""")


def detect_package_imports(files: dict[str, str]) -> list[dict]:
    found = []
    for rel, text in files.items():
        if not re.search(r"\.(jsx?|tsx?|mjs)$", rel, re.IGNORECASE):
            continue
        for spec in _IMPORT_RE.findall(text or ""):
            if spec.startswith(".") or spec.startswith("/") or spec.startswith("#"):
                continue
            if spec in ALLOWED_BARE:
                continue
            found.append({"kind": "forbidden_package_import", "file": rel, "spec": spec})
    return found


def detect_api_fetch(files: dict[str, str]) -> list[dict]:
    found = []
    for rel, text in files.items():
        for m in _FETCH_RE.finditer(text or ""):
            found.append({"kind": "api_fetch", "file": rel, "url": m.group(1)})
    return found


def detect_truncation(done_reason: str | None) -> list[dict]:
    if done_reason == "length":
        return [{"kind": "token_cap_truncation", "done_reason": done_reason}]
    return []
