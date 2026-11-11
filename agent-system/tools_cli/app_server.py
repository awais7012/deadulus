#!/usr/bin/env python3
"""Shared pieces for the sweep gallery: run discovery, port assignment, app servers.

`tools_cli/gallery.py` (which writes the cards) and `tools_cli/serve_apps.py` (which serves
them) both import this module, so the URL printed on a card is exactly the URL the server
provides.

WHY A SERVER PER APP: a Vite build references its assets with absolute paths
(`/assets/index-*.js`, `/favicon.svg`). A browser loading `/app/<arm>/<task>/t<trial>/` would
ask the SERVER ROOT for `/assets/...`, get a 404 and render an empty page. An app therefore
only works when its own `final/dist` is the server root — one server per app, on
`APP_PORT_BASE + index`.
"""

from __future__ import annotations

import functools
import http.server
import json
import re
import threading
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent          # agent-system/
RUNS_ROOT = HERE / "runs"
GALLERY_DIR = HERE / "gallery"
# Stage 12: the hosted condition, a SIBLING of runs/ so the local tree never includes it.
HOSTED_ROOT = HERE / "runs-hosted" / "deepseek-v4.1-flash"
HOSTED_CONDITION = "hosted-deepseek-v4.1-flash"
HOSTED_BASE = HERE / "runs-hosted"


def hosted_conditions() -> list[tuple[Path, str]]:
    """Every hosted condition that has completed runs: (root, label).

    One label per model tree; a tree with no completed run is skipped, and the preserved
    `.crashed-*` / `.config-*` trees are never treated as conditions.
    """
    out = []
    if not HOSTED_BASE.exists():
        return out
    for d in sorted(HOSTED_BASE.iterdir()):
        # skip dot-dirs and the preserved/aborted variants (.config-a-maxhigh, .crashed-…);
        # a model name may legitimately contain a dot (deepseek-v4.1-flash)
        if not d.is_dir() or d.name.startswith(".") or any(
                tag in d.name for tag in (".crashed-", ".config-", ".interrupted")):
            continue
        if any(d.glob("*/*/trial-*/trial.json")):
            out.append((d, f"hosted-{d.name}"))
    return out
GALLERY_PORT = 8099                                    # the gallery itself
APP_PORT_BASE = 8100                                   # app i is served on APP_PORT_BASE + i
TRIAL_DIR_RE = re.compile(r"^trial-(\d+)$")
SWEEP_ARMS = ["B", "D", "A1", "A2"]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """Static files, no request logging (the apps request dozens of assets each)."""

    def log_message(self, *a):
        pass


def completed_runs(runs_root: Path = RUNS_ROOT, *, condition: str | None = None) -> list[dict]:
    """Every finished sweep run: a plain `trial-<N>` dir with summary.json and a run_end event.

    The order is deterministic (task, trial, arm) and is the index used for the port number,
    so regenerating the gallery and starting the servers always agree.
    """
    out = []
    for tj in sorted(Path(runs_root).glob("*/*/trial-*/trial.json")):
        m = TRIAL_DIR_RE.match(tj.parent.name)
        if not m:
            continue
        rec = json.loads(tj.read_text())
        if rec.get("set") != "dev":
            continue
        if not (tj.parent / "summary.json").exists():
            continue
        trace = tj.parent / "trace.jsonl"
        if not (trace.exists() and '"run_end"' in trace.read_text(errors="replace")):
            continue
        frac = rec.get("smoke_fraction")
        out.append({
            "arm": rec.get("arm"), "task": rec.get("task_id") or rec.get("prompt_id"),
            "trial": int(rec.get("trial") or m.group(1)),
            "site_type": rec.get("site_type"), "status": rec.get("status"),
            "valid": bool(rec.get("valid")), "smoke_fraction": frac,
            "smoke_score": rec.get("smoke_score"), "smoke_applicable": rec.get("smoke_applicable"),
            "smoke_not_found": rec.get("smoke_not_found"),
            "failure_stage": rec.get("failure_stage"),
            "model_calls": rec.get("model_calls"),
            "minutes": round((rec.get("wall_seconds") or 0) / 60.0, 2),
            "dir": tj.parent, "dist": tj.parent / "final" / "dist",
            "condition": condition,
        })
    out.sort(key=lambda r: (r["task"], r["trial"],
                            SWEEP_ARMS.index(r["arm"]) if r["arm"] in SWEEP_ARMS else 9))
    return out


def port_for(index: int) -> int:
    return APP_PORT_BASE + index


def app_url(index: int) -> str:
    """The URL of app `index` — what a gallery card links to."""
    return f"http://127.0.0.1:{port_for(index)}/"


def start_app_server(dist: Path, port: int) -> http.server.ThreadingHTTPServer:
    """Serve one app's final/dist as the server root, on `port`, in a daemon thread."""
    handler = functools.partial(QuietHandler, directory=str(dist))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def start_gallery_server(gallery_dir: Path, port: int) -> http.server.ThreadingHTTPServer:
    handler = functools.partial(QuietHandler, directory=str(gallery_dir))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def app_link_count(html_path: Path) -> int:
    """How many app links the committed gallery HTML holds (to detect a stale gallery)."""
    if not html_path.exists():
        return 0
    return len(re.findall(r'href="http://127\.0\.0\.1:\d+/"', html_path.read_text()))
