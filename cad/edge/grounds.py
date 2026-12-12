"""Vestul și nordul ansamblului în grila studioului, fără drumuri sau alei."""

from math import cos, degrees, sin

from .profiles import ribs, slopes


IVORY = "#ffecd4"
IRON = "#203047"
GLASS = "#273b4d"
WEST = -399


def parking(s):
    source = "edge/index.js și parking.js · rotație de 90°"
    g = s.group("edge-parcare", "Parcarea de vest · platformă și marcaje", "both",
                "estimate", source)
    cars = s.group("edge-masini", "Autoturisme · eșantion de ocupare", "both", "estimate",
                   "edge/parking.js · berline și familiale")
    lights = s.group("edge-insule", "Insule de iluminat în parcare", "both", "estimate", source)
    level = .023
    z0 = -35
    g.box(WEST, z0, 0, 132, 430, level, "#635f59")
    # În coordonatele globale rândurile lungi sunt paralele cu Z.
    # Fiecare pereche are o axă vopsită și 33 de delimitări transversale.
    paint = ribs(32, 2.8, .075, .1, 10.38)
    palette = ("#e9e5d7", "#42546c", "#ae4940", "#668086", "#bec5c8", "#d29654")
    for lot, dz in enumerate((-154, -52, 52, 154)):
        z = z0 + dz
        for row in range(6):
            x = WEST + (row - 2.5) * 20.5
            g.prism([(x + u, z + v) for u, v in paint], level, .005, "#b8b3a5")
            # Un exemplu în interiorul uneia din cele 64 de celule ale perechii.
            side = (-1)**(row + lot)
            cx = x + side * 2.67
            cz = z + ((lot * 7 + row * 11) % 32 - 15.5) * 2.8
            wagon = (row + lot) % 3 == 0
            length = 4.56 if wagon else 4.3
            body = [(cx + u * length, cz + v) for u, v in (
                (-.5, -.67), (-.45, -.88), (.45, -.88), (.5, -.67),
                (.5, .67), (.45, .88), (-.45, .88), (-.5, .67))]
            cars.prism(body, level, .94, palette[(row + lot * 2) % len(palette)])
            cars.box(cx + .23 * side, cz, level + .94, 2.94 if wagon else 2.35,
                     1.53, .70 if wagon else .50, GLASS)

    for dz in (-205, -103, 0, 103, 205):
        z = z0 + dz
        lights.box(WEST, z, level, 10.4, 1.92, .21, "#b5ac96")
        lights.cylinder(WEST, z, level + .21, .137, 9.3 - level - .21, "#404a4e")
        lights.box(WEST, z, 9.3, .54, 4.29, .17, "#ffe1ae")


def terminal(s):
    source = "spots.js · terminal și vehicle"
    g = s.group("edge-terminal", "Platforma autocarelor și zona circulară", "both",
                "estimate", source)
    shelter = s.group("edge-peron", "Peronul acoperit · unsprezece travei", "both",
                      "estimate", source)
    coaches = s.group("edge-autocare", "Autocare · șase vehicule", "both", "estimate", source)
    z0 = -305
    level = .045
    g.box(WEST, z0, 0, 132, 103, level, "#75726c")
    # Marcajul H este recuzita din studio.
    x = WEST - 29
    g.box(x, z0, level, 51, 51, .01, "#868379")
    g.hoop((x, z0, .095), 19.7, .055, (0, 0, 1), IVORY)
    for sign in (-1, 1):
        g.box(x + 5.4 * sign, z0, .055, 2, 18, .03, IVORY)
    g.box(x, z0, .055, 9, 2, .03, IVORY)

    # Rotația studio de −0,52 radiani devine pozitivă în planul CAD XZ.
    angle = .52
    yaw, c, t = degrees(angle), cos(angle), sin(angle)
    for bay in range(7):
        z = z0 + (bay - 3) * 12

        def at(u, v, h):
            return WEST + 24 + c * u - t * v, z + t * u + c * v, level + h

        for side in (-1, 1):
            g.box(*at(0, side * 2.38, 0), 16, .21, .035, IVORY, yaw)
        if bay == 4:
            continue
        coaches.box(*at(0, 0, .38), 11.98, 2.54, 1.395, "#369499", yaw)
        coaches.box(*at(0, 0, 1.775), 12.02, 2.61, 1.405, "#102032", yaw)
        coaches.box(*at(0, 0, 3.18), 11.97, 2.57, .14, IVORY, yaw)
        for axle in (-4.06, -2.61, 4.2):
            coaches.beam(at(axle, -1.34, .56), at(axle, 1.34, .56), .56, "#161b23")

    for i in range(-5, 6):
        z = z0 + i * 8
        shelter.box(WEST + 46, z, level, .4, .5, 4.805 - level, IRON)
        shelter.box(WEST + 43, z, level, 1.1, 5.75, .96 - level, "#b36a40")
    shelter.box(WEST + 46, z0, 4.805, 10.2, 87.88, .27, "#e4ddca")
    shelter.box(WEST + 40.86, z0, 4.715, .18, 87.82, .31, IVORY)


def _tent(g, x, z, level, direction):
    if hasattr(g, "panel"):
        # Profil simplificat între punctele de ancorare și coamă.
        slopes(g, x, z, 3.72, 4, level, level + 2.06, "#f7f7ed", .04)
        door = .96
    else:
        g.box(x, z, level, 3.72, 4, 1.37, "#d4d7d2")
        g.box(x, z, level + 1.37, 2.36, 4, .73, "#f7f7ed")
        door = 1.68
    g.box(x, z + direction * 2.02, level, door, .06, 1.54, "#284150")


def _bell(g, x, z, level, direction):
    g.cylinder(x, z, level, 2.48, .78, "#ffedce")
    for i in range(3):
        g.cylinder(x, z, level + .78 + .85 * i, 2.4 - .8 * i, .85, "#fff9e9")
    g.box(x, z + direction * 2.4, level, 1.30, .20, 1.92, "#675341")


def camping(s):
    area = s.group("edge-camping", "Campingul de nord · loturi", "both", "estimate",
                   "commons.js și details.js · camp")
    tents = s.group("edge-corturi", "Corturi instalate · eșantion", "both", "estimate",
                    "details.js · camp, OBSERVATII.md · Camping")
    bells = s.group("edge-glamping", "Corturi clopot · eșantion", "both", "estimate",
                    "details.js · camp, OBSERVATII.md · Camping")
    x0, z0 = -12, -298
    area.box(x0, z0, 0, 410, 142, .024, "#b4a86d")
    # Opt fâșii de amplasare pe lot. Circulația rămâne liberă între loturi.
    pitch_x, pitch_z = 6.28, 7.25
    strips = ribs(7, pitch_z, 5.9, .18, 13 * pitch_x)
    for side in (-1, 1):
        for block in range(4):
            x = x0 - 182 + block * 96
            z = z0 + side * (10 + 3.5 * pitch_z)
            area.prism([(x + 6 * pitch_x + a, z + b) for a, b in strips],
                       .024, .021, "#a99f67")
            for col, row in ((2 + block, 1), (10 - block, 6)):
                cx, cz = x + col * pitch_x, z0 + side * (10 + row * pitch_z)
                direction = (-1)**row
                if side == -1 and block == 0:
                    _bell(bells, cx, cz, .045, direction)
                    bells.box(cx + 2.2, cz + 2.35, .045, .17, .17, .45, "#ffcf82")
                else:
                    _tent(tents, cx, cz, .045, direction)
