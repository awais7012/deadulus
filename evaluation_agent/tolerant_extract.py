#!/usr/bin/env python3
"""A TOLERANT code extractor for stored answers (Stage 14, post-hoc analysis only).

Why it exists: the hosted `deepseek/deepseek-v4.1-flash` answers often carry `// filepath: src/X`
labels followed by **bare code with no fenced block**, which the frozen extractor
(`runner/extract.py`, via `daedalus_agent.checks.extract_text`) rejects. Five sweep runs were
invalid for that reason alone. This module answers one question offline: *what would those answers
have produced if the labels alone were enough?*

It is **not** a change to the frozen extractor and it is never used to produce a run. It is a
superset of the fenced form, so it also accepts normal answers.

Tolerances, each explicit and tested:
  * labels may be `// filepath:`, `/* filepath: */`, `# filepath:`, `<!-- filepath: -->`, or bare
    `filepath:`; the body starts after the label line;
  * fenced blocks inside a body are unwrapped (the fences are dropped, the code kept);
  * **leaked tool markup** — lines such as `</｜DSML｜ parameter>` that one model emitted between
    files — is dropped from the body, because it is transport noise, not code;
  * leading and trailing blank lines per file are trimmed;
  * only `src/**` and `index.html` are written; anything absolute or containing `..` is refused
    (the same shape of guard the harness applies to a model-written file, minus the protected-file
    rule, so a re-extraction can be compared with the frozen path).

Anything it cannot resolve is reported, never guessed: no label at all is an error, not "the whole
answer is one file".
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

# `// filepath: src/App.jsx`, `/* filepath: src/index.css */`, `# filepath: x`, `<!-- filepath: x -->`
LABEL_RE = re.compile(
    r"(?m)^[ \t]*(?:/{2,}|/\*|\*|#|<!--)?[ \t]*filepath[ \t]*:[ \t]*"
    r"[`'\"]?([^\s`'\"]+?)[`'\"]?[ \t]*(?:\*/|-->)?[ \t]*$",
    re.IGNORECASE)

# Leaked control markup from a model's tool-call channel: `</｜DSML｜ parameter>` and friends.
MARKUP_RE = re.compile(r"^[ \t]*</?[|｜]|DSML", re.IGNORECASE)

FENCE_RE = re.compile(r"^[ \t]*```[^\n]*$", re.MULTILINE)

SAFE_PATH_RE = re.compile(r"^(?:src/[A-Za-z0-9._/-]+|index\.html)$")


@dataclass
class TolerantResult:
    ok: bool
    files: list[str] = field(default_factory=list)
    error: str | None = None
    dropped_markup_lines: int = 0
    rejected_paths: list[str] = field(default_factory=list)

    def log_text(self) -> str:
        return (f"files: {', '.join(self.files) or '(none)'}\n"
                f"dropped markup lines: {self.dropped_markup_lines}\n"
                f"rejected paths: {self.rejected_paths or '(none)'}\n"
                f"error: {self.error or '(none)'}")


def _clean_body(body: str) -> tuple[str, int]:
    """Drop fences and leaked markup lines; trim blank lines. Returns (text, dropped)."""
    body = FENCE_RE.sub("", body)
    kept, dropped = [], 0
    for line in body.splitlines():
        if MARKUP_RE.search(line):
            dropped += 1
            continue
        kept.append(line)
    while kept and not kept[0].strip():
        kept.pop(0)
    while kept and not kept[-1].strip():
        kept.pop()
    return "\n".join(kept), dropped


def split_files(text: str) -> tuple[list[tuple[str, str]], int, list[str]]:
    """( [(path, body)], dropped_markup_lines, rejected_paths ). No I/O."""
    text = text or ""
    matches = list(LABEL_RE.finditer(text))
    files, dropped, rejected = [], 0, []
    for i, m in enumerate(matches):
        raw_path = m.group(1).strip()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body, d = _clean_body(text[m.end():end])
        dropped += d
        if not SAFE_PATH_RE.match(raw_path) or ".." in raw_path:
            rejected.append(raw_path)
            continue
        if body.strip():
            files.append((raw_path, body))
    return files, dropped, rejected


def extract_tolerant(text: str, target_dir: Path) -> TolerantResult:
    """Write every labelled file into `target_dir` (created if needed)."""
    target = Path(target_dir)
    files, dropped, rejected = split_files(text)
    if not files:
        reason = ("no `// filepath:` label found" if not LABEL_RE.search(text or "")
                  else "labels found but every body was empty or its path was refused")
        return TolerantResult(False, [], reason, dropped, rejected)
    for rel, body in files:
        p = target / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(body + "\n")
    return TolerantResult(True, [rel for rel, _ in files], None, dropped, rejected)
