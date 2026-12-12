"""Pregătește o hartă locală. Nu citește cazuri, poziții sau dispozitive."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import shutil
import sqlite3
import tarfile
import tempfile
from urllib.request import urlopen


BUILD = Path(__file__).resolve().parents[3] / "build"
OUTPUT = BUILD / "offline-map"
SOURCE = "https://download.geofabrik.de/europe/romania/romania-shortbread-1.0.mbtiles"
LIBRARY = "https://registry.npmjs.org/ol/-/ol-10.11.0.tgz"
OL_SHA256 = "9e8377871c10e1299a8a302be847de3b8f1060a6d31063b90e84363c7e060477"
CITY = (25.7, 44.12, 26.5, 44.8)


def download(url, output):
    with urlopen(url, timeout=90) as response, output.open("xb") as target:
        shutil.copyfileobj(response, target, 1024 * 1024)
    return output


def library(archive, target):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != OL_SHA256:
        raise ValueError("Arhivă OpenLayers diferită de versiunea verificată.")
    with tarfile.open(archive, "r:gz") as tgz:
        for name, local in (("dist/ol.js", "ol.js"), ("ol.css", "ol.css"), ("LICENSE.md", "ol-license.txt")):
            with tgz.extractfile("package/" + name) as f:
                (target / local).write_bytes(f.read())


def indexes(bounds, z):
    # Shortbread in MBTiles stores rows from the south. The viewer requests XYZ.
    def col(lon):
        return min(2**z - 1, int((lon + 180) * 2**z / 360))

    def row(lat):
        return min(2**z - 1, int((1 + math.asinh(math.tan(math.radians(lat))) / math.pi) * 2**z / 2))

    w, s, e, n = bounds
    return (z, col(w), col(e), row(s), row(n))


def atlas(source, target, requested):
    source = source.resolve()
    data = sqlite3.connect(source.as_uri() + "?mode=ro&immutable=1", uri=True)
    try:
        data.execute("PRAGMA trusted_schema = OFF")
        meta = dict(data.execute("SELECT name, value FROM metadata"))
        if (meta.get("format") != "pbf" or meta.get("name") != "Shortbread" or
                meta.get("version") != "1.0" or meta.get("maxzoom") != "14"):
            raise ValueError("E necesar un extras Shortbread 1.0, PBF, zoom maxim 14.")
        bounds = tuple(map(float, meta["bounds"].split(",")))
        if requested is None:
            requested = bounds
        west, south, east, north = requested
        if not (-180 <= bounds[0] <= west < east <= bounds[2] <= 180 and
                -85.05113 <= bounds[1] <= south < north <= bounds[3] <= 85.05113):
            raise ValueError("Zona cerută trebuie să fie inclusă în extrasul ales.")
        db = sqlite3.connect(target / "streets.mbtiles")
        try:
            with db:
                db.execute("CREATE TABLE metadata (name TEXT, value TEXT)")
                meta.update(bounds=",".join(map(str, requested)),
                            center=f"{(west+east)/2},{(south+north)/2},11")
                db.executemany("INSERT INTO metadata VALUES (?,?)", meta.items())
                db.execute("CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, "
                           "tile_row INTEGER, tile_data BLOB, PRIMARY KEY (zoom_level,tile_column,tile_row))")
                for z in range(15):
                    rows = data.execute("SELECT zoom_level,tile_column,tile_row,tile_data FROM tiles "
                                        "WHERE zoom_level=? AND tile_column BETWEEN ? AND ? "
                                        "AND tile_row BETWEEN ? AND ?", indexes(requested, z))
                    db.executemany("INSERT INTO tiles VALUES (?,?,?,?)", rows)
                if not db.execute("SELECT 1 FROM tiles WHERE zoom_level=14 LIMIT 1").fetchone():
                    raise ValueError("Extrasul nu conține străzi la zoom 14 în această zonă.")
        finally:
            db.close()
    finally:
        data.close()
    (target / "bounds.json").write_text(json.dumps(requested), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Shortbread 1.0 local. Implicit se descarcă România.")
    parser.add_argument("--ol", type=Path, help="Arhivă npm ol-10.11.0.tgz locală. Implicit se descarcă.")
    area = parser.add_mutually_exclusive_group()
    area.add_argument("--bounds", type=float, nargs=4, metavar=("VEST", "SUD", "EST", "NORD"))
    area.add_argument("--all", action="store_true", help="Toate datele sursă. Implicit București și împrejurimi.")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    args.output.parent.mkdir(exist_ok=True, parents=True)
    if args.output.exists():
        parser.error("Directorul există deja. Alege altul cu --output.")
    with tempfile.TemporaryDirectory(dir=args.output.parent) as temp:
        root = Path(temp)
        result = root / "ready"
        result.mkdir()
        library(args.ol or download(LIBRARY, root / "ol.tgz"), result)
        atlas(args.source or download(SOURCE, root / "source.mbtiles"), result,
              None if args.all else (args.bounds or CITY))
        result.rename(args.output)
    print("Hartă locală pregătită · © OpenStreetMap contributors · Geofabrik · OpenLayers 10.11.0")


if __name__ == "__main__":
    main()
