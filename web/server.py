#!/usr/bin/env python3
"""Local loopback server for blood-physarum (127.0.0.1:8791).

Strict 127.0.0.1/localhost Host guard, zero CORS, zero external deps.
"""
from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

WEB = Path(__file__).resolve().parent
ALLOWED_HOSTS = {"127.0.0.1:8791", "localhost:8791", "127.0.0.1", "localhost"}
MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".wasm": "application/wasm",
    ".svg": "image/svg+xml",
}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def _check_host(self) -> bool:
        host = (self.headers.get("Host") or "").strip().lower()
        if host not in ALLOWED_HOSTS:
            self.send_response(403)
            self.end_headers()
            self.wfile.write(b"forbidden host")
            return False
        return True

    def do_GET(self) -> None:  # noqa: N802
        if not self._check_host():
            return
        path = urlparse(self.path).path
        if path == "/health":
            raw = json.dumps({"status": "ok", "wasm_exists": (WEB / "physarum.wasm").exists()}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        if path == "/":
            path = "/index.html"
        target = (WEB / path.lstrip("/")).resolve()
        if target.parent != WEB.resolve() or not target.is_file():
            self.send_response(404)
            self.end_headers()
            return
        body = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", MIME.get(target.suffix, "application/octet-stream"))
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main() -> int:
    srv = ThreadingHTTPServer(("127.0.0.1", 8791), Handler)
    print("blood-physarum live on http://127.0.0.1:8791", flush=True)
    srv.serve_forever()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
