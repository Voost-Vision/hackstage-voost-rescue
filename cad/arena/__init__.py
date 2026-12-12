"""Arena și scena estică, în metri pe grila studioului. Vezi README.md."""

from dataclasses import dataclass
from math import atan2, cos, degrees, hypot, pi, radians, sin


_PAVING = 0.025
_SIDES = (-1, 1)
_STEEL, _FRAME, _BLACK = "#617587", "#263748", "#101d2a"
_CREAM, _COPPER, _TEAL = "#ebd6b3", "#ba8055", "#286168"
_ICE, _AMBER, _CORAL = "#8df8ff", "#ffbe56", "#ff674b"


@dataclass(frozen=True)
class _Stage:
    pivot: tuple[float, float, float]  # X, Z, orientarea axei transversale
    width: float
    depth: float
    deck: float


_ARENA = _Stage((54, 155, 180), 96, 29, 2.45)
_EAST = _Stage((221, -142, 45), 46, 16, 1.90)


class _Part:
    """u spre dreapta spectatorului, v spre public, h de la pavaj."""

    def __init__(self, group, pivot):
        self.g = group
        self.x, self.z, self.yaw = pivot
        angle = radians(self.yaw)
        self.c, self.s = round(cos(angle), 15), round(sin(angle), 15)

    def point(self, u, v, h):
        return (self.x + self.c * u - self.s * v,
                self.z + self.s * u + self.c * v, _PAVING + h)

    def box(self, u, v, h, width, depth, height, color, yaw=0):
        self.g.box(*self.point(u, v, h), width, depth, height, color, self.yaw + yaw)

    def beam(self, a, b, radius, color):
        self.g.beam(self.point(*a), self.point(*b), radius, color)

    def hoop(self, u, v, h, radius, tube, color):
        self.g.hoop(self.point(u, v, h), radius, tube, (-self.s, self.c, 0), color)

    def prism(self, vertices, h, height, color):
        self.g.prism([self.point(u, v, 0)[:2] for u, v in vertices],
                     _PAVING + h, height, color)


def _part(s, key, name, pivot, source, confidence="estimate", edition="both"):
    return _Part(s.group("arena-" + key, name, edition, confidence, source), pivot)


def _plaza(s, key, name, x, z, width, depth, color):
    g = s.group("arena-" + key, name, "both", "estimate", "CONTRACT.md · grila studioului")
    # Fâșii cu muchii comune, fără o a doua placă sub brâuri.
    for band, tone in ((4, "#dfd4bf"), (0.5, "#657979"), (7, color), (1, "#777874")):
        for side in _SIDES:
            g.box(x, z + side * (depth - band) / 2, 0, width, band, _PAVING, tone)
            g.box(x + side * (width - band) / 2, z, 0, band, depth - 2 * band, _PAVING, tone)
        width -= 2 * band
        depth -= 2 * band
    g.box(x, z, 0, width, depth, _PAVING, color)


def _platform(p, stage, back_width, back_depth, roof, accent):
    w, d, h = stage.width, stage.depth, stage.deck
    p.box(0, -d / 2, 0, w, d, h, _FRAME)
    p.box(0, 0.045, h - 0.18, w - 8, 0.09, 0.09, accent)
    rear = -d + back_depth / 2
    p.box(0, rear, h, back_width, back_depth, roof - h, "#35475a")
    p.box(0, rear, roof, back_width + 0.8, back_depth + 0.25, 0.32, _STEEL)
    for side in _SIDES:
        p.box(side * back_width / 4, -d - 0.09, 0, 5, 0.18, 5, _BLACK)
        u = side * (w / 2 - 2.1)
        for i in range(9):
            p.box(u, (i + 0.5) * 0.35, 0, 3.1, 0.35, h * (9 - i) / 9, _STEEL)
        rail = u - side * 1.5
        for v, top in ((0.15, h), (3, h / 9)):
            p.box(rail, v, top, 0.09, 0.09, 1, _STEEL)
        p.beam((rail, 0.15, h + 1), (rail, 3, h / 9 + 1), 0.06, _STEEL)
        for i in range(4):
            p.box(side * (i + 1) * (w - 10) / 9, 0.75, 0, 2.8, 1.2, 1.25, _BLACK)


def _crown(p):
    """Tambur din benzi orizontale, ecran circular exact și buză ovală."""
    h, rx, ry = 14.8, 13.7, 12.25
    front, back = -16.3, -19.2
    p.box(0, (front + back) / 2, _ARENA.deck, 6, front - back, h - ry - _ARENA.deck, _FRAME)
    n = 20
    for i in range(n):
        a = pi * (i / n - 0.5)
        b = a + pi / n
        width = 2 * rx * cos((a + b) / 2)
        p.box(0, (front + back) / 2, h + ry * sin(a), width, front - back,
              ry * (sin(b) - sin(a)), "#996b51")
    p.beam((0, front, h), (0, -16.2, h), 9.3, "#4468d6")
    p.hoop(0, -15.87, h, 9.78, 0.43, _CREAM)
    p.hoop(0, -16.05, h, 10.51, 0.25, _COPPER)

    def edge(angle):
        return ((rx - 0.65) * cos(angle), -15.65, h + (ry - 0.65) * sin(angle))

    for i in range(36):
        angle = pi * i / 18
        p.beam(edge(angle), edge(angle + pi / 18), 0.65, "#d4ad83")
        x, y = 11.14 * cos(angle), h + 11.14 * sin(angle)
        p.beam((x, front, y), (x, -15.12, y), 0.225, "#ffebaa")
    for i in range(-7, 8):
        a = i * 1.28 / 7
        p.box(rx * sin(a), -14.92, h + ry * cos(a) - 0.35, 0.72, 0.72, 0.7, _ICE)


def _wings(p):
    # Bază, înălțime, distanțe la cot și la capăt, retragerea feței.
    rows = ((2.60, 3.00, 15.6, 47.8, -0.50),
            (7.45, 2.70, 15.5, 41.1, -3.36),
            (11.2, 2.65, 15.4, 31.7, -4.75))
    for side in _SIDES:
        for index, (base, height, bend, end, v) in enumerate(rows):
            # Două volume cu muchie comună la cot, apoi caseta din spate.
            inner, setback = 13.8, 11.55
            slope = (bend - inner) / setback

            def path(offset):
                return [(side * (inner + offset), v - setback),
                        (side * (bend + offset * (1 - slope)), v - offset),
                        (side * end, v - offset)]

            for start, stop, color in ((0, 0.14, ("#265bcc", "#286ecd", "#2154ac")[index]),
                                       (0.14, 0.86, _FRAME)):
                a, b = path(start), path(stop)
                for j in (0, 1):
                    quad = [a[j], a[j + 1], b[j + 1], b[j]]
                    p.prism(quad if side < 0 else quad[::-1], base, height, color)
            count = 5 - index
            for i in range(count):
                u = side * (bend + 0.65 + (end - bend - 1.3) * i / (count - 1))
                p.box(u, v - 0.37, base + height, 0.64, 0.7, 0.48, _ICE if i % 2 else _AMBER)
                p.box(u, v - 0.98, _ARENA.deck, 0.24, 0.24, base + height - _ARENA.deck, _STEEL)


def _speakers(p, u, v, top, count, size):
    for i in range(count):
        offset = size * (i / count) ** 4
        p.box(u, v + offset, top - (i + 1) * size * 0.68,
              1.65 * size, 1.04 * size, 0.68 * size, _BLACK)


def _sound_towers(p):
    for side in _SIDES:
        for u in (18.5, 20):
            p.box(side * u, -2.35, _ARENA.deck, 0.22, 1.2, 18 - _ARENA.deck, _STEEL)
        for i in range(8):
            x1, x2 = (18.5, 20) if i % 2 else (20, 18.5)
            p.beam((side * x1, -1.86, 5.7 + 1.52 * i),
                   (side * x2, -1.86, 5.7 + 1.52 * (i + 1)), 0.1, _STEEL)
        p.beam((18.1 * side, -2.35, 17.9), (22.15 * side, -2.35, 19.5), 0.34, _STEEL)
        u = side * 20.85
        p.box(u, -1.48, 18.03, 1.1, 3, 0.5, _FRAME)
        p.box(u, -0.56, 16.5, 0.14, 0.14, 1.53, _STEEL)
        _speakers(p, u, -0.56, 16.5, 11, 1.05)


def _east_screens(p):
    def panel(u, v, base, width, height, color, depth=0.24):
        p.box(u, v - depth / 2, base, width, depth, height, color)

    panel(0, -7.08, 2.02, 12.2, 10.1, "#e95977", 0.17)
    for side in _SIDES:
        for i in range(3):
            panel(side * (6.84 + i * 1.25), -6.5 + i * 1.28, 2.02, 0.83, 10.1,
                  (_CORAL, _AMBER, _CORAL)[i])
        panel(side * 18.55, -4, 2.05, 8.35, 3.7, "#f99047")
        panel(side * 11, -1.45, 2, 1.58, 18.2, _CORAL)
        panel(side * 20.8, -6.4, 7.7, 1.35, 8.8, _AMBER)


def _east_portal(p):
    deck = _EAST.deck
    for side in _SIDES:
        for u, v, top in ((11, -1.45, 20.2), (20.8, -6.4, 16.5)):
            p.box(side * u, v - 1.345, deck, 1.96, 2.21, top - deck, _FRAME)
            p.box(side * u, v - 1.12, top, 2.33, 2.34, 0.44, _STEEL)
            foot = -7 if u == 11 else -12
            p.beam((side * u, v - 2.45, top - 1), (side * u, foot, deck + 0.16), 0.16, _STEEL)
        p.box(side * 12.97, -3.4, 13.15, 1.98, 1.06, 0.5, _FRAME)
        p.box(side * 13.5, -1.45, 13.15, 0.92, 2.84, 0.5, _FRAME)
        p.box(side * 13.5, -0.47, 11.66, 0.12, 0.12, 1.49, _STEEL)
        _speakers(p, side * 13.5, -0.47, 11.66, 10, 0.78)
        p.box(side * 18.55, -4.64, deck, 8.45, 0.8, 3.95, _FRAME)
        for i in range(3):
            p.box(side * (6.84 + i * 1.25), -6.99 + i * 1.28, deck, 0.91, 0.50, 10.28, _BLACK)
    p.box(0, -3.27, 11.25, 20.04, 1.10, 2.55, _FRAME)
    p.hoop(0, -2.58, 12.5, 1.28, 0.14, _AMBER)
    for i in range(-5, 6):
        p.box(i * 1.8, -3.27, 10.65, 0.48, 0.65, 0.6, _CREAM)


def _arch(p, u, v, h, half, rise, slices, color, roof_depth=0):
    """Fronton plin din benzi orizontale cu un contur tubular."""
    for i in range(slices):
        a = i * pi / (2 * slices)
        b = a + pi / (2 * slices)
        width = 2 * half * cos((a + b) / 2)
        bottom, top = rise * sin(a), rise * sin(b)
        p.box(u, v - 0.24, h + bottom, width, 0.48, top - bottom, color)
        if roof_depth:
            p.box(u, v - 0.48 - roof_depth / 2, h + bottom, width, roof_depth, top - bottom, _FRAME)

    def point(a):
        return u + half * cos(a), v, h + rise * sin(a)

    for i in range(2 * slices):
        p.beam(point(i * pi / (2 * slices)), point((i + 1) * pi / (2 * slices)), 0.14, _CREAM)


def _vault(p):
    p.box(0, -9.91, 13.32, 17, 12.18, 0.48, _FRAME)
    _arch(p, 0, -4.45, 13.8, 8.5, 3.85, 10, _AMBER, _EAST.depth - 4.45 - 0.48)
    for side in _SIDES:
        u = 15.55 * side
        p.box(u, -8.24, 6.45, 6.04, 0.48, 0.2, _BLACK)
        for dx in (-2.4, 2.4):
            p.box(u + dx, -8.24, _EAST.deck, 0.22, 0.4, 6.45 - _EAST.deck, _STEEL)
        _arch(p, u, -8, 6.65, 2.92, 3.52, 5, _CORAL)


def _apron(p):
    for i in range(5):
        top = _EAST.deck - (i + 1) * 0.18
        p.box(0, 0.2 + 0.4 * i, 0, 4.8, 0.4, top, _STEEL)
    p.box(0, 3.48, 0, 4.8, 2.96, 0.82, _FRAME)
    for side in _SIDES:
        for i in range(3):
            p.box(side * 2.12, 2.45 + i, 0.82, 0.48, 0.36, 0.28, _AMBER)
            p.box(side * (3.2 + i * 2.1), -0.8, _EAST.deck, 1.12, 0.78, 0.54, _BLACK)


def _gallery(p, bays, levels, accent):
    width = 8 * bays
    p.box(0, -3.1, 0, width, 5.8, levels * 4.1, _TEAL)
    for level in range(levels):
        h = (level + 1) * 4.1
        p.box(0, 2.66, h - 0.32, width + 0.36, 5.72, 0.21, _CREAM)
        p.box(0, 2.66, h - 0.11, width + 0.36, 5.72, 0.11, accent)
        if level:
            p.box(0, 5.15, h - 4.1, width, 0.12, 1.02, "#38607a")
            p.box(0, 5.15, h - 3.08, width, 0.16, 0.1, _COPPER)
    for i in range(bays + 1):
        p.box(8 * (i - bays / 2), 5.72, 0, 0.36, 0.4, 4.1 * levels, _COPPER)
    p.box(0, -3.1, levels * 4.1, width + 0.3, 6.2, 0.38, _CREAM)


def _stands(p):
    # Fiecare gradenă corespunde la două trepte ale scării axiale.
    for i in range(5):
        v = 11.6 - i * 1.25
        h = 0.38 * (i + 1)
        for u in (-19.5, 19.5):
            p.box(u, v, 0, 36.6, 1.25, h, _CREAM if i % 2 else "#bf9367")
        p.box(0, v + 0.3125, 0, 2.4, 0.625, h - 0.19, _STEEL)
        p.box(0, v - 0.3125, 0, 2.4, 0.625, h, _STEEL)


def _portico(p):
    for side in _SIDES:
        p.box(side * 20.5, 0, 0, 23, 8, 4.1, _TEAL)
        p.box(side * 20.5, 0, 4.1, 23, 9.2, 0.36, _CREAM)
        p.box(side * 8.31, 0, 0, 1.36, 4, 5.36, _CREAM)
    p.box(0, 0, 5.36, 18, 4, 1.81, _TEAL)
    for i in range(-5, 6):
        p.box(i * 1.55, 0, 7.17, 0.28, 4.52, 0.46, _COPPER)


def _control(p, width, depth, vaulted):
    p.box(0, 0, 0, width, depth, 0.55, _FRAME)
    for side in _SIDES:
        p.box(side * (width - 0.18) / 2, 0, 0.55, 0.18, depth, 2.65, _BLACK)
        p.box(0, side * (depth - 0.16) / 2, 0.55, width - 0.36, 0.16, 0.85, _STEEL)
        p.box(side * width / 5, -0.7, 0.55, 0.36 * width, 0.92, 1.02, _BLACK)
        p.box(side * width / 5, -1, 1.57, 0.24 * width, 0.15, 0.54, _ICE)
    ribs = 7 if vaulted else 1
    pitch = (width + 0.44) / ribs
    for i in range(ribs):
        u = (i - (ribs - 1) / 2) * pitch
        bow = 0.34 * (1 - (2 * u / width) ** 2) if vaulted else 0
        p.box(u, 0, 3.2, pitch, depth + 0.32, 0.22 + bow, _FRAME)


def _islands(s):
    g = s.group("arena-insule", "Arena · Insule circulare", "both", "photo",
                "Hype Play · vedere aeriană 2026, details.js")
    for x in (26, 82):
        g.cylinder(x, 91, _PAVING, 5.6, 0.04, "#c8bdad")
        g.cylinder(x, 91, _PAVING + 0.04, 5, 0.025, "#b78b54")
        g.hoop((x, 91, _PAVING + 0.08), 5.2, 0.04, (0, 0, 1), _AMBER)


def _barriers(p, end, inner, outer, sections):
    start = 2.6
    length = hypot(end - start, outer - inner)
    for side in _SIDES:
        angle = atan2(side * (outer - inner), end - start)
        yaw = degrees(angle)
        p.box(side * (start + end) / 2 + 0.12 * sin(angle),
              (inner + outer) / 2 - 0.12 * cos(angle), 0.15, length, 0.08, 0.78, _FRAME, yaw)
        p.beam((side * start, inner, 1.07), (side * end, outer, 1.07), 0.05, _STEEL)
        for i in range(sections + 1):
            p.box(side * (start + (end - start) * i / sections),
                  inner + (outer - inner) * i / sections, 0, 0.12, 0.16, 1.02, _STEEL, yaw)


def build(s):
    """Adaugă grupurile comune și delimitările temporare ale festivalului."""
    studio = "Studio 88ceb33 · arena/NOTES.md"
    arena = _ARENA.pivot
    east = _EAST.pivot
    _plaza(s, "pavaj", "Arena · Pavaj", 53.5, 124, 131, 136, "#a2aaac")
    _plaza(s, "est-pavaj", "Scena estică · Pavaj", 211, -143, 86, 80, "#dac7ac")

    podium = _part(s, "podium", "Arena · Podium, scări și culise", arena, studio)
    _platform(podium, _ARENA, 25, 9.65, 18, _ICE)
    podium.box(0, -1.72, _ARENA.deck, 6.5, 1.31, 1.14, _BLACK)
    for u in (-1.6, 0, 1.6):
        podium.box(u, -1.72, _ARENA.deck + 1.14, 1.4, 0.62, 0.19, _STEEL)
    _crown(_part(s, "disc", "Arena · Disc LED și coroană", arena,
                 "Rock Days 2026 · CALIBRARE.md", "photo"))
    _wings(_part(s, "aripi", "Arena · Aripi LED în trepte", arena,
                 "Retrograde 2026 · CALIBRARE.md", "photo"))
    _sound_towers(_part(s, "turnuri", "Arena · Turnuri și boxe suspendate", arena,
                        "Rock Days 2026 · arena/stages.js", "photo"))
    for side, x, yaw, accent in (("vest", 1.5, -90, _ICE), ("est", 106.5, 90, "#b389ef")):
        pivot = (x, 108, yaw)
        _gallery(_part(s, "galerie-" + side, "Arena · Galeria de " + side, pivot, studio),
                 10, 2, accent)
        _stands(_part(s, "gradene-" + side, "Arena · Gradene " + side, pivot,
                      "Ipoteză CAD · marginea galeriei"))
    _portico(_part(s, "portic", "Arena · Porticul de nord", (54, 64.6, 0), studio))
    _control(_part(s, "regie", "Arena · Regie acoperită", (54, 97.5, 180),
                   "Arena drone, Retrograde 2026 · details.js", "photo"), 7, 5.4, True)
    _islands(s)
    _barriers(_part(s, "bariera", "Arena · Barieră în V", arena,
                    "Arena drone 2026 · ediție estimată", edition="festival"), 42.6, 10.4, 6.6, 8)

    _platform(_part(s, "est-podium", "Scena estică · Podium, scări și culise", east, studio),
              _EAST, 22, 8.75, 13, _AMBER)
    _east_screens(_part(s, "est-led", "Scena estică · Ecrane în retragere", east,
                        "Promenada 2026 · CALIBRARE.md", "photo"))
    _east_portal(_part(s, "est-portal", "Scena estică · Portal, turnuri și sunet", east,
                       "Promenada 2026 · arena/stages.js", "photo"))
    _vault(_part(s, "est-bolta", "Scena estică · Boltă și arce laterale", east,
                 "Promenada 2026 · CALIBRARE.md", "photo"))
    _apron(_part(s, "est-avanscena", "Scena estică · Scară și avanscenă", east,
                 "Essence F4 · arena/NOTES.md"))
    _gallery(_part(s, "est-terasa-vest", "Scena estică · Terasa de vest",
                   (177, -157.5, -90), studio), 4, 1, _CORAL)
    _gallery(_part(s, "est-terasa-sud", "Scena estică · Terasa de sud",
                   (234, -111.6, 180), studio), 4, 1, _AMBER)
    _control(_part(s, "est-regie", "Scena estică · Platformă tehnică",
                   (172.7, -116, 60), "Promenada 2026 · amplasare estimată"), 5.2, 3.8, False)
    _barriers(_part(s, "est-bariera", "Scena estică · Barieră", east,
                    "Ipoteză · arena/stages.js", edition="festival"), 18.6, 5.6, 5.6, 4)
