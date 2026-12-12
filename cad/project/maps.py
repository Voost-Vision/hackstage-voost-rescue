"""Plan de referință și grafica separată a surselor topografice."""

from math import dist

import ezdxf
from ezdxf import units

from ..drawing import DISCLAIMER, document, note
from . import project

NAME = "R-DTAC-124"


def reference(space, info, key="local", numbers=False):
    points = info[key]
    space.doc.layers.add(NAME, color=3)
    space.add_lwpolyline(points[:-1], close=True, dxfattribs={"layer": NAME, "true_color": 0x008878})
    if numbers:
        space.doc.layers.add("R-DTAC-NR", color=3)
        for i, (x, y) in enumerate(points[:-1], 1):
            space.add_point((x, y), dxfattribs={"layer": "R-PUNCTE"})
            # 30 și 31 sunt foarte apropiate. Alegerea unei etichete duble nu mută vârfurile.
            if i in (31, 34):
                continue
            txt = {30: "30/31", 33: "33/34"}.get(i, str(i))
            note(space, txt, x + 0.38, y + 0.41, 0.8, "R-DTAC-NR")


def cartography(space, osm, key):
    for k, color in (
        ("green", 83),
        ("walk", 34),
        ("venue", 151),
        ("camp", 123),
        ("street", 8),
        ("rail", 7),
        ("track", 33),
    ):
        space.doc.layers.add("OSM-" + k.upper(), color=color)
    for row in osm["ways"]:
        pts = row[key]
        closed = pts[0] == pts[-1]
        space.add_lwpolyline(
            pts[:-1] if closed else pts, close=closed, dxfattribs={"layer": "OSM-" + row["layer"].upper()}
        )


def source_plan(path, info, osm=None, key="stereo"):
    doc = document()
    space = doc.modelspace()
    if osm:
        cartography(space, osm, key)
    reference(space, info, key, True)
    p = info[key]
    x = min(a for a, b in p)
    y = max(b for a, b in p)
    title = "STEREO 70   /   EPSG 3844    /    EST, NORD" if key == "stereo" else "GRILĂ LOCALĂ    /    X, Y"
    note(space, "NIBIRU   /   GRIDPOLIS    /    " + title + "    /    METRI", x, y + 39, 5)
    note(
        space,
        "Memoriu DTAC pp. 26–27    /    124 puncte    /    200 510,52 m² din contur    /    200 499 m² declarate",
        x,
        y + 26,
        3,
    )
    note(
        space,
        "Propunere de amenajare. Nu documentează gardul din iulie sau lucrările executate.",
        x,
        y + 17,
        2.8,
    )
    note(space, DISCLAIMER, x, y + 9, 2.6)
    if osm:
        note(
            space,
            "Straturi distincte © OpenStreetMap contributors  /  ODbL 1.0   /   www.openstreetmap.org/copyright",
            x,
            y + 2,
            2.7,
        )
    doc.set_modelspace_vport(
        800,
        center=(
            (min(a for a, b in p) + max(a for a, b in p)) / 2,
            (max(b for a, b in p) + min(b for a, b in p)) / 2 + 35,
        ),
    )
    doc.saveas(path)
    doc = ezdxf.readfile(path)
    audit = doc.audit()
    if audit.has_errors or audit.has_fixes or doc.units != units.M:
        raise ValueError(path)
    meta = check(doc.modelspace(), info, key)
    other = [a for a in doc.modelspace().query("LWPOLYLINE") if a.dxf.layer.startswith("OSM-")]
    if len(other) != (len(osm["ways"]) if osm else 0):
        raise ValueError("Straturi cartografice")
    return dict(**meta, context=len(other))


def check(space, info=None, key="local"):
    info = info or project()
    (contour,) = space.query(f'LWPOLYLINE[layer=="{NAME}"]')
    delta = max(dist(p, q) for p, q in zip(contour.get_points("xy"), info[key][:-1], strict=True))
    if not contour.closed or delta > 1e-7:
        raise ValueError("Contur DTAC diferit")
    return {"dtac_vertices": len(contour), "dtac_max_delta_m": delta}
