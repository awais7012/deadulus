#!/usr/bin/env python3
"""Serve the built shop (foundation/web/dist) on 127.0.0.1 only. SPA fallback + /media/library images."""
import sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; DIST = ROOT / "foundation/web/dist"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4120
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        p = self.path.split("?")[0]; t = DIST / p.lstrip("/")
        if not t.is_file(): t = DIST / "index.html"
        d = t.read_bytes(); self.send_response(200)
        ct = {".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2"}.get(t.suffix,"application/octet-stream")
        self.send_header("content-type", ct); self.send_header("content-length", str(len(d))); self.end_headers(); self.wfile.write(d)
    def do_GET(self): return self.send_head()
print(f"serving {DIST} on http://127.0.0.1:{PORT}/store", flush=True)
ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
