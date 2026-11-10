#!/usr/bin/env python3
"""Serve the sweep gallery and one static server per built app (Stage 10, no model calls).

A Vite build references its assets with absolute paths (`/assets/index-*.js`), so an app only
renders when ITS OWN `final/dist` is the server root. Serving the whole tree under one root
and linking `/app/<arm>/<task>/t<trial>/` gives a WHITE SCREEN: the browser asks the root for
`/assets/...` and gets a 404. So this starts **one server per app**, each rooted at that app's
`final/dist`, on `APP_PORT_BASE + index` (8100, 8101, …), and the gallery meanwhile links each
card straight to `http://127.0.0.1:<that port>/`.

  /                            the gallery (port 8099)
  http://127.0.0.1:8100/       app 0's dist …
  http://127.0.0.1:8122/       app 22's dist

Start it with (absolute paths):

  /Users/apple/coding/fyp-research/langchain-baseline/.venv/bin/python \
    /Users/apple/coding/fyp-research/langchain-baseline/agent-system/tools_cli/serve_apps.py

Then open http://127.0.0.1:8099/ and click "open app". Regenerate the gallery first (or after
new runs) with tools_cli/gallery.py so the card links match the ports.

Options: --port N (gallery port, default 8099), --runs DIR, --gallery DIR,
--list (print the mapping and exit).
"""

from __future__ import annotations

import argparse
import sys
import threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))

from app_server import (APP_PORT_BASE, GALLERY_DIR, GALLERY_PORT,  # noqa: E402
                        RUNS_ROOT, app_link_count, app_url, completed_runs,
                        port_for, start_app_server, start_gallery_server)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=GALLERY_PORT, help="gallery port (default 8099)")
    ap.add_argument("--runs", default=str(RUNS_ROOT))
    ap.add_argument("--gallery", default=str(GALLERY_DIR))
    ap.add_argument("--list", action="store_true", help="print the app/port mapping and exit")
    ap.add_argument("--quiet", action="store_true")
    args = ap.parse_args(argv)

    runs_root, gallery_dir = Path(args.runs), Path(args.gallery)
    runs = completed_runs(runs_root)
    if not runs:
        print(f"no completed set=dev runs under {runs_root}")
        return 1

    servers, skipped, busy = [], [], []
    for i, r in enumerate(runs):
        dist = r["dist"]
        line = f"  {app_url(i):<26} {r['arm']}/{r['task']}/trial-{r['trial']}"
        if not (dist / "index.html").exists():
            skipped.append(r)
            print(f"{line}  (skipped: no final/dist — the run did not build)")
            continue
        try:
            servers.append(start_app_server(dist, port_for(i)))
        except OSError as exc:                      # already running (e.g. a previous session)
            busy.append(i)
            if not args.quiet:
                line += f"  (port {port_for(i)} already in use: {exc.strerror})"
        if not args.quiet:
            print(line)
    if skipped:
        print(f"  {len(skipped)} run(s) have no built app and are not served")

    if not args.quiet:
        print(f"\ngallery:      http://127.0.0.1:{args.port}/")
        print(f"apps:         {len(servers)} server(s) on {APP_PORT_BASE}..{port_for(len(runs) - 1)}"
              + (f", {len(busy)} port(s) already serving" if busy else ""))
        links = app_link_count(gallery_dir / "index.html")
        if links != len(runs):
            print(f"!! the gallery has {links} app link(s) but there are {len(runs)} runs — "
                  f"re-run tools_cli/gallery.py so the cards match the ports")
    if args.list:
        return 0

    try:
        start_gallery_server(gallery_dir, args.port)
    except OSError as exc:
        print(f"cannot bind the gallery port {args.port}: {exc}")
        return 2
    if not args.quiet:
        print("\nCtrl-C to stop")
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        pass
    finally:
        for s in servers:
            s.shutdown()
            s.server_close()
        print("\nstopped")
    return 0


if __name__ == "__main__":
    sys.exit(main())
