#!/usr/bin/env python3
"""Dev server that never dresses a missing file as a page: assets 404 loudly, only SPA routes fall back.
Written after a masked 404 (a .webp request returned index.html with HTTP 200 and naturalWidth 0) hid every image."""
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
DIST = Path(sys.argv[1]); PORT = int(sys.argv[2])
CT = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp",
      ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg"}
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body: bytes, ct="text/plain"):
        self.send_response(code); self.send_header("content-type", ct)
        self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        p = self.path.split("?")[0]; f = DIST / p.lstrip("/")
        if f.is_file(): return self.send(200, f.read_bytes(), CT.get(f.suffix, "application/octet-stream"))
        if "." in Path(p).name: return self.send(404, b"not found", "text/plain")
        return self.send(200, (DIST / "index.html").read_bytes(), "text/html")
print(f"serving {DIST} on http://127.0.0.1:{PORT}", flush=True)
ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
