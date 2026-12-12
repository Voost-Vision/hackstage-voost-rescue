"""Repere comune sau sezoniere din commons, bulevard, details și spots (e55873a)."""

from math import atan2, cos, degrees, hypot, pi, sin, tau

from .sports import DIMS, GOLD, LINE, POINTS, STEEL, local

WOOD = "#b78452"
PINK = "#dd4169"
BLUE = "#23559c"
MINT = "#70d5b9"
SIGNS = (-1, 1)


def road(g, a, b, width, h, color):
    x, z = a
    dx, dz = b[0] - x, b[1] - z
    g.box(x + dx / 2, z + dz / 2, h - 0.012, hypot(dx, dz), width, 0.012, color, degrees(atan2(dz, dx)))


def paving(s):
    g = s.group("com-alei", "Alei între sectoare", "both", "estimate", "commons.js · limite convenționale")
    lots = [
        (217, 255, 124, 193),
        (-205, -22, -45, -36),
        (-38, -23, -104, -45),
        (-39, -22, -36, 49),
        (-22, -12, 49, 194),
        (-22, 250, 49, 56),
        (119, 130, 56, 192),
        (-199, -22, -104, -99),
        (-90, -82, -191, -104),
        (155, 168, -190, -102),
        (-205, -199, -192, -104),
        (37, 50, -193, -183),
        (37, 50, -102, -100),
        (-12, 37, 44, 49),
        (-251, -205, -78, -68),
        (248, 256, -35, -23),
        (-226, 43, -215, -206),
    ]
    for l, r, n, b in lots + [(x - 6, x + 6, -227, -198) for x in (-226, 43, 162)]:
        g.box((l + r) / 2, (n + b) / 2, 0.001, r - l, b - n, 0.016, "#decfac")
    g = s.group(
        "com-rond", "Rondul și diagonalele peluzei", "park", "estimate", "rides/park.js · trasee de decor"
    )
    for a, b, w in [
        ((-226, 144.6), (-41, -3.4), 7.2),
        ((-41, -3), (-32, -34), 8),
        ((-41, -3), (-30, 40), 7),
        ((-41, -3), (-45, 188), 6),
        ((-145, 79.8), (-181, 90), 7),
    ]:
        road(g, a, b, w, 0.042, "#cbbfac")
    g.cylinder(-41, -3, 0.043, 10, 0.015, "#dbcdbd")
    g.cylinder(-41, -3, 0.058, 5, 0.04, "#5f874b")
    g = s.group(
        "com-bulevard", "Bulevard · piațetă și rigole", "both", "photo", "bulevard.js · amplasare după survol"
    )
    for l, r, n, b in [
        (-65, 162, -121, -95),
        (-65, 1, -95, -49),
        (1, 37, -95, -93),
        (50, 157, -95, -93),
        (-65, 1, -49, -36),
        (-65, -23, -36, -28),
    ]:
        g.box((l + r) / 2, (n + b) / 2, 0.018, r - l, b - n, 0.013, "#a4a59e")
    for z in (-119.5, -117.8, -101.48, -97.6):
        g.box(48.5, z, 0.031, 226, 0.088, 0.004, "#696d70")


def gardens(s):
    g = s.group(
        "com-arbori", "Jardiniere și iluminat · alei", "both", "estimate", "commons.js · aliniamente de decor"
    )
    lines = [
        (-37.3, -17, 0, 7, 10),
        (-68, -46.5, 0, 4.8, 1),
        (-14, 62, 0, 6.85, 19),
        (121.5, 64, 0, 6.6, 19),
        (19, 51, -6, 0, 6),
        (70, 50, 6.5, 0, 27),
        (-204, -41.5, 7, 0, 6),
        (-136, -41.5, 7, 0, 16),
        (-191, -101, 7, 0, 18),
        (-84, -184, 0, 6, 13),
        (166, -183, 0, 7, 12),
        (-188, -189, 7, 0, 13),
        (-160, -211, 8, 0, 24),
    ]
    for x, z, dx, dz, n in lines:
        for i in range(n):
            u, v = x + i * dx, z + i * dz
            if i % 3 == 0:
                g.cylinder(u, v, 0.02, 0.095, 5.6, STEEL)
                g.box(u, v, 5.62, 0.84, 0.84, 0.16, "#ffe7ac")
            else:
                g.box(u, v, 0.02, 2.2, 2.2, 0.56, "#c2af8d")
                g.cylinder(u, v, 0.58, 0.13, 2.94, WOOD)
                g.sphere(u, v, 4.1, 1.58 + 0.18 * sin(i), ("#557c48", "#78a859", "#4b7952")[i % 3])
    g = s.group(
        "com-banci", "Bulevard · bănci și arbori", "both", "estimate", "bulevard.js · ritm convențional"
    )
    for x in (-59, -46, -34, -22, -9, 4, 22, 32, 56, 71, 99, 130, 148):
        for z in (-101.75, -117.7):
            g.cylinder(x, z, 0.035, 0.92, 0.44, "#cfc6ba")
            g.cylinder(x, z, 0.475, 0.11, 3.55, WOOD)
            # Coroana din dreptul terasei nordice se oprește înaintea pânzei.
            g.sphere(x, z, 4.15, 1.08 if (x, z) == (148, -117.7) else 1.31, "#64894b")
        for a in SIGNS:
            g.box(x + a * 2.72, -101.75, 0.05, 2.97, 0.67, 0.45, "#776e68")
            g.box(x + a * 2.72, -101.75, 0.5, 3.05, 0.72, 0.07, WOOD)


def sails(s):
    for key in ("vest", "centru", "est"):
        x, h, z = POINTS["umbrar_" + key]["xyz"]
        g = s.group(
            "com-umbrar-" + key,
            "Umbrare · " + key,
            "both",
            "photo",
            "repere.json · umbrar_" + key + " · bază triangulată",
        )
        g.cylinder(x, z, 0.04, 0.57, h - 0.04, LINE)
        g.cylinder(x, z, h - 0.19, 0.86, 0.44, "#57455c")
        g.cylinder(x, z, h, 0.092, 3.46, STEEL)

        def p(i, r, y, x=x, z=z, h=h):
            return (x + r * cos(tau * i / 6), z + r * sin(tau * i / 6), h + y)

        for i in range(6):
            g.beam(p(i, 0.68, 0.06), p(i, 4.23, 2.35), 0.076, WOOD)
            g.beam(p(i, 4.23, 2.35), p(0, 0, 3.46), 0.022, STEEL)
            # Pânza este reprezentată prin două fâșii de grosime verticală constantă.
            g.panel([p(i + 0.5, 0.89, 0.36), p(i, 3.96, 2.22), p(i + 0.5, 3.43, 1.78)], 0.042, "#ffd78b")
            g.panel([p(i + 0.5, 0.89, 0.36), p(i + 0.5, 3.43, 1.78), p(i + 1, 3.96, 2.22)], 0.042, "#eeae58")
    g = s.group("com-glob", "Sfera albă de pe peluză", "park", "photo", "masuratori.json · sfera_alba")
    item = DIMS["globes"]["sfera_alba"]
    u, h, v = item["xyz"]
    x, z = local(u, v)
    g.cylinder(x, z, 0.04, 2.65, 0.5, "#767e88")
    g.sphere(x, z, h + 0.08, item["radius"], "#d9e8fc", (0.54 - h - 0.08) / item["radius"])
    g = s.group(
        "com-chioscuri",
        "Peluză · pavilioane deschise",
        "park",
        "photo",
        "repere.json · front_peluza, bulevard.js",
    )
    x, h, z = POINTS["front_peluza"]["xyz"]
    x, z = x - 8, z - 7.7
    g.box(x, z, 0.035, 16, 15.4, 0.048, "#528366")
    for a in SIGNS:
        g.box(x + a * 7.7, z, h - 1.47, 0.53, 16, 1.47, "#ad1435")
        g.box(x, z + a * 7.7, h - 1.47, 16, 0.53, 1.47, "#ad1435")
        for b in SIGNS:
            g.box(x + a * 7.1, z + b * 7.1, 0.08, 1.55, 1.55, h - 0.08, "#ad1435")
    for x, z, w, h in [(-80, -50.5, 5, 4.14), (-93, -52, 8.52, 5.31), (-105, -55, 8, 4.45)]:
        for a in SIGNS:
            for b in SIGNS:
                g.box(x + a * w / 2, z + b * 2.58, 0, 0.22, 0.22, h, STEEL)
        g.box(x, z, h, w + 0.32, 5.48, 0.37, LINE if x == -80 else STEEL)
        g.box(x, z, 1.12, w, 4.99, 0.16, STEEL)


def pavilions(s):
    for key, x, z in [("nord", 2.4, -83.9), ("sud", -11, 13)]:
        g = s.group(
            "com-cupola-" + key,
            "Cupola de " + key,
            "both",
            "estimate",
            "details.js · profil pe nervuri, fără învelitoare",
        )

        def rib(j, i, x=x, z=z):
            a = pi * j / 12
            t = tau * (i + (j % 2) * 0.5) / 16
            return (x + 7.6 * cos(a) * cos(t), z + 7.6 * cos(a) * sin(t), 2.65 + 7.6 * 0.78 * sin(a))

        for j in range(6):
            g.hoop((x, z, rib(j, 0)[2]), 7.6 * cos(pi * j / 12), 0.065, (0, 0, 1), LINE)
            for i in range(16):
                p = rib(j, i)
                if j == 0:
                    g.beam((*p[:2], 0.04), p, 0.103, STEEL)
                g.beam(p, rib(j + 1, i), 0.067, LINE)
                if j < 5:
                    g.beam(p, rib(j + 1, i + (1 if j % 2 else -1)), 0.067, LINE)
    g = s.group(
        "com-cinema",
        "Space Theater · ecran panoramic",
        "both",
        "photo",
        "cinema/NOTES.md · ecran 33 × 8,16 m, fronton 2,46 m · arc 0,29 rad ipotetic",
    )
    radius = 33 / 0.29

    def arc(length, depth):
        a = length / radius
        return 120 + radius - (radius - depth) * cos(a), 11 + (radius - depth) * sin(a)

    # La fiecare rost, cele două muchii urmează aceeași rază.
    for i in range(32):
        a, b = 33 * (i / 32 - 0.5), 33 * ((i + 1) / 32 - 0.5)
        for h, hh, d, c in [
            (0.06, 8.16, 0, "#871a4a"),
            (8.22, 0.12, 0.08, BLUE),
            (8.34, 2.22, 0.05, LINE),
            (10.56, 0.12, 0.08, BLUE),
        ]:
            g.prism([arc(a, -0.32), arc(b, -0.32), arc(b, d), arc(a, d)], h, hh, c)
    for i in range(13):
        a = 33 * (i / 12 - 0.5)
        g.cylinder(*arc(a, -0.49), 0.03, 0.15, 10.57, STEEL)
        if i < 12:
            b = a + 33 / 12
            g.beam((*arc(a, -0.49), 0.22), (*arc(b, -0.49), 10.50), 0.063, STEEL)
            for h in (0.24, 5.25, 10.56):
                g.beam((*arc(a, -0.55), h), (*arc(b, -0.55), h), 0.09, STEEL)
    for side in SIGNS:

        def cheek(distance, depth, side=side):
            return arc(side * (16.5 + distance), depth)

        g.prism(
            [cheek(a, d) for a, d in [(0, 0.08), (0.63, 0.08), (0.8, -0.09), (0.8, -0.53), (0, -0.53)]],
            0.04,
            10.64,
            BLUE,
        )
        for j in range(24):
            g.prism(
                [
                    cheek(a, d)
                    for a, d in [
                        (0.10, 0.15),
                        (0.66, 0.15),
                        (0.84, -0.04),
                        (0.84, -0.51),
                        (0.8, -0.51),
                        (0.8, -0.09),
                        (0.63, 0.08),
                        (0.1, 0.08),
                    ]
                ],
                10.68 - (j + 0.55) * 0.44 - 0.073,
                0.146,
                PINK,
            )
        for j in range(2):
            g.box(122.66, 11 + side * 3.65, 0.035 + 0.89 * j, 1.18, 1.08, 0.87, STEEL)
    g.box(122, 11, 0.04, 3.8, 5.8, 0.50, STEEL)
    g.box(122, 11, 0.54, 3.86, 5.88, 0.08, "#413847")
    g.box(122.45, 11, 0.62, 0.89, 4.48, 1.04, STEEL)
    g.box(122.45, 11, 1.66, 1.08, 4.65, 0.08, LINE)
    for i in range(2):
        g.box(124.14 + i * 0.46, 11, 0.04, 0.46, 2.4, 0.38 - i * 0.19, STEEL)
    from .project.plaza import pavement

    pavement(s)
    g = s.group(
        "com-fantana",
        "Fântână · sferă și bazin",
        "both",
        "photo",
        "bluConcept · 12 unități spumante. Sfera de 8,30 m, distribuția și înălțimile sunt estimări.",
    )
    x, z = 242, 172
    for h, r, height, c in [
        (0.04, 7.93, 0.065, "#bca28e"),
        (0.105, 6.9, 0.615, LINE),
        (0.72, 6.56, 0.07, "#e7194a"),
    ]:
        g.cylinder(x, z, h, r, height, c)
    for h in (1.01, 1.66):
        g.hoop((x, z, h), 6.83, 0.038, (0, 0, 1), STEEL)
    for i in range(24):
        a = tau * i / 24
        g.cylinder(x + 6.83 * cos(a), z + 6.83 * sin(a), 0.72, 0.044, 0.96, STEEL)
    for i in range(12):
        g.hoop((x, z, 5.04), 4.15, 0.06, (cos(pi * i / 12), sin(pi * i / 12), 0), PINK)
    for i in range(-7, 8):
        g.hoop(
            (x, z, 5.04 + 4.15 * sin(i * pi / 16)),
            4.15 * cos(i * pi / 16),
            0.067,
            (0, 0, 1),
            PINK if i != 0 else GOLD,
        )
    for i in range(12):
        a = tau * i / 12
        g.cylinder(x + 5.76 * cos(a), z + 5.76 * sin(a), 0.79, 0.052, 1.04 + 0.26 * cos(2.35 * i), "#ffe1ef")
    g = s.group(
        "com-copertine",
        "Copertinele duble ale fântânii",
        "both",
        "photo",
        "fantana/NOTES.md · două deschideri de 8 m, lungime 18 m",
    )
    for center in (x - 4, x + 4):
        for side in SIGNS:
            end = center + side * 4
            for j in range(4):
                z0 = z - 38 + 4.5 * j
                corners = [
                    (center, z0, 6.87),
                    (end, z0, 4.71),
                    (end, z0 + 4.5, 4.71),
                    (center, z0 + 4.5, 6.87),
                ]
                middle = (center + side * 2, z0 + 2.25, 5.70)
                for k in range(4):
                    g.panel(
                        [corners[k], corners[(k + 1) % 4], middle], 0.026, "#b5d0e0" if side == 1 else LINE
                    )
            for u in (z - 38, z - 29, z - 20):
                g.beam((end, u, 4.67), (center, u, 6.83), 0.065, STEEL)
                g.beam((end, u, 4.67), (center, u, 4.67), 0.06, STEEL)
                for j in (1, 2, 3):
                    a = center + side * j
                    g.cylinder(a, u, 4.67, 0.04, 2.16 - j * 0.54, STEEL)
            if center < x or side == 1:
                for u in (z - 38, z - 29, z - 20):
                    g.cylinder(end, u, 0.025, 0.088, 4.645, STEEL)
                g.box(end, z - 29, 4.53, 0.08, 18, 0.14, STEEL)


def leisure(s):
    src = "spots.js · volum convențional"
    g = s.group("com-autobuz", "The Bus · scena de pe acoperiș", "both", "estimate", src)
    g.box(-111, -33, 0.51, 12, 2.76, 2.8, "#d83c43")
    g.box(-111, -33, 1.89, 11.86, 2.79, 1.04, STEEL)
    g.box(-111, -33, 3.31, 12.16, 2.88, 0.5, PINK)
    for a in SIGNS:
        for b in SIGNS:
            g.cylinder(-111 + a * 5.87, -33 + b * 1.27, 3.81, 0.075, 3.5, STEEL)
            g.beam((-111 + a * 4.05, -33 + b, 0.58), (-111 + a * 4.05, -33 + b * 1.48, 0.58), 0.56, STEEL)
    for i in range(14):
        g.box(-111 + (i - 6.5) * 0.88, -33, 7.31, 0.88, 3.75, 0.13, "#fb6049" if i % 2 else "#ab3647")
    g = s.group("com-eclipse", "Eclipse · scenă pe arc", "both", "estimate", src)
    g.box(229, -97, 0.03, 14.4, 6.5, 0.94, STEEL)
    g.box(229, -99.86, 0.97, 11.92, 0.38, 5.38, "#1b2435")
    for i, c in enumerate([GOLD, PINK, LINE, "#b552ea", "#69a8fc", MINT]):
        r = 2.14 + 0.59 * i

        def p(j, r=r, i=i):
            a = pi * (j / 16 - 0.14)
            return (229 + r * cos(a), -99.2 + i * 0.43, 3.24 + r * sin(a))

        for j in range(21):
            g.beam(p(j), p(j + 1), 0.16, c)
    g = s.group("com-pergola", "Pergolă și terasă", "both", "estimate", src)
    g.box(-92, -152, 0.02, 10.64, 6.7, 0.6, WOOD)
    for a in SIGNS:
        for b in SIGNS:
            g.box(-92 + a * 4.86, -152 + b * 2.82, 0.62, 0.22, 0.22, 5.46, STEEL)
        for dz in (4.6, 7.5, 10.4):
            g.cylinder(-92 + a * 4.29, -152 + dz, 0.07, 0.5, 1, WOOD)
    for i in range(-10, 11):
        g.box(-92 + i * 0.5, -152, 6.08, 0.21, 6.89, 0.21, WOOD)
    g = s.group("com-jocuri", "Ateliere și jocuri", "both", "estimate", src)
    for i, c in enumerate([BLUE, MINT, PINK, GOLD]):
        x = i * 12 - 192
        g.box(x, -33, 0.01, 10, 5.8, 0.44, STEEL)
        g.box(x, -35.64, 0.45, 9.96, 0.45, 4.5, STEEL)
        g.box(x, -33, 4.89, 10.36, 6.54, 0.41, c)
        for a in SIGNS:
            g.box(x + a * 4.84, -33, 0.45, 0.23, 5.7, 4.44, STEEL)
            g.box(x + a * 3.1, -31.15, 0.45, 3.1, 0.75, 1, WOOD)
    g = s.group("com-role", "Pistă de role", "park", "estimate", src)
    for i, c in enumerate(["#c24572", GOLD, "#226284", LINE, "#319d99"]):
        r = 12 - i
        ring = [
            (-224 + a * (6 + r * cos(j * pi / 24)), -18 + a * r * sin(j * pi / 24))
            for a in SIGNS
            for j in range(-12, 13)
        ]
        g.prism(ring, 0.065 + i * 0.009, 0.009, c)
    g = s.group("com-fotbal", "Minifotbal", "park", "estimate", src)
    for i in range(-5, 6):
        g.box(-90 + i * 4, 127, 0.025, 4, 26, 0.056, "#588f59" if i % 2 else "#497e55")
    for a in SIGNS:
        g.box(-90 + a * 20, 127, 0.081, 0.1, 23, 0.01, LINE)
        g.box(-90, 127 + a * 11.5, 0.081, 40, 0.1, 0.01, LINE)
        for b in SIGNS:
            g.box(-90 + a * 20, 127 + b * 2, 0.09, 0.1, 0.1, 2, LINE)
        g.box(-90 + a * 20, 127, 2.09, 0.1, 4, 0.1, LINE)
    g.hoop((-90, 127, 0.106), 3, 0.035, (0, 0, 1), LINE)
    g.box(-90, 127, 0.081, 0.1, 23, 0.01, LINE)
    g = s.group(
        "com-tren",
        "Trenulețul promenadei",
        "park",
        "photo",
        "OBSERVATII.md · patru vagoane, poziție estimată",
    )
    for i in range(5):
        x = 206.2 - i * 3.23
        g.box(x, 53, 0.49, 2.8 if i else 3.2, 1.5, 0.68, LINE if i % 2 else BLUE)
        g.box(x, 53, 1.17, 2.72, 1.35, 0.96, "#abced7")
        g.box(x, 53, 2.13, 2.97, 1.68, 0.18, "#c62c4b")
        for a in SIGNS:
            g.beam((x + a * 0.89, 52.17, 0.342), (x + a * 0.89, 53.83, 0.342), 0.31, STEEL)


def cables(s):
    for name, x, z, dx, dz, high, low, ed in [
        ("est", 169, -182, 78, 104, 28, 12, "both"),
        ("vest", -78, -33, 46, 51, 19, 10, "festival"),
    ]:
        g = s.group(
            "com-cablu-" + name, "Tiroliană · " + name, ed, "estimate", "spots.js · traseu scenografic"
        )
        for u, v, h in [(x, z, high), (x + dx, z + dz, low)]:
            for a in SIGNS:
                for b in SIGNS:
                    g.cylinder(u + a * 1.85, v + b * 1.85, 0.02, 0.18, h + 1, STEEL)
                for j in range(5):
                    g.beam(
                        (u + a * 1.85, v - 1.85, 0.1 + h * j / 5),
                        (u - a * 1.85, v - 1.85, 0.1 + h * (j + 1) / 5),
                        0.1,
                        BLUE,
                    )
            g.box(u, v, h - 2.7, 4.56, 4.57, 2, BLUE)
            g.box(u, v, h + 1, 5.08, 5.06, 0.29, MINT)
        for a in SIGNS:

            def at(t, x=x, dx=dx, a=a, z=z, dz=dz, high=high, low=low):
                return x + dx * t + a * 0.68, z + dz * t, high + (low - high) * t - 9 * t * (1 - t)

            for j in range(16):
                g.beam(at(j / 16), at((j + 1) / 16), 0.047, STEEL)


def build(s):
    paving(s)
    gardens(s)
    sails(s)
    pavilions(s)
    leisure(s)
    cables(s)
