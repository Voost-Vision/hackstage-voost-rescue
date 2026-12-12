"""Parcursul gonflabil, incintele joase și turnul Hype Play."""

from math import cos, pi, sin

from .common import CREAM, FLOOR, INK, SIDES, part, polygon
from .slides import ribbon

BLUE = "#125ae1"
OCEAN = "#006cc4"
YELLOW = "#ffd321"
MAGENTA = "#f52185"
CYAN = "#00d3df"
GREEN = "#0cc698"
SOURCE = "playground.js · hype/NOTES.md A, B și V"


def arch(g, x, z, h, radius, tube, color, along_x=False, segments=4):
    def point(i):
        a = pi * i / segments
        d = radius * cos(a)
        return (x + d if along_x else x, z if along_x else z + d, h + radius * sin(a))

    for i in range(segments):
        g.beam(point(i), point(i + 1), tube, color)
    if h > 3:
        for i in (0, segments):
            g.cylinder(*point(i)[:2], FLOOR, tube, h - FLOOR, color)


def orb(g, x, z, h, radius, color):
    # Motorul integrat poate rotunji obstacolele.
    if hasattr(g, "sphere"):
        g.sphere(x, z, h, radius, color)
    else:
        g.cylinder(x, z, h - radius, radius, 2 * radius, color)


def inflatables(scene):
    g = part(scene, "gonflabile", "Hype Play · parcurs gonflabil", SOURCE, "photo")
    g.box(180, 136, FLOOR, 68, 16, 1.05 - FLOOR, "#141937")
    for j, tint in enumerate((INK, OCEAN, MAGENTA, OCEAN, MAGENTA, OCEAN)):
        h = 0.37 + 0.61 * j
        g.beam((146, 128, h), (146, 144, h), 0.34, tint)
    for a, b, z in ((146, 182.56, 128.31), (188.04, 214, 128.31),
                    (146, 175.38, 143.69), (182.62, 214, 143.69)):
        g.box((a + b) / 2, z, 1.05, b - a, 0.68, 2.71, OCEAN)
    g.box(214, 136, 1.05, 0.82, 16, 4.35, BLUE)

    # De la vest la est, boltă, tunel, palier, stâlpi oblici și coborâre.
    for z in (132.2, 139.8):
        for side in SIDES:
            px = 156 + side * 3.4
            g.cylinder(px, z, 1.05, 0.83, 3.65, OCEAN)
            g.beam((px, z, 4.61), (156, z, 5.78), 0.76, "#ff8522")
    arch(g, 158, 134.25, 1.62, 3.54, 0.8, GREEN, True)
    orb(g, 158, 134.25, 6.51, 1.72, BLUE)
    for j, tint in enumerate((BLUE, CYAN, MAGENTA, BLUE, YELLOW)):
        arch(g, 164 + 2.06 * j, 135, 1.12, 2.18, 0.50, tint, segments=3)
    for j in range(4):
        g.box(174.2 + j * 2.24, 133, 1.05, 2.24, 6.42, 0.92 + j * 1.19,
              MAGENTA if j % 2 else YELLOW)
    for j in range(5):
        px, pz = 187 + 1.63 * j, 131 + 1.78 * j
        g.beam((px, pz, 1.05), (px + 0.61, pz, 4.26), 0.82, CYAN if j % 2 else MAGENTA)
    arch(g, 200.72, 135.9, 4.76, 5.92, 0.67, YELLOW)
    arch(g, 207.73, 139.8, 1.14, 2.63, 0.63, GREEN)
    for j in range(4):
        g.box(204.8 + j * 2.25, 132.5, 1.05, 2.25, 6.02, 6.16 - 1.4 * j,
              MAGENTA if j % 2 else OCEAN)
    orb(g, 204.7, 132.5, 7.90, 1.42, GREEN)

    portal = part(scene, "intrari", "Hype Play · fațadă, intrări și chioșc", SOURCE)
    for a, b, top in ((146, 166, 3.9), (166, 175, 4.52), (175, 183, 7.25),
                      (183, 196, 8.48), (196, 214, 5.52)):
        bottom = 4.7 if a == 175 else FLOOR
        portal.box((a + b) / 2, 127.3 if a == 146 else 145, bottom,
                   b - a, 0.28, top - bottom, "#4c2b50")
    for side in SIDES:
        portal.box(179 + 3.56 * side, 145, FLOOR, 0.88, 1.1, 4.79 - FLOOR, INK)
    for x, color in ((186.2, OCEAN), (192.34, YELLOW)):
        portal.cylinder(x, 143.2, 1.05, 1.21, 8.47, INK)
        orb(portal, x, 143.2, 9.62, 1.53, color)
    arch(portal, 185.3, 124.44, 6.11, 3.9, 1.13, BLUE, True)
    ribbon(portal, 175.91, 182.09, [(144, 1.05), (148.5, 0.042)], OCEAN, 0.03)
    ribbon(portal, 182.62, 187.98, [(121, 0.042), (128, 1.05)], OCEAN, 0.03)
    portal.box(218.5, 137, FLOOR, 6, 4.7, 3.44 - FLOOR, MAGENTA)
    portal.box(218.5, 140, FLOOR, 6.1, 1.42, 2.605 - FLOOR, OCEAN)
    portal.box(218.5, 137, 4.71, 6.45, 5.15, 0.38, INK)
    for x in (215.62, 221.38):
        portal.box(x, 139.32, 2.34, 0.19, 0.2, 2.43, INK)


def low_games(scene, x=214):
    g = part(scene, "rodeo", "Hype Play · două incinte de rodeo",
             "playground.js · hype/NOTES.md A și 03", "photo")
    for z in (100, 111):
        g.box(x, z, FLOOR, 9.42, 8.14, 1.24 - FLOOR, "#ffac43")
        for side in SIDES:
            pz, px = z + side * 3.43, x + side * 4
            g.beam((x - 4.5, pz, 1.28), (x + 4.5, pz, 1.28), 0.86, "#9322ae")
            g.beam((px, z - 3.5, 1.28), (px, z + 3.5, 1.28), 0.85, YELLOW)
        arch(g, x - 4, z, 1.9, 3.38, 0.19, MAGENTA, segments=3)
        g.cylinder(x, z, 1.24, 0.48, 0.44, "#ff8522")
        g.beam((x - 1.25, z, 2.05), (x + 0.89, z, 2.05), 0.68, "#271724")
        orb(g, x + 1.12, z, 2.15, 0.65, INK)
        for side in SIDES:
            g.beam((x + 1.26, z + side * 0.4, 2.21),
                   (x + 1.52, z + side * 0.96, 2.63), 0.18, CREAM)


def climbing(scene, x=200, z=111):
    g = part(scene, "escalada", "Hype Play · turn de escaladă",
             "playground.js · hype/NOTES.md 07 și 10", "photo")
    g.box(x, z, FLOOR, 4.4, 4.4, 13.2 - FLOOR, "#253473")
    for i, (dx, dz) in enumerate(((0, 1), (1, 0), (0, -1), (-1, 0))):
        g.box(x + dx * 3.4, z + dz * 3.4, FLOOR, 4, 2.39, 0.48 - FLOOR, "#51207a", i * 90)
        g.box(x + dx * 2.46, z + dz * 2.46, 12.345, 5.51, 0.59, 1.67, INK, i * 90)
        for j in (0, 3, 5, 8, 10):
            side = (-1)**j
            if dz:
                px, pz = x + dz * side * 0.96, z + dz * 2.26
                color, r = {0: ("#ff8522", 0.37), 3: ("#ff8522", 0.46),
                            5: ("#092876", 0.49), 8: ("#422184", 0.36),
                            10: ("#ff8522", 0.37)}[j]
                g.beam((px, pz - dz * 0.06, 1 + j * 0.99), (px, pz + dz * 0.35, 1 + j * 0.99),
                       1.23 * r, color)
            else:
                g.box(x + dx * 2.29, z + dx * side * 0.34, 0.62 + j * 1.03,
                      2.74, 0.18, 0.16, "#ff8522", 90)


def shade_court(scene):
    g = part(scene, "umbrare", "Hype Play · umbrare și insule plantate", SOURCE)
    for x, z in ((144, 111), (176, 112), (187, 160), (223, 155), (229, 110),
                 (159, 173), (199, 80)):
        g.cylinder(x, z, FLOOR, 0.52, 5.90 - FLOOR, CREAM)
        g.prism(polygon(x, z, 5, 6), 4.7, 0.30, "#f8e2b7")
    for x, z, w, d in ((135, 154, 26, 23), (190, 94, 10, 7),
                       (210, 160, 17, 18), (137, 119, 18, 6)):
        g.prism([(x, z), (x + w, z + d), (x, z + d)], FLOOR, 0.29 - FLOOR, "#426330")
