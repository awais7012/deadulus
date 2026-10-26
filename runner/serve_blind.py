#!/usr/bin/env python3
"""Serve the sys-generic blind pack as a gallery, without unblinding it.

Serves evaluation/blind-ratings-sys/ on 127.0.0.1:8750:
  /            gallery of every code (S1..Sn) with its screenshots
  /<code>/<f>  a screenshot
  /key.json    403 -- the code -> model/condition mapping is deliberately unreachable

Read-only. Writes nothing.
"""

from __future__ import annotations

import json
import socket
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACK = ROOT / "evaluation" / "blind-ratings-sys"
PORT = 8750

IMAGES = ["01-initial.png", "02-after-add.png"]


def index_html() -> bytes:
    codes = sorted(p.name for p in PACK.iterdir() if p.is_dir() and p.name.startswith("S"))
    cards = []
    for code in codes:
        shots = []
        for img in IMAGES:
            if (PACK / code / img).exists():
                shots.append(
                    f'<a href="/{code}/{img}" target="_blank">'
                    f'<img src="/{code}/{img}" loading="lazy" alt="{code} {img}"></a>')
        cards.append(
            f'<section><h2>{code}</h2><div class="row">{"".join(shots)}</div></section>')
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>sys-generic blind pack</title>
<style>
 body {{ margin:0; padding:24px; background:#0e0f12; color:#e8e9ec;
        font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }}
 h1 {{ font-size:16px; font-weight:600; margin:0 0 4px; }}
 p.note {{ color:#9aa0a8; margin:0 0 24px; max-width:900px; }}
 section {{ border-top:1px solid #23252b; padding:20px 0; }}
 h2 {{ font-size:14px; font-weight:600; margin:0 0 12px; color:#c8cdd4;
       font-variant-numeric:tabular-nums; }}
 .row {{ display:flex; gap:14px; flex-wrap:wrap; align-items:flex-start; }}
 img {{ max-width:470px; border:1px solid #2b2e35; border-radius:8px; display:block;
        background:#fff; }}
 a {{ text-decoration:none; }}
</style></head><body>
<h1>sys-generic blind pack &mdash; {len(codes)} apps</h1>
<p class="note">Codes are shuffled and carry no model or condition. Left image = initial
state, right = after adding an item. Click an image to open it full size.
The code&rarr;artifact key is blocked on this server: rate the sheet before you look at it.</p>
{"".join(cards)}
</body></html>"""


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, body: bytes, ctype: str, status: int = 200):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("/", "/index.html"):
            return self._send(index_html().encode(), "text/html; charset=utf-8")
        if path in ("/key.json", "/rating-sheet.csv"):
            return self._send(b"blocked: this would unblind the pack\n", "text/plain", 403)
        parts = [p for p in path.split("/") if p]
        if len(parts) == 2:
            target = (PACK / parts[0] / parts[1]).resolve()
            try:
                target.relative_to(PACK.resolve())
            except ValueError:
                return self._send(b"no\n", "text/plain", 403)
            if target.is_file() and target.suffix.lower() == ".png":
                return self._send(target.read_bytes(), "image/png")
        return self._send(b"not found\n", "text/plain", 404)


def main():
    if not PACK.exists():
        raise SystemExit(f"no blind pack at {PACK}")
    with socket.socket() as s:
        if s.connect_ex(("127.0.0.1", PORT)) == 0:
            raise SystemExit(f"port {PORT} already in use")
    print(f"serving {PACK.relative_to(ROOT)} at http://127.0.0.1:{PORT}/")
    print("key.json is blocked (403)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()
