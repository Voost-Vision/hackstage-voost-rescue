"""Only files from the prepared pack are available on the operator's loopback."""
from contextlib import closing
import gzip
import io
import json
import math
from pathlib import Path
import re
import sqlite3
import zlib


ROOT = Path(__file__).resolve().parents[3] / "build" / "offline-map"
TILE = re.compile(r"/atlas/(\d{1,2})/(\d{1,5})/(\d{1,5})\.pbf", re.ASCII)
STATIC = {"/atlas/ol.js": ("ol.js", "text/javascript"),
          "/atlas/ol.css": ("ol.css", "text/css"),
          "/atlas/licenta": ("ol-license.txt", "text/plain")}


class Atlas:
    def __init__(self, path=ROOT):
        self.path = path
        self.bounds = None
        self.uri = (path / "streets.mbtiles").resolve().as_uri() + "?mode=ro&immutable=1"
        try:
            bounds = json.loads((path / "bounds.json").read_text(encoding="utf-8"))
            if (not isinstance(bounds, list) or len(bounds) != 4 or
                    not all(type(v) in (float, int) and math.isfinite(v) for v in bounds) or
                    not -180 <= bounds[0] < bounds[2] <= 180 or
                    not -85.05113 <= bounds[1] < bounds[3] <= 85.05113):
                return
            if not all((path / file).is_file() for file, _ in STATIC.values()):
                return
            with closing(sqlite3.connect(self.uri, uri=True)) as db:
                db.execute("PRAGMA trusted_schema = OFF")
                if db.execute("SELECT 1 FROM tiles WHERE zoom_level=14 LIMIT 1").fetchone():
                    self.bounds = bounds
        except (OSError, ValueError, OverflowError, sqlite3.Error):
            pass  # The desk must still receive alerts when a map is unavailable.

    def tile(self, z, x, y):
        if not self.bounds or z > 14 or max(x, y) >= (1 << z):
            return None
        with closing(sqlite3.connect(self.uri, uri=True)) as db:
            db.execute("PRAGMA trusted_schema = OFF")
            result = db.execute("SELECT tile_data FROM tiles WHERE zoom_level=? AND tile_column=? AND tile_row=?",
                                (z, x, (1 << z) - 1 - y)).fetchone()
        if not result:
            return b""
        data = result[0]
        if data.startswith(b"\x1f\x8b"):
            with gzip.GzipFile(fileobj=io.BytesIO(data)) as archive:
                data = archive.read(16 * 1024 * 1024 + 1)
        return data if len(data) <= 16 * 1024 * 1024 else None

    def serve(self, handler):
        path = handler.path
        if path == "/atlas/coverage.js":
            content = "globalThis.offlineBounds = " + json.dumps(self.bounds, allow_nan=False) + ";"
            return handler.respond(200, content.encode(), "text/javascript")
        try:
            if path in STATIC:
                name, mime = STATIC[path]
                if not self.bounds and name != "ol-license.txt":
                    return handler.respond(200, b"", mime)
                return handler.respond(200, (self.path / name).read_bytes(), mime)
            match = TILE.fullmatch(path)
            if match:
                data = self.tile(*map(int, match.groups()))
                if data is not None:
                    return handler.respond(200 if data else 204, data, "application/vnd.mapbox-vector-tile")
        except (OSError, EOFError, zlib.error, sqlite3.Error, TypeError, AttributeError):
            return handler.respond(503)
        return handler.respond(404)
