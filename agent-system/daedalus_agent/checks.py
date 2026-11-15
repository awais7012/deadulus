"""Adapters over the frozen baseline harness (runner/check.py, runner/extract.py).

Nothing in runner/ is modified. This module inserts runner/ on sys.path and calls
the same functions the baseline used:

  * prepare_react_project / build / TEMPLATE_DEFAULT gate / headless Chromium 404
    rule  -> runner/check.py
  * verbatim-output extraction -> runner/extract.py

`check_project` is the tool-loop `check()`: build + gate + forbidden-import scan +
the 404/runtime rule, with errors trimmed to <=5 errors of <=6 lines / 300 chars.
"""

from __future__ import annotations

import re
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path

from . import config as cfg

RUNNER_DIR = cfg.REPO_ROOT / "runner"
if str(RUNNER_DIR) not in sys.path:
    sys.path.insert(0, str(RUNNER_DIR))

import check as _check  # noqa: E402  (frozen baseline harness)
import extract as _extract  # noqa: E402

# Re-export the pieces everything else reuses.
CheckResult = _check.CheckResult
serve = _check.serve
playwright_findings = _check.playwright_findings
template_default_gate = _check.template_default_gate
prepare_react_project = _check.prepare_react_project
check_react = _check.check_react
extract_text = _extract.extract
ExtractionResult = _extract.ExtractionResult
run_cmd = _check._run
INSTALL_TIMEOUT = _check.INSTALL_TIMEOUT
BUILD_TIMEOUT = _check.BUILD_TIMEOUT

DEFAULT_TEMPLATE = cfg.REPO_ROOT / "runner" / ".cache" / "vite-react"

MAX_ERRORS = 5
MAX_ERR_LINES = 6
MAX_ERR_CHARS = 300

# Only these bare specifiers may be imported. Everything else that is not a
# relative import is a forbidden import (no network, no extra packages).
ALLOWED_BARE = {"react", "react-dom", "react-dom/client", "react/jsx-runtime",
                "react/jsx-dev-runtime"}


@dataclass
class CheckOutcome:
    ok: bool
    stage: str
    build_ok: bool = False
    gate_ok: bool = False
    forbidden_ok: bool = True
    runtime_ok: bool = False
    errors: list[str] = field(default_factory=list)
    log_text: str = ""
    duration_ms: int = 0
    console_errors: list[str] = field(default_factory=list)
    page_errors: list[str] = field(default_factory=list)
    failed_requests: list[str] = field(default_factory=list)
    bad_responses: list[str] = field(default_factory=list)
    gate: dict = field(default_factory=dict)

    @property
    def n_errors(self) -> int:
        return len(self.errors)

    @property
    def error_text(self) -> str:
        return "\n".join(self.errors)


def _trim(text: str) -> str:
    text = (text or "").strip()
    lines = text.splitlines()[:MAX_ERR_LINES]
    return "\n".join(lines)[:MAX_ERR_CHARS]


def cap_errors(errors: list[str]) -> list[str]:
    """At most MAX_ERRORS errors, each trimmed to 6 lines / 300 chars."""
    return [_trim(e) for e in errors[:MAX_ERRORS]]


# Stage 9b: a failed vite build prints a banner first; pick the informative lines so the
# repair report says what is actually broken (e.g. "Could not resolve './ProductGrid'").
_BUILD_ERR_RE = re.compile(
    r"(error|failed|Could not resolve|Rollup|\[vite\]|\.jsx:\d|\.js:\d|is not exported|"
    r"Expected|Unexpected)", re.IGNORECASE)


def build_error_excerpt(out: str) -> str:
    lines = [l.rstrip() for l in (out or "").splitlines()]
    hits = [l for l in lines if l.strip() and _BUILD_ERR_RE.search(l)]
    if not hits:
        hits = [l for l in lines if l.strip()][-MAX_ERR_LINES:]
    return _trim("\n".join(hits[:MAX_ERR_LINES]))


# --------------------------------------------------------------------------- #
# forbidden imports
# --------------------------------------------------------------------------- #
def _iter_src_files(project_dir: Path):
    src = Path(project_dir) / "src"
    if not src.exists():
        return []
    return [p for p in src.rglob("*") if p.is_file() and p.suffix in (".js", ".jsx", ".ts", ".tsx", ".mjs")]


_ALIAS_EXT = ("", ".js", ".jsx", ".mjs", ".cjs", ".css", ".json",
              "/index.js", "/index.jsx", "/index.mjs")


def alias_resolves(spec: str, project_dir: Path) -> bool:
    """True when `@/<path>` names an existing file or directory **inside the project's src/**.

    Amendment 15: the template arms' library is imported through the project's own `@` alias (the
    published component contract), so an aliased specifier is not an external package. It is still
    restricted: it must resolve to something that exists under `src/`, and it may not escape `src/`.
    `@/missing/thing` is therefore still rejected, exactly like any other unresolvable bare specifier.
    """
    rel = spec[2:].lstrip("/").strip()
    if not rel or rel.startswith("..") or "/../" in rel:
        return False
    src = (Path(project_dir) / "src").resolve()
    target = src / rel
    try:
        target.resolve().relative_to(src)
    except (ValueError, OSError):
        return False
    return any(Path(str(target) + ext).exists() for ext in _ALIAS_EXT)


def forbidden_imports(project_dir: Path) -> list[str]:
    """Bare specifiers are forbidden except `react`/`react-dom` and a resolvable in-project `@/` path."""
    violations = []
    for f in _iter_src_files(project_dir):
        text = f.read_text(errors="replace")
        for spec in _check._IMPORT_RE.findall(text):
            if spec.startswith(".") or spec.startswith("/") or spec.startswith("#"):
                continue
            if spec.startswith("@/"):
                if alias_resolves(spec, project_dir):
                    continue
                violations.append(f"{f.relative_to(project_dir)}: forbidden import {spec!r} "
                                  f"(no such file under src/)")
                continue
            bare = spec
            if bare in ALLOWED_BARE:
                continue
            violations.append(f"{f.relative_to(project_dir)}: forbidden import {spec!r}")
    return violations


# --------------------------------------------------------------------------- #
# build + full check
# --------------------------------------------------------------------------- #
def build_project(project_dir: Path, npm: str = "npm") -> tuple[bool, str, int]:
    code, out = _check._run([npm, "run", "build"], project_dir, _check.BUILD_TIMEOUT)
    dist = Path(project_dir) / "dist"
    ok = code == 0 and (dist / "index.html").exists()
    if code == 0 and not ok:
        out += "\n[build reported success but dist/index.html is missing]\n"
    return ok, out, code


def check_project(project_dir: Path, *, template_dir: Path | None = None,
                  npm: str = "npm", with_runtime: bool = True) -> CheckOutcome:
    """The tool-loop check(): build -> gate -> forbidden imports -> 404 rule."""
    template_dir = Path(template_dir or DEFAULT_TEMPLATE)
    project_dir = Path(project_dir)
    t0 = time.monotonic()
    log: list[str] = []
    errors: list[str] = []

    build_ok, build_out, code = build_project(project_dir, npm)
    log += ["$ npm run build", f"exit code: {code}", build_out.rstrip(), ""]
    if not build_ok:
        errors = cap_errors([build_error_excerpt(build_out)] if build_out.strip()
                            else ["build failed"])
        return CheckOutcome(ok=False, stage="build", build_ok=False, errors=errors,
                            log_text="\n".join(log) + "\n",
                            duration_ms=int((time.monotonic() - t0) * 1000))

    gate = template_default_gate(project_dir, template_dir)
    log += ["--- template / unreachable-code gate ---",
            f"flagged={gate['flagged']} template_app={gate['template_app']} "
            f"unreachable_code={gate['unreachable_code']}"]
    if gate["flagged"]:
        errors = cap_errors([f"TEMPLATE_DEFAULT: {gate['reason']}"])
        return CheckOutcome(ok=False, stage="gate", build_ok=True, gate_ok=False,
                            errors=errors, log_text="\n".join(log) + "\n", gate=gate,
                            duration_ms=int((time.monotonic() - t0) * 1000))

    viol = forbidden_imports(project_dir)
    log += ["--- forbidden imports ---", f"violations={len(viol)}"]
    if viol:
        errors = cap_errors(viol)
        return CheckOutcome(ok=False, stage="gate", build_ok=True, gate_ok=True,
                            forbidden_ok=False, errors=cap_errors(viol),
                            log_text="\n".join(log) + "\n", gate=gate,
                            duration_ms=int((time.monotonic() - t0) * 1000))

    outcome = CheckOutcome(ok=True, stage="ok", build_ok=True, gate_ok=True,
                           forbidden_ok=True, runtime_ok=False, gate=gate,
                           duration_ms=int((time.monotonic() - t0) * 1000))
    if with_runtime:
        dist = project_dir / "dist"
        with serve(dist) as url:
            res = playwright_findings(url)
        log += ["--- headless Chromium (serving dist/) ---", res.log_text.rstrip()]
        outcome.console_errors = res.console_errors
        outcome.page_errors = res.page_errors
        outcome.failed_requests = res.failed_requests
        outcome.bad_responses = res.bad_responses
        if not res.ok:
            findings = res.console_errors + res.page_errors + res.failed_requests + res.bad_responses
            outcome.ok = False
            outcome.stage = "runtime"
            outcome.errors = cap_errors(findings or ["runtime check failed"])
        else:
            outcome.runtime_ok = True
            outcome.stage = "ok"
    outcome.log_text = "\n".join(log) + "\n"
    outcome.duration_ms = int((time.monotonic() - t0) * 1000)
    return outcome


def normalised_error_signature(outcome: CheckOutcome) -> str:
    """A stable signature for 'the same error twice in a row' rollback rule."""
    joined = " ".join(outcome.errors) or outcome.stage
    joined = re.sub(r"\d+", "N", joined)
    joined = re.sub(r"\s+", " ", joined).strip().lower()
    return (outcome.stage + ": " + joined)[:300]


# --------------------------------------------------------------------------- #
# controller-written problem reports (Stage 8, section 4)
#
# Plain-words, deterministic messages. NO model writes these. The smoke templates
# name exactly which check failed and what was expected; a NOT_FOUND check is never
# reported as a problem.
# --------------------------------------------------------------------------- #
def _one_line(s, cap: int = 200) -> str:
    return re.sub(r"\s+", " ", str(s or "")).strip()[:cap]


def check_problem_report(oc) -> str:
    """A plain-words report from a controller check() outcome."""
    if oc.stage == "build":
        head = "The project does not build. Fix these build errors:"
    elif oc.stage == "gate":
        head = ("The project builds, but it fails the content gate (it still looks like the "
                "pristine starter page, or it imports a package that is not allowed):")
    elif oc.stage == "runtime":
        head = "The built page throws errors when it loads. Fix these:"
    else:
        head = "The check reported these problems:"
    body = "\n".join(f"- {_one_line(e, 300)}" for e in (oc.errors or [])) or "- (no error text)"
    return head + "\n" + body


def _smoke_line(cid: str, d) -> str:
    d = d if isinstance(d, dict) else {}
    if cid == "S1":
        errs = [*(d.get("console") or []), *(d.get("page") or [])]
        first = "; ".join(f'"{_one_line(e, 300)}"' for e in errs[:3]) or "unknown error"
        return f"the page logged a console error when it loaded: {first}"
    if cid == "S2":
        if d.get("kind") == "repeated_items":
            return (f"the product list shows only {d.get('count')} repeated item(s); at least "
                    f"{d.get('target')} repeated product items are needed")
        return (f"the page shows only {d.get('count')} section(s); at least "
                f"{d.get('target')} sections are needed")
    if cid == "S3":
        return _s3_line(d)
    if cid == "S4":
        msg = d.get("err") or ((d.get("page_errors") or ["an error"])[0])
        return f"clicking a button or link threw an error: {_one_line(msg, 300)}"
    if cid == "S5":
        snippets = d.get("snippets") or []
        if snippets:
            s = snippets[0]
            return (f'the visible text shows {s.get("word")} in: "{_one_line(s.get("text"), 160)}"; '
                    f'it must never show NaN, undefined or [object Object]')
        words = d.get("words") or []
        return (f"the visible text shows {', '.join(str(w) for w in words) or 'NaN/undefined'}; "
                f"it must never show NaN, undefined or [object Object]")
    if cid == "E-a":
        return ("clicking an add-to-cart button did not raise any visible count by 1; the cart "
                "count must increase by exactly 1 when a product is added")
    if cid == "E-b":
        return ("clicking a remove/decrease control did not lower any visible count by 1; "
                "removing an item must decrease the count")
    if cid == "E-c":
        sample = d.get("sample") or []
        tail = f" (numbers on the page: {', '.join(map(str, sample))})" if sample else ""
        return ("prices are not shown with a currency symbol or two decimals; money must be "
                f"shown with two decimals{tail}")
    return f"{cid} failed"


def _s3_line(d) -> str:
    offs = d.get("offenders") or []
    parts = []
    for o in offs[:5]:
        name = str(o.get("tag") or "element")
        if o.get("id"):
            name += f"#{o['id']}"
        elif o.get("cls"):
            name += "." + str(o["cls"]).split()[0]
        parts.append(f"{name} is {o.get('width')} px wide (right edge {o.get('right')} px) "
                     f"at a {o.get('viewport')} px viewport")
    detail = ("; ".join(parts) + ". ") if parts else ""
    return ("At 375 px wide the page scrolls sideways: " + detail +
            "make wide elements use max-width:100% and let grids wrap")


def smoke_problem_report(smoke: dict) -> str:
    """A plain-words report from a smoke_v2 result dict. FAIL only; NOT_FOUND never counts."""
    checks = smoke.get("checks") or {}
    details = smoke.get("details") or {}
    lines = ["The smoke test on the built page reported these problems:"]
    for cid, status in checks.items():
        if status != "FAIL":
            continue
        lines.append(f"- {_smoke_line(cid, details.get(cid))}")
    if len(lines) == 1:
        return "The smoke test reported no problems."
    return "\n".join(lines)


# --------------------------------------------------------------------------- #
# smoke
# --------------------------------------------------------------------------- #
def run_smoke(dist_dir: Path, *, site_type: str, check_ids: list[str] | None = None,
              timeout_ms: int = 9000, task_id: str | None = None,
              crud_version: str | None = None) -> dict:
    """Generic smoke checks from evaluation_agent/smoke_v2.py."""
    if str(cfg.REPO_ROOT) not in sys.path:
        sys.path.insert(0, str(cfg.REPO_ROOT))
    from evaluation_agent import smoke_v2

    if crud_version is None:
        crud_version = str((cfg.load_config().get("smoke") or {}).get("crud_version", "v1"))

    # Daedalus 2.0: the genre checks (BK/DB/BL/QZ) live in their own versioned module. They are split
    # out *before* smoke_v2 so that module keeps receiving exactly the ids it knows — no unknown id can
    # inflate its denominator — and the two results are merged into one score with one denominator, so
    # every arm on a task is measured on the same set of checks.
    from evaluation_agent import smoke_genre
    ids = list(check_ids) if check_ids is not None else None
    base_ids, genre_ids = ids, []
    if ids is not None:
        genre_ids = [c for c in ids if c in smoke_genre.CHECKS]
        base_ids = [c for c in ids if c not in smoke_genre.CHECKS]

    base = smoke_v2.run_smoke(Path(dist_dir), site_type=site_type, check_ids=base_ids,
                              timeout_ms=timeout_ms, task_id=task_id, crud_version=crud_version)
    if not genre_ids:
        return base

    extra = smoke_genre.run_smoke(Path(dist_dir), check_ids=genre_ids, timeout_ms=timeout_ms,
                                  task_id=task_id, site_type=site_type)
    merged_checks = {**base["checks"], **extra["checks"]}
    applicable = len(merged_checks)
    return {
        "site_type": site_type,
        "genre": extra.get("genre"),
        "checks": merged_checks,
        "applicable": applicable,
        "score": base["score"] + extra["score"],
        "not_found": sum(1 for v in merged_checks.values() if v == "NF" or v == "NOT_FOUND"),
        "details": {**base["details"], **extra["details"]},
        "raw": extra.get("raw", {}),      # every requested genre id, NOT_FOUND included
    }
