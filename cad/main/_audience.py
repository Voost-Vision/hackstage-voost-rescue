"""Componentele din fața scenei. Planul rămâne liber în zonele publicului."""

from math import cos, pi, sin, tan

from ._parts import (
    AMBER, AXIS, COAL, DECK, FLOOR, FRONT, ICE, INK, LIME, STEEL, ZINC,
    speakers, stairs,
)

GRASS = "#819753"
SAND = "#c8ae89"


def roundel(g):
    """Împarte peluza de est în suprafețe alăturate, la aceeași cotă."""
    left, right = AXIS + 6, -40
    count = 48

    def circle(r):
        return [(-88 + r * cos(i * 2 * pi / count), 5 + r * sin(i * 2 * pi / count))
                for i in range(count)]

    inner, outer = circle(9), circle(15)
    g.prism(inner, 0, FLOOR, "#466336")
    # Patru sferturi de inel, fiecare un poligon simplu fără goluri.
    for start in range(0, count, 12):
        arc = range(start, start + 13)
        ring = [outer[j % count] for j in arc] + [inner[j % count] for j in reversed(arc)]
        g.prism(ring, 0, FLOOR, SAND)

    # Interval pe cerc, cele două margini ale aleii la limita peluzei,
    # apoi colțurile întâlnite până la aleea următoare, în sens trigonometric.
    paths = (
        (2, 6, (right, 31), (right, 37.6), [(right, 45), (left, 45)]),
        (18, 22, (left, 31.8), (left, 25.2), []),
        (26, 30, (left, -19.8), (left, -26.4), [(left, -36), (right, -36)]),
        (42, 46, (right, -22.8), (right, -16.2), []),
    )
    for i, (start, end, a, b, corners) in enumerate(paths):
        next_start, _, c, _, _ = paths[(i + 1) % len(paths)]
        if next_start < end:
            next_start += count
        path = [a, b] + [outer[j] for j in range(end, start - 1, -1)]
        lawn = [b, *corners, c] + [outer[j % count] for j in range(next_start, end - 1, -1)]
        g.prism(path, 0, FLOOR, SAND)
        g.prism(lawn, 0, FLOOR, GRASS)


def floor(g):
    # Culoarul de 12 m e centrat pe scenă, cu 5 m la est de centrul podelei.
    g.box(AXIS, 77, 0, 12, 226, FLOOR, "#889292")
    g.box(-198, 4.5, 0, 104, 81, FLOOR, GRASS)
    roundel(g)
    for sign, extent in ((-1, 110), (1, 100)):
        edge = [(24, 45), (24, 58), (70, 89), (83, 127.5)]
        panels = (
            ([(6, 45), *edge, (6, 127.5)], "#475461"),
            ([*reversed(edge), (extent, 45), (extent, 127.5)], GRASS),
            ([(6, 127.5), (extent, 127.5), (extent, 190), (6, 190)], "#657078"),
        )
        for points, color in panels:
            outline = [(AXIS + sign * x, z) for x, z in points]
            g.prism(outline if sign > 0 else outline[::-1], 0, FLOOR, color)


def runway(g):
    radius, half, opening = 5.4, 3, 1.43
    center = FRONT - 39
    nose = center - radius
    side = radius * tan(pi / 8)
    join = center + radius + side - half
    # La capăt, decupajul scării străbate toate straturile. Pe axă nu
    # rămâne o placă orizontală care să acopere treptele în export.
    right = [(opening, nose + 3.6), (opening, nose), (side, nose),
             (radius, center - side), (radius, center + side), (half, join), (half, FRONT)]
    plan = [(AXIS + x, z) for x, z in right] + [(AXIS - x, z) for x, z in reversed(right)]
    for base, top, color in ((0, 1.12, LIME), (1.12, 1.57, INK), (1.57, 1.93, LIME),
                             (1.93, 2.01, ICE), (2.01, DECK, COAL)):
        g.prism(plan, FLOOR + base, top - base, color)
    stairs(g, AXIS, nose, FLOOR, 2 * opening, 3.6, DECK, 12)
    for sign in (-1, 1):
        for dz in (-2.2, 0, 2.2):
            g.box(AXIS + sign * 4.22, center + dz, FLOOR + DECK, 0.61, 0.78, 0.42, INK)


def fences(g):
    def section(x, z, length, yaw=0):
        g.box(x, z, FLOOR, length, 0.1, 1.02, STEEL, yaw)
        g.box(x, z, FLOOR + 1.02, length, 0.16, 0.1, ZINC, yaw)

    for sign in (-1, 1):
        x = AXIS + sign * 6.66
        # Deschideri pentru regie și înaintea octogonului.
        for start, end in ((-24.5, 34.5), (65, 89), (95.5, 127.5)):
            section(x, (start + end) / 2, end - start, 90)
            for z in (start, end):
                g.beam((x, z, FLOOR + 0.88), (x - sign * 0.46, z, FLOOR + 0.05), 0.05, COAL)
        section(AXIS + sign * 44.5, 127.5, 75.6)
        for z in (-5, 40, 85, 120):
            section(AXIS + sign * 82.93, z, 28, 90)
        section(AXIS, 51 + sign * 8, 24)


def booth(g):
    x, z = AXIS, 51
    deck = FLOOR + 1.39
    roof = FLOOR + 5.29
    g.box(x, z, FLOOR, 21, 13, 1.29, INK)
    g.box(x, z, deck - 0.1, 21.2, 13.2, 0.1, STEEL)
    g.box(x, z - 4.23, deck, 18, 3.8, roof - deck, COAL)
    g.box(x, z, roof, 22.4, 13.86, 0.32, STEEL)
    for side in (-1, 1):
        g.box(x, z + side * 6.97, roof + 0.1, 22.32, 0.08, 0.12, AMBER)
        for dz in (-5.3, 5.3):
            g.box(x + side * 9.8, z + dz, deck, 0.74, 0.74, roof - deck, ZINC)
        stairs(g, x + side * 11.29, z - 0.5, FLOOR, 1.38, 2.59, 1.39, 7)
    for i in range(-3, 4):
        station = x + i * 2.42
        g.box(station, z + 3.65, deck, 2.32, 1.25, 1.16, COAL)
        g.box(station, z + 4, deck + 1.16, 1.2, 0.17, 0.72, ICE if i % 2 else "#3d91b9")


def tower(g, x, z):
    base, cap = FLOOR + 1.24, FLOOR + 16.3
    g.box(x, z, FLOOR, 4.6, 4.8, 1.24, INK)
    for side in (-1, 1):
        for dz in (-1.7, 1.7):
            g.cylinder(x + side * 1.4, z + dz, base, 0.14, cap - base, STEEL)
        # Diagonale pe toate cele patru fețe, în două tronsoane.
        middle = (base + cap) / 2
        for h in (base, cap):
            g.beam((x + 1.4, z + side * 1.7, h),
                   (x - 1.4, z + side * 1.7, middle), 0.1, ZINC)
            g.beam((x + side * 1.4, z - 1.7, h),
                   (x + side * 1.4, z + 1.7, middle), 0.1, ZINC)
        g.beam((x + side * 1.4, z - 1.7, FLOOR + 12),
               (x + side * 1.4, z - 4.7, cap), 0.14, STEEL)
    g.box(x, z - 1.7, cap, 3.32, 7.2, 0.54, COAL)
    g.box(x, z - 4.18, cap - 0.9, 2.45, 1.65, 0.9, STEEL)
    speakers(g, x, z - 4.18, cap - 0.9, 7.65)


def stand(g, x, side):
    z, length = 82, 56
    rows, pitch, rise = 13, 1.16, 0.49
    rear = FLOOR + rows * rise
    for i in range(rows):
        center = x + side * (i * pitch - 8.6)
        level = FLOOR + (i + 1) * rise
        g.box(center, z, FLOOR, pitch, length, level - FLOOR, STEEL)
        # Două bănci pe rând, cu o treaptă intermediară în culoarul comun.
        for dz in (-14, 14):
            g.box(center + side * 0.23, z + dz, level, 0.51, 26.1, 0.39,
                  "#214c63" if i % 3 else "#397287")
        g.box(center - side * (pitch / 2 + 0.25), z, level - rise, 0.5, 1.86, rise / 2, ZINC)

    last_edge = (rows - 0.5) * pitch - 8.6
    walkway = 10.5 - last_edge
    g.box(x + side * (last_edge + walkway / 2), z, FLOOR, walkway, length, rear - FLOOR, COAL)
    for dz in (-27.8, -14, 0, 14, 27.8):
        g.box(x + side * 9, z + dz, rear, 0.42, 0.4, 11 - rows * rise, ZINC)
        g.box(x + side * 3.24, z + dz, FLOOR + 11, 12.6, 0.35, 0.82, STEEL)
    for dz in (-27.8, 27.8):
        ends = []
        for i in (0, rows // 2, rows - 1):
            point = (x + side * (i * pitch - 8.6), z + dz, FLOOR + rise * (i + 1))
            g.cylinder(*point, 0.09, 1.12, ZINC)
            ends.append((*point[:2], point[2] + 1.12))
        g.beam(ends[0], ends[-1], 0.1, ZINC)
    for i in range(4):
        g.box(x + side * 3.24, z - 21 + i * 14, FLOOR + 11.82, 13.58, 14, 0.29,
              "#354e63" if i % 2 else "#48637a")
    g.box(x - side * 3.62, z, FLOOR + 11.84, 0.14, length, 0.18, AMBER)
