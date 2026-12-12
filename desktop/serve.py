"""Servește numai fișierele necesare dispeceratului pe acest calculator."""

import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


HERE = Path(__file__).resolve().parent
FILES = {
    "/desktop/" + name: HERE / name
    for name in ("index.html", "style.css", "app.js", "station.js", "simulator.js", "transport.js")
}
FILES["/desktop/"] = HERE / "index.html"
FILES["/web/mesh.js"] = HERE.parent / "web" / "mesh.js"
TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript"}


class Console(BaseHTTPRequestHandler):
    def do_GET(self):
        path = FILES.get(urlsplit(self.path).path)
        if not path or not path.is_file():
            self.send_error(404)
            return
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", TYPES[path.suffix] + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; connect-src 'none'; img-src 'self' data:; "
                         "frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    with ThreadingHTTPServer(("127.0.0.1", port), Console) as server:
        print(f"http://127.0.0.1:{server.server_port}/desktop/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
