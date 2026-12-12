"""Terenuri și exponate sezoniere. Parametrii locali ai modelului optic din studio."""

from math import sqrt

from .model import SURVEY, read

STEEL, LINE, GOLD = "#1f3042", "#fcf9eb", "#ffcb28"
BASIS = "Survol 2026 · analiza/masuratori.json · joc 10 × 20 m, scară presupusă"
DIMS = read(SURVEY / "masuratori.json")
POINTS = read(SURVEY / "repere.json")


def local(u, v):
    x, _, z = DIMS["offset"]
    return x - u, z - v


def padel(s, suffix, center):
    x, z = local(center, 10)
    y = DIMS["offset"][1]
    g = s.group(
        "sport-padel-" + suffix, "Padel · " + ("est" if suffix == "e" else "vest"), "both", "photo", BASIS
    )
    # Suprafețele utile sunt primele trei solide. Marcajele se proiectează la cota finită.
    g.box(x, z, y - 0.028, 10, 20, 0.028, "#0b70a4")
    for v in (3.05, 16.95):
        g.box(x, local(0, v)[1], y, 10, 0.05, 0.003, LINE)
    g.box(x, z, y, 0.05, 13.9, 0.003, LINE)
    for side in (-1, 1):
        edge = x + 5 * side
        g.beam((x, z, y + 0.88), (edge, z, y + 0.92), 0.022, LINE)
        for i in range(11):
            a = z - 10 + 2 * i
            high = i <= 1 or i >= 9
            h = DIMS["fence"] if i == 0 else 3.88 if high else 3.16
            g.box(edge, a, y, 0.07, 0.07, h, STEEL)
            if i < 10:
                g.box(edge, a + 1, y + h - 0.07, 0.07, 2, 0.07, STEEL)
            if i in (0, 1, 8, 9):
                g.box(edge, a + 1, y, 0.02, 1.93, 2.96, "#91bcbc")
        g.box(edge, z, y, 0.095, 0.12, 0.98, STEEL)
        for v in (-6, 6):
            g.box(edge, z + v, y, 0.121, 0.121, 6.08, STEEL)
            g.box(edge, z + v, y + 5.97, 0.23, 1.16, 0.26, STEEL)
            g.box(edge - side * 0.14, z + v, y + 5.945, 0.13, 1.12, 0.19, "#dff4ff")
        end = z + side * 10
        top = DIMS["fence"] if side < 0 else 3.88
        g.box(x, end, y, 10, 0.03, 3, "#a8cdd7")
        g.box(x, end, y + top - 0.07, 10, 0.07, 0.07, STEEL)
        for u in (-3, -1, 1, 3):
            g.box(x + u, end, y, 0.037, 0.06, 3, STEEL)
    g = s.group(
        "sport-perete-" + suffix, "Perete portocaliu · padel " + suffix.upper(), "park", "photo", BASIS
    )
    g.box(x, z + 10.04, y, 10, 0.05, DIMS["wall"], "#ed8024")


def basketball(s):
    g = s.group(
        "sport-baschet",
        "Baschet · teren și coșuri",
        "both",
        "photo",
        "Survol 2026 · terenuri.js · dimensiuni de model",
    )
    x, z = local(30.2, 10)
    g.box(x, z, 0.043, 29.9, 19.5, 0.018, "#2b7090")
    for i in (-1, 1):
        g.box(x + i * 7, z, 0.061, 14, 15, 0.01, "#de6a99" if i < 0 else "#23232d")
        g.box(x + 11.11 * i, z, 0.071, 5.72, 4.91, 0.004, "#62b4d4")
        g.box(x + 14 * i, z, 0.075, 0.08, 15, 0.005, LINE)
        g.box(x, z + i * 7.5, 0.075, 28, 0.08, 0.005, LINE)
        g.box(x + i * 14.75, z, 0.06, 0.22, 0.22, 3.4, STEEL)
        g.box(x + i * 13.7, z, 3.34, 2.31, 0.17, 0.16, STEEL)
        g.box(x + i * 12.77, z, 2.98, 0.092, 1.85, 1.12, LINE)
        g.hoop((x + i * 12.43, z, 3.13), 0.23, 0.022, (0, 0, 1), "#ff5823")
        g.hoop((x + i * 8.23, z, 0.09), 1.78, 0.021, (0, 0, 1), LINE)
        for j in range(-5, 6):
            a, b = x + 3 * j, z + i * 9.75
            light = abs(j) == 3
            g.box(a, b, 0.04, 0.11, 0.11, 6.8 if light else 3.62, STEEL if light else GOLD)
            if light:
                g.box(a, b, 6.8, 0.89, 0.63, 0.24, LINE)
        for h in (0.18, 3.65):
            g.box(x, z + i * 9.75, h, 30, 0.077, 0.072, GOLD)
            g.box(x + i * 15, z, h, 0.077, 19.5, 0.072, GOLD)
    g.box(x, z, 0.075, 0.074, 15, 0.005, LINE)
    g.hoop((x, z, 0.09), 1.8, 0.021, (0, 0, 1), LINE)


def kiosks(s):
    g = s.group(
        "sport-galerii",
        "Galerii între bulevard și terenuri",
        "park",
        "photo",
        "terenuri.js · volume interpretate din survol, funcțiuni incerte",
    )

    def shop(u, v, w, d, h, color):
        x, z = local(u, v)
        sign = 1 if v < 0 else -1
        g.box(x, z, 0.08, w, d, 3.12, color)
        g.box(x, z + sign * d / 2, 0.44, w - 0.43, 0.15, 2.53, "#243341")
        g.box(x, z + sign * (d / 2 + 0.38), 1.66, w - 0.24, 0.91, 0.11, "#cb9764")
        for a in (-1, 1):
            for b in (-1, 1):
                g.box(x + a * (w - 0.2) / 2, z + b * (d - 0.2) / 2, 3.2, 0.15, 0.15, h - 3.2, STEEL)
        g.box(x, z, h - 0.1, w, d, 0.18, "#e8e1c8")
        g.box(x, z + sign * d / 2, 3.18, w, 0.2, 1.31, color)

    for i, c in enumerate(("#73c2be", "#29303c", "#29303c", "#77bcb8", "#de8b91")):
        shop(-6.48 + i * 6.05, -5.56, 5.99, 6.6, 6.14, c)
    for u in (26.9, 39.7):
        shop(u, -5.46, 6.1, 5.72, 5.74, "#cf7a8a")
    for u, w, h, c in (
        (-3.52, 12.36, 6.54, "#a2002b"),
        (9.62, 13.4, 5.82, "#9e3529"),
        (23.69, 13.4, 5.74, "#1c252b"),
        (38.36, 6.45, 5.74, "#1e222b"),
    ):
        shop(u, 30.9 if u < 0 else 30.1, w, 7.2 if u < 0 else 6.24, h, c)
    g.box(*local(14.01, 9.3), 0.08, 1.69, 4.22, 2.8, "#15244a")
    g.box(*local(14.01, 9.3), 2.88, 1.98, 4.52, 0.33, LINE)


def museum(s):
    names = ["Soare", "Mercur", "Venus", "Pământ", "Marte", "Jupiter", "Saturn", "Uranus", "Neptun", "Roz"]
    keys = ["portocaliu", None, None, "indigo", "rosu", "pastel", "inel", "cyan", "albastru", "roz"]
    colors = [
        "#ff8b21",
        "#948785",
        "#e5aa49",
        "#444697",
        "#da4242",
        "#dca384",
        "#dfbf77",
        "#5ecbcb",
        "#436eeb",
        "#ed7bbd",
    ]
    for i, (name, key, color) in enumerate(zip(names, keys, colors, strict=True)):
        g = s.group(
            f"sport-glob-{i + 1:02}",
            "Muzeul Planetelor · " + name,
            "park",
            "photo" if key else "estimate",
            f"Survol · glob {key} · bază adaptată" if key else "Poziție interpolată · rides/park.js",
        )
        if key:
            item = DIMS["globes"][key]
            u, h, v = item["xyz"]
            x, z = local(u, v)
            r = item["radius"]
            drop = min(0.92, max(0.55, (h + DIMS["offset"][1] - 0.36) / r))
        else:
            x, z, r = (-107.8, 35.7, 1.96) if i == 1 else (-91.5, 49.8, 2.26)
            drop = 0.79
        foot = r * sqrt(1 - drop**2)
        h = 0.36 + r * drop
        g.sphere(x, z, h, r, color, -drop)
        g.cylinder(x, z, 0.03, foot + 0.05, 0.33, STEEL)
        g.hoop((x, z, 0.36), foot, 0.06, (0, 0, 1), LINE)
        if key == "inel":
            g.hoop((x, z, h), r * 1.35, 0.17, (0.23, 0.34, 1), "#f9d689")
    g = s.group(
        "sport-pavilion",
        "Pavilionul albastru · peluză",
        "park",
        "photo",
        "repere.json · acoperis_albastru · cote inferate",
    )
    x, h, z = POINTS["acoperis_albastru"]["xyz"]
    g.box(x, z, 0.12, 7 * 0.83, 5.9 * 0.89, h - 0.45, "#155bac")
    for i in (-1, 1):
        g.cylinder(x + i * 2.88, z, 0.12, 2.59, h - 0.45, "#1457a0")
        for j in (-1, 1):
            g.beam((x + i * 3.6, z + j * 1.9, h - 0.4), (x + i * 8.2, z + j * 4.85, 0.16), 0.09, GOLD)
            g.box(x + i * 2.74, z + j * 0.98, h, 0.1, 0.1, 1.23, STEEL)
        g.box(x, z + i * 0.98, h + 1.23, 5.7, 0.2, 0.16, STEEL)
    g.box(x, z, h - 0.33, 7.17, 5.81, 0.33, "#143d88")


def build(s):
    g = s.group("sport-baza", "Platformă sportivă", "both", "estimate", "Grilă locală · terenuri.js")
    g.box(*local(16.9, 10), 0.004, 57.6, 24, 0.039, "#899b9d")
    padel(s, "e", -5)
    padel(s, "v", 5 + DIMS["gap"])
    basketball(s)
    kiosks(s)
    museum(s)
