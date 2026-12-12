"""Cupola jocurilor. Învelitoarea se poate ascunde separat de echipamente."""

from math import cos, degrees, sin, sqrt, tau

from .common import CREAM, FLOOR, ICE, INK, SIDES, UP, part, polygon, radial

SOURCE = "details.js · pavilions și vault, OBSERVATII.md, echipamente VR"


def shell(scene, x, z, radius):
    g = part(scene, "cupola", "Hype Play · învelitoarea cupolei VR", SOURCE)
    # O centură deschisă spre +Z. Fețele 3 și 4 lasă loc porticului.
    strip = []
    for r, steps in ((radius - 0.05, range(5, 20)), (radius - 0.2, range(19, 4, -1))):
        for i in steps:
            a = tau * i / 16
            strip.append((x + r * cos(a), z + r * sin(a)))
    g.prism(strip, FLOOR, 0.4 - FLOOR, CREAM)
    g.prism(strip, 0.4, 2.25, "#6498ab")
    # Două toruri lasă liber volumul ocupat de pereții din sală.
    eave = 2.65
    rise = 0.78 * radius
    for i in range(2):
        g.hoop((x, z, eave + 0.39 + 0.78 * i), radius - 0.46 - 0.12 * i, 0.46, UP, CREAM)
    start = eave + 1.56
    step = (eave + rise - start) / 6
    for i in range(6):
        h = start + i * step
        r = radius * sqrt(1 - ((h + step / 2 - eave) / rise) ** 2)
        g.prism(polygon(x, z, r, 16), h, step, "#f9f3e8" if i % 2 else "#e9e6db")


def vr(scene, x=233, z=83, radius=9.1):
    shell(scene, x, z, radius)
    g = part(scene, "portic", "Hype Play · acces la cupola VR", SOURCE)
    g.box(x, z + 10.6, 3.355, 8.94, 4.94, 0.37, CREAM)
    for side in SIDES:
        g.box(x + 4.25 * side, z + 12.76, FLOOR, 0.24, 0.24, 3.355 - FLOOR, INK)
        g.box(x + 3.43 * side, z + 10.67, FLOOR, 1.77, 3.99, 3.12 - FLOOR, CREAM)
        g.box(x + 3.43 * side, z + 12.69, 1.185, 1.6, 0.1, 1.31, "#8075ff")

    hall = part(scene, "vr", "Hype Play · salon VR și aparate cu ecran", SOURCE, "photo")
    hall.cylinder(x, z, FLOOR, 9, 0.12 - FLOOR, "#152347")
    for side in SIDES:
        hall.box(x + 4.8 * side, z, 0.12, 0.38, 9.7, 4.05, "#2796e2")
    # Două benzi în pieptene, fiecare decupată dintr-o singură placă.
    # Pasul de 0,96 m reține fiecare a doua linie din grila studioului.
    comb = [(-4.32, -4.32), (4.32, -4.32), (4.32, -4.27)]
    for i in range(4, -5, -1):
        u = i * 0.96
        comb.extend([(u + 0.025, -4.27), (u + 0.025, 4.32),
                     (u - 0.025, 4.32), (u - 0.025, -4.27)])
    comb.append((-4.32, -4.27))
    hall.prism([(x + u, z + v) for u, v in comb], 0.12, 0.009, ICE)
    hall.prism([(x - v, z + u) for u, v in comb], 0.129, 0.010, ICE)
    for i in (2, 3, 4, 5, 9, 10, 11, 12):
        angle = tau * i / 14
        hall.box(*radial(x, z, angle, 6.6), 0.12, 1.56, 1, 2.115, INK, -degrees(angle))
        hall.box(*radial(x, z, angle, 6.09), 1.125, 1.31, 0.053, 0.81,
                 "#267dff" if i % 2 else "#52d5fa", -degrees(angle))
    for cx in (x - 1.6, x + 1.6):
        hall.box(cx, z - 5.27, 0.12, 2.68, 1.59, 0.365, "#223447")
        hall.box(cx, z - 5.77, 0.485, 2.37, 0.7, 2.125, "#172d42")
        hall.box(cx, z - 5.245, 2.61, 2.84, 1.75, 0.13, "#124b50")
        for side in SIDES:
            px = cx + side * 0.55
            hall.box(px, z - 5.19, 0.485, 0.97, 0.91, 0.4, "#252948")
            hall.box(px, z - 5.28, 1.72, 0.6, 0.32, 0.44, "#204c7d")
