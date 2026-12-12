"""Extras separat OSM. Citim numai entitățile publice selectate și coordonatele acestora."""

import argparse
import xml.etree.ElementTree as ET
from pathlib import Path

from shapely import Polygon
from shapely.ops import unary_union

from ..model import dump, read
from . import local, project
from .geodesy import operation

ROOT = Path(__file__).parent
OSM = "https://api.openstreetmap.org/api/0.6/map?bbox=28.6388,43.9610,28.6482,43.9685"
META = {
    "attribution": "© OpenStreetMap contributors · ODbL 1.0",
    "license": "https://www.openstreetmap.org/copyright",
    "date": "2026-12-12",
    "query": OSM,
}


def extract(path):
    root = ET.parse(path)
    coords = {w.get("id"): [float(w.get(k)) for k in ("lon", "lat")] for w in root.findall("node")}
    result = []
    for w in root.findall("way"):
        i = int(w.get("id"))
        if i not in (1366545872, 1300278469, 398720943, 497767600, 223104038, 250114705) and not (
            1545451079 <= i <= 1545451109 or 1539057598 <= i <= 1539057623
        ):
            continue
        tags = {t.get("k"): t.get("v") for t in w.findall("tag")}
        layer = {
            1366545872: "venue",
            1300278469: "camp",
            398720943: "rail",
            497767600: "track",
            223104038: "street",
            250114705: "street",
        }.get(i)
        if not layer:
            if tags.get("highway") == "pedestrian":
                layer = "walk"
            elif tags.get("landuse") == "grass" or tags.get("leisure") == "garden":
                layer = "green"
            else:
                continue
        pts = [coords[k.get("ref")] for k in w.findall("nd")]
        if layer in ("track", "rail"):
            # Tronsonul necesar controlului, fără prelungirile spre alte localități.
            pts = [q for q in pts if 43.958 < q[1] < 43.972]
        result.append(
            {
                "id": i,
                "version": int(w.get("version")),
                "date": w.get("timestamp")[:10],
                "layer": layer,
                "lonlat": pts,
            }
        )
    return dict(**META, ways=result)


def reference(info=None):
    data = read(ROOT / "osm.json")
    tr = operation()
    info = info or project()
    stats = {}
    greens = []
    for row in data["ways"]:
        points = [tr.transform(*pair, direction="INVERSE") for pair in row.pop("lonlat")]
        row["local"] = [local(e, n, info["frame"]) for e, n in points]
        row["stereo"] = points
        key = row["layer"]
        stats[key] = 1 + stats.get(key, 0)
        if key in ("green", "venue", "camp"):
            pg = Polygon(row["local"])
            if not pg.is_valid or points[0] != points[-1]:
                raise ValueError(row["id"])
            if key == "green":
                greens.append(pg)
            if key == "venue":
                venue = pg
    plot = Polygon(info["local"])
    data["control"] = {
        "features": stats,
        "green_union_m2": unary_union(greens).area,
        "venue_m2": venue.area,
        "intersection_m2": venue.intersection(plot).area,
        "overlap_fraction": venue.intersection(plot).area / venue.union(plot).area,
    }
    return data


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("xml", type=Path)
    cli.add_argument("out", type=Path)
    args = cli.parse_args()
    dump(args.out, extract(args.xml))
