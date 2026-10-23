#!/usr/bin/env python3
"""Extraction of runnable artifacts from verbatim model output.

This module only SPLITS what the model already produced into files on disk. It
never edits, patches, or repairs the code: a broken artifact is the data we are
here to record, not a problem to solve.

Two modes:

  vanilla (p1)  -- the prompt demands ONE self-contained index.html, so we look
                   for the block that is an HTML document and write index.html.
  react   (p2+) -- each block's first line is expected to be a comment naming the
                   path (e.g. "// filepath: src/App.jsx"). Every block with a
                   usable path is written at that path, relative to the project
                   root. Paths that escape the root are rejected and logged.

Extraction failures are returned as a human-readable `error` string that becomes
the verbatim error text sent back to the model on a repair attempt.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

_FENCE_OPEN_RE = re.compile(r"```([^\n`]*)\r?\n")
_FENCE_CLOSE_RE = re.compile(r"```")

# First-line path comment forms, in priority order. "filepath:" is the exact
# form the prompt asks for; the bare forms are accepted because models commonly
# emit them anyway. Which pattern matched is logged.
_PATH_PATTERNS = [
    ("// filepath:", re.compile(r"^\s*//\s*filepath\s*:\s*(.+?)\s*$", re.IGNORECASE)),
    ("/* filepath: */", re.compile(r"^\s*/\*\s*filepath\s*:\s*(.+?)\s*\*/\s*$", re.IGNORECASE)),
    ("<!-- filepath: -->", re.compile(r"^\s*<!--\s*filepath\s*:\s*(.+?)\s*-->\s*$", re.IGNORECASE)),
    ("# filepath:", re.compile(r"^\s*#\s*filepath\s*:\s*(.+?)\s*$", re.IGNORECASE)),
    ("// bare path", re.compile(r"^\s*//\s*([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)\s*$")),
    ("/* bare path */", re.compile(r"^\s*/\*\s*([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)\s*\*/\s*$")),
    ("<!-- bare path -->", re.compile(r"^\s*<!--\s*([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)\s*-->\s*$")),
]

_HTML_HINT_RE = re.compile(r"<!doctype\s+html|<html[\s>]|<body[\s>]", re.IGNORECASE)

NO_BLOCKS = (
    "No fenced code block could be found in your response, so nothing could be "
    "extracted."
)
NO_PATH = (
    "No usable file path labels were found. None of the code blocks started with "
    "a filepath comment as required (for example // filepath: src/App.jsx), so no "
    "files could be extracted."
)
NO_HTML = (
    "No usable HTML file could be extracted. I could not find a self-contained "
    "index.html (an <html> document) in your response."
)


@dataclass
class ExtractionResult:
    ok: bool
    mode: str
    files_written: list[str] = field(default_factory=list)
    blocks_total: int = 0
    unterminated: int = 0
    decisions: list[str] = field(default_factory=list)
    error: str | None = None

    def log_text(self) -> str:
        lines = [f"extraction mode: {self.mode}",
                 f"code blocks found: {self.blocks_total}",
                 f"unterminated (truncated) blocks: {self.unterminated}",
                 f"files written: {', '.join(self.files_written) if self.files_written else '(none)'}",
                 f"result: {'OK' if self.ok else 'FAILED'}"]
        if self.decisions:
            lines.append("extraction decisions:")
            lines.extend(f"  - {d}" for d in self.decisions)
        if self.error:
            lines.append(f"extraction error: {self.error}")
        return "\n".join(lines) + "\n"


def find_blocks(text: str) -> list[tuple[str, str, bool, str]]:
    """Return [(info, code, terminated, preceding_line)] for every fenced block.

    `preceding_line` is the last non-empty line of text before the opening fence.
    It exists because models very often write the path comment on the line BEFORE
    the fence rather than as the block's first line; both placements are accepted
    (operator decision, 2026-10-23). `terminated=False` means the closing fence
    never arrived (truncated output); the code is still returned, to end of file.
    """
    out: list[tuple[str, str, bool, str]] = []
    pos = 0
    while True:
        m = _FENCE_OPEN_RE.search(text, pos)
        if not m:
            break
        before = text[:m.start()].rstrip("\n")
        preceding = before.split("\n")[-1].strip() if before else ""
        start = m.end()
        close = _FENCE_CLOSE_RE.search(text, start)
        if close:
            out.append((m.group(1).strip().lower(), text[start:close.start()], True, preceding))
            pos = close.end()
        else:
            out.append((m.group(1).strip().lower(), text[start:], False, preceding))
            break
    return out


def _first_line(code: str) -> str:
    for line in code.splitlines():
        if line.strip():
            return line
    return ""


def _normalise_label_line(line: str) -> str:
    """Strip markdown decoration that wraps an otherwise clean label line.

    Models routinely emit the label as `**// filepath: src/App.jsx**`, or as a
    markdown list item `- // filepath: ...`. The decoration adds no information,
    so it is removed before matching. Anything that is not pure decoration still
    fails to match a pattern.
    """
    if not line:
        return ""
    s = re.sub(r"^[\s>*_`#\-]+", "", line.strip())
    s = re.sub(r"[\s*_`]+$", "", s)
    return s.strip()


def _clean_path(raw: str) -> str:
    """Reduce a captured label value to just the file path."""
    p = raw.strip().strip('"').strip("'").rstrip("*/").strip()
    p = re.sub(r"\s*\((?:[^()]*)\)\s*$", "", p).strip()      # trailing "(comment)"
    p = re.sub(r"\s+(?:for|the|main|entry|optional|note)\b.*$", "", p, flags=re.IGNORECASE)
    p = p.rstrip(".,;:").strip()
    if " " in p:      # last resort: first whitespace token that looks like a path
        for tok in p.split():
            if re.match(r"^[A-Za-z0-9_./-]+\.[A-Za-z0-9]+$", tok):
                return tok
    return p


def _parse_path(code: str, preceding: str = "") -> tuple[str | None, str | None, str | None]:
    """Return (path, pattern_label, source) where source is 'inside' or 'outside'.

    Accepted placements, in order:
      1. the block's first non-empty line (the form the prompt asks for) -> 'inside'
      2. the line immediately before the opening fence -> 'outside'

    The caller MUST use `source`: only an 'inside' label is part of the block's
    content and may be stripped from the written file. An 'outside' label is not
    in the block at all, so stripping the first line would delete real code.
    """
    for src, where, source in ((_first_line(code), "", "inside"),
                               (preceding, " [line before fence]", "outside")):
        line = _normalise_label_line(src)
        if not line:
            continue
        for label, rx in _PATH_PATTERNS:
            m = rx.match(line)
            if m:
                return _clean_path(m.group(1)), f"{label}{where}", source
    return None, None, None


def _safe_relpath(raw: str) -> tuple[str | None, str]:
    """Normalise a model-supplied path; reject traversal and absolute paths."""
    p = raw.replace("\\", "/").strip()
    if not p:
        return None, "empty path"
    if p.startswith("/") or re.match(r"^[A-Za-z]:", p):
        return None, "absolute path rejected"
    # Strip a single leading "./" only -- never a blanket lstrip, which would
    # quietly turn "../../etc/x" into "etc/x" instead of rejecting it.
    if p.startswith("./"):
        p = p[2:]
    parts = [seg for seg in p.split("/") if seg not in ("", ".")]
    if any(seg == ".." for seg in parts):
        return None, "path traversal rejected"
    if not parts:
        return None, "empty path after normalisation"
    return "/".join(parts), "ok"


def _write(out_dir: Path, rel: str, content: str) -> Path:
    target = out_dir / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content)
    return target


def extract(text: str, out_dir: Path, mode: str) -> ExtractionResult:
    """Extract `text` into `out_dir`. mode is 'vanilla' or 'react'."""
    out_dir.mkdir(parents=True, exist_ok=True)
    blocks = find_blocks(text)
    res = ExtractionResult(ok=False, mode=mode, blocks_total=len(blocks))
    res.unterminated = sum(1 for b in blocks if not b[2])

    if not blocks:
        res.error = NO_BLOCKS
        return res

    if mode == "vanilla":
        chosen = None
        for i, (info, code, term, _preceding) in enumerate(blocks):
            looks_html = _HTML_HINT_RE.search(code) is not None
            res.decisions.append(
                f"block {i}: info={info!r} html_hint={looks_html} chars={len(code)}"
                f"{' UNTERMINATED (truncated)' if not term else ''}")
            if chosen is None and (info in ("html", "htm") or looks_html):
                chosen = (i, code, term)
        if chosen is None:
            res.error = NO_HTML
            return res
        i, code, term = chosen
        _write(out_dir, "index.html", code)
        res.files_written.append("index.html")
        res.decisions.append(f"chose block {i} as index.html"
                             f"{' (unterminated: kept partial, as produced)' if not term else ''}")
        res.ok = True
        return res

    # react mode
    used: dict[str, int] = {}
    for i, (info, code, term, preceding) in enumerate(blocks):
        raw, label, source = _parse_path(code, preceding)
        if raw is None:
            res.decisions.append(f"block {i}: info={info!r} no path comment -> skipped"
                                 f"{' (unterminated)' if not term else ''}")
            continue
        rel, why = _safe_relpath(raw)
        if rel is None:
            res.decisions.append(f"block {i}: path {raw!r} via {label} -> {why} -> skipped")
            continue
        # Strip the first line ONLY when the label was the block's own first line.
        # An outside-fence label is not part of the block, so the first line is code.
        if source == "inside" and "\n" in code:
            body = code.split("\n", 1)[1]
        else:
            body = code
        _write(out_dir, rel, body)
        used[rel] = used.get(rel, 0) + 1
        res.decisions.append(
            f"block {i}: wrote {rel} via {label} ({len(body)} chars, "
            f"label {source}, first line {'dropped' if source == 'inside' else 'kept'})"
            f"{' UNTERMINATED (truncated: partial, as produced)' if not term else ''}")
        res.files_written.append(rel)

    if not res.files_written:
        res.error = NO_PATH
        return res
    for rel, n in used.items():
        if n > 1:
            res.decisions.append(f"note: {rel} written {n} times; last one wins")
    res.ok = True
    return res
