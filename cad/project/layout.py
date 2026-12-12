"""Înregistrare aproximativă a hărților ilustrate din 2026. Nu schimbăm scara solidelor."""

import csv
from math import atan2, cos, degrees, hypot, radians, sin
from statistics import median

from ..model import ROOT, Part, Scene, dump
from .context import context
from .garden import E0, camera, garden
from .osm import reference

ARCHIVES = {
    "bpmap": {
        "title": "Beach, Please!",
        "url": "https://beachpleaseapp.b-cdn.net/site/camping/festival-map-2026.webp",
        "size": [1600, 1304],
        "sha256": "c0bfe3e15540ec0bdcb39f64c27ad7671b2e0dd5168bad28c1762a6165a4f11a",
        "offset": [470, 360],
        "step": 1,
        "angle": 22.2,
    },
    "nbmap": {
        "title": "NIBIRU",
        "url": "https://nibiru.net/harta/harta-oficiala-2026-v2.webp",
        "size": [3840, 2016],
        "sha256": "5f1f619de149cdba6c8ab66f31fe04abe3b1611696e8a0f34c6c469341ca9906",
        "offset": [1400, 300],
        "step": 2,
        "angle": 0,
    },
}

# Coordonate în decupajele de lucru BP și NIBIRU, apoi way și indice (de la zero).
# La rondul din est folosim centrul geometric al poligonului OSM închis.
CONTROLS = [
    ("rond-vest", (271, 394), (285, 491), 1539057616, 15),
    ("rond-nv", (302, 244), (255, 312), 1539057616, 5),
    ("rond-se", (662, 754), (899, 708), 1539057599, None),
    ("intersectie-nord", (550, 239), (541, 190), 1539057617, 3),
    ("intersectie-sud", (454, 503), (541, 532), 1539057617, 7),
    ("ramura-vest", (376, 530), (472, 597), 1539057618, 0),
    ("ramura-est", (712, 609), (898, 532), 1539057613, 0),
    ("traversare-centru", (498, 355), (539, 344), 1539057617, 5),
    ("intrare-nv", (243, 22), (82, 84), 1545451093, 10),
]
N_FIT = 5


def pixel(key, bp, nb):
    source = ARCHIVES[key]
    return [
        p + source["step"] * u for p, u in zip(source["offset"], bp if key == "bpmap" else nb, strict=True)
    ]


def uv(point):
    return complex(point[0], -point[1])


def xy(z):
    return [z.real, z.imag]


def fit(records):
    a = sum(uv(r["pixel"]) for r in records) / len(records)
    b = sum(complex(*r["target"]) for r in records) / len(records)
    pairs = [(uv(r["pixel"]) - a, complex(*r["target"]) - b) for r in records]
    u = sum(p.conjugate() * q for p, q in pairs) / sum(abs(p) ** 2 for p, _ in pairs)
    return u, b - u * a


def registration(key):
    from shapely import Polygon

    ways = {w["id"]: w["local"] for w in reference()["ways"]}
    ctrl = []
    for i, (name, bp, nb, way, j) in enumerate(CONTROLS):
        points = ways[way]
        tgt = points[j] if j is not None else list(Polygon(points).centroid.coords[0])
        ctrl.append(
            {
                "name": name,
                "pixel": pixel(key, bp, nb),
                "way": way,
                "vertex": j,
                "target": tgt,
                "used": i < N_FIT,
            }
        )
    u, v = fit(ctrl[:N_FIT])
    for r in ctrl:
        p = u * uv(r["pixel"]) + v
        r.update(local=xy(p), delta_m=abs(p - complex(*r["target"])))
    test = [r["delta_m"] for r in ctrl[N_FIT:]]
    return {
        "image": ARCHIVES[key],
        "factor": xy(u),
        "origin_m": xy(v),
        "m_per_px": abs(u),
        "controls": ctrl,
        "rotation_deg": degrees(atan2(u.imag, u.real)) - ARCHIVES[key]["angle"],
        "independent_in_fit_only": {"median_m": median(test), "max_m": max(test), "count": len(test)},
    }


def projected(reg, pixel):
    return xy(complex(*reg["factor"]) * uv(pixel) + complex(*reg["origin_m"]))


# Centrele semnelor din legenda ilustrată. Coordonate de lucru în dreptunghiul de la (1560,490).
FOOD = [
    (569, 266),
    (595, 266),
    (623, 255),
    (793, 120),
    (835, 120),
    (886, 120),
    (986, 120),
    (1033, 120),
    (1084, 120),
    (1132, 120),
    (1194, 120),
    (1248, 120),
    (1298, 120),
    (826, 263),
    (968, 244),
    (1032, 257),
    (849, 401),
    (1108, 359),
    (1142, 348),
    (1178, 375),
    (1240, 367),
    (1329, 330),
    (1353, 348),
    (1394, 356),
    (1403, 395),
    (1437, 402),
    (1474, 475),
    (1497, 496),
    (1437, 526),
    (1466, 520),
    (1521, 521),
    (1478, 603),
    (1478, 629),
    (1499, 586),
    (1530, 622),
    (1508, 684),
    (1445, 692),
    (1410, 709),
    (1421, 737),
    (496, 131),
    (982, 499),
    (996, 522),
    (1024, 508),
    (1159, 509),
    (1189, 509),
    (1213, 509),
    (1240, 520),
    (182, 133),
    (1062, 364),
    (1437, 555),
    (1246, 406),
    (717, 269),
    (1279, 347),
    (962, 295),
    (1028, 476),
    (1064, 396),
]
FASHION = [
    (872, 271),
    (782, 407),
    (1316, 374),
    (1540, 694),
    (1712, 722),
    (971, 470),
    (999, 470),
    (1050, 470),
    (1069, 470),
    (1088, 470),
    (1107, 470),
    (1130, 482),
    (1145, 460),
    (1156, 483),
    (1171, 460),
    (1192, 460),
    (1201, 482),
    (1254, 478),
    (1278, 478),
    (1276, 405),
    (1201, 411),
    (1177, 411),
    (1153, 411),
    (1132, 402),
    (1109, 411),
    (1099, 432),
    (1222, 411),
]


def shops(reg):
    for line, points in [("G", FOOD), ("M", FASHION), ("G9b", [(140, 149)]), ("G49b", [(948, 505)])]:
        for i, (u, v) in enumerate(points, 1):
            code = line + str(i) if len(line) == 1 else line
            p = [u + 1560, v + 490]
            flag = (
                "lectură parțială"
                if code in ("G39", "M16")
                else "marcaj repetat"
                if code in ("G9", "G49", "G9b", "G49b")
                else "simbol"
            )
            yield code, p, projected(reg, p), flag


def relocate(group, pivot, to, angle):
    """Rotație rigidă în jurul verticalei. X și Z din studio au semnul opus pe a doua axă CAD."""
    c, s = cos(radians(angle)), sin(radians(angle))

    def move(pt, normal=False):
        x, z, *extra = pt
        if not normal:
            x, z = x - pivot[0], z - pivot[1]
        return [x * c + z * s + (0 if normal else to[0]), z * c - x * s - (0 if normal else to[1]), *extra]

    result = []
    for p in group.parts:
        a = p.args
        if p.kind in ("ring", "sphere", "cylinder"):
            args = move(a)
        elif p.kind == "box":
            args = move(a[:-1]) + [a[-1] - angle]
        elif p.kind == "beam":
            args = [move(a[0]), move(a[1]), a[2]]
        elif p.kind == "hoop":
            args = [move(a[0]), a[1], a[2], move(a[3], True)]
        elif p.kind in ("prism", "panel"):
            args = [[move(q) for q in a[0]], *a[1:]]
        else:
            raise ValueError(p.kind)
        result.append(Part(p.kind, tuple(args), p.color))
    return result


def landmarks(key):
    from ..project.plaza import estimate
    from ..sports import DIMS

    if key == "bpmap":
        yield (
            "main",
            "Scena principală",
            (-140, 155),
            (212, 552),
            None,
            [
                "main-" + name
                for name in (
                    "scena",
                    "fronton",
                    "led-portret",
                    "led-fundal",
                    "rame-led",
                    "podium",
                    "aripa-vest",
                    "aripa-est",
                )
            ],
        )
    yield (
        "arena",
        "Arena · axul discului",
        (54, 171.2),
        (436, 656),
        (591.5, 704),
        [
            "arena-" + name
            for name in (
                "podium",
                "disc",
                "aripi",
                "turnuri",
                "galerie-vest",
                "galerie-est",
                "gradene-vest",
                "gradene-est",
            )
        ],
    )
    yield (
        "est",
        "Scena estică",
        (226, -147),
        (851, 340),
        (942, 169),
        ["arena-est-" + name for name in ("podium", "led", "portal", "bolta", "avanscena")],
    )
    yield (
        "sport",
        "Padel și baschet",
        (-18.70 - DIMS["gap"] / 2, -73.2),
        (502, 281.5),
        (507.75, 263.5),
        ["sport-" + name for name in ("baza", "padel-e", "padel-v", "baschet")],
    )
    yield (
        "cinema",
        "Space Theater",
        (121.194 + estimate()["from_chord_m"], 11),
        (640, 476),
        (753, 413.5),
        ["com-inele", "com-cinema"],
    )
    yield (
        "fantana",
        "Fântână și copertine",
        (242, 172),
        (662, 754),
        (898.5, 707.5),
        ["com-fantana", "com-copertine"],
    )
    yield "magazin", "Magazin", (262, -133), (870, 439), (1006, 269), ["edge-magazin"]
    yield "fool", "The Fool", (155, 40), (613, 548), (753, 504), ["street-fool-gradene", "street-fool-scena"]
    if key == "nbmap":
        yield (
            "berarie",
            "Berărie",
            (-228, -142),
            None,
            (187.5, 216),
            ["edge-berarie-" + n for n in ("curte", "scena", "mese", "arbori", "ghirlande")],
        )
    project_point, _ = camera(E0)
    for k, u, bp, nb in [("est", 265, (569, 442), (655, 410)), ("vest", 650, (512, 426), (582, 417))]:
        x, y = project_point(u, 676)
        yield "cupola-" + k, "Cupola din " + k, (x, -y), bp, nb, ["gradina-" + k]
    yield (
        "roata",
        "Roata panoramică",
        (-152.516, -47.244),
        (339, 239),
        (297.5, 290),
        ["rides-roata", "rides-cabine", "rides-peron"],
    )


def mapped(key, scene):
    study = Scene()
    reg = registration(key)
    groups = scene.groups | garden().groups
    for name, item in context().groups.items():
        if name in ("dtac-contur", "osm-green", "osm-pavaj", "osm-walk"):
            g = study.group(key + "-" + name, item.name, "both", "estimate", item.source)
            g.sector = "mapping" if name != "dtac-contur" else "project"
            g.parts = item.parts
    study.sector = key
    reg["locations"] = []
    for code, title, pivot, bp, nb, ids in landmarks(key):
        p = pixel(key, bp, nb)
        pt = projected(reg, p)
        reg["locations"].append(
            {
                "id": code,
                "label": title,
                "pixel": p,
                "local": pt,
                "pivot_studio": pivot,
                "groups": ids,
                "displacement_m": hypot(pt[0] - pivot[0], pt[1] + pivot[1]),
            }
        )
        g = study.group(
            key + "-" + code,
            title,
            "both",
            "estimate",
            f"Harta {reg['image']['title']} · simbol la {p[0]},{p[1]} px · poziție aproximativă. Volume de studiu la scara 1:1.",
        )
        for group in ids:
            g.parts.extend(relocate(groups[group], pivot, pt, reg["rotation_deg"]))
    reg["envelopes"] = []
    for category in ["fronturi", "activitati"] if key == "nbmap" else ["activitati"]:
        study.sector = category
        with (ROOT / category / "contururi.csv").open(encoding="utf-8", newline="") as fp:
            for row in csv.DictReader(fp):
                if row.get("editie", key) != key:
                    continue
                code = row["id"].lower()
                uv0 = [float(row[n]) for n in ("u", "v")]
                x, y = projected(reg, uv0)
                angle = float(row["unghi_grade"]) - reg["rotation_deg"] - reg["image"]["angle"]
                w, d = [float(row[n]) * reg["m_per_px"] for n in ("latime_px", "adancime_px")]
                # Înălțimi doar pentru separarea grafică a straturilor.
                ht = 3 if category == "fronturi" else 0.45
                if code == "d01" or code.startswith("b0"):
                    ht = 0.15
                if code.startswith("tiroliana"):
                    ht = 0.04
                label = row["id"] + " · " + row["nume"] if category == "fronturi" else row["nume"]
                g = study.group(
                    key + "-plan-" + code,
                    label,
                    "both",
                    "estimate",
                    f"Hartă ilustrată · {row['id']} · {w:.1f} × {d:.1f} m sugerați de desen. Înălțime grafică {ht:g} m.",
                )
                g.box(x, -y, 0.05, w, d, ht, "#b96b4a" if category == "fronturi" else "#367db4", angle)
                reg["envelopes"].append(
                    {"id": code, "layer": category, "local": [x, y], "size": [w, d], "angle_ccw": -angle}
                )
    if key == "nbmap":
        study.sector = "markers"
        for code, p, pt, flag in shops(reg):
            title = (
                "Modă" if code[0] == "M" else "Cafenea" if int(code[1:].rstrip("b")) >= 49 else "Alimentație"
            )
            g = study.group(
                "semn-" + code.lower(),
                code + " · " + title,
                "both",
                "estimate",
                f"Harta NIBIRU · {flag} la {p[0]},{p[1]} px. Simbol grafic fără amprenta chioșcului.",
            )
            g.cylinder(pt[0], -pt[1], 3.1, 1.8, 0.2, "#e63382" if code.startswith("M") else "#613475")
    return study, reg


def export_layout(directory, analysis):
    for key, reg in analysis.items():
        dump(directory / (key + "-control.json"), reg)
    with (directory / "simboluri-comerciale.csv").open("w", encoding="utf-8", newline="") as fp:
        writer = csv.writer(fp)
        writer.writerow(["cod", "u_px", "v_px", "x_local_m", "y_local_m", "lectura"])
        for code, p, pt, flag in shops(analysis["nbmap"]):
            writer.writerow([code, *p, *(round(q, 2) for q in pt), flag])
