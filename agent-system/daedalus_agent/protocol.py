"""The text action protocol (build spec section 4): model -> controller.

The model answers each turn with one or more ACTION blocks and nothing else.
Commentary outside blocks is ignored and logged as stray_text. Parsing is strict
first, then ONE tolerant pass (a whole-response code fence, extra blank lines,
different ACTION capitalisation). Max 6 actions per turn.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

MAX_ACTIONS_PER_TURN = 6

KNOWN_ACTIONS = {
    "write_file", "edit_file", "read_file", "list_files", "check", "run_smoke",
    "get_playbook", "finish",
}

# The canonical protocol block, generated from the enabled tools (one source of
# truth). The controller substitutes it into config/stages/code.md and debug.md.
TOOL_ORDER = ["write_file", "edit_file", "read_file", "list_files", "check",
              "run_smoke", "get_playbook", "finish"]

_TOOL_BLOCKS = {
    "write_file": ("ACTION: write_file\nPATH: src/App.jsx\n<<<BODY\n"
                   "...full file content...\nBODY>>>"),
    "edit_file": ("ACTION: edit_file\nPATH: src/App.jsx\n<<<OLD\n"
                  "exact text to replace (must match exactly once)\nOLD>>>\n<<<NEW\n"
                  "replacement text\nNEW>>>"),
    "read_file": "ACTION: read_file\nPATH: src/App.jsx\nSTART: 1\nEND: 80",
    "list_files": "ACTION: list_files",
    "check": "ACTION: check",
    "run_smoke": "ACTION: run_smoke",
    "get_playbook": "ACTION: get_playbook\nNAME: design-responsive",
    "finish": "ACTION: finish\nSUMMARY: one line",
}

# Default enabled tools (edit_file is implemented and tested but OFF by default).
DEFAULT_TOOLS = ["write_file", "read_file", "list_files", "check", "run_smoke",
                 "get_playbook", "finish"]


def protocol_text(enabled=None) -> str:
    """The protocol block for the given enabled tools (disabled tools are omitted)."""
    names = set(TOOL_ORDER if enabled is None else enabled)
    return "\n\n".join(_TOOL_BLOCKS[n] for n in TOOL_ORDER if n in names)


PROTOCOL_TEXT = protocol_text()  # the full list, for tests / back-compat


@dataclass
class Action:
    type: str
    path: str | None = None
    body: str | None = None
    old: str | None = None
    new: str | None = None
    start: int | None = None
    end: int | None = None
    name: str | None = None
    summary: str | None = None


@dataclass
class ParseResult:
    ok: bool
    actions: list[Action] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    stray_text: str = ""
    tolerant_pass_used: bool = False
    unterminated: bool = False
    tolerant_terminators: list[str] = field(default_factory=list)

    @property
    def stray_text_chars(self) -> int:
        return len(self.stray_text)


_ACTION_STRICT = re.compile(r"^ACTION:[ \t]*([A-Za-z_]+)[ \t]*$")
_ACTION_TOLERANT = re.compile(r"^[ \t]*ACTION[ \t]*:[ \t]*([A-Za-z_]+)[ \t]*$", re.IGNORECASE)
_FIELD_STRICT = re.compile(r"^([A-Z_]+)[ \t]*:[ \t]*(.*)$")
_FIELD_TOLERANT = re.compile(r"^[ \t]*([A-Za-z_]+)[ \t]*:[ \t]*(.*)$", re.IGNORECASE)
_HEREDOC = re.compile(r"^[ \t]*<<<([A-Za-z_]+)[ \t]*$")


def _unwrap_fence(text: str) -> str:
    lines = text.split("\n")
    # drop a leading ``` line and a trailing ``` line when the whole answer is fenced
    start = 0
    end = len(lines)
    stripped = [ln for ln in lines if ln.strip()]
    if stripped and stripped[0].lstrip().startswith("```"):
        for i, ln in enumerate(lines):
            if ln.strip():
                start = i + 1
                break
    if stripped and stripped[-1].strip().startswith("```") and stripped[-1].strip() != "":
        for i in range(len(lines) - 1, -1, -1):
            if lines[i].strip():
                if lines[i].strip().startswith("```"):
                    end = i
                break
    return "\n".join(lines[start:end])


def _scan(text: str, strict: bool, done_reason: str | None = None
          ) -> tuple[list[dict], str, list[str], bool, list[str]]:
    if not strict:
        text = _unwrap_fence(text)
    action_re = _ACTION_STRICT if strict else _ACTION_TOLERANT
    field_re = _FIELD_STRICT if strict else _FIELD_TOLERANT
    lines = text.split("\n")
    actions: list[dict] = []
    stray: list[str] = []
    errors: list[str] = []
    tolerants: list[str] = []
    unterminated = False
    cur: dict | None = None
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        am = action_re.match(line)
        if am:
            cur = {"raw_type": am.group(1), "fields": {}, "heredocs": {}}
            actions.append(cur)
            i += 1
            continue
        if cur is None:
            stray.append(line)
            i += 1
            continue
        hm = _HEREDOC.match(line)
        if hm:
            key = hm.group(1).upper()
            end_marker = key + ">>>"
            body: list[str] = []
            j = i + 1
            closed = False
            terminated_by: str | None = None
            while j < n:
                bl = lines[j]
                if bl.strip() == end_marker:
                    closed = True
                    break
                # tolerant rule (a): an <<<OLD block with no OLD>>> is terminated
                # by the next <<<NEW line.
                if not strict and key == "OLD":
                    nm = _HEREDOC.match(bl)
                    if nm and nm.group(1).upper() == "NEW":
                        closed = True
                        terminated_by = "old_terminated_by_new"
                        break
                body.append(bl)
                j += 1
            cur["heredocs"][key] = "\n".join(body)
            if closed:
                if terminated_by:
                    tolerants.append(terminated_by)
                    i = j          # leave the <<<NEW line to be parsed next
                else:
                    i = j + 1
                continue
            # not closed
            # tolerant rule (b): an <<<NEW / <<<BODY with no terminator is accepted
            # ONLY when the model stopped of its own accord (never on length).
            if not strict and key in ("NEW", "BODY") and done_reason == "stop":
                tolerants.append(f"{key.lower()}_ends_at_message_end")
                i = n
                continue
            unterminated = True
            errors.append(f"unterminated <<<{key} (no {end_marker} before the end of the response)")
            break
        fm = field_re.match(line)
        if fm:
            cur["fields"][fm.group(1).upper()] = fm.group(2).strip()
            i += 1
            continue
        stray.append(line)
        i += 1
    return actions, "\n".join(stray), errors, unterminated, tolerants


def _to_actions(raw_actions: list[dict]) -> tuple[list[Action], list[str]]:
    actions: list[Action] = []
    errors: list[str] = []
    for a in raw_actions:
        typ = a["raw_type"].lower()
        f = a["fields"]
        h = a["heredocs"]
        act = Action(type=typ)
        if typ not in KNOWN_ACTIONS:
            errors.append(f"unknown action {typ!r}; known actions are {sorted(KNOWN_ACTIONS)}")
            actions.append(act)
            continue
        if typ == "write_file":
            act.path = f.get("PATH")
            act.body = h.get("BODY")
            if not act.path:
                errors.append("write_file: missing PATH")
            if act.body is None:
                errors.append("write_file: missing <<<BODY ... BODY>>> block")
        elif typ == "edit_file":
            act.path = f.get("PATH")
            act.old = h.get("OLD")
            act.new = h.get("NEW")
            if not act.path:
                errors.append("edit_file: missing PATH")
            if act.old is None:
                errors.append("edit_file: missing <<<OLD ... OLD>>> block")
            # An <<<OLD with no <<<NEW is NOT a parse error (Stage 7): the loop
            # answers "Use write_file with the whole file instead" and logs edit_redirect.
        elif typ == "read_file":
            act.path = f.get("PATH")
            if not act.path:
                errors.append("read_file: missing PATH")
            for key, attr in (("START", "start"), ("END", "end")):
                if key in f:
                    try:
                        setattr(act, attr, int(f[key]))
                    except ValueError:
                        errors.append(f"read_file: {key} must be an integer, got {f[key]!r}")
        elif typ == "get_playbook":
            act.name = f.get("NAME")
            if not act.name:
                errors.append("get_playbook: missing NAME")
        elif typ == "finish":
            act.summary = f.get("SUMMARY")
            if act.summary is None:
                errors.append("finish: missing SUMMARY")
        actions.append(act)
    return actions, errors


def _parse_pass(text: str, strict: bool, done_reason: str | None = None
                ) -> tuple[bool, list[Action], list[str], str, bool, list[str]]:
    raw, stray, errors, unterm, tolerants = _scan(text, strict=strict, done_reason=done_reason)
    actions, aerr = _to_actions(raw)
    ok = (not errors) and (not unterm) and (not aerr) and bool(actions)
    return ok, actions, (errors + aerr), stray, unterm, tolerants


def parse(text: str, done_reason: str | None = None) -> ParseResult:
    """Parse a model turn. Strict pass first; one tolerant pass if strict fails.

    More than MAX_ACTIONS_PER_TURN actions is NOT a parse failure any more: the
    parser returns every action and the loop executes only the first
    MAX_ACTIONS_PER_TURN, telling the model to resend the rest.
    """
    if text is None:
        return ParseResult(ok=False, errors=["empty response"])

    ok, actions, errors, stray, unterm, tolerants = _parse_pass(text, strict=True,
                                                               done_reason=done_reason)
    if ok:
        return ParseResult(ok=True, actions=actions, stray_text=stray)

    ok2, actions2, errors2, stray2, unterm2, tol2 = _parse_pass(text, strict=False,
                                                               done_reason=done_reason)
    if ok2:
        return ParseResult(ok=True, actions=actions2, stray_text=stray2, tolerant_pass_used=True,
                           tolerant_terminators=tol2)

    final_errors = errors or errors2 or ["no ACTION block found in the response"]
    return ParseResult(ok=False, actions=actions or actions2, errors=final_errors,
                       stray_text=stray or stray2, unterminated=unterm or unterm2,
                       tolerant_terminators=tol2)


def format_help(problems: list[str]) -> str:
    """The controller message shown to the model after a parse failure."""
    lines = [
        "Your last response could not be understood. You must answer with ACTION blocks "
        "in exactly this format and nothing else (commentary outside blocks is ignored).",
        "",
        PROTOCOL_TEXT,
        "",
        "Problems found in your last response:",
    ]
    lines += [f"- {p}" for p in problems]
    lines += ["", "Re-send ONLY the ACTION blocks you meant to send, in this format."]
    return "\n".join(lines)


def render_action(a: Action) -> str:
    """Rebuild an ACTION block from an Action (for traces/tests)."""
    out = [f"ACTION: {a.type}"]
    if a.path is not None:
        out.append(f"PATH: {a.path}")
    if a.body is not None:
        out += ["<<<BODY", a.body, "BODY>>>"]
    if a.old is not None:
        out += ["<<<OLD", a.old, "OLD>>>"]
    if a.new is not None:
        out += ["<<<NEW", a.new, "NEW>>>"]
    if a.start is not None:
        out.append(f"START: {a.start}")
    if a.end is not None:
        out.append(f"END: {a.end}")
    if a.name is not None:
        out.append(f"NAME: {a.name}")
    if a.summary is not None:
        out.append(f"SUMMARY: {a.summary}")
    return "\n".join(out)
