"""Volumele scenei și reperelor măsurate în cadrele A și B din iulie."""

from itertools import pairwise
from math import hypot

from ._parts import (
    AMBER, AXIS, COAL, DECK, FLOOR, FRONT, ICE, INK, LIME, STEEL, VIOLET, ZINC,
    speakers, stairs,
)

# Cotele din facade.js, în ordinea grilei CAD. Vârful de sus (X, Z, H),
# vârful de jos opțional (Z, H), cota de rezemare în lipsa lui și accentul.
FRAMES = (
    (9.3, -0.6, 24.4, None, 20.1, ICE),
    (15.4, 2.7, 22.0, (3.4, 6.7), None, VIOLET),
    (21.5, -0.8, 28.0, (0.0, 4.0), None, "#ff6864"),
    (27.6, 2.7, 25.6, None, 5.6, ICE),
    (33.6, 6.2, 20.7, (6.9, 7.1), None, VIOLET),
    (39.8, 3.4, 23.2, None, 5.5, "#ff6864"),
    (46.0, 7.0, 18.4, (7.7, 4.7), None, ICE),
)
ROOF = 20.43
BAYS = ((14, 26), (22, 27), (29, 28.5), (38, 22.7), (45, 23), (50, 17.8))


def chevron(g, x, z, h, span, setback, depth, height, color):
    """Amprenta în V a unei traverse, cu îmbinarea dinspre public la (x, z)."""
    end = z + setback
    g.prism([
        (x - span, end), (x, z), (x + span, end),
        (x + span, end + depth), (x, z + depth), (x - span, end + depth),
    ], h, height, color)


def deck(g):
    x, z, h = AXIS, FRONT, FLOOR + DECK
    # Retragere de 90 cm pe laterale pentru benzile de la baza scenei.
    outline = [
        (x - 10, z), (x + 10, z), (x + 10, z + 0.9), (x + 21, z + 0.9),
        (x + 21, z + 26), (x - 21, z + 26), (x - 21, z + 0.9), (x - 10, z + 0.9),
    ]
    g.prism(outline, FLOOR, DECK - 0.08, INK)
    g.prism(outline, h - 0.08, 0.08, STEEL)
    g.box(x, z + 9, h, 16, 4.7, 1.12, INK)
    stairs(g, x, z + 4.55, h, 10, 2.1, 1.12, 6)
    g.box(x, z + 8.42, h + 1.12, 6, 1.23, 1.14, COAL)
    g.box(x, z + 7.77, h + 2.1, 5.84, 0.07, 0.1, ICE)

    roof = FLOOR + ROOF
    g.box(x, z + 19.6, roof, 42, 15.4, 0.24, STEEL)
    g.box(x, z + 25.6, h, 38, 0.2, roof - h, INK)
    g.box(x, z + 8.9, roof - 0.35, 16.4, 6, 0.35, COAL)
    chevron(g, x, z + 1.45, roof - 1.1, 8, 4, 1.32, 1.65, STEEL)
    for dz in (12.2, 16, 20, 26):
        g.box(x, z + dz, roof - 0.84, 42, 0.42, 0.84, ZINC)
    for side in (-1, 1):
        for dz in (15, 24):
            g.box(x + side * 19, z + dz, h, 1.8, 2, roof - h, STEEL)
        g.box(x + side * 8, z + 6.4, h, 1.38, 1.8, roof - h, COAL)
        g.box(x + side * 8, z + 5.44, h, 0.37, 0.12, 17.1, ICE)
        g.box(x + side * 6.4, z - 0.05, h - 0.29, 6.8, 0.1, 0.13, ICE)
        g.box(x + side * 1.8, z + 8.3, h + 2.26, 1.04, 0.72, 0.22, INK)
        for i in range(4):
            g.box(x + side * (3.8 + 1.75 * i), z + 1.7, h, 1.25, 0.91, 0.47, INK)


def fronton(g):
    x, z, top = AXIS, FRONT - 1.05, FLOOR + 22.1
    half, drop, retreat = 5.4, 7.2, 6
    tip = (x, z + retreat, top - drop)
    if hasattr(g, "panel"):
        g.panel([(x - half, z, top), (x + half, z, top), tip], 0.58, INK)
    else:
        # În interfața cu cinci primitive, lamelele aproximează fața.
        layers = 12
        for i in range(layers):
            t = (i + 1) / layers
            width = half * 2 * (1 - t + 0.5 / layers)
            g.box(x, z + retreat * t + 0.35, top - drop * t, width, 0.7, drop / layers, INK)
    g.beam((x - half, z, top), (x + half, z, top), 0.32, LIME)
    for side in (-1, 1):
        corner = (x + side * half, z, top)
        g.beam(corner, tip, 0.31, LIME)
        g.beam(corner, (x + side * 4.8, FRONT + 3.7, FLOOR + 25.4), 0.09, ZINC)
        g.beam(tip, (x + side * 3, FRONT + 6.4, FLOOR + 20.3), 0.08, ZINC)
    length = hypot(drop, retreat)
    normal = (0, -drop / length, -retreat / length)
    g.hoop((x, z + 0.32 * retreat - 0.16, top - 0.32 * drop),
           1.46, 0.13, normal, AMBER)


def screens(portraits, landscape, backs):
    # Aria activă exclude rama. Planul de referință trece prin fața dinspre public.
    def panel(g, dx, dz, center, width, height, color, trim=0.52):
        x, face, base = AXIS + dx, FRONT + dz, FLOOR + center - height / 2
        g.box(x, face + 0.025, base, width, 0.05, height, color)
        backs.box(x, face + 0.3, base - trim / 2,
                  width + trim, 0.5, height + trim, INK)
        if dx == 0:
            high = base + height + trim / 2
            for side in (-1, 1):
                backs.box(x + side * width * 0.4, face + 0.3, high, 0.22, 0.26, FLOOR + ROOF - high, ZINC)
        elif height > width:
            for side in (-1, 1):
                anchor = x + side * width * 0.4
                # Fiecare tirant întâlnește coarda înclinată dintre doi stâlpi.
                u = abs(anchor - AXIS)
                (a, ha), (b, hb) = next(pair for pair in pairwise(BAYS) if pair[0][0] <= u <= pair[1][0])
                high = ha + (hb - ha) * (u - a) / (b - a)
                backs.beam((anchor, face + 0.3, base + height),
                           (anchor, FRONT + 16, FLOOR + high), 0.09, ZINC)

    panel(landscape, 0, 21.5, 10.65, 32, 16, "#155684")
    for side in (-1, 1):
        panel(portraits, side * 21.5, 7.1, 15.8, 6.1, 10.8, "#15a4ba")
        panel(portraits, side * 39.8, 11.45, 14.2, 4.4, 7.8, "#6960b0")
        panel(landscape, side * 19.9, 0.27, 2.75, 19.8, 5, "#89b94d", 0.18)
        panel(landscape, side * 42.4, 0.6, 2.15, 24.7, 4, "#6a9944", 0.18)


def portal(g, x, dz, tip, foot, stop, color, span):
    setback = 5.8
    back = FRONT + dz + setback + 1.4
    cap = FLOOR + tip + 2.58
    levels = [(dz, tip)]
    if foot:
        levels.append(foot)
    for front, low in levels:
        z, h = FRONT + front, FLOOR + low
        chevron(g, x, z + 0.46, h + 0.06, span, setback, 1.88, 2.46, "#859699")
        chevron(g, x, z + 0.3, h + 1.04, span, setback, 0.16, 0.5, color)
        if hasattr(g, "panel"):
            # Fața argintie cade spre public, cu un proiector central.
            g.panel([(x - 1.525, z + 0.5, h + 2.46), (x + 1.525, z + 0.5, h + 2.46),
                     (x, z, h)], 0.12, "#e5efee")
            g.box(x, z + 0.23, h + 1.8, 0.38, 0.46, 0.58, INK)
        else:
            for side in (-1, 1):
                g.beam((x, z + 0.15, h + 0.13), (x + side * 1.43, z + 0.15, h + 2.45),
                       0.24, "#e5efee")
    base = FLOOR + (foot[1] + 1.29 if foot else stop)
    for side in (-1, 1):
        end = x + side * span
        g.box(end, back, base, 1.6, 1.56, cap - base, ZINC)
        distance = abs(end - AXIS)
        seat = FLOOR + (DECK if distance <= 21 else 5.7 if distance <= 30 else 4.25)
        if seat < base < 10:
            g.box(end, back, seat, 0.64, 0.66, base - seat, COAL)
        if base > 20 and distance > 10:
            g.beam((end, back, base), (end, FRONT + 12, FLOOR + 20), 0.19, STEEL)
    g.beam((x - span, back, cap - 0.3), (x + span, back, cap - 0.3), 0.17, STEEL)


def wing(g, sign):
    def at(offset):
        return AXIS + sign * offset

    for dx, dz, tip, foot, stop, accent in FRAMES:
        portal(g, at(dx), dz, tip, foot, stop, accent, 6.9 if dx == 9.3 else 7.45)

    # Piese joase pe toată lățimea, inclusiv consolele tehnice de la capete.
    g.box(at(15.5), FRONT + 2.55, FLOOR + DECK, 11, 3.3, 5.7 - DECK, LIME)
    for start, end, height, face in ((21, 30, 5.7, 1.1), (30, 55, 4.25, 1.4), (55, 71, 3.34, 0.6)):
        x = at((start + end) / 2)
        g.box(x, FRONT + (17.6 + face) / 2, FLOOR, end - start, 17.6 - face, height, COAL)
        g.box(x, FRONT + face - 0.12, FLOOR, end - start, 0.24, height, LIME)
    for i in range(5):
        g.box(at(56.8 + 2.7 * i), FRONT + 11, FLOOR + 3.34, 2.12, 2.8, 1.06, STEEL)

    # Schelă simplificată în spatele fațadei. Tiranții alternează sensul.
    for dx, height in BAYS:
        g.box(at(dx), FRONT + 16, FLOOR, 0.55, 0.55, height, STEEL)
    for i, ((a, ha), (b, hb)) in enumerate(pairwise(BAYS)):
        pa = (at(a), FRONT + 16, FLOOR + ha)
        pb = (at(b), FRONT + 16, FLOOR + hb)
        g.beam(pa, pb, 0.13, ZINC)
        g.beam(pa if i % 2 else pb, (at(b if i % 2 else a), FRONT + 16, FLOOR + 5), 0.13, ZINC)

    arrays = ((9.75, 4.3, 18.8, 9.35), (12.1, 5.2, 17.2, 7.65), (32, 8.6, 19.5, 9.35))
    for dx, dz, top, length in arrays:
        g.box(at(dx), FRONT + (dz + 16) / 2, FLOOR + top, 1.24, 16 - dz, 0.45, STEEL)
        if dx < 21:
            g.box(at(dx), FRONT + 15.85, FLOOR + top + 0.45,
                  0.32, 0.3, ROOF - top - 0.45, ZINC)
        speakers(g, at(dx), FRONT + dz, FLOOR + top, length)
