"""Studiu local. Două imagini Elis Pavaje, același reper al discului din studio."""

from math import cos, dist, sin, sqrt, tau

import numpy as np
from shapely import Polygon

from .. import arena
from ..model import Scene

E0 = {
    "horizon": 106,
    "x": 448.5,
    "y": 325,
    "disc_px": 52,
    "lawn": [80, 23],
    "centres": [
        [453.5, 445.5],
        [575.5, 445],
        [570, 592],
        [650, 676],
        [310, 376],
        [585, 376],
        [460, 417],
        [676, 497],
    ],
    "sha256": "2d066ef9db4b528fe3f789b53b57de09da7d84a10794b737726e38e056adc55b",
}
E4 = {
    "horizon": 100,
    "x": 419,
    "y": 222,
    "disc_px": 63,
    "lawn": [108, 24],
    "centres": [
        [353, 347],
        [519, 352],
        [357, 544],
        [390, 734],
        [250, 279],
        [573, 288],
        [390, 321],
        [610, 415],
    ],
    "sha256": "63ca309a6645e1c7117946791b06e2cf6de106ccc0c70fadbb0ac1945bbfad8f",
}
KEYS = [
    "rond-stanga",
    "rond-dreapta",
    "arbore",
    "cupola-dreapta",
    "aripa-stanga",
    "aripa-dreapta",
    "regie",
    "colt-gradina",
]
DISC_D = 18.6
DISC_H = 14.8


def camera(row, diameter=DISC_D):
    v = row["horizon"]
    dy = 500 - v
    # Elipsa rondului mai apropiat de centrul optic dă o estimare de ordinul întâi.
    w, h = row["lawn"]
    d = (row["centres"][0][1] - v) * w / h
    f = sqrt(d * d - dy * dy)
    height = DISC_H + (row["y"] - v) * diameter * f / d / row["disc_px"]

    def point(u, y, alt=0):
        right = (u - 400) * (height - alt) * f / d / (y - v)
        away = (height - alt) * (d * d / (y - v) - dy) / f
        return complex(-right, away)

    origin = point(row["x"], row["y"], DISC_H)
    line = 1j * (point(*row["centres"][6]) - origin)

    def xy(u, y):
        hit = (point(u, y) - origin) * abs(line) / line
        return [hit.real, -hit.imag]

    return xy, {"focal_px": f, "height_m": height}


def controls():
    measures = {}
    for name, row in [("E0", E0), ("E4", E4)]:
        xy, meta = camera(row)
        values = dict(zip(KEYS, [xy(*pt) for pt in row["centres"]], strict=True))
        measures[name] = {**meta, "source": row, "local": values}
    a, b = [measures[k]["local"] for k in ("E0", "E4")]
    return {
        "note": "Două repere comune de orientare, discul și regia. Cotele provin din imagini, fără ancorare în teren.",
        "disc_D_m": DISC_D,
        "disc_H_m": DISC_H,
        "views": measures,
        "deltas_m": {k: dist(a[k], b[k]) for k in KEYS},
        "lawn_spacing_m": [dist(q[KEYS[0]], q[KEYS[1]]) for q in (a, b)],
    }


def dome(group, center, radius, tint):
    # O jumătate de icosaedru subdivizat cu frecvența 2, tăiată la ecuator.
    def ring(i, bottom=False):
        a = tau * (i + (0.5 if bottom else 0)) / 5
        return np.array([2 * cos(a), 2 * sin(a), -1 if bottom else 1]) / sqrt(5)

    def mid(a, b):
        return (a + b) / np.linalg.norm(a + b)

    def vertex(v):
        return tuple(
            round(float(c), 8)
            for c in (center[0] + radius * v[0], -center[1] + radius * v[1], 0.12 + 0.92 * radius * v[2])
        )

    edges = set()
    facets = []
    top = np.array([0, 0, 1])
    for i in range(5):
        a, b, d = ring(i), ring(i + 1), ring(i, True)
        for u, v, w in [(a, b, top), (a, b, d), (a, ring(i - 1, True), d)]:
            p, q, r = mid(u, v), mid(v, w), mid(w, u)
            for tri in ((u, p, r), (v, q, p), (w, r, q), (p, q, r)):
                if min(c[2] for c in tri) < -1e-8:
                    continue
                face = [vertex(c) for c in tri]
                facets.append(face)
                for j in range(3):
                    edges.add(tuple(sorted((face[j], face[(j + 1) % 3]))))
    if (len(edges), len(facets)) != (65, 40):
        raise ValueError("Cupolă incompletă")
    for a, b in sorted(edges):
        group.beam(a, b, 0.092, "#e7e9ef")
    for i, face in enumerate(facets):
        if min(z[2] for z in face) < 0.2 or i % 6 == 0:
            continue
        middle = np.mean(face, axis=0)
        points = [(middle + 0.72 * (np.array(t) - middle)).tolist() for t in face]
        group.panel(points, 0.024, tint if i % 4 else "#e2d38c")


def garden():
    s = Scene()
    s.sector = "garden"
    xy, _ = camera(E0)

    def group(key, title, source):
        return s.group("gradina-" + key, title, "both", "photo", "Elis Pavaje E0 · " + source)

    def outlines(g, uv, h, depth, tone):
        pts = [xy(*p) for p in uv]
        if not Polygon(pts).is_valid:
            raise ValueError(g.id)
        g.prism([(x, -y) for x, y in pts], h, depth, tone)

    g = group("pavaj", "Curtea și aleile", "decupaj schematic, cote verticale grafice")
    g.box(12, -132, 0, 150, 300, 0.025, "#e0cdb6")
    g = group("ronduri", "Două ronduri la Arena", "cercuri presupuse, diametru extras din proiecția oblică")
    for u, v in E0["centres"][:2]:
        x, y = xy(u, v)
        r = dist(xy(u - 40, v), xy(u + 40, v)) / 2
        g.cylinder(x, -y, 0.025, r, 0.045, "#82a966")
    g = group("peluze", "Peluzele și bifurcația", "contururi citite în imagine, fără amplasare geografică")
    for uv in [
        [(146, 501), (666, 498), (577, 566), (548, 566), (525, 572), (511, 584), (266, 586), (249, 580)],
        [(310, 605), (325, 602), (504, 601), (517, 607), (431, 670), (410, 675), (392, 672), (312, 615)],
        [
            (130, 612),
            (167, 605),
            (211, 604),
            (236, 607),
            (255, 615),
            (360, 697),
            (372, 710),
            (370, 730),
            (351, 749),
            (303, 761),
            (133, 780),
            (161, 743),
            (173, 713),
            (164, 675),
        ],
        [
            (451, 707),
            (462, 691),
            (552, 620),
            (594, 616),
            (622, 601),
            (740, 600),
            (797, 755),
            (795, 788),
            (654, 767),
            (511, 759),
            (476, 750),
            (456, 732),
        ],
        [(609, 562), (679, 512), (698, 515), (734, 577), (623, 581)],
        [(302, 435), (343, 437), (357, 441), (352, 484), (282, 484)],
    ]:
        outlines(g, uv, 0.025, 0.046, "#77ac75")
    g = group("arbore", "Rondul și arborele", "coroană și înălțime de studiu")
    x, y = xy(570, 592)
    r = dist(xy(512, 592), xy(626, 592)) / 2
    g.ring(x, -y, 0.025, r, r - 0.36, 0.032, "#b09a81")
    g.ring(x, -y, 0.025, 0.54 * r, 0.5 * r, 0.032, "#af9b83")
    g.cylinder(x, -y, 0.025, 0.42 * r, 0.043, "#947057")
    g.cylinder(x, -y, 0.068, 0.19, 2.4, "#79614d")
    g.sphere(x, -y, 3.8, 1.81, "#5c8e5c")
    for key, u, v, tint in [("est", 265, 676, "#ffca44"), ("vest", 650, 676, "#e486ae")]:
        g = group(
            key,
            "Cupola din " + ("stânga" if key == "est" else "dreapta"),
            "diametru din E0, triangulație interpretată",
        )
        dome(g, xy(u, v), dist(xy(u - 61, v), xy(u + 61, v)) / 2, tint)
    # Păstrăm dimensiunile ansamblului din studio pentru referința vizuală.
    pivot = (0, -16.2, 180)

    def part(key, name, at=pivot):
        return arena._Part(group(key, name, "reperul 3D al studioului, fără recalibrarea structurii"), at)

    arena._platform(part("podium", "Podium de referință"), arena._ARENA, 25, 9.65, 18, arena._ICE)
    arena._crown(part("disc", "Disc și coroană de referință"))
    arena._wings(part("aripi", "Aripile de referință"))
    arena._control(part("regie", "Regie de referință", (0, -xy(460, 417)[1], 180)), 7, 5.4, True)
    return s
