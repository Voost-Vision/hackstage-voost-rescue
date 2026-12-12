"""Contextul Costinești în grila studioului. Toate cotele sunt în metri."""

from math import atan2, cos, degrees, hypot, radians, sin, sqrt


WEST, EAST = -520, 1500
BOTTOM, WATER = -9, -7
NORTH, SOUTH = -500, 4700
CHANNEL = (2040, 2060)

# Secțiuni (Z, X apă, X marginea platoului). La nord banda are 65 m.
# Eșantioane din sections.js, inclusiv la rădăcinile digurilor.
NORTH_SHORE = (
    (-500, 714.66), (-461, 694.60), (-422, 679.97), (-400, 664.80), (-376, 637.02),
    (-340, 605.98), (-302, 599.42), (-262, 580.73), (-240, 577.05), (-200, 570.66),
    (-177, 563.18), (-140, 545.50), (-102, 541.45), (-80, 534.60), (-24, 523.01),
    (0, 525), (23, 521.99), (85, 495.76), (110, 489.49), (141, 492.39),
    (190, 480.22), (200, 479.34), (223, 474.11), (253, 470.91), (266, 466.72),
    (293, 445.14), (311, 434.69), (373, 401.36), (400, 379.20), (420, 359.09),
    (470, 324.30), (498, 319.31), (531, 306.58), (545, 303.99), (577, 298.77),
    (611, 284.80), (638, 270.91), (661, 262.34), (700, 258.78), (740, 242.14),
    (777, 240.86), (817, 249.78), (840, 246.87), (860, 242.15), (888, 240.03),
    (937, 243.30), (972, 233.41), (990, 231.83), (1000, 232.82), (1054, 238.35),
    (1092, 230.25), (1110, 230.85), (1136, 239.80), (1169, 247.24), (1211, 247.27),
    (1224, 249.93), (1258, 262.61), (1300, 267.72), (1334, 266.87), (1374, 279.70),
    (1400, 280.52), (1440, 282.46),
)
SECTIONS = tuple((z, x, x - 65) for z, x in NORTH_SHORE) + (
    (1490, 290, 225), (1600, 295, 226), (1700, 333, 237), (1800, 391, 259),
    (1850, 430, 276), (1874, 433.77, 283.54), (1920, 441, 298), (1980, 455, 311),
    (2010, 461, 314.5), (2040, 467, 318), (2060, 480, 321), (2092, 502.4, 333.8),
    (2100, 508, 337), (2180, 549, 379), (2300, 587, 452), (2400, 628, 517),
    (2500, 671, 596), (2563, 694.94, 622.46), (2600, 709, 638), (2670, 741, 675),
    (2720, 726, 661), (2800, 663, 598), (2900, 614, 549), (3000, 595, 530),
    (3100, 587, 522), (3230, 604, 539), (3360, 618, 553), (3480, 610, 545),
    (3600, 653, 588), (3700, 699, 634), (3800, 817, 752), (3900, 884, 819),
    (4200, 1100, 1035), (4400, 1230, 1165), (4500, 1225, 1160),
    (4600, 1225, 1160), (4700, 1232.5, 1167.5),
)
# Z, mal vestic, mal estic. Apa rămâne liberă sub pod.
LAGOON = (
    (1900, 201, 202), (1920, 158, 238), (1950, 129, 254), (1980, 112, 262),
    (2010, 101, 271), (2040, 95, 275), (2060, 85, 275), (2090, 77, 255),
    (2120, 54, 233), (2160, 37, 220), (2200, 23, 205), (2240, 10, 178),
    (2270, 4, 143), (2310, -4, 116), (2350, -3, 104), (2390, 20, 85), (2400, 56, 57),
)


def _corners(points):
    """Elimină vârfurile intermediare de pe aceeași dreaptă înainte de extrudare."""
    result = []
    for i, (x, z) in enumerate(points):
        ax, az = points[i - 1]
        bx, bz = points[(i + 1) % len(points)]
        if abs((x - ax) * (bz - z) - (z - az) * (bx - x)) > 1e-8:
            result.append((x, z))
    return result


def _strip(g, rows, base, top, color):
    """Închide două linii ordonate după Z într-o singură amprentă simplă."""
    rows = list(rows)
    east = [(right, z) for z, left, right in rows]
    west = [(left, z) for z, left, right in reversed(rows)]
    g.prism(_corners(east + west), base, top - base, color)


def _ground(s):
    shore = {z: x for z, x, lip in SECTIONS}
    a, b = CHANNEL
    # Intrarea dinspre mare permite decuparea lacului fără găuri într-o prismă.
    g = s.group("coast-platou", "Platoul incintei și uscatul", "both", "estimate",
                "CONTRACT.md · sections.js, land.js")
    outline = [(WEST, NORTH)]
    outline.extend((lip, z) for z, x, lip in SECTIONS if z <= a)
    outline.extend((e + 12, z) for z, w, e in reversed(LAGOON) if z <= a)
    outline.extend((w - 12, z) for z, w, e in LAGOON)
    outline.extend((e + 12, z) for z, w, e in reversed(LAGOON) if z >= b)
    outline.extend((lip, z) for z, x, lip in SECTIONS if z >= b)
    outline.append((WEST, SOUTH))
    g.prism(_corners(outline), BOTTOM, -BOTTOM, "#a8b77c")

    g = s.group("coast-mare", "Marea Neagră și apa de lângă țărm", "both", "estimate",
                "NOTES.md · transecte WorldCover și Sentinel-2B")
    shallows = 115
    _strip(g, ((z, x, x + shallows) for z, x in shore.items()), BOTTOM, WATER, "#4b999b")
    deep = [(EAST, NORTH), (EAST, SOUTH)] + [(x + shallows, z) for z, x in reversed(shore.items())]
    g.prism(_corners(deep), BOTTOM, WATER - BOTTOM, "#356f91")

    g = s.group("coast-lac", "Lacul Costinești, malurile și canalul", "both", "estimate",
                "sections.js · waterline.js, lac și canal")
    _strip(g, LAGOON, BOTTOM, WATER, "#327f83")
    _strip(g, ((z, 275, shore[z]) for z in CHANNEL), BOTTOM, WATER, "#408d8b")
    for near, far, top, color in [(0, 3, -5.9, "#c8b58c"), (3, 12, -0.6, "#829358")]:
        _strip(g, ((z, w - far, w - near) for z, w, e in LAGOON), BOTTOM, top, color)
        for start, end in [(1900, a), (b, 2400)]:
            _strip(g, ((z, e + near, e + far) for z, w, e in LAGOON if start <= z <= end),
                   BOTTOM, top, color)


def _beach(s):
    g = s.group("coast-plaja", "Faleza și plaja în trepte", "both", "estimate",
                "land.js · profilul falezei și plaja centrală")
    # Poziții relative între platou și apă. În centru prima treaptă este
    # mai lată decât soclul Obeliscului. La golf creasta se înalță separat.
    cliff = (0, .52, .55, .58, .62, .68, .86, .96, 1)
    sand = (0, .34, .45, .56, .67, .78, .89, .96, 1)
    heights = (0, -1.2, -2.5, -3.7, -5, -5.95, -6.55, -6.9)
    colors = ("#b8b36d", "#cf9c64", "#b98157", "#c99162",
              "#d7ac76", "#f0d7a4", "#e7c68c", "#c9ab7f")
    central = ("#f3d9a9", "#f1d6a4", "#efd29d", "#edce96", "#ebcb93")
    profiles = []
    for z, water, lip in SECTIONS:
        beach = max(0, min(1, (z - 1490) / 310, (2600 - z) / 300))
        bay = max(0, min(1, (z - 2720) / 280, (3900 - z) / 300))
        edges = [lip + (water - lip) * (u + beach * (v - u)) + (8 * bay if 1 <= i <= 5 else 0)
                 for i, (u, v) in enumerate(zip(cliff, sand))]
        profiles.append((z, edges))
    for start, end in [(NORTH, 1700), (1700, CHANNEL[0]), (CHANNEL[1], 2400), (2400, SOUTH)]:
        palette = central + colors[5:] if 1700 <= start < 2400 else colors
        for i, top in enumerate(heights):
            rows = ((z, p[i], p[i + 1]) for z, p in profiles if start <= z <= end)
            _strip(g, rows, BOTTOM, top, palette[i])

    # Creasta din dreptul golfului, retrasă de la muchia verticală.
    for i, color in enumerate(("#a5aa68", "#b8ab68", "#c1a268", "#cbb578")):
        rows = ((z, p[0] + 4 + 5 * i, p[1] - .5 * i)
                for z, p in profiles if 2800 + 100 * i <= z <= 3900 - 100 * i)
        _strip(g, rows, 1.45 * i, 1.45 * (i + 1), color)


def _piers(s):
    g = s.group("coast-diguri", "Șase diguri și brațul transversal", "both", "estimate",
                "MASURATORI.md · Sentinel-2B TCI, 10.07.2026 · waterline.js")
    shore = {z: x for z, x, lip in SECTIONS}
    ends = [(190, 765, 433), (577, 342, 606), (1211, 576, 1164),
            (1874, 675, 1800), (2092, 812, 1958), (2563, 973, 2468)]
    axes = [(shore[z] - 10, z, x2, z2, 0) for z, x2, z2 in ends]
    axes.append((613, 1819, 635, 1956, .12))
    for x, z, x2, z2, drop in axes:
        length = hypot(x2 - x, z2 - z)
        yaw = degrees(atan2(z2 - z, x2 - x))
        for width, h, top, color in [(18, 0, .25, "#777873"), (11, .25, .87, "#a59e90"),
                                      (4.2, .87, 1.32, "#e1d3b9")]:
            g.box((x + x2) / 2, (z + z2) / 2, WATER + h - drop,
                  length, width, top - h, color, yaw)


def _transport(s):
    g = s.group("coast-drumuri", "Șoselele exterioare și străzile stațiunii", "both",
                "estimate", "roads.js · trasee convenționale")
    boulevard = ((-500, 330.61), (-190, 322), (-134, 278), (213, 278), (321, 295),
                 (429, 245), (537, 182), (675, 150), (813, 132), (951, 118),
                 (1089, 126), (1227, 147), (1365, 159), (1510, 179), (1650, 186),
                 (1780, 207), (1860, 235), (1900, 280))
    _strip(g, ((z, x - 6, x + 6) for z, x in boulevard), 0, .095, "#595e67")
    g.box(-316, 505, 0, 11, 2010, .069, "#595e67")
    g.box(-268, -89.5, 0, 8.5, 605, .046, "#70727a")
    g.box(18, -392, 0, 580, 10, .061, "#666b73")
    blocks = [(z, x) for z, x in boulevard if 213 <= z <= 1510]
    for z, x in blocks:
        right = x - 4.7
        g.box((right - 271) / 2, z, 0, right + 271, 10 if z == 213 else 8, .061, "#666b73")
    for x in (-268, -162, -56, 50, 156):
        end = max(z for z, edge in blocks if edge > x + 23)
        g.box(x, (213 + end) / 2, 0, 7, end - 213, .042, "#777b80")

    g = s.group("coast-sine", "Calea ferată și cele două peroane", "both", "estimate",
                "roads.js · districts.js, profile și peroane")
    track = ((-500, -285), (1400, -285), (1580, -270), (1790, -220), (2020, -154),
             (2140, -142), (2260, -177), (2430, -217), (2750, -217), (3150, -180), (3720, -60))
    _strip(g, ((z, x - 2.55, x + 2.55) for z, x in track), 0, .27, "#766c63")
    for dx in (-.7525, .7525):
        _strip(g, ((z, x + dx - .042, x + dx + .042) for z, x in track), .27, .465, "#d6d4c9")
    g.box(-293, 723, 0, 8, 105, .53, "#bfb5ac")
    g.box(-126, 2117, 0, 9, 116, .55, "#ccbfaf")

    g = s.group("coast-promenada", "Promenada litorală și podul peste canal", "both",
                "estimate", "promenade.js · profil la marginea platoului")
    for start, end in [(420, CHANNEL[0]), (CHANNEL[1], 2800)]:
        rows = ((z, lip - 15, lip - 2) for z, x, lip in SECTIONS if start <= z <= end)
        _strip(g, rows, 0, .094, "#d0ac83")
    rim = {z: lip for z, x, lip in SECTIONS}
    # Pe ambele maluri, treptele se sprijină pe promenadă și ajung la
    # cota tăblierului. Sub tăblier rămâne liberă toată lățimea canalului.
    for bank, end in zip(CHANNEL, (2010, 2092)):
        steps = [(bank + (end - bank) * i / 4, rim[bank] + (rim[end] - rim[bank]) * i / 4)
                 for i in range(5)]
        for i in range(4):
            rows = ((z, x - 15, x - 2) for z, x in sorted(steps[i:i + 2]))
            _strip(g, rows, .094, .094 + .83 * (4 - i) / 4, "#be9574")
    _strip(g, ((z, rim[z] - 15, rim[z] - 2) for z in CHANNEL), .094, .924, "#ad8367")
    for dx in (-15, -2):
        rows = ((z, rim[z] + dx - .2, rim[z] + dx + .2) for z in CHANNEL)
        _strip(g, rows, .924, 2.064, "#efd4a3")


def _frame(x, z, angle):
    """Coordonate locale orizontale, cu prima axă rotită din +X spre +Z."""
    c, t = cos(radians(angle)), sin(radians(angle))

    def point(u, v=0):
        return x + c * u - t * v, z + t * u + c * v

    return point


def _obelisk(s):
    g = s.group("coast-obelisc", "Obeliscul din Costinești", "both", "photo",
                "MASURATORI.md · IMG_5234, Constanța.guide · promenade.js")
    yaw = degrees(-1.08)
    point = _frame(343, 2010, yaw)
    g.box(343, 2010, 0, 15, 12, .21, "#b69d81", yaw)
    g.box(343, 2010, .21, 12, 9, .07, "#e7d8bb", yaw)

    # Secțiuni orizontale dreptunghiulare, simetrice față de mijlocul soclului.
    def pair(low, high, inner, outer, depth):
        for sign in (-1, 1):
            center = point(sign * (inner + outer) / 2)
            g.box(*center, low, outer - inner, depth, high - low, "#fff8e6", yaw)

    n = 50
    for i in range(n):
        low, high = (.28 + 18.22 * k / n for k in (i, i + 1))
        inner = .02 + 1.77 * ((2 * i + 1) / n - 1) ** 2
        width = .72 * min(1, (18.5 - low) / .67)
        pair(low, high, inner, inner + width, 1.70)

    # Semilunile se termină deasupra soclului. Muchia exterioară se închide
    # pe cea interioară la ultimul nivel al fiecărei jumătăți de arc.
    for x, reach, rise, width, depth, count in (
        (.72, 2.10, 3.83, .41, 2.20, 14), (1.1, 1.45, 1.74, .26, 4.70, 10)
    ):
        radius = reach / (1 - cos(1.32))
        for i in range(count + 1):
            angle = 1.32 * min(i + 1, count) / count
            y0 = (rise - width) * sin(1.32 * i / count)
            y1 = (rise - width) * sin(angle) if i < count else rise * sin(angle)
            inner = x + radius * (1 - sqrt(1 - (y0 / rise) ** 2))
            outer = x + radius - (radius - width) * cos(angle)
            pair(9.25 - y1, 9.25 - y0, inner, outer, depth)
            pair(9.25 + y0, 9.25 + y1, inner, outer, depth)


def _wreck(s):
    g = s.group("coast-epava", "Epava Evangelia", "both", "photo",
                "MASURATORI.md · ZIUA de Constanța, iunie și octombrie 2026 · TCI 10.07")
    # u dinspre prova spre pupa, v pozitiv pe bordul păstrat la pupa.
    yaw = 26
    point = _frame(718, 163, yaw)
    rust, deck, dark = "#835940", "#e7ded1", "#47332b"
    half = 17.47 / 2

    def plate(path, height, finish=deck):
        footprint = [point(u, v) for u, v in path]
        g.prism(footprint, WATER, height - .2, rust)
        g.prism(footprint, WATER + height - .2, .2, finish)

    def hold(a, b, start, end, gap, height):
        # Două borduri și fundul magaziei, cu gol real de 4 m în punte.
        plate([(a, -start), (b, -end), (b, -gap), (a, -gap)], height)
        plate([(a, gap), (b, gap), (b, end), (a, start)], height)
        plate([(a, -gap), (b, -gap), (b, gap), (a, gap)], height - 4, "#30292a")
        for side in (-1, 1):
            g.box(*point((a + b) / 2, side * (gap + .15)), WATER + height,
                  b - a, .3, .56, rust, yaw)

    plate([(-65.75, -.22), (-62, -3.8), (-56, -6.53), (-56, 6.53),
           (-62, 3.8), (-65.75, .22)], 12.7)
    plate([(-56, -6.53), (-51, -7.88), (-51, 7.88), (-56, 6.53)], 11.6)
    hold(-51, -43, 7.88, 8.52, 3.51, 11.3)
    plate([(-43, -8.52), (-33, -half), (-33, half), (-43, 8.52)], 11.2)
    hold(-33, -22, half, half, 3.48, 10.9)
    plate([(-22, -half), (-17, -half), (-11, half), (-22, half)], 9.8)
    # Tăieturile oblice lasă 13 m de apă pe axă, între u = -14 și -1.
    plate([(1, -half), (20, -half), (20, half), (-3, half)], 9.3)
    hold(20, 31, half, half, 3.8, 8.6)
    plate([(31, -half), (41, -8.65), (41, 8.65), (31, half)], 7.9)
    plate([(41, -8.65), (43.65, -8.3), (46.35, 8.3), (41, 8.65)], 6.95)
    outer, inner = (46.35, 8.3), (45 + 1.35 * 3.2 / 8.3, 3.2)
    for u, edge, strip, height in [(50, 8, 5.6, 6.22), (54, 7.5, 2.4, 4.2),
                                   (58, 6.6, 2.1, 3.58), (62, 4.7, 2.3, 2.1),
                                   (65.75, 1.2, .7, .92)]:
        next_inner, next_outer = (u, edge - strip), (u, edge)
        plate([inner, next_inner, next_outer, outer], height)
        inner, outer = next_inner, next_outer

    for u, floor, top in [(-38, 11.2, 23.1), (37, 7.9, 21.1)]:
        g.box(*point(u), WATER + floor, 3.8, 4.4, 2.42, rust, yaw)
        g.cylinder(*point(u), WATER + floor + 2.42, .51, top - floor - 2.42, dark)
        g.box(*point(u), WATER + top, 1.3, 4.21, .17, dark, yaw)
        for side in (-1, 1):
            g.beam((*point(u), WATER + top - 1.5), (*point(u, side * 1.93), WATER + top), .14, rust)
    for u, level, length, width, height, color in [
        (9.6, 9.3, 15, 12.8, 1.85, dark), (9.6, 11.15, 15.6, 14.4, .28, deck),
        (10.6, 11.43, 11, 9.4, 2.37, rust), (10.6, 13.8, 11.8, 10.2, .25, deck),
    ]:
        g.box(*point(u), WATER + level, length, width, height, color, yaw)
    g.cylinder(*point(8), WATER + 14.05, 2.29, 7.53, "#604234")


def _town(s):
    g = s.group("coast-volume", "Siluete convenționale în Costinești și Schitu", "both",
                "estimate", "town.js · districts.js · NOTES.md, repere punctuale")
    for x, z, w, d, h in (
        (349, -135, 18, 14, 6), (313, -63, 16, 17, 9), (385, -27, 21, 14, 6),
        (313, 9, 17, 16, 6), (349, 45, 21, 18, 9), (385, 81, 19, 13, 6),
        (349, 117, 18, 15, 6), (313, 153, 20, 17, 9), (349, 189, 16, 18, 6),
        (-215, 254, 21, 18, 6), (-109, 270, 18, 17, 9), (102, 280, 18, 21, 6),
        (249, 253, 21, 19, 19), (214, 377, 19, 18, 16), (98, 589, 17, 20, 13),
        (-304, 723, 12, 39, 4.8), (-113, 2117, 14, 40, 5),
    ):
        g.box(x, z, 0, w, d, h, "#f2dbbf")
        g.box(x, z, h, w + .8, d + .8, .45, "#b86f54" if h < 10 else "#eee6dd")
    for i in range(3):
        g.box(533 + 9 * i, 2531 + 27 * i, 0, 20, 27, (6 + i) * 3.2, "#f4e3cb")
    g.box(1099, 4498, 0, 82, 88, .18, "#c8bf9c")
    g.box(1099, 4498, .18, 28, 13, 8, "#ffefd2")
    for x, height in [(1093, 17), (1106, 20)]:
        g.box(x, 4498, 8.18, 7, 7, height - 8.18, "#ffead0")
        g.cylinder(x, 4498, height, 3.8, 5, "#456974")


def build(s):
    """Adaugă contextul fix comun celor două ediții la scena CAD."""
    _ground(s)
    _beach(s)
    _piers(s)
    _transport(s)
    _obelisk(s)
    _wreck(s)
    _town(s)
