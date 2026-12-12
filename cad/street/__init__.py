"""Sectorul comercial din studioul 2026, comun ambelor ediții."""

from .commerce import shops, stalls
from .geometry import BRONZE, LEVEL, PETROL, SAND, SHELL, group, oval
from .stages import amphitheatre, square
from .terraces import courts, promenade


def paving(scene):
    g = group(scene, "pavaj", "Promenadă și alei", "street/pavement.js")
    grey = "#9ca4a7"

    def tile(left, right, north, south, color):
        g.box((left + right) / 2, (north + south) / 2, 0,
              right - left, south - north, LEVEL, color)

    # Tronsoanele de aceeași culoare care se ating au un contur comun.
    # Rostul de la −102 la −100 m și cele două întreruperi de lângă rozetă
    # sunt păstrate din planul studioului.
    for left, right, edge in [(-84, 24, 37), (157, 63, 50)]:
        tile(min(left, right), max(left, right), -180, -155, grey)
        tile(min(left, right), max(left, right), -155, -134, SHELL)
        wing = [(right, -183), (edge, -183), (edge, -102), (right, -102),
                (right, -109), (left, -109), (left, -134), (right, -134)]
        g.prism(wing if left < right else wing[::-1], 0, LEVEL, SAND)

    for x1, x2, x3, x4 in [(1, 24, 37, 1), (251, 63, 50, 249)]:
        tile(min(x1, x2), max(x1, x2), -94, -83, grey)
        tile(min(x1, x2), max(x1, x2), -83, -67, SHELL)
        upper = [(x2, -100), (x3, -100), (x3, -35), (x4, -35)]
        lower = [(x4, -23), (x3, -23), (x3, 49), (x2, 49), (x2, 48), (x1, 48)]
        if x1 != x4:
            upper.extend([(x4, -54), (x1, -54)])
            lower.extend([(x1, -4), (x4, -4)])
        upper.extend([(x1, -67), (x2, -67)])
        for p in (upper, lower):
            g.prism(p if x1 < x2 else p[::-1], 0, LEVEL, SAND)

    for north, south in [(-183, -102), (-100, -54), (-4, 49)]:
        tile(37, 38.22, north, south, PETROL)
        tile(38.22, 48.78, north, south, SHELL)
        tile(48.78, 50, north, south, PETROL)
    for left, right in [(1, 37), (50, 249)]:
        tile(left, right, -35, -33.78, PETROL)
        tile(left, right, -33.78, -24.22, SHELL)
        tile(left, right, -24.22, -23, PETROL)

    # Inelul eliptic și rama sunt împărțite în două prisme simple fiecare.
    def ellipse(scale):
        return [(43.5 + x, -29 + z) for x, z in oval(6.5 * scale, 6 * scale)]

    outer, inner = ellipse(.81), ellipse(.35)
    g.prism(inner, 0, LEVEL, BRONZE)
    for i, side in [(0, 1), (16, -1)]:
        rim = [outer[j % 32] for j in range(i, i + 17)]
        center = [inner[j % 32] for j in range(i + 16, i - 1, -1)]
        corners = [(43.5 + x * side, -29 + z * side)
                   for x, z in [(6.5, 0), (6.5, 6), (-6.5, 6), (-6.5, 0)]]
        g.prism(rim + center, 0, LEVEL, PETROL)
        g.prism(corners + rim[::-1], 0, LEVEL, SHELL)


def build(s):
    """Adaugă solide în metri pe grila X, Z, înălțime a studioului."""
    paving(s)
    shops(s)
    stalls(s)
    promenade(s)
    courts(s)
    amphitheatre(s)
    square(s)
