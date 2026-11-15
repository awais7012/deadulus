#!/usr/bin/env python3
"""Mechanical check for a single attempt.

"Passing" means only that the artifact ran without errors in headless Chromium.
It says nothing about CRUD, requirements, design or UX -- those are the human's
verdict, recorded separately.

  vanilla -- serve the extracted index.html, load it, fail on any console error,
             page error, or failed resource.
  react   -- copy the pristine Vite template into the attempt dir, write the
             model's files, `npm install`, `npm run build`, serve `dist/`, then
             the same Chromium assertions.

Failure text returned for a repair attempt is the VERBATIM tool output (build log
or console findings), trimmed from the FRONT only if it exceeds ERROR_CAP; the
full output is always kept in the check log on disk.
"""

from __future__ import annotations

import functools
import http.server
import re
import shutil
import socket
import subprocess
import threading
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path

ERROR_CAP = 5000
INSTALL_TIMEOUT = 900
BUILD_TIMEOUT = 420
GOTO_TIMEOUT = 30000
NETWORKIDLE_TIMEOUT = 15000
GRACE_MS = 1500

_LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "0.0.0.0"}
_TEMPLATE_DIR = Path(__file__).resolve().parent / ".cache" / "vite-react"


@dataclass
class CheckResult:
    ok: bool
    stage: str  # 'extract' | 'install' | 'build' | 'runtime' | 'ok'
    log_text: str = ""
    error_text: str | None = None
    network_only_failures: int = 0
    console_errors: list[str] = field(default_factory=list)
    page_errors: list[str] = field(default_factory=list)
    failed_requests: list[str] = field(default_factory=list)
    bad_responses: list[str] = field(default_factory=list)


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):  # silence request logging
        pass


@contextmanager
def serve(directory: Path):
    port = _free_port()
    handler = functools.partial(_QuietHandler, directory=str(directory))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    try:
        yield f"http://127.0.0.1:{port}/index.html"
    finally:
        httpd.shutdown()
        httpd.server_close()


def _is_network_only(url: str) -> bool:
    m = re.match(r"^[a-z]+://([^/:]+)", url or "")
    host = m.group(1).lower() if m else ""
    return bool(host) and host not in _LOCAL_HOSTS


def playwright_findings(url: str) -> CheckResult:
    """Load `url` headless and collect console errors, page errors and failed resources."""
    from playwright.sync_api import sync_playwright

    res = CheckResult(ok=False, stage="runtime")
    console, pageerr, failed, bad_resp = [], [], [], []
    page_html = ""

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        def on_console(msg):
            if msg.type == "error":
                console.append(f"[console.error] {msg.text}")

        def on_pageerror(err):
            pageerr.append(f"[pageerror] {err}")

        def on_requestfailed(req):
            failure = req.failure or "unknown"
            kind = "network" if _is_network_only(req.url) else "local"
            failed.append(f"[requestfailed/{kind}] {req.url} :: {failure}")

        def on_response(resp):
            if resp.status >= 400:
                bad_resp.append(f"[http {resp.status}] {resp.url}")

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("requestfailed", on_requestfailed)
        page.on("response", on_response)

        try:
            page.goto(url, wait_until="load", timeout=GOTO_TIMEOUT)
        except Exception as exc:
            pageerr.append(f"[navigation] {type(exc).__name__}: {exc}")
        try:
            page.wait_for_load_state("networkidle", timeout=NETWORKIDLE_TIMEOUT)
        except Exception:
            pass
        page.wait_for_timeout(GRACE_MS)

        try:
            page_html = page.content()
        except Exception:
            page_html = ""
        browser.close()

    # A bare browser-implicit /favicon.ico 404 is not a model-authored resource.
    # Disclosed exception: ignore it only when the page never references an icon.
    references_icon = bool(re.search(r'rel\s*=\s*["\']?icon|favicon', page_html, re.IGNORECASE))
    notices, real_bad = [], []
    for line in bad_resp:
        if re.search(r"/favicon\.ico$", line) and not references_icon:
            notices.append(f"[notice] ignored implicit favicon 404: {line.split('] ', 1)[-1]}")
        else:
            real_bad.append(line)

    res.console_errors = console
    res.page_errors = pageerr
    res.failed_requests = failed
    res.bad_responses = real_bad
    res.network_only_failures = sum(1 for f in failed if "/network]" in f)

    findings = console + pageerr + failed + real_bad
    res.ok = not findings

    lines = [
        f"URL: {url}",
        f"console errors: {len(console)}",
        f"page errors: {len(pageerr)}",
        f"failed requests: {len(failed)}  (network-only: {res.network_only_failures})",
        f"http >=400 responses: {len(real_bad)}",
    ]
    lines += notices
    if findings:
        lines.append("--- findings ---")
        lines += findings
    else:
        lines.append("--- no console errors, page errors or failed resources ---")
    res.log_text = "\n".join(lines) + "\n"
    if findings:
        res.error_text = "\n".join(findings)
    return res


def check_vanilla(attempt_dir: Path) -> CheckResult:
    index = attempt_dir / "index.html"
    if not index.exists():
        return CheckResult(ok=False, stage="extract",
                           log_text=f"index.html not found in {attempt_dir}\n",
                           error_text="No index.html file was produced, so there was "
                                      "nothing to run.")
    with serve(attempt_dir) as url:
        res = playwright_findings(url)
    if not res.ok:
        res.stage = "runtime"
    else:
        res.stage = "ok"
        res.log_text = res.log_text
    return res


def _run(cmd: list[str], cwd: Path, timeout: int) -> tuple[int, str]:
    try:
        proc = subprocess.run(cmd, cwd=str(cwd), capture_output=True, text=True,
                              timeout=timeout, errors="replace")
        out = (proc.stdout or "") + (proc.stderr or "")
        return proc.returncode, out
    except subprocess.TimeoutExpired as exc:
        partial = ((exc.stdout or "") if isinstance(exc.stdout, str) else "") + \
                  ((exc.stderr or "") if isinstance(exc.stderr, str) else "")
        return 124, partial + f"\n[command timed out after {timeout}s: {' '.join(cmd)}]\n"
    except FileNotFoundError as exc:
        return 127, f"[command not found: {exc}]\n"


def _trim_front(text: str) -> str:
    if len(text) <= ERROR_CAP:
        return text
    return ("[...earlier output trimmed from the front; full log on disk...]\n"
            + text[-ERROR_CAP:])


def prepare_react_project(attempt_dir: Path, template_dir: Path) -> None:
    """Copy the pristine template into `attempt_dir` (excluding node_modules)."""
    attempt_dir.mkdir(parents=True, exist_ok=True)
    shutil.copytree(template_dir, attempt_dir, dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns("node_modules", "dist", ".git"))


# --------------------------------------------------------------------------- #
# TEMPLATE_DEFAULT / unreachable-model-code gate
# --------------------------------------------------------------------------- #
_IMPORT_RE = re.compile(
    r"""(?:import\s+(?:[^'"]*?\s+from\s+)?|export\s+[^'"]*?\s+from\s+|import\s*\(\s*)['"]([^'"]+)['"]""")
_EXTS = ("", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".css",
         "/index.js", "/index.jsx", "/index.ts", "/index.tsx")


def _src_files(src: Path) -> list[Path]:
    if not src.exists():
        return []
    return [p for p in src.rglob("*") if p.is_file()]


def _resolve_import(spec: str, base: Path, root: Path):
    if not spec.startswith("."):
        return None                      # bare package, not a project file
    target = (base.parent / spec).resolve()
    for ext in _EXTS:
        cand = Path(str(target) + ext)
        try:
            cand.relative_to(root.resolve())
        except ValueError:
            continue
        if cand.is_file():
            return cand.resolve()
    return None


def _reachable_from(entry: Path, root: Path) -> set[Path]:
    seen: set[Path] = set()
    stack = [entry.resolve()] if entry.is_file() else []
    while stack:
        cur = stack.pop()
        if cur in seen:
            continue
        seen.add(cur)
        try:
            text = cur.read_text(errors="replace")
        except Exception:
            continue
        for spec in _IMPORT_RE.findall(text):
            nxt = _resolve_import(spec, cur, root)
            if nxt and nxt not in seen:
                stack.append(nxt)
    return seen


def template_default_gate(project_dir: Path, template_dir: Path) -> dict:
    """Detect an artifact that builds but is not the model's app.

    Fails when either
      (a) src/App.jsx is byte-identical to the pristine template's, or
      (b) there are model-written source files, and none of them is reachable
          from src/main.jsx through relative imports (orphan components).
    """
    project_dir, template_dir = Path(project_dir), Path(template_dir)
    app = project_dir / "src" / "App.jsx"
    tapp = template_dir / "src" / "App.jsx"
    template_app = bool(app.exists() and tapp.exists()
                        and app.read_bytes() == tapp.read_bytes())

    src = project_dir / "src"
    tsrc = template_dir / "src"
    model_written = []
    for f in _src_files(src):
        rel = f.relative_to(src)
        twin = tsrc / rel
        if not twin.exists() or twin.read_bytes() != f.read_bytes():
            model_written.append(f.resolve())
    reachable = _reachable_from(src / "main.jsx", project_dir)
    reachable_model = [f for f in model_written if f in reachable]
    unreachable_code = bool(model_written) and not reachable_model

    reasons = []
    if template_app:
        reasons.append("src/App.jsx is identical to the pristine Vite template, so the built "
                       "app renders the starter page (Count is 0) rather than the model's work.")
    if unreachable_code:
        names = ", ".join(str(Path(f).relative_to(project_dir.resolve())) for f in model_written[:6])
        reasons.append("None of the model-written source files is reachable from src/main.jsx "
                       f"through the import graph (unreachable: {names}).")
    return {"flagged": template_app or unreachable_code,
            "template_app": template_app, "unreachable_code": unreachable_code,
            "reason": " ".join(reasons),
            "model_written": [str(Path(f).relative_to(project_dir.resolve())) for f in model_written],
            "reachable_model": [str(Path(f).relative_to(project_dir.resolve())) for f in reachable_model]}


def check_react(attempt_dir: Path, npm: str, template_dir: Path | None = None) -> CheckResult:
    """Build + gate + forbidden-import check.

    `template_dir` defaults to None, which means the pristine Vite template exactly as before; the
    D2_TEMPLATE_LITE arms pass their own (library-bearing) template so the gate compares the page
    against *their* starter page. Existing callers pass two arguments and are unaffected.
    """
    log = []
    install_code, install_out = _run([npm, "install"], attempt_dir, INSTALL_TIMEOUT)
    log.append("$ npm install")
    log.append(f"exit code: {install_code}")
    log.append(install_out.rstrip())
    log.append("")
    if install_code != 0:
        return CheckResult(ok=False, stage="install", log_text="\n".join(log) + "\n",
                           error_text=_trim_front(install_out.strip()))

    build_code, build_out = _run([npm, "run", "build"], attempt_dir, BUILD_TIMEOUT)
    log.append("$ npm run build")
    log.append(f"exit code: {build_code}")
    log.append(build_out.rstrip())
    log.append("")
    dist = attempt_dir / "dist"
    if build_code != 0 or not (dist / "index.html").exists():
        if build_code == 0:
            log.append("[build reported success but dist/index.html is missing]")
        return CheckResult(ok=False, stage="build", log_text="\n".join(log) + "\n",
                           error_text=_trim_front(build_out.strip()))

    gate = template_default_gate(attempt_dir, Path(template_dir or _TEMPLATE_DIR))
    log.append("--- template / unreachable-code gate ---")
    log.append(f"flagged={gate['flagged']} template_app={gate['template_app']} "
               f"unreachable_code={gate['unreachable_code']}")
    if gate["model_written"]:
        log.append("model-written: " + ", ".join(gate["model_written"][:10]))
        log.append("reachable model files: "
                   + (", ".join(gate["reachable_model"][:10]) or "(none)"))
    if gate["flagged"]:
        return CheckResult(ok=False, stage="template_default",
                           log_text="\n".join(log) + "\n",
                           error_text="TEMPLATE_DEFAULT: " + gate["reason"])

    with serve(dist) as url:
        res = playwright_findings(url)
    log.append("--- headless Chromium (serving dist/) ---")
    log.append(res.log_text.rstrip())
    res.log_text = "\n".join(log) + "\n"
    res.stage = "ok" if res.ok else "runtime"
    return res
