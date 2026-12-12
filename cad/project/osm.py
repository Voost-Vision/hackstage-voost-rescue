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
    paving = root.find("relation[@id='21157604']")
    if paving is None or paving.find("tag[@k='surface'][@v='paving_stones']") is None:
        raise ValueError("Lipsește relația OSM a pavajului")
    (shell,) = [int(m.get("ref")) for m in paving.findall("member[@role='outer']")]
    relation = {
        "id": int(paving.get("id")),
        "version": int(paving.get("version")),
        "date": paving.get("timestamp")[:10],
        "outer": shell,
        "inner": [int(m.get("ref")) for m in paving.findall("member[@role='inner']")],
        "surface": "paving_stones",
    }
    result = []
    for w in root.findall("way"):
        i = int(w.get("id"))
        if i not in (shell, 1366545872, 1300278469, 398720943, 497767600, 223104038, 250114705) and not (
            1545451079 <= i <= 1545451109 or 1539057598 <= i <= 1539057623
        ):
            continue
        tags = {t.get("k"): t.get("v") for t in w.findall("tag")}
        layer = {
            shell: "paving",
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
    return dict(**META, ways=result, paving=relation)


def pavement(data, key="local"):
    rel = data["paving"]
    by_id = {row["id"]: row[key] for row in data["ways"]}
    rings = [by_id[i] for i in [rel["outer"], *rel["inner"]]]
    poly = Polygon(rings[0], rings[1:])
    if not poly.is_valid or any(loop[0] != loop[-1] for loop in rings):
        raise ValueError("Contur pietonal invalid")
    return poly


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
    paved = pavement(data)
    data["control"] = {
        "paved_m2": paved.area,
        "paved_in_dtac_m2": paved.intersection(plot).area,
        "paved_outside_dtac_m2": paved.difference(plot).area,
        "paved_islands": len(paved.interiors),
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


def paving_data(directory, info):
    """Contur în coordonatele originale WGS84 și secțiuni pe grila locală."""
    import csv

    from shapely import LineString, get_parts, orient_polygons
    from shapely.geometry import mapping

    data = read(ROOT / "osm.json")
    geo = orient_polygons(pavement(data, "lonlat"))
    local_data = reference(info)
    surface = pavement(local_data)
    meta = local_data["paving"]
    c = local_data["control"]
    dump(
        directory / "Pavaj-OSM.geojson",
        {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {
                        "attribution": META["attribution"],
                        "license": META["license"],
                        "source": "https://www.openstreetmap.org/relation/" + str(meta["id"]),
                        "version": meta["version"],
                        "date": meta["date"],
                        "area_EPSG3844_m2": c["paved_m2"],
                        "interior_rings": c["paved_islands"],
                        "in_DTAC_m2": c["paved_in_dtac_m2"],
                    },
                    "geometry": mapping(geo),
                }
            ],
        },
    )
    with (directory / "sectiuni-pavaj.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["Y_local_m", "X_local_start_m", "X_local_end_m", "lungime_pe_X_m"])
        for y in range(-205, 192, 5):
            segments = LineString([(-400, y), (400, y)]).intersection(surface)
            for segment in get_parts(segments):
                if segment.length > 0.001:
                    start, _, end, _ = segment.bounds
                    writer.writerow([y, f"{start:.4f}", f"{end:.4f}", f"{end - start:.4f}"])
