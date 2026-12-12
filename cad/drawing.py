"""Plan de ansamblu DXF în metri, blocuri editabile și inventar comun cu STEP."""

import csv
from math import hypot
from pathlib import Path

import ezdxf
from ezdxf import units
from ezdxf.colors import rgb2int
from ezdxf.enums import TextEntityAlignment

from .geo import parcel
from .model import EDITIONS, SECTORS

GEO = "R-114172"
LAYER = {key: f"S-{i:02}-{key.upper()}" for i, key in enumerate(SECTORS, 1)}
BASE = {"A-COTE": 4, "A-NOTE": 7, "A-ETICHETE": 2, GEO: 1, "R-PUNCTE": 6, "R-NUMERE": 1}
DISCLAIMER = "EXERCIȚIU   /   RECONSTRUCȚIE ESTIMATIVĂ   /   FĂRĂ UTILIZARE ÎN TEREN"


def document():
    doc = ezdxf.new("R2010", setup=True, units=units.M)
    doc.header["$LUNITS"] = 2
    doc.header["$LUPREC"] = 4
    doc.header["$PDMODE"] = 35
    doc.header["$PDSIZE"] = 0.42
    for name, color in BASE.items():
        doc.layers.add(name, color=color)
    return doc


def note(space, txt, x, y, height=2.5, layer="A-NOTE", center=False):
    at = TextEntityAlignment.MIDDLE_CENTER if center else TextEntityAlignment.MIDDLE_LEFT
    space.add_text(txt, height=height, dxfattribs={"layer": layer}).set_placement((x, y), align=at)


def dimension(space, a, b, base, angle=0, size=3):
    override = {
        "dimlfac": 1.0,
        "dimtxt": size,
        "dimasz": size * 0.8,
        "dimgap": size * 0.3,
        "dimexe": size * 0.4,
        "dimexo": size * 0.2,
        "dimscale": 1,
        "dimtad": 1,
        "dimdec": 4,
        "dimzin": 8,
        "dimpost": "<> m",
    }
    obj = space.add_linear_dim(
        base=base,
        p1=a,
        p2=b,
        angle=angle,
        dimstyle="Standard",
        override=override,
        dxfattribs={"layer": "A-COTE"},
    )
    obj.render()


def reference(space, points):
    space.add_lwpolyline(points[:-1], close=True, dxfattribs={"layer": GEO})
    for i, (x, y) in enumerate(points[:-1], 1):
        space.add_point((x, y), dxfattribs={"layer": "R-PUNCTE"})
        if i != 35:
            note(space, "34/35" if i == 34 else str(i), x + 0.65, y + 0.76, 1.05, "R-NUMERE")


def save_parcel(path):
    doc = document()
    space = doc.modelspace()
    p = parcel()
    points = p["stereo"]
    reference(space, points)
    x = min(u for u, v in points)
    y = max(v for u, v in points)
    note(space, "114172    /    STEREO 70    /    EPSG 3844    /    E, N ÎN METRI", x, y + 34, 4)
    note(space, "Contur înainte de alipire. Arie calculată 53 719,46 m². 66 vârfuri.", x, y + 24, 3)
    note(space, "Arhi-Tem, martie 2026, pp. 14–15. Limitele evenimentului rămân necunoscute.", x, y + 16, 2.4)
    note(space, DISCLAIMER, x, y + 8, 2.4)
    doc.set_modelspace_vport(560, center=(x + 133, y - 204))
    doc.saveas(path)


def linear_dimensions(space):
    dimension(space, (-260, 200), (260, 200), (0, 258), size=4)
    dimension(space, (-260, -200), (-260, 200), (-305, 0), angle=90, size=4)
    note(space, "520 × 400 m   /   platou convențional al studioului", 0, 250, 3, "A-NOTE", True)


def court_dimensions(space, scene):
    es = scene.groups["sport-padel-e"].parts[0].bounds()
    vs = scene.groups["sport-padel-v"].parts[0].bounds()
    for x, _, _, u, z, _ in [es, vs]:
        dimension(space, (x, -z), (u, -z), (x, -z - 1.6), size=0.35)
    dimension(space, (vs[3], -vs[4]), (es[0], -es[4]), (vs[3], -es[4] - 1.6), size=0.31)
    dimension(space, (es[3], -es[4]), (es[3], -es[1]), (es[3] + 1.7, -es[1]), angle=90, size=0.37)


def save_plan(path, scene, edition):
    doc = document()
    space = doc.modelspace()
    for i, name in enumerate(LAYER.values()):
        doc.layers.add(name, color=[8, 31, 11, 132, 54, 151, 72, 5][i])
    doc.layers.get("R-NUMERE").off()
    doc.layers.get("R-PUNCTE").off()
    doc.layers.get("A-ETICHETE").off()
    insert_groups(doc, scene.visible(edition), LAYER)
    from .project import project
    from .project.maps import reference as project_reference

    reference(space, parcel()["local"])
    project_reference(space, project())
    linear_dimensions(space)
    court_dimensions(space, scene)
    note(space, "VOOST   /   " + EDITIONS[edition] + "   /   2026", -260, 305, 7)
    note(space, DISCLAIMER, -260, 290, 3)
    note(space, "Model 1:1 în metri. X și Y locale. +Y corespunde axei −Z din studio.", -260, 280, 3)
    note(space, "Roșu R-114172 = imobil înainte de alipire. Poziționare convențională.", -260, 272, 3)
    note(space, "Verde R-DTAC-124 = proiect GRIDPOLIS. Nu reprezintă gardul festivalului.", -260, 265, 3)
    doc.set_modelspace_vport(820, center=(-45, -20))
    doc.saveas(path)


def check_plan(path, groups=None):
    doc = ezdxf.readfile(path)
    errors = doc.audit()
    if errors.has_errors or errors.has_fixes or doc.units != units.M:
        raise ValueError((path, errors.errors, errors.fixes))
    space = doc.modelspace()
    refs = [i.dxf.name for i in space.query("INSERT")]
    if groups is not None and refs != [g.id for g in groups]:
        raise ValueError(f"Blocuri diferite în {path}")
    (contour,) = space.query(f'LWPOLYLINE[layer=="{GEO}"]')
    pts = parcel()["stereo" if groups is None else "local"]
    delta = max(
        hypot(a - x, b - y) for (a, b), (x, y) in zip(contour.get_points("xy"), pts[:-1], strict=True)
    )
    if delta > 1e-7 or not contour.closed or len(space.query("POINT")) != 66:
        raise ValueError(f"Control cadastral eșuat în {path}")
    from .project.maps import check

    return {
        **(check(space) if groups is not None else {}),
        "blocks": len(refs),
        "dimensions": len(space.query("DIMENSION")),
        "max_parcel_error_m": delta,
        "units": "m",
    }


def schedule(scene, path):
    with Path(path).open("w", encoding="utf-8-sig", newline="") as out:
        w = csv.writer(out)
        w.writerow(
            [
                "id",
                "sector",
                "nume",
                "editie",
                "suport",
                "sursa",
                "corpuri",
                "xmin_m",
                "ymin_m",
                "zmin_m",
                "xmax_m",
                "ymax_m",
                "zmax_m",
            ]
        )
        for g in scene.groups.values():
            x, z, h, u, v, k = g.bounds()
            w.writerow(
                [
                    g.id,
                    SECTORS[g.sector],
                    g.name,
                    g.edition,
                    g.confidence,
                    g.source,
                    len(g.parts),
                    *(round(q, 5) for q in (x, -v, h, u, -z, k)),
                ]
            )


def insert_groups(doc, groups, layers):
    space = doc.modelspace()
    # Coordonate locale ale blocului. Mutarea și rotirea se fac în jurul centrului grupului.
    for g in groups:
        x, z, _, u, v, _ = g.bounds()
        cx, cz = (x + u) / 2, (z + v) / 2
        block = doc.blocks.new(g.id)
        block.block_record.dxf.units = units.M
        for p in g.parts:
            attrs = {"true_color": rgb2int(bytes.fromhex(p.color[1:]))}
            profile, _, _ = p.outline()
            if isinstance(profile, tuple):
                a, b, r = profile
                block.add_circle((a - cx, cz - b), r, dxfattribs=attrs)
                if p.kind == "ring":
                    block.add_circle((a - cx, cz - b), p.args[4], dxfattribs=attrs)
                if p.kind == "hoop":
                    block.add_circle((a - cx, cz - b), p.args[1] - p.args[2], dxfattribs=attrs)
            else:
                block.add_lwpolyline([(a - cx, cz - b) for a, b in profile], close=True, dxfattribs=attrs)
                if p.kind == "perforated":
                    for ring in p.args[1]:
                        block.add_lwpolyline(
                            [(a - cx, cz - b) for a, b in ring], close=True, dxfattribs=attrs
                        )
        space.add_blockref(g.id, (cx, -cz), dxfattribs={"layer": layers[g.sector]})
        note(space, g.name, cx, -cz, 1.5, "A-ETICHETE", True)


def study_plan(path, scene, title):
    groups = scene.visible("festival")
    doc = document()
    mapping = {g.sector: "ST-" + g.sector.upper() for g in groups}
    for i, layer in enumerate(mapping.values()):
        doc.layers.add(layer, color=3 + i)
    insert_groups(doc, groups, mapping)
    bounds = [g.bounds() for g in groups]
    left, right = min(t[0] for t in bounds), max(t[3] for t in bounds)
    bottom, top = -max(t[4] for t in bounds), -min(t[1] for t in bounds)
    span = max(top - bottom, right - left)
    size = span / 100
    note(doc.modelspace(), title, left, top + size * 10, size * 1.5)
    note(doc.modelspace(), "Studiu în metri, în grilă proprie. " + DISCLAIMER, left, top + size * 6, size)
    if "mapping" in mapping:
        note(
            doc.modelspace(),
            "© OpenStreetMap contributors  /  ODbL 1.0  /  www.openstreetmap.org/copyright   /   Poziții ilustrative",
            left,
            top + size * 2,
            size * 0.8,
        )
    if "catalog" not in mapping:
        doc.layers.get("A-ETICHETE").off()
    doc.set_modelspace_vport(span * 1.3, center=((left + right) / 2, (bottom + top) / 2 + 4 * size))
    doc.saveas(path)
    doc = ezdxf.readfile(path)
    audit = doc.audit()
    rows = doc.modelspace().query("INSERT")
    if (
        audit.has_errors
        or audit.has_fixes
        or doc.units != units.M
        or [r.dxf.name for r in rows] != [g.id for g in groups]
    ):
        raise ValueError(f"Studiu DXF {path}")
    return {"blocks": len(rows), "units": "m"}
