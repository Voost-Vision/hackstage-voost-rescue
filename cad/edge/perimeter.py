"""Împrejmuirea și magazinul. Distanțele pe laturi cresc spre +X sau +Z."""

from math import asin, cos, pi, sin, sqrt

from .profiles import gable, ribs


IRON = "#243b41"
CYAN = "#65e7f2"
ARCH_X = -226
NORTH = -198
HALF_GAP = 7.7
SHOP_GAP = (-169, -98)


def _arch(g):
    # Centrul arcelor este deasupra soclurilor. Tronsoanele sunt solide
    # numai deasupra cotei de pornire, inclusiv la trecerea pe sub cheie.
    spring, inner, outer = 1.25, 5.83, 9.1
    for sign in (-1, 1):
        g.box(ARCH_X + sign * 7.45, NORTH, 0, 3.33, 2.74, spring, "#252031")

    # Întâi două aripi disjuncte. Eșantionarea unghiulară îndesește
    # secțiunile lângă vârf, unde raza orizontală se schimbă repede.
    steps = 8
    for i in range(steps):
        a = i * pi / (2 * steps)
        low, high = inner * sin(a), inner * sin((i + 1) * pi / (2 * steps))
        left, right = inner * cos(a), sqrt(outer**2 - low**2)
        for sign in (-1, 1):
            g.box(ARCH_X + sign * (left + right) / 2, NORTH, spring + low,
                  right - left, 2.44, high - low, "#302743")

    transition = asin(inner / outer)
    step = (pi / 2 - transition) / 6
    for i in range(6):
        a = transition + i * step
        g.box(ARCH_X, NORTH, spring + outer * sin(a), 2 * outer * cos(a),
              2.44, outer * (sin(a + step) - sin(a)), "#302743")

    for radius, color in ((6.19, "#e24197"), (8.85, "#48baf9")):
        points = [(ARCH_X + radius * cos(i * pi / 16), NORTH - 1.26,
                   spring + radius * sin(i * pi / 16)) for i in range(17)]
        for p, q in zip(points, points[1:]):
            g.beam(p, q, .07, color)


def _portal(g, x, z, vertical):
    # Versorul u urmează gardul, v este normal pe portal.
    def at(u, v, h):
        return (x - v, z + u, h) if vertical else (x + u, z + v, h)

    yaw = 90 if vertical else 0
    for side in (-1, 1):
        g.box(*at(side * 7.02, 0, 0), 1.36, 2.22, 4.8, IRON, yaw)
        g.box(*at(side * 7.19, 0, 0), .21, 2.38, 5.6, "#b4784e", yaw)
        shoulder = at(side * 5.3, 0, 6.45)
        g.beam(at(side * 6.8, 0, 4.35), shoulder, .46, IRON)
        g.beam(shoulder, at(side * 2, 0, 7.2), .46, IRON)
        g.hoop(at(side * .49, -.79 + side * .08, 7.25), 1.13, .07,
               (1, 0, 0) if vertical else (0, 1, 0), CYAN if side < 0 else "#ffb457")
    g.box(x, z, 6.74, 4, 1.6, .92, IRON, yaw)


def _fence(g, vertical, line, lo, hi):
    # Așezăm exact ultima nervură la capătul tronsonului, inclusiv în
    # vecinătatea golurilor. Pasul de 3,60 m este nominal în studio.
    count = max(1, round((hi - lo) / 3.6))
    pitch = (hi - lo - .14) / count
    span = 24
    for i in range(0, count, span):
        size = min(count - i, span)
        middle = lo + .07 + (i + size / 2) * pitch
        outline = ribs(size, pitch, .14, .065, .18)
        # La îmbinarea panourilor, fiecare primește jumătate de montant.
        left = -size * pitch / 2 - (.07 if i == 0 else 0)
        right = size * pitch / 2 + (.07 if i + size == count else 0)
        outline = [(x, min(max(z, left), right)) for x, z in outline]
        points = ([(line + x, middle + z) for x, z in outline] if vertical
                  else [(middle + z, line - x) for x, z in outline])
        g.prism(points, 0, 2.085, ("#1d2459", "#7d235c", "#b12e69")[i // span % 3])
    center = (line, (lo + hi) / 2) if vertical else ((lo + hi) / 2, line)
    g.box(*center, 2.085, hi - lo, .13, .155, IRON, 90 if vertical else 0)


def enclosure(s):
    # n/s folosesc direct X, e/v direct Z. Fără inversarea semnelor la
    # sud și vest, unde studioul măsoară local în sensul opus grilei.
    sides = (
        ("nord", NORTH, False, (ARCH_X, 43.5, 162)),
        ("est", 258, True, (-29,)),
        ("sud", 198, False, (-17, 124.5)),
        ("vest", -258, True, (-73,)),
    )
    for name, line, vertical, centers in sides:
        g = s.group(f"edge-gard-{name}", f"Gard de incintă · {name}", "both", "estimate",
                    "edge/perimeter.js · travei și goluri")
        limit = 198 if vertical else 258
        gaps = [SHOP_GAP] if name == "est" else []
        for index, center in enumerate(centers, 1):
            if center == ARCH_X:
                _arch(s.group("edge-arcada", "Arcada luminoasă din nord-vest", "both", "photo",
                              "OBSERVATII.md · Arcada de acces"))
                half = 7.45 + 3.33 / 2  # soclurile depășesc golul nominal
            else:
                gate = s.group(f"edge-portal-{name}-{index}", f"Portal · {name} {index}",
                               "both", "estimate", "edge/perimeter.js · portal")
                x, z = (line, center) if vertical else (center, line)
                _portal(gate, x, z, vertical)
                half = HALF_GAP
            gaps.append((center - half, center + half))
        start = -limit
        for left, right in gaps:
            _fence(g, vertical, line, start, left)
            start = right
        _fence(g, vertical, line, start, limit)


def market(s):
    g = s.group("edge-magazin", "Magazinul sezonier · hala și copertina", "both", "estimate",
                "SURSE.md · Magazin sezonier, spots.js · marketHall")
    x, z, width, depth = 261.5, -135, 16, 64
    front = z + depth / 2
    g.box(x, z, 0, width, depth, 6.6, "#d2cbbd")
    gable(g, x, z, 16.74, depth, 6.5, 9.34, "#f9eedc", 12)
    for side in (-1, 1):
        # O nervură la fiecare patru metri, legată în plan de fâșia laterală.
        posts = ribs(16, 4, .22, .04, .24)
        g.prism([(x + 7.97 * side + u, z + v) for u, v in posts], 0, 6.4, "#224155")
        g.box(x + side * 8.05, z, 4.965, .1, depth, 1.31, "#124367")
        g.box(x + side * 8.14, z, 5.62, .09, depth, .16, "#9fe5fc")
        g.box(x + side * 7.68, front + 3, 0, .23, .23, 4.34, IRON)
    g.box(x, front + .13, 4.58, 16.2, .24, 1.72, "#124367")
    g.box(x, front + .16, 0, 14.4, .22, 4.32, "#1d3948")
    glass = ribs(10, 1.26, 1.18, .02, .10)
    g.prism([(x + v, front + .31 - u) for u, v in glass], .125, 3.99, "#5e8089")
    g.box(x, front + 1.73, 4.34, 17.4, 3.46, .26, "#f0dda8")
