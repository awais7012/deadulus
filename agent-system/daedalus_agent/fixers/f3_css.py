"""F3 — CSS truncation and repetition loops.

Two failure shapes, both seen in real runs (32 catalog cases):

  * **repetition** — the model loops and emits the same rule or declaration line over and over.
    Collapsed only when the same line repeats >= 5 times **consecutively**; below that the file is
    left alone, because a short run of equal lines is plausibly intentional.
  * **truncation** — the answer stopped mid-declaration (usually at the token cap), leaving a
    dangling `color:` or `label[x]::before` and unbalanced braces. The dangling partial declaration
    is dropped and the open braces are closed, which is the minimum needed to make the file
    parseable again.

Well-formed CSS is returned byte-identical — that is asserted by the idempotence and no-op tests.
"""

from __future__ import annotations

import re

FIXER = "F3_css_truncation_and_loops"

REPEAT_RUN = 5


def collapse_repeats(text: str, run: int = REPEAT_RUN) -> tuple[str, int]:
    """Collapse any line repeated >= `run` times consecutively to a single copy."""
    lines = text.splitlines()
    out, removed, i = [], 0, 0
    while i < len(lines):
        j = i + 1
        while j < len(lines) and lines[j] == lines[i]:
            j += 1
        if j - i >= run:
            out.append(lines[i])
            removed += (j - i) - 1
        else:
            out.extend(lines[i:j])
        i = j
    return "\n".join(out) + ("\n" if text.endswith("\n") else ""), removed


def _balance(text: str) -> tuple[int, bool]:
    """(net brace depth, whether the text ends inside a declaration)."""
    depth, in_comment, in_string, esc = 0, False, None, False
    for i, ch in enumerate(text):
        if in_comment:
            if ch == "*" and i + 1 < len(text) and text[i + 1] == "/":
                in_comment = False
            continue
        if in_string:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == in_string:
                in_string = None
            continue
        if ch == "/" and i + 1 < len(text) and text[i + 1] == "*":
            in_comment = True
            continue
        if ch in "\"'":
            in_string = ch
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth = max(0, depth - 1)
    return depth, (not in_comment and depth > 0)


def repair_truncation(text: str) -> tuple[str, dict]:
    """Drop a dangling partial declaration and close open braces. Returns (text, info)."""
    depth, _ = _balance(text)
    info = {"closed_braces": 0, "dropped_dangling": False}
    if depth == 0 and text.rstrip().endswith("}") or depth == 0 and text.rstrip().endswith(";"):
        return text, info
    body = text
    # if we are inside a rule, the tail is usually a half-written declaration (no ';' or '{')
    if depth > 0:
        stripped = body.rstrip()
        tail_start = max(stripped.rfind(";"), stripped.rfind("{"), stripped.rfind("}"))
        tail = stripped[tail_start + 1:] if tail_start >= 0 else stripped
        if "{" not in tail and not tail.rstrip().endswith("}"):
            candidate = stripped[:tail_start + 1] if tail_start >= 0 else ""
            if candidate.strip():
                body = candidate + "\n"
                info["dropped_dangling"] = True
        depth, _ = _balance(body)
    if depth > 0:
        body = body.rstrip() + "\n" + ("\n".join("}" for _ in range(depth))) + "\n"
        info["closed_braces"] = depth
    return body, info


def _is_wellformed(text: str) -> bool:
    depth, _ = _balance(text)
    if depth != 0:
        return False
    stripped = text.rstrip()
    if not stripped:
        return True
    # must not end inside a declaration (i.e. after a ';' or '}')
    return stripped.endswith(";") or stripped.endswith("}") or stripped.endswith(",")


def fix_css(files: dict[str, str], project=None) -> tuple[dict[str, str], list[dict]]:
    """Collapse loops and repair truncation in .css files. Pure over `files`."""
    out, events = dict(files), []
    for rel, text in list(files.items()):
        if not rel.lower().endswith(".css") or not text:
            continue
        original = text
        text, removed = collapse_repeats(text)
        wellformed = _is_wellformed(text)
        if wellformed and removed == 0:
            continue
        text, info = repair_truncation(text)
        if text != original:
            out[rel] = text
            events.append({"fixer": FIXER, "file": rel,
                           "summary": (f"collapsed {removed} repeated line(s), "
                                       f"dropped_dangling={info['dropped_dangling']}, "
                                       f"closed {info['closed_braces']} brace(s)"),
                           "collapsed_lines": removed, **info})
    return out, events
