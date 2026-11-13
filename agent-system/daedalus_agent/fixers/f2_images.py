"""F2 — images: every reference to an image that cannot possibly load becomes an inline SVG.

Why: "missing-resource 404 / placeholder image" is the single largest error signature in the
catalog. A static, no-network app has three ways to get an image reference that cannot work — a
local path that does not exist, an emoji or other non-URL string, or an external URL — and all
three produce the same failure. This fixer replaces exactly those three with a deterministic
inline SVG data-URI gradient, and leaves everything else byte-identical.

Deterministic: the two gradient colours come from a hash of the original string, so the same
input always yields the same data-URI.

The three reference shapes are located **on the original text** and applied right-to-left in one
pass, so a replacement can never be re-scanned by a later pattern (the SVG itself contains
`url(%23g)`, which a naive second pass would happily rewrite again).
"""

from __future__ import annotations

import hashlib
import posixpath
import re
from pathlib import Path

FIXER = "F2_images"

# <img ... src="...">  and  src={'...'} / src={"..."} single-literal forms
_IMG_SRC_RE = re.compile(
    r"""(<img\b[^>]*?\bsrc\s*=\s*)(?:"([^"]*)"|'([^']*)'|\{\s*(['"])(.*?)\4\s*\})""",
    re.IGNORECASE | re.DOTALL)
_CSS_URL_RE = re.compile(r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*))\s*\)""", re.IGNORECASE)
_BG_RE = re.compile(r"""(background(?:-image)?\s*:\s*)([^;"'}]+)""", re.IGNORECASE)

_HTTP_RE = re.compile(r"^\s*(?:https?:)?//", re.IGNORECASE)
_DATA_RE = re.compile(r"^\s*data:", re.IGNORECASE)
_COLOR_RE = re.compile(r"^\s*#|^\s*currentcolor$", re.IGNORECASE)
_LOCAL_RE = re.compile(r"^[A-Za-z0-9._~%/-]+$")
_EMOJI_RE = re.compile("[\U0001F000-\U0001FAFF\u2190-\u21FF\u2600-\u27BF\u2B00-\u2BFF\uFE0F]")
# the QUOTED span of an existing data: URI. An SVG we emit has its own quotes percent-encoded, so
# the span is simply the enclosing quote pair; nothing inside it may ever be scanned again.
def _data_spans(text: str) -> list[tuple[int, int]]:
    spans = []
    for m in re.finditer(r"data:", text, re.IGNORECASE):
        start, quote = None, None
        for j in range(m.start() - 1, max(-1, m.start() - 400), -1):
            if text[j] in "\"'":
                start, quote = j, text[j]
                break
            if text[j] in "\n)":
                break
        if quote is None:
            continue
        close = text.find(quote, m.end())
        if close != -1:
            spans.append((start, close + 1))
    return spans


def _project_files(project: Path) -> set[str]:
    out = set()
    root = Path(project)
    if not root.exists():
        return out
    for p in root.rglob("*"):
        parts = set(p.parts)
        if "node_modules" in parts or "dist" in parts or ".git" in parts:
            continue
        if p.is_file():
            out.add(p.relative_to(root).as_posix())
    return out


def _candidate_paths(value: str, importer: str | None) -> list[str]:
    """Where this reference would have to live, relative to the project root."""
    value = value.strip()
    if value.startswith("/"):
        base = value.lstrip("/")
    elif value.startswith("."):
        base = posixpath.normpath(posixpath.join(posixpath.dirname(importer or ""), value))
        if base.startswith("/"):
            base = base.lstrip("/")
    else:
        base = value
    cands = [base, f"public/{base}", f"src/{base}", f"assets/{base}", f"src/assets/{base}",
             f"public/assets/{base}"]
    return [posixpath.normpath(c) for c in cands]


def _resolves(value: str, known: set[str], importer: str | None) -> bool:
    if not value:
        return True
    if _DATA_RE.match(value) or _COLOR_RE.match(value) or value.startswith("#"):
        return True
    if _HTTP_RE.match(value):
        return False
    if not _LOCAL_RE.match(value):
        return False
    return any(c in known for c in _candidate_paths(value, importer))


def _bad(value: str, known: set[str], importer: str | None) -> bool:
    """The three cases F2 owns: external URL, emoji/non-URL string, missing local file."""
    value = (value or "").strip()
    if not value or _DATA_RE.match(value) or _COLOR_RE.match(value):
        return False
    if _HTTP_RE.match(value):
        return True
    if _EMOJI_RE.search(value):
        return True
    if not _LOCAL_RE.match(value):
        return True
    return not _resolves(value, known, importer)


_URI_UNSAFE = {
    " ": "%20", '"': "%22", "'": "%27", "<": "%3C", ">": "%3E", "#": "%23", "%": "%25",
    "{": "%7B", "}": "%7D", "|": "%7C", "\\": "%5C", "^": "%5E", "`": "%60", "\n": "",
}


def encode_svg(svg: str) -> str:
    """Percent-encode everything that could end a CSS url() or a JSX/JS string.

    A raw `<svg ...>` in a `url()` or an attribute is fragile (quotes, angle brackets, braces); the
    encoded form is plain ASCII and safe in CSS, JSX and JS alike.
    """
    return "".join(_URI_UNSAFE.get(ch, ch) for ch in svg)


def placeholder_svg(original: str) -> str:
    """A deterministic inline SVG gradient data-URI derived from a hash of the original string."""
    digest = hashlib.sha256(original.encode("utf-8")).hexdigest()
    h1 = int(digest[0:4], 16) % 360
    h2 = (h1 + 40 + int(digest[4:6], 16) % 80) % 360
    a = f"hsl({h1},62%,58%)".replace(" ", "%20").replace(",", "%2C")
    b = f"hsl({h2},58%,42%)".replace(" ", "%20").replace(",", "%2C")
    svg = (f"<svg xmlns='http://www.w3.org/2000/svg' width='640' height='400'>"
           f"<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>"
           f"<stop offset='0' stop-color='{a}'/><stop offset='1' stop-color='{b}'/>"
           f"</linearGradient></defs>"
           f"<rect width='640' height='400' fill='url(%23g)'/></svg>")
    return "data:image/svg+xml," + encode_svg(svg)


def _collect_edits(text: str, known: set[str], importer: str | None) -> list[tuple[int, int, str]]:
    """All replacements for one file, found on the ORIGINAL text, non-overlapping."""
    edits: list[tuple[int, int, str]] = []

    for m in _IMG_SRC_RE.finditer(text):
        raw = m.group(2) if m.group(2) is not None else (
            m.group(3) if m.group(3) is not None else m.group(5))
        if not _bad(raw or "", known, importer):
            continue
        jsx = m.group(4) is not None
        uri = placeholder_svg(raw or "")
        if jsx:
            quote = m.group(4)
            new = f"{m.group(1)}{{{quote}{uri}{quote}}}"
        else:
            new = f'{m.group(1)}"{uri}"'
        edits.append((m.start(), m.end(), new))

    for m in _CSS_URL_RE.finditer(text):
        raw = m.group(1) if m.group(1) is not None else (
            m.group(2) if m.group(2) is not None else m.group(3))
        if not _bad((raw or "").strip(), known, importer):
            continue
        edits.append((m.start(), m.end(), f'url("{placeholder_svg((raw or "").strip())}")'))

    for m in _BG_RE.finditer(text):
        value = m.group(2)
        if "url(" in value:                    # handled by _CSS_URL_RE
            continue
        if not _bad(value.strip(), known, importer):
            continue
        edits.append((m.start(), m.end(), f'{m.group(1)}url("{placeholder_svg(value.strip())}")'))

    spans = _data_spans(text)
    edits = [e for e in edits
             if not any(s0 < e[0] and e[1] <= s1 for s0, s1 in spans)]   # never scan inside a data URI
    edits.sort(key=lambda e: (e[0], -(e[1] - e[0])))
    kept: list[tuple[int, int, str]] = []
    for edit in edits:
        if kept and edit[0] < kept[-1][1]:     # overlap: keep the first (outer/leftmost)
            continue
        kept.append(edit)
    return kept


def fix_images(files: dict[str, str], project) -> tuple[dict[str, str], list[dict]]:
    """Replace unloadable image references with a deterministic inline SVG. Pure over `files`."""
    known = _project_files(Path(project))
    out, events = dict(files), []
    for rel, text in list(files.items()):
        if not text or not re.search(r"\.(jsx?|tsx?|css|html)$", rel, re.IGNORECASE):
            continue
        if "data:image/svg+xml" in text and "<svg xmlns" in text:
            continue                            # already fixed once: idempotent
        edits = _collect_edits(text, known, rel)
        if not edits:
            continue
        new_text = text
        for start, end, new in reversed(edits):
            new_text = new_text[:start] + new + new_text[end:]
        out[rel] = new_text
        events.append({"fixer": FIXER, "file": rel, "count": len(edits),
                       "summary": f"replaced {len(edits)} unloadable image reference(s)"})
    return out, events


def unloadable_references(files: dict[str, str], project) -> list[dict]:
    """Detections only: references that still look unloadable (for the report)."""
    known = _project_files(Path(project))
    found = []
    for rel, text in files.items():
        if not re.search(r"\.(jsx?|tsx?|css|html)$", rel, re.IGNORECASE):
            continue
        for m in re.finditer(r"""(?:src\s*=\s*|url\(\s*)["']?([^"')>\s]+)""", text):
            if _bad(m.group(1), known, rel):
                found.append({"file": rel, "ref": m.group(1)[:80]})
    return found
