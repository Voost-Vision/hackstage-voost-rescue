"""Interpretare geometrică între două faze de proiect. Nu este o limită juridică."""

from math import dist

import ezdxf
import numpy as np
from ezdxf import units
from shapely import Polygon, union_all

from ..drawing import document, note
from ..model import Scene
from . import project, stereo
from .maps import check, reference

SOURCE = "https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=3"
COLORS = {"FTA": "#b6d6c6", "CI1_M": "#e9ab59", "CI2_M": "#b38bb4"}
NUMBERS = {"FTA": 181908, "CI1_M": 4500, "CI2_M": 15005}


def cross(a, b, c, d):
    t, _ = np.linalg.solve(np.array([b - a, c - d]).T, c - a)
    return a + t * (b - a)


def zones(info=None):
    info = info or project()
    p = np.asarray([[0, 0], *info["local"][:-1]])
    # W se află pe P3–P4, la continuarea liniei de demarcație din sud.
    west = cross(p[3], p[4], p[9], p[13])
    # În PUZ frontul cu profil B–B′ continuă până în dreptul lui P79.
    east = cross(p[81], p[82], p[79], p[79] + p[81] - p[80])
    patches = {
        "FTA": [*p[1:4], west, *p[9:14], *p[17:19], *p[22:24], *p[26:70], *p[72:81], *p[83:85], *p[87:]],
        "CI1_M-1": p[69:73],
        "CI1_M-2": [p[79], east, *p[81:84], p[80]],
        "CI1_M-3": p[84:88],
        "CI2_M-1": [west, *p[4:10]],
        "CI2_M-2": p[13:18],
        "CI2_M-3": p[18:23],
        "CI2_M-4": p[23:27],
    }
    parts = []
    figures = {key: 0.0 for key in NUMBERS}
    polys = []
    for key, points in patches.items():
        pg = Polygon(points)
        if not pg.is_valid:
            raise ValueError(key)
        category = key.split("-")[0]
        figures[category] += pg.area
        polys.append(pg)
        parts.append(
            {
                "id": key,
                "type": category,
                "local": np.array(points).tolist(),
                "area_m2": pg.area,
                "label": list(pg.representative_point().coords[0]),
            }
        )
    shape = union_all(polys)
    dtac = Polygon(info["local"])
    if (
        shape.geom_type != "Polygon"
        or len(shape.interiors)
        or abs(sum(figures.values()) - shape.area) > 1e-6
        or dtac.difference(shape).area > 1e-5
    ):
        raise ValueError("Discontinuitate între zonele de studiu")
    return {
        "source": SOURCE,
        "note": "Ipoteză între faze. Fronturile provin din PUZ p. 3 și grila DTAC pp. 26–27. Două colțuri deduse. Fără valoare cadastrală.",
        "parts": parts,
        "calculated_m2": figures,
        "document_m2": NUMBERS,
        "calculated_total_m2": shape.area,
        "document_total_m2": sum(NUMBERS.values()),
        "outside_dtac_m2": shape.difference(dtac).area,
        "inferred": {"W": west.tolist(), "E": east.tolist()},
    }


def zone_model():
    s = Scene()
    s.sector = "zoning"
    for r in zones()["parts"]:
        name = {"FTA": "Turism și agrement", "CI1_M": "Emil Costinescu", "CI2_M": "Henri Coandă"}[r["type"]]
        area = f"{r['area_m2']:,.2f}".translate(str.maketrans(".,", ",."))
        g = s.group(
            "puz-" + r["id"].lower().replace("_", "-"),
            r["id"] + " · " + name,
            "both",
            "estimate",
            "Agorapolis · PUZ p. 3 și grila DTAC · "
            + area
            + " m² din interpretarea conturului. Calcul între faze, fără valoare cadastrală.",
        )
        g.prism([(x, -y) for x, y in r["local"]], -0.01, 0.01, COLORS[r["type"]])
    return s


def zone_dxf(path, info):
    data = zones(info)
    doc = document()
    space = doc.modelspace()
    reference(space, info, "stereo")
    x = min(point[0] for point in info["stereo"])
    y = max(point[1] for point in info["stereo"])
    for j, title in enumerate(
        [
            "PUZ    /    COSTINEȘTI    /    COMPARAȚIE ÎNTRE FAZE",
            "Agorapolis 25.02.2026 p. 3 + grila DTAC iunie. Verde = contur GRIDPOLIS.",
            "Reconstituire estimată în Stereo 70, metri. W și E sunt deduse. Fără utilizare în teren.",
        ]
    ):
        note(space, title, x, y + 34 - 12 * j, 5 if not j else 3.2)
    for layer, n in [("FTA", 5), ("CI1_M", 32), ("CI2_M", 212), ("ESTIMARI", 1)]:
        doc.layers.add("UZ-" + layer, color=n)
    expected = []
    for patch in data["parts"]:
        en = [stereo(a, b, info["frame"]) for a, b in patch["local"]]
        expected.append(en)
        space.add_lwpolyline(en, close=True, dxfattribs={"layer": "UZ-" + patch["type"]})
        a, b = stereo(*patch["label"], info["frame"])
        note(space, patch["id"], a, b, 2.1, "A-ETICHETE", True)
    for k, xy in data["inferred"].items():
        en = stereo(*xy, info["frame"])
        space.add_circle(en, 2.1, dxfattribs={"layer": "UZ-ESTIMARI"})
        note(space, k, en[0] + 3, en[1] + 2, 2.8, "UZ-ESTIMARI")
    doc.set_modelspace_vport(900, center=(x + 310, y - 290))
    doc.saveas(path)
    doc = ezdxf.readfile(path)
    audit = doc.audit()
    rows = [p for p in doc.modelspace().query("LWPOLYLINE") if p.dxf.layer.startswith("UZ-")]
    delta = max(
        dist(p, q)
        for row, pts in zip(rows, expected, strict=True)
        for p, q in zip(row.get_points("xy"), pts, strict=True)
    )
    if (
        audit.has_errors
        or audit.has_fixes
        or doc.units != units.M
        or delta > 1e-7
        or not all(row.closed for row in rows)
    ):
        raise ValueError("Reimport PUZ")
    return {**check(doc.modelspace(), info, "stereo"), "polygons": len(rows), "max_delta_m": delta}
