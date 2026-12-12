"""Teste de compatibilitate între sectoare și între machetă și proiect."""

from collections import defaultdict
from math import hypot

from shapely import LineString, Point, Polygon, STRtree, get_parts, union_all

from .model import EDITIONS
from .project import project


def footprint(p):
    pts, lo, hi = p.outline()
    if p.kind == "perforated":
        return Polygon([(x, -z) for x, z in pts], [[(x, -z) for x, z in h] for h in p.args[1]]), lo, hi
    if isinstance(pts, tuple):
        x, z, r = pts
        if p.kind == "ring":
            center = Point(x, -z)
            return center.buffer(r, quad_segs=96).difference(center.buffer(p.args[4], quad_segs=96)), lo, hi
        return Point(x, -z).buffer(r, quad_segs=24), lo, hi
    return Polygon([(x, -z) for x, z in pts]), lo, hi


def compare(scene):
    records = []
    for g in scene.groups.values():
        for i, p in enumerate(g.parts, 1):
            geo, lo, hi = footprint(p)
            if hi >= 0.1:
                records.append((geo, lo, hi, g, i))
    tree = STRtree([r[0] for r in records])
    candidates = defaultdict(list)
    for i, (shape, low, high, g, n) in enumerate(records):
        for j in tree.query(shape):
            if j <= i:
                continue
            other, b, t, h, m = records[j]
            if g.sector == h.sector or {g.edition, h.edition} == set(EDITIONS):
                continue
            depth = min(high, t) - max(low, b)
            if depth < 0.005:
                continue
            area = shape.intersection(other).area
            if area > 0.0001:
                candidates[(g.id, h.id)].append((area * depth, n, m, area, depth))
    return sorted(
        [
            {
                "a": a,
                "b": b,
                "pairs": len(l),
                "largest_pair": max(l)[1:3],
                "max_prism_m3": max(l)[0],
                "max_area_m2": max(q[3] for q in l),
            }
            for (a, b), l in candidates.items()
        ],
        key=lambda row: -row["max_prism_m3"],
    )


def placement(scene, display=None):
    p = project()
    site = Polygon(p["local"])
    rows = []
    for g in scene.groups.values():
        if g.sector in ("coast", "mapping", "project", "markers"):
            continue
        outlines = [footprint(part)[0] for part in g.parts]
        shape = union_all(outlines)
        exterior = shape.difference(site)
        outside = exterior.area
        if display is not None:
            geometry = []
            for polygon in get_parts(exterior.simplify(0.025)):
                if polygon.geom_type != "Polygon" or polygon.area < 0.0001:
                    continue
                geometry.append(
                    [
                        [[round(x, 3), round(y, 3)] for x, y in ring.coords]
                        for ring in [polygon.exterior, *polygon.interiors]
                    ]
                )
            display[g.id] = {"fraction": outside / shape.area, "outline": geometry}
        rows.append(
            {
                "group": g.id,
                "edition": g.edition,
                "area_m2": shape.area,
                "outside_m2": outside,
                "fraction_outside": outside / shape.area,
            }
        )
    return sorted(rows, key=lambda row: -row["outside_m2"])


def cut(poly, fixed, vertical):
    a = LineString([(fixed, -600), (fixed, 600)] if vertical else [(-600, fixed), (600, fixed)])
    u = poly.intersection(a)
    x, y, a, b = u.bounds
    return {"span_m": hypot(a - x, b - y), "covered_m": u.length, "ends": [y, b] if vertical else [x, a]}


def sections(info, osm):
    dtac = Polygon(info["local"])
    street = Polygon(next(w["local"] for w in osm["ways"] if w["layer"] == "venue"))
    return {
        name: {"Y=0": cut(p, 0, False), "X=-200": cut(p, -200, True)}
        for name, p in [("DTAC", dtac), ("OSM", street)]
    }


def write_checks(scene, model, directory, layouts):
    import csv

    from .model import dump

    model["placement"] = {}
    rows = placement(scene, model["placement"])
    with (directory / "suprapuneri.csv").open("w", encoding="utf-8", newline="") as out:
        w = csv.DictWriter(out, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    with (directory / "suprapuneri-amplasare.csv").open("w", encoding="utf-8", newline="") as out:
        w = csv.DictWriter(out, fieldnames=list(rows[0]))
        w.writeheader()
        for key, layout in layouts.items():
            for record in placement(layout, model["placement"]):
                record["edition"] = key
                w.writerow(record)
    dump(
        directory / "compatibilitate.json",
        {
            "note": "Suprapuneri ale anvelopelor în proiecție, în metri. Se exclud grupurile din același sector și piesele care nu ating 0,10 m. Praguri de 5 mm pe înălțime și 1 cm² în plan. Fără evaluare structurală.",
            "intersector": compare(scene),
            "projection_note": "suprapuneri.csv descrie proiecțiile reunite din fiecare grup al studioului, fără litoral. Poziția față de conturul DTAC rămâne ipotetică. Elemente precum campingul pot fi firesc exterioare.",
            "sections": sections(model["project"], model["osm"]),
            "osm": model["osm"]["control"],
        },
    )
