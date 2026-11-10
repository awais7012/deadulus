#!/usr/bin/env python3
"""Serve the sweep gallery and each built app from its own root (Stage 10, no model calls).

A Vite build references its assets with absolute paths (`/assets/index-*.js`), so an app only
renders correctly when ITS OWN dist directory is the server root. This serves:

  /                              -> agent-system/gallery/index.html (+ shots/)
  /app/<arm>/<task>/t<trial>/…    -> runs/<arm>/<task>/trial-<n>/final/dist/…

  python tools_cli/serve_apps.py [--port 8010] [--runs DIR] [--gallery DIR]

Then open http://127.0.0.1:8010/ — the "open app" links in each card work from there.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent          # agent-system/
APP_RE = re.compile(r"^/app/([^/]+)/([^/]+)/t(\d+)(/.*)?$")


class Handler(http.server.SimpleHTTPRequestHandler):
    runs_root = Path(".")
    gallery_root = Path(".")

    def translate_path(self, path):
        m = APP_RE.match(path)
        if m:
            arm, task, trial, rest = m.group(1), m.group(2), int(m.group(3)), m.group(4) or "/"
            dist = self.runs_root / arm / task / f"trial-{trial}" / "final" / "dist"
            if not dist.is_dir():
                return str(self.gallery_root / "__missing_app__")
            rel = rest.lstrip("/") or "index.html"
            return str(dist / rel)
        if path == "/" or path == "":
            return str(self.gallery_root / "index.html")
        return str(self.gallery_root / path.lstrip("/"))

    def log_message(self, fmt, *args):
        if '"GET /app/' in fmt % args:
            return                                    # keep app asset noise out of the log
        sys.stderr.write("  " + (fmt % args) + "\n")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8010)
    ap.add_argument("--runs", default=str(HERE / "runs"))
    ap.add_argument("--gallery", default=str(HERE / "gallery"))
    args = ap.parse_args(argv)

    Handler.runs_root = Path(args.runs)
    Handler.gallery_root = Path(args.gallery)
    if not (Handler.gallery_root / "index.html").exists():
        print(f"no gallery at {Handler.gallery_root}/index.html — run tools_cli/gallery.py first")
        return 2
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"gallery:  http://127.0.0.1:{args.port}/")
    print(f"apps:     http://127.0.0.1:{args.port}/app/<arm>/<task>/t<trial>/")
    print("Ctrl-C to stop")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped")
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
