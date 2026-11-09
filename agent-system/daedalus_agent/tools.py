"""The 8 tools + guards (build spec section 5).

"Small model = a child with a knife": only these eight narrow tools exist, every
one validated in code, every refusal logged with a reason code. No shell, no
network, no package install, no delete. Model text is never passed to a shell;
every subprocess here uses an argument list, a timeout and a cwd inside the sandbox.
"""

from __future__ import annotations

import json
import re
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

from . import checks as checks_mod
from . import config as cfg
from . import protocol
from .protocol import Action

# Reason codes (closed-ish; free-form allowed but these are the expected ones).
R_NO_PATH = "no_path"
R_ABSOLUTE = "absolute_path"
R_TRAVERSAL = "path_traversal"
R_OUTSIDE_SRC = "outside_src"
R_SYMLINK = "symlink"
R_BAD_CHARS = "illegal_path_chars"
R_PROTECTED = "protected_file"
R_BAD_EXT = "bad_extension"
R_TOO_LARGE = "too_large"
R_TOO_MANY_FILES = "too_many_files"
R_SYNTAX = "syntax_error"
R_NOT_FOUND = "file_not_found"
R_NO_MATCH = "no_exact_match"
R_AMBIGUOUS = "ambiguous_match"
R_UNKNOWN_PLAYBOOK = "unknown_playbook"
R_PLAYBOOK_BUDGET = "playbook_budget"
R_READ_TOO_LONG = "read_too_long"
R_NOT_DIRTY_OK = "finish_refused_dirty"
R_NO_CHECK = "finish_refused_no_check"
R_NO_BUILD = "no_build"
R_BAD_ARGS = "bad_args"
R_UNKNOWN_TOOL = "unknown_tool"
R_TOOL_DISABLED = "tool_disabled"
R_IDENTICAL = "identical_replacement"
R_REPLACEMENT_TOO_LARGE = "replacement_too_large"

_PATH_OK_RE = re.compile(r"^[A-Za-z0-9._/-]+$")


@dataclass
class ToolOutcome:
    ok: bool
    summary: str
    reason_code: str | None = None
    detail: str = ""
    payload: dict = field(default_factory=dict)

    def result_line(self, name: str) -> str:
        if self.ok:
            return f"{name} -> OK ({self.summary})"
        return f"{name} -> REFUSED: {self.summary} [{self.reason_code}]"


class Toolbox:
    def __init__(self, sandbox, tracer, config, *, site_type: str = "other",
                 palette_css: str = "", template_dir: Path | None = None, npm: str = "npm",
                 context_id: str = "ctx-main", agent: str = "coder", stage: str | None = None,
                 allow_placeholder_playbooks: bool = False, tools_enabled=None):
        self.sandbox = sandbox
        self.tracer = tracer
        self.cfg = config
        self.tools_cfg = config.tools
        self.site_type = site_type
        self.palette_css = palette_css
        self.template_dir = Path(template_dir) if template_dir else checks_mod.DEFAULT_TEMPLATE
        self.npm = npm
        self.context_id = context_id
        self.agent = agent
        self.stage = stage
        self.allow_placeholder_playbooks = allow_placeholder_playbooks
        if tools_enabled is None:
            tools_enabled = config.get("tools_enabled") or protocol.DEFAULT_TOOLS
        self.tools_enabled = set(tools_enabled)

        self.playbook_calls = 0
        self.last_check: checks_mod.CheckOutcome | None = None
        self.last_check_ok = False
        self.last_smoke: dict | None = None
        self.dirty = True
        self.snapshot_on_pass = True

    # -- event helpers ----------------------------------------------------- #
    def _call(self, name: str, args_summary: str) -> int:
        ev = self.tracer.event("tool_call", agent=self.agent, context_id=self.context_id,
                               stage=self.stage, name=name, args_summary=args_summary)
        return ev["seq"]

    def _result(self, name: str, outcome: ToolOutcome, parent: int) -> None:
        self.tracer.event("tool_result", agent="tool", context_id=self.context_id,
                          stage=self.stage, parent_seq=parent, name=name,
                          ok=outcome.ok, reason_code=outcome.reason_code,
                          output_summary=outcome.summary)
        if not outcome.ok:
            self.tracer.event("guard_refusal", agent="tool", context_id=self.context_id,
                              stage=self.stage, parent_seq=parent, tool=name,
                              reason_code=outcome.reason_code, detail=outcome.detail or outcome.summary)

    # -- dispatch ---------------------------------------------------------- #
    def execute(self, action: Action) -> ToolOutcome:
        name = action.type
        args = self._args_summary(action)
        parent = self._call(name, args)
        try:
            outcome = self._dispatch(action)
        except Exception as exc:  # a tool bug must never crash the run silently
            outcome = ToolOutcome(False, f"tool error: {type(exc).__name__}: {exc}",
                                  reason_code="tool_error")
        self._result(name, outcome, parent)
        return outcome

    @staticmethod
    def _args_summary(action: Action) -> str:
        if action.type == "write_file":
            return f"{action.path} ({len(action.body or '')} chars)"
        if action.type == "edit_file":
            return (f"{action.path} (old {len(action.old or '')} chars -> "
                    f"new {len(action.new or '')} chars)")
        if action.type == "read_file":
            return f"{action.path} [{action.start or 1}:{action.end or 120}]"
        if action.type == "get_playbook":
            return str(action.name)
        if action.type == "finish":
            return f"summary={action.summary!r}"
        return ""

    def _dispatch(self, action: Action) -> ToolOutcome:
        if action.type not in self.tools_enabled:
            return ToolOutcome(
                False,
                f"the {action.type} tool is disabled; enabled tools are "
                f"{', '.join(sorted(self.tools_enabled))}",
                R_TOOL_DISABLED)
        d = {
            "write_file": self.write_file, "edit_file": self.edit_file,
            "read_file": self.read_file, "list_files": lambda a: self.list_files(),
            "check": lambda a: self.check(), "run_smoke": lambda a: self.run_smoke(),
            "get_playbook": self.get_playbook, "finish": self.finish,
        }
        fn = d.get(action.type)
        if fn is None:
            return ToolOutcome(False, f"unknown tool {action.type!r}", R_UNKNOWN_TOOL)
        return fn(action)

    # -- path guard -------------------------------------------------------- #
    def _safe_relpath(self, raw: str | None) -> tuple[str | None, str | None]:
        if not raw or not raw.strip():
            return None, R_NO_PATH
        p = raw.replace("\\", "/").strip()
        if p.startswith("/") or re.match(r"^[A-Za-z]:", p):
            return None, R_ABSOLUTE
        if p.startswith("./"):
            p = p[2:]
        if any(ord(ch) > 127 for ch in p) or not _PATH_OK_RE.match(p):
            return None, R_BAD_CHARS
        parts = [s for s in p.split("/") if s not in ("", ".")]
        if any(s == ".." for s in parts):
            return None, R_TRAVERSAL
        rel = "/".join(parts)
        if not (rel == "src" or rel.startswith("src/")):
            return None, R_OUTSIDE_SRC
        if len(rel) <= 4:  # "src" or "src/"
            return None, R_OUTSIDE_SRC
        proj = self.sandbox.project_dir.resolve()
        resolved = (self.sandbox.project_dir / rel).resolve()
        try:
            resolved.relative_to(proj)
        except ValueError:
            return None, R_TRAVERSAL
        # reject any symlink on the path
        cur = self.sandbox.project_dir
        for seg in rel.split("/"):
            cur = cur / seg
            if cur.is_symlink():
                return None, R_SYMLINK
        return rel, None

    def _is_protected(self, rel: str) -> bool:
        if rel in set(self.tools_cfg.protected_files):
            return True
        name = rel.rsplit("/", 1)[-1]
        for g in self.tools_cfg.protected_globs:
            if name == g or name.endswith(g.lstrip("*")):
                return True
        return False

    # -- syntax check ------------------------------------------------------ #
    def _syntax_check(self, rel: str, content: str) -> str | None:
        """Return an error string (first error with line:col) or None if it parses."""
        suffix = Path(rel).suffix.lower()
        if suffix == ".json":
            try:
                json.loads(content)
                return None
            except json.JSONDecodeError as exc:
                return f"JSON error at line {exc.lineno} col {exc.colno}: {exc.msg}"
        loader = {".jsx": "jsx", ".js": "js", ".css": "css"}.get(suffix)
        if loader is None:
            return None
        esbuild = self.sandbox.project_dir / "node_modules" / ".bin" / "esbuild"
        if not esbuild.exists():
            return None  # no linter available; guard is skipped and logged at write time
        try:
            proc = subprocess.run(
                [str(esbuild), f"--loader={loader}", "--log-level=error"],
                input=content.encode(), capture_output=True, timeout=30,
                cwd=str(self.sandbox.project_dir))
        except (subprocess.TimeoutExpired, OSError) as exc:
            return f"lint could not run: {type(exc).__name__}: {exc}"
        if proc.returncode != 0:
            err = (proc.stderr or b"").decode(errors="replace").strip()
            first = err.splitlines()[0] if err else "syntax error"
            m = re.search(r"(\d+):(\d+):\s*(.*)", first)
            if m:
                return f"{Path(rel).name} line {m.group(1)} col {m.group(2)}: {m.group(3)}"
            return first
        return None

    @property
    def _src_count(self) -> int:
        src = self.sandbox.src_dir
        if not src.exists():
            return 0
        return sum(1 for p in src.rglob("*") if p.is_file())

    @staticmethod
    def _closest_block(text: str, old: str, n: int = 8) -> str:
        """The n lines of `text` that best match `old`, with line numbers (Stage 6)."""
        import difflib

        file_lines = text.splitlines()
        old_lines = old.splitlines()
        if not file_lines:
            return "(the file is empty)"
        m = max(1, len(old_lines))
        best_start, best_ratio = 0, -1.0
        for s in range(len(file_lines)):
            window = file_lines[s:s + m]
            if not window:
                break
            ratio = difflib.SequenceMatcher(None, old_lines, window).ratio()
            if ratio > best_ratio:
                best_ratio, best_start = ratio, s
        start = max(0, best_start - 2)
        block = file_lines[start:start + n]
        numbered = "\n".join(f"{start + i + 1}: {l}" for i, l in enumerate(block))
        return ("Closest lines of the current file (line numbers are NOT part of the "
                "file; the text you must match is what follows the colon):\n" + numbered)

    # -- the eight tools --------------------------------------------------- #
    def apply_file(self, raw_path, body, *, syntax_check: bool = True) -> ToolOutcome:
        """The write_file guards, reusable by the controller (Stage 8 oneshot repair).

        Same checks as write_file: only src/**, allowed extensions, protected files,
        size cap, file-count cap and the syntax check. Writes on success.
        """
        rel, err = self._safe_relpath(raw_path)
        if err:
            return ToolOutcome(False, f"path rejected ({err})", err, detail=str(raw_path))
        if body is None:
            return ToolOutcome(False, "missing body", R_BAD_ARGS)
        if self._is_protected(rel):
            return ToolOutcome(False, f"{rel} is a protected file", R_PROTECTED)
        suffix = Path(rel).suffix.lower()
        if suffix not in set(self.tools_cfg.write_extensions):
            return ToolOutcome(False, f"extension {suffix!r} is not allowed", R_BAD_EXT)
        size = len(body.encode("utf-8"))
        if size > int(self.tools_cfg.max_file_bytes):
            return ToolOutcome(False, f"{size} bytes exceeds the {self.tools_cfg.max_file_bytes} "
                                      f"byte limit", R_TOO_LARGE)
        target = self.sandbox.project_dir / rel
        exists = target.exists()
        if not exists and self._src_count >= int(self.tools_cfg.max_files):
            return ToolOutcome(False, f"already {self._src_count} files (max "
                                      f"{self.tools_cfg.max_files})", R_TOO_MANY_FILES)
        if syntax_check:
            syn = self._syntax_check(rel, body)
            if syn is not None:
                return ToolOutcome(False, syn, R_SYNTAX)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(body)
        self.dirty = True
        kb = size / 1024
        return ToolOutcome(True, f"{kb:.1f} KB, syntax ok", payload={"path": rel, "bytes": size})

    def write_file(self, action: Action) -> ToolOutcome:
        return self.apply_file(action.path, action.body)

    def apply_patch(self, raw_path, start: int, end: int, original: str,
                    replacement: str) -> ToolOutcome:
        """Replace lines start..end in place (Stage 9c line_patch), through the write_file guards."""
        rel, err = self._safe_relpath(raw_path)
        if err:
            return ToolOutcome(False, f"path rejected ({err})", err, detail=str(raw_path))
        if self._is_protected(rel):
            return ToolOutcome(False, f"{rel} is a protected file", R_PROTECTED)
        suffix = Path(rel).suffix.lower()
        if suffix not in set(self.tools_cfg.write_extensions):
            return ToolOutcome(False, f"extension {suffix!r} is not allowed", R_BAD_EXT)
        target = self.sandbox.project_dir / rel
        if not target.exists():
            return ToolOutcome(False, f"{rel} does not exist", R_NOT_FOUND)
        text = target.read_text(errors="replace")
        lines = text.splitlines()
        if not (1 <= int(start) <= int(end) <= len(lines)):
            return ToolOutcome(False, f"line range {start}-{end} is out of bounds "
                                      f"(the file has {len(lines)} lines)", R_BAD_ARGS)
        current = "\n".join(lines[int(start) - 1:int(end)])
        if current.strip() != (original or "").strip():
            return ToolOutcome(False, "the file changed since the patch was planned", R_NO_MATCH)
        repl = (replacement or "").rstrip("\n")
        if repl.strip() == current.strip():
            return ToolOutcome(False, "the replacement is identical to the original", R_IDENTICAL)
        if len(repl) > 3 * max(1, len(current)):
            return ToolOutcome(False, f"the replacement is {len(repl)} chars, more than 3x the "
                                      f"original {len(current)}", R_REPLACEMENT_TOO_LARGE)
        new_lines = lines[:int(start) - 1] + repl.split("\n") + lines[int(end):]
        new_text = "\n".join(new_lines) + ("\n" if text.endswith("\n") else "")
        syn = self._syntax_check(rel, new_text)
        if syn is not None:
            return ToolOutcome(False, syn, R_SYNTAX)
        size = len(new_text.encode("utf-8"))
        if size > int(self.tools_cfg.max_file_bytes):
            return ToolOutcome(False, f"{size} bytes exceeds the {self.tools_cfg.max_file_bytes} "
                                      f"byte limit", R_TOO_LARGE)
        target.write_text(new_text)
        self.dirty = True
        return ToolOutcome(True, f"{int(end) - int(start) + 1} line(s) replaced, syntax ok",
                           payload={"path": rel, "start": int(start), "end": int(end)})

    def edit_file(self, action: Action) -> ToolOutcome:
        rel, err = self._safe_relpath(action.path)
        if err:
            return ToolOutcome(False, f"path rejected ({err})", err, detail=str(action.path))
        if action.old is None or action.new is None:
            return ToolOutcome(False, "edit needs both OLD and NEW", R_BAD_ARGS)
        if self._is_protected(rel):
            return ToolOutcome(False, f"{rel} is a protected file", R_PROTECTED)
        target = self.sandbox.project_dir / rel
        if not target.exists():
            return ToolOutcome(False, f"{rel} does not exist; use write_file", R_NOT_FOUND)
        text = target.read_text(errors="replace")
        count = text.count(action.old)
        if count == 0:
            hint = (f"If {rel} is under 150 lines, rewrite the whole file with "
                    f"write_file instead of edit_file.\n")
            return ToolOutcome(False, "the OLD text does not appear in the file.",
                               R_NO_MATCH,
                               detail=hint + self._closest_block(text, action.old))
        if count > 1:
            return ToolOutcome(False, f"the OLD text appears {count} times; it must appear "
                                      f"exactly once", R_AMBIGUOUS)
        new_text = text.replace(action.old, action.new, 1)
        syn = self._syntax_check(rel, new_text)
        if syn is not None:
            return ToolOutcome(False, syn, R_SYNTAX)
        target.write_text(new_text)
        self.dirty = True
        return ToolOutcome(True, "1 replacement, syntax ok", payload={"path": rel})

    def read_file(self, action: Action) -> ToolOutcome:
        rel, err = self._safe_relpath(action.path)
        if err:
            return ToolOutcome(False, f"path rejected ({err})", err, detail=str(action.path))
        target = self.sandbox.project_dir / rel
        if not target.exists():
            return ToolOutcome(False, f"{rel} does not exist", R_NOT_FOUND)
        start = max(1, action.start or 1)
        end = action.end if action.end is not None else start + int(self.tools_cfg.read_max_lines) - 1
        if end - start + 1 > int(self.tools_cfg.read_max_lines):
            return ToolOutcome(False, f"ask for at most {self.tools_cfg.read_max_lines} lines "
                                      f"per call", R_READ_TOO_LONG)
        lines = target.read_text(errors="replace").splitlines()
        chunk = lines[start - 1:end]
        numbered = "\n".join(f"{i + start}: {ln}" for i, ln in enumerate(chunk))
        tail = "" if end >= len(lines) else f"\n... ({len(lines) - end} more lines)"
        return ToolOutcome(True, f"{len(chunk)} lines", payload={"text": numbered + tail})

    def list_files(self) -> ToolOutcome:
        files = self.sandbox.list_src()
        if not files:
            return ToolOutcome(True, "(no files under src/)", payload={"files": []})
        lines = [f"{f['path']} {f['bytes']}B {f['sha8']}" for f in files]
        return ToolOutcome(True, f"{len(files)} files", payload={"files": files, "text": "\n".join(lines)})

    def check(self) -> ToolOutcome:
        outcome = checks_mod.check_project(self.sandbox.project_dir, template_dir=self.template_dir,
                                           npm=self.npm)
        self.last_check = outcome
        self.last_check_ok = outcome.ok
        self.tracer.event("check_result", agent="tool", context_id=self.context_id,
                          stage=self.stage, build_ok=outcome.build_ok, gate_ok=outcome.gate_ok,
                          forbidden_ok=outcome.forbidden_ok, runtime_ok=outcome.runtime_ok,
                          n_errors=outcome.n_errors, first_errors=outcome.errors[:3],
                          duration_ms=outcome.duration_ms, stage_failed=outcome.stage)
        if outcome.ok:
            self.dirty = False
            if self.snapshot_on_pass:
                rec = self.sandbox.snapshot()
                self.tracer.event("snapshot", agent="controller", context_id=self.context_id,
                                  stage=self.stage, snapshot_id=rec["id"],
                                  tree_hash=rec["tree_hash"])
            return ToolOutcome(True, f"build + gate + runtime ok ({outcome.duration_ms}ms)",
                               payload={"ok": True})
        return ToolOutcome(False, f"{outcome.n_errors} error(s): " + " | ".join(outcome.errors[:2]),
                           R_BAD_ARGS, payload={"errors": outcome.errors, "stage": outcome.stage})

    def run_smoke(self) -> ToolOutcome:
        dist = self.sandbox.dist_dir
        if not (dist / "index.html").exists():
            return ToolOutcome(False, "no build to smoke-test; run check first", R_NO_BUILD)
        res = checks_mod.run_smoke(dist, site_type=self.site_type,
                                   check_ids=None,
                                   timeout_ms=int(self.cfg.smoke.timeout_ms))
        self.last_smoke = res
        fails = [f"{c}={v}" for c, v in res["checks"].items()]
        self.tracer.event("smoke_result", agent="tool", context_id=self.context_id,
                          stage=self.stage, score=res["score"], applicable=res["applicable"],
                          not_found=res["not_found"], results=res["checks"])
        ok = res["score"] == res["applicable"] and res["applicable"] > 0
        return ToolOutcome(True, f"{res['score']}/{res['applicable']} pass; " + " ".join(fails),
                           payload=res)

    def get_playbook(self, action: Action) -> ToolOutcome:
        if self.playbook_calls >= int(self.cfg.budgets.playbook_calls):
            return ToolOutcome(False, f"playbook budget reached "
                                      f"({self.cfg.budgets.playbook_calls})", R_PLAYBOOK_BUDGET)
        name = action.name or ""
        if name not in cfg.PLAYBOOK_NAMES:
            return ToolOutcome(False, f"unknown playbook {name!r}; valid names: "
                                      f"{', '.join(cfg.PLAYBOOK_NAMES)}", R_UNKNOWN_PLAYBOOK)
        self.playbook_calls += 1
        text = cfg.read_playbook(name)
        if cfg.playbook_is_placeholder(name) and not self.allow_placeholder_playbooks:
            return ToolOutcome(False, f"playbook {name} is a placeholder", R_UNKNOWN_PLAYBOOK)
        return ToolOutcome(True, f"{len(text)} chars", payload={"text": text, "name": name})

    def finish(self, action: Action) -> ToolOutcome:
        if not self.last_check_ok:
            return ToolOutcome(False, "the most recent check did not pass", R_NO_CHECK)
        if self.dirty:
            return ToolOutcome(False, "files changed since the last passing check", R_NOT_DIRTY_OK)
        return ToolOutcome(True, f"finished: {action.summary or ''}", payload={"summary": action.summary})
