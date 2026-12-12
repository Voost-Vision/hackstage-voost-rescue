"""Berăria de nord-vest. Scena privește către −Z în grila ansamblului."""

from math import hypot

from .profiles import gable, ribs


X, Z = -227.5, -142.5
FLOOR = .029
STEEL = "#69757a"
OAK = "#aa856d"
CEDAR = "#916047"
DARK = "#161b22"
WARM = "#ffb95e"


def _stage(g):
    front, depth = Z + 21.1, 7.35
    screen = front + 4.55
    g.box(X, front + 3.54, FLOOR, 10.36, 7.58, .80 - FLOOR, "#171b23")
    g.box(X, front + 3.54, .80, 10.5, 7.64, .08, "#3e444d")
    gable(g, X, front + depth / 2, 9.6, depth, 7.2, 8.36, "#8c929e", 9)
    g.box(X, front + .06, 6.62, 9.6, .12, .58, "#152846")
    g.box(X, screen + .25, 1.23, 6.66, .38, 4.5, DARK)
    g.box(X, screen + .03, 1.32, 6.54, .06, 4.35, "#54cade")
    for sign in (-1, 1):
        x = X + sign * 4.8
        g.box(x, front + depth / 2, .88, .16, depth, 6.32, "#242c38")
        for z in (front + .12, front + depth - .12):
            g.box(X + sign * 5.03, z, .88, .24, .24, 6.48, STEEL)
        g.box(X + sign * 3.24, screen + .3, .88, .14, .14, .35, STEEL)

        # Turn lateral, două benzi LED și un șir de boxe suspendat.
        near, far = X + sign * 5.93, X + sign * 8.46
        z = front + .23
        for u in (near, far):
            g.box(u, z, FLOOR, .093, .093, 9.2 - FLOOR, STEEL)
        g.beam((near, z, 9.2), (far, z, 9.2), .06, STEEL)
        g.beam((near, z, FLOOR + .05), (far, z, 4.6), .046, STEEL)
        g.beam((far, z, 4.6), (near, z, 9.2), .046, STEEL)
        for offset, base, height in ((6.17, .71, 6), (8.21, 1.32, 4.8)):
            g.box(X + sign * offset, front + .10, base, .58, .20, height, "#127cba")
        audio = X + sign * 7.31
        g.beam((audio, z, 9.2), (audio, front + .78, 6), .04, DARK)
        for i in range(7):
            g.box(audio, front + .78 - .022 * max(0, i - 3)**2,
                  5.635 - i * .4, .74, .39, .68, "#0d151a")


def _terrace(g):
    g.box(X, Z, 0, 45, 68, FLOOR, "#82858b")
    for sign in (-1, 1):
        # Aripile scenei, tejghelele și volumele înalte de pe laturile curții.
        g.box(X + sign * 15.1, Z + 28.61, FLOOR, 13.2, 2.77, 6.6 - FLOOR, "#4d423a")
        g.box(X + sign * 15.1, Z + 26.97, FLOOR, 13.2, .42, 3.2, "#1d2123")
        g.box(X + sign * 19.86, Z + 5.7, FLOOR, 4.36, 17.2, 3.19 - FLOOR, "#242126")
        g.box(X + sign * 19.86, Z + 5.7, 3.19, 4.6, 17.2, 3.5, "#38323a")
        g.box(X + sign * 17.27, Z + 5.7, FLOOR, .8, 16.8, 1.105 - FLOOR, CEDAR)
        g.box(X + sign * 17.27, Z + 5.7, 1.105, 1.08, 17, .15, OAK)
        g.box(X + sign * 17.55, Z + 5.7, 3.19, .08, 16.96, .12, WARM)


def _tables(g):
    # Băncile și traversa formează o singură piesă în H. Blatul lung pe
    # axa Z se sprijină pe piciorul de la mijlocul traversei.
    base = ribs(1, 1.58, .33, .24, 2.45)
    for sign in (-1, 1):
        for offset in (1.85, 5.8, 9.7, 13.65):
            x = X + sign * offset
            for row in range(5):
                z = Z + 3 - row * 4.3
                g.prism([(x + v, z - u) for u, v in base], FLOOR, .5185 - FLOOR, CEDAR)
                g.box(x, z, .5185, .26, .24, .245, DARK)
                g.box(x, z, .7635, .81, 2.46, .083, OAK)


def _trees(g):
    for sign in (-1, 1):
        for offset, dz, scale in ((10.25, 25.5, .96), (14.4, 25.5, 1), (16.65, 25.5, .90),
                                  (20.7, 25.5, .94), (16.18, -5, .87), (15.2, -16, .80)):
            x, z = X + sign * offset, Z + dz
            g.box(x, z, FLOOR, .97, .97, .68 - FLOOR, "#3e4144")
            g.cylinder(x, z, .68, .11, 2.36 * scale - .68, "#786046")
            if hasattr(g, "sphere"):
                g.sphere(x, z, 4.27 * scale - 1.15, 1.15, "#58722c")
            else:
                g.cylinder(x, z, 2.36 * scale, 1.15, 1.91 * scale, "#58722c")


def _garlands(g):
    def support(x, z):
        g.cylinder(x, z, FLOOR, .074, 6.32 - FLOOR, "#948679")
        return x, z, 6.3

    def strand(p, q, sag=.013):
        drop = sag * hypot(q[0] - p[0], q[1] - p[1])
        x, z, h = ((a + b) / 2 for a, b in zip(p, q))
        mid = x, z, h - drop
        g.beam(p, mid, .029, WARM)
        g.beam(mid, q, .029, WARM)

    end = support(X, Z - 22.4)
    cross = {}
    for sign in (-1, 1):
        near = support(X + sign * 13.9, Z + 8.7)
        mid = support(X + sign * 11.16, Z - 3.56)
        far = support(X + sign * 16.5, Z - 21.5)
        cross[sign] = near, mid
        strand((X + sign * 8.46, Z + 21.33, 9.2), near)
        strand(near, mid)
        strand(mid, far)
        strand(far, end)
    strand(cross[-1][1], cross[1][1])
    strand(cross[-1][0], cross[1][1])
    strand(cross[1][0], cross[-1][1], .022)


def brewery(s):
    def piece(key, name, reference, confidence="photo"):
        return s.group(f"edge-berarie-{key}", f"Berăria · {name}", "both", confidence,
                       f"edge/COMPARATIE.md · {reference}")

    _terrace(piece("curte", "curte, aripi și tejghele", "01 și 07"))
    _stage(piece("scena", "scenă, portic, ecran și benzi LED", "07 și 09"))
    _tables(piece("mese", "mese și bănci", "01, pas estimat", "estimate"))
    _trees(piece("arbori", "arbori în vase", "07, poziții estimate", "estimate"))
    _garlands(piece("ghirlande", "ghirlande suspendate", "clip la 16,85 s"))
