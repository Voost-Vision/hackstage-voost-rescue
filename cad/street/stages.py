"""Amfiteatru cu sectoare radiale și podiumul circular de la estul grădinii."""

from math import asin, cos, sin, tau

from .geometry import BONE, GLASS, STEEL, WOOD, Frame, group

COAL = "#1e2337"
GOLD = "#eaa863"


def _arc(radius, start, end, steps):
    angles = [start + (end - start) * i / steps for i in range(steps + 1)]
    return [(radius * sin(a), radius * cos(a)) for a in angles]


def _seating(f):
    def sector(r, mid):
        half = .3 - asin(.655 / r)
        return _arc(r, mid - half, mid + half, 6)

    def edge(r, mid):
        half = asin(.655 / r)
        return _arc(r, mid - half, mid + half, 1)

    for i in range(8):
        r = 8 + 1.65 * i
        outer = min(r + 1.65, 20.8)
        height = .36 * (i + 1)
        # O platformă continuă pe rând, decupată sub cele trei trepte joase.
        # Pe jumătatea din spate așezăm doar finisajul treptei înalte.
        inner, back = [], []
        for j, mid in enumerate((-.9, -.3, .3, .9)):
            if j:
                inner.extend(edge(r + .825, mid - .3))
            inner.extend(sector(r, mid))
            back.extend(sector(outer, mid))
            seat = sector(r + .76, mid) + sector(min(r + 1.38, outer), mid)[::-1]
            f.slab(seat, height - .012, .442, WOOD)
        f.slab(inner + back[::-1], 0, height - .012, "#847e76")
        for mid in (-.6, 0, .6):
            joint = edge(r + .825, mid)
            f.slab(edge(r, mid) + joint[::-1], 0, height - .18, "#ffc521")
            f.slab(joint + edge(outer, mid)[::-1], height - .012, .012, "#ffc521")
    f.slab(_arc(20.81, -1.2, 1.2, 48) + _arc(21.16, 1.2, -1.2, 48), 0, 3.64, BONE)


def amphitheatre(scene):
    g = group(scene, "fool-gradene", "The Fool · gradene și scări", "street/stages.js · F2")
    _seating(Frame(g, 155, 41, 180))

    g = group(scene, "fool-scena", "The Fool · podium, ecran și bar",
              "street/stages.js · MASURATORI F3, F4, F", "photo")
    f = Frame(g, 155, 41, 180)
    f.box(0, -.96, 0, 15, 8.24, .98, COAL)
    f.box(0, -.96, .98, 15.2, 8.39, .12, WOOD)
    f.box(0, -4.76, 1.1, 15, .4, 6.775, "#222433")

    # Pasul reproduce raportul ecranului față de câmpul celor 110 coloane.
    pitch = 15 / 110
    for part in range(-1, 2):
        f.box(6 * part, -4.55, 1.1, 3 if part else 9, .02,
              (34 - .5 * abs(part)) * pitch, "#e7e5df")
    f.box(0, -4.525, 1.1, 46.2 * pitch, .03, 29.4 * pitch, COAL)
    f.box(0, -4.485, 5.825, 4.7, .15, .87, "#f19abc")
    f.box(0, -4.987, 4.55, 14.88, .054, 3.13, "#e74194")
    f.box(0, -5.035, 2.81, 14.84, .15, 1.62, "#ffbb68")
    for s in (-1, 1):
        for u in (1.73, 2.77, 3.88):
            f.box(s * u, -5.025, 1.1, .81, .13, 1.31 if u == 1.73 else 1.04, GLASS)
        f.box(s * 5.69, -2.62, 1.1, 1.35, 1.2, .86, COAL)
        for i in range(4):
            f.box(s * 5.69, -2.62, 1.96 + .38 * i, .98, .74, .38, "#181720", s * 11.46)
            f.box(s * (9.84 - i * .6), .23, 0, .6, 2.3, .224 * (i + 1), WOOD)
        for v in (-4.26, 2.45):
            f.box(s * 8.21, v, 0, .14, .14, 8.29, BONE)
        f.beam((s * 8.21, 2.45, 6.45), (s * 8.21, 6.18, 8.36), .056, BONE)
        f.box(s * 4.1, 6.18, 7.305, .51, .77, .985, COAL)
    for v in (-4.26, 6.18):
        f.box(0, v, 8.29, 16.56, .14, .14, BONE)
    for i in range(4):
        u = (i - 1.5) * 4.1
        left = [(u - 2 + .41 * sin(tau * j / 12), -4.19 + 10.3 * j / 6) for j in range(7)]
        f.slab(left + [(2 * u - x, v) for x, v in left[::-1]], 8.31, .06, "#eab976")
    f.column(0, 1.26, 1.1, .32, .052, COAL)
    f.column(0, 1.26, 1.152, .031, 1.49, GOLD)
    f.beam((0, 1.26, 2.63), (0, .94, 2.72), .09, COAL)
    f.column(-1.88, .6, 1.1, .14, .68, WOOD)
    f.column(-1.88, .6, 1.78, .36, .115, "#812d52")


def square(scene):
    g = group(scene, "piateta", "Piațeta Nibiru · podium și pavilion", "street/stages.js · square")
    f = Frame(g, 133, 6, -90)
    for h, radius, thickness, color in [(0, 5.81, .26, COAL), (.26, 5.23, .29, GOLD),
                                       (.55, 4.81, .27, WOOD)]:
        f.column(0, 0, h, radius, thickness, color)
    for a in (0, tau / 2):
        f.slab(_arc(7.8, a, a + tau / 2, 24) + _arc(8.65, a + tau / 2, a, 24),
               0, .021, "#3e8385")
    f.box(0, -1.9, .82, 5.74, .31, 2.92, COAL)
    f.box(0, -1.6975, 1.905, 4.04, .095, .89, BONE)
    for side in (-1, 1):
        f.box(side * 3.48, -.18, .82, .92, .75, 1.4, COAL)

    # Coroana are trei maxime și trei minime, susținute pe șase stâlpi.
    def rim(i):
        a = i * tau / 6
        return 6.06 * sin(a), 6.06 * cos(a), 5.9 + .74 * cos(3 * a)

    for i in range(6):
        x, z, h = rim(i)
        f.column(x * 5.98 / 6.06, z * 5.98 / 6.06, 0, .104, h - .05, STEEL)
        f.beam(rim(i), rim(i + 1), .05, "#8af6ff")
        f.beam(rim(i), (0, 0, 7.2), .04, GOLD)
        sail = [(0, 0)] + _arc(6.06, i * tau / 6, (i + 1) * tau / 6, 3)
        f.fabric([[(0, 0, 7.2), rim(i), rim(i + 1)]], sail, 6.64, .06,
                 "#278c96" if i % 2 else BONE)
