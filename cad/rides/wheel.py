"""Roata din survol. Cotele locale ale instalației se scalează față de sol."""

from math import cos, sin, tau

from .common import CORAL, CREAM, FLOOR, INK, SIDES, STEEL, TEAL, part, polygon

HUB = (-152.516, -47.244, 13.152)
CABINS = 20
WHITE = "#f3f5f6"
ROSE = "#ff385e"
SOURCE = "analiza/repere.json · butuc și rides/COMPARATIE.md A–D"


def wheel(scene, hub=HUB):
    x, z, h = hub
    scale = h / 21.7
    radius = 17.85 * scale
    face = 1.59 * scale

    frame = part(scene, "roata", "Roata panoramică · jante și spițe", SOURCE, "photo")
    cabins = part(scene, "cabine", "Roata panoramică · cabine suspendate", SOURCE, "photo")
    for side in SIDES:
        center = (x, z + face * side, h)
        for ratio in (0.195, 0.34, 0.64, 1):
            tube = 0.115 if ratio == 1 else 0.045
            frame.hoop(center, radius * ratio, tube * scale, (0, 1, 0), WHITE)

    for i in range(CABINS):
        angle = tau * i / CABINS
        px, ph = x + radius * sin(angle), h - radius * cos(angle)
        for side in SIDES:
            plane = z + face * side
            frame.beam((x, plane, h), (px, plane, ph), 0.071 * scale, WHITE)
        frame.beam((px, z - face, ph), (px, z + face, ph), 0.092 * scale, STEEL)
        # Axele de suspensie urmează janta, iar podelele rămân orizontale.
        cabins.prism(polygon(px, z, 1.355 * scale, 8), ph - 0.21 * scale, 0.19 * scale, WHITE)
        cabins.prism(polygon(px, z, 1.24 * scale, 8), ph - 3 * scale, 0.79 * scale, CREAM)
        # Doi montanți pliați pe muchiile laterale. Vedere liberă prin cabină.
        for side in SIDES:
            profile = [(1.02, -0.46), (1.21, 0), (1.02, 0.46),
                       (0.94, 0.46), (1.13, 0), (0.94, -0.46)]
            wall = [(px + side * u * scale, z + side * v * scale) for u, v in profile]
            cabins.prism(wall, ph - 2.21 * scale, 2 * scale, WHITE)

    g = part(scene, "peron", "Roata panoramică · ax, reazeme și peron",
             "rides/wheel.js · proporții raportate la cota butucului")

    def local(u, v, y):
        return x + u * scale, z + v * scale, y * scale

    g.beam(local(0, -3.95, 21.7), local(0, 3.95, 21.7), 1.02 * scale, WHITE)
    g.box(x, z, 0, 22.12 * scale, 9.32 * scale, 0.825 * scale, TEAL)
    for side in SIDES:
        # La sud, suporturile depășesc marginea pavajului din studio (Z = −45).
        base = 0 if side > 0 else FLOOR
        g.beam(local(0, side * 3.95, 21.7), local(0, side * 4.18, 21.7), 1.08 * scale, ROSE)
        for sign in SIDES:
            foot = local(9.4 * sign, 5.85 * side, 1.1)
            g.box(*foot[:2], base, 2.5 * scale, 2.3 * scale, foot[2] - base, INK)
            g.beam(foot, local(0, 3.02 * side, 21.7), 0.43 * scale, WHITE)
        g.beam(local(-6.6, 5 * side, 7.3), local(6.6, 5 * side, 7.3), 0.22 * scale, STEEL)
        for i in range(5):
            g.box(x, z + (4.855 + i * 0.39) * side * scale, base,
                  7.8 * scale, 0.39 * scale, (0.025 + (5 - i) * 0.157) * scale - base, CREAM)
        px, pz, _ = local(side * 15, side * 8, 0)
        g.box(px, pz, base, 4.1 * scale, 3.15 * scale, 3 * scale - base, TEAL)
        g.box(px, pz, 3 * scale, 5.25 * scale, 4.22 * scale, 0.39 * scale, CORAL)
