"""Probe independente de kernelul CAD, în metri (X, Z, înălțime)."""

import math
import unittest
from itertools import combinations
from typing import NamedTuple

from cad.arena import build


class Solid(NamedTuple):
    kind: str
    data: tuple
    lower: tuple
    upper: tuple
    color: str


def positive(*values):
    if not all(math.isfinite(v) and v > 0 for v in values):
        raise ValueError(values)


class Group(list):
    """Înregistrează și calculează limitele direct din argumentele motorului."""

    def _add(self, kind, data, a, b, pad, color):
        lower = tuple(min(v, w) - r for v, w, r in zip(a, b, pad, strict=True))
        upper = tuple(max(v, w) + r for v, w, r in zip(a, b, pad, strict=True))
        self.append(Solid(kind, data, lower, upper, color))

    def box(self, x, z, h, w, d, height, color, yaw=0):
        positive(w, d, height)
        c, s = abs(math.cos(math.radians(yaw))), abs(math.sin(math.radians(yaw)))
        self._add("box", (x, z, h, w, d, height, yaw), (x, z, h), (x, z, h + height),
                  ((w * c + d * s) / 2, (w * s + d * c) / 2, 0), color)

    def cylinder(self, x, z, h, r, height, color):
        positive(r, height)
        self._add("cylinder", (x, z, h, r, height), (x, z, h), (x, z, h + height), (r, r, 0), color)

    def beam(self, a, b, radius, color):
        length = math.dist(a, b)
        positive(radius, length)
        pad = [radius * math.sqrt(max(0, 1 - ((x - y) / length) ** 2)) for x, y in zip(a, b)]
        self._add("beam", (a, b, radius), a, b, pad, color)

    def prism(self, vertices, h, height, color):
        positive(height)
        # Cele patru vârfuri formează un patrulater convex în sens trigonometric.
        if len(set(vertices)) != 4 or len(vertices) != 4:
            raise ValueError(vertices)
        for i, (x, z) in enumerate(vertices):
            ax, az = vertices[i - 1]
            bx, bz = vertices[i - 2]
            positive((ax - bx) * (z - az) - (az - bz) * (x - ax))
        xs, zs = zip(*vertices)
        self._add("prism", (tuple(vertices), h, height), (min(xs), min(zs), h),
                  (max(xs), max(zs), h + height), (0, 0, 0), color)

    def hoop(self, center, radius, tube, normal, color):
        positive(radius - tube, tube)
        if not math.isclose(math.hypot(*normal), 1):
            raise ValueError(normal)
        pad = [radius * math.sqrt(max(0, 1 - n * n)) + tube for n in normal]
        self._add("hoop", (center, radius, tube, normal), center, center, pad, color)


class Scene:
    def __init__(self):
        self.parts = {}
        self.info = {}

    def group(self, id, name, edition, confidence, source):
        if id in self.parts:
            raise ValueError(id)
        self.info[id] = name, edition, confidence, source
        self.parts[id] = Group()
        return self.parts[id]


def east(u, v):
    """Coordonatele de control pentru diagonala NE–SV."""
    return 221 + (u - v) / math.sqrt(2), -142 + (u + v) / math.sqrt(2)


def separated(a, b):
    """Proiecțiile pe axele ambelor dreptunghiuri. Contactul între fețe este permis."""
    dx, dz = b.data[0] - a.data[0], b.data[1] - a.data[1]
    for box in (a, b):
        for angle in (box.data[6], box.data[6] + 90):
            c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
            span = 0
            for other in (a, b):
                w, d, _, yaw = other.data[3:]
                t = math.radians(yaw - angle)
                span += (abs(w * math.cos(t)) + abs(d * math.sin(t))) / 2
            if abs(dx * c + dz * s) >= span - 1e-8:
                return True
    return False


class ArenaTest(unittest.TestCase):
    def setUp(self):
        self.scene = Scene()
        self.assertIsNone(build(self.scene))
        self.parts = self.scene.parts

    def test_inventory_and_editions(self):
        copy = Scene()
        build(copy)
        self.assertEqual(self.parts, copy.parts)
        self.assertEqual(self.scene.info, copy.info)
        self.assertLess(sum(map(len, self.parts.values())), 700)
        festival = set()
        for key, (name, edition, confidence, source) in self.scene.info.items():
            self.assertRegex(key, r"^arena-[a-z0-9-]+$")
            self.assertTrue(name and source and self.parts[key])
            self.assertIn(confidence, {"estimate", "photo"})
            self.assertIn(edition, {"both", "festival"})
            if edition == "festival":
                festival.add(key)
            for solid in self.parts[key]:
                self.assertRegex(solid.color, r"^#[0-9a-f]{6}$")
                self.assertTrue(all(map(math.isfinite, solid.lower + solid.upper)))
                self.assertTrue(all(a < b for a, b in zip(solid.lower, solid.upper)))
        self.assertEqual(festival, {"arena-bariera", "arena-est-bariera"})

    def test_paving_has_no_overlaps_or_missing_area(self):
        for key, area in (("arena-pavaj", 131 * 136), ("arena-est-pavaj", 86 * 80)):
            slabs = self.parts[key]
            self.assertEqual(sum(p.data[3] * p.data[4] for p in slabs), area)
            for p in slabs:
                self.assertEqual((p.lower[2], p.upper[2]), (0, 0.025))
            for a, b in combinations(slabs, 2):
                self.assertTrue(any(a.upper[i] <= b.lower[i] or b.upper[i] <= a.lower[i]
                                    for i in (0, 1)))

    def test_rectangular_solids_do_not_interpenetrate(self):
        boxes = [(key, p) for key, group in self.parts.items() for p in group if p.kind == "box"]
        for (ka, a), (kb, b) in combinations(boxes, 2):
            if all(a.upper[i] > b.lower[i] + 1e-8 and b.upper[i] > a.lower[i] + 1e-8
                   for i in (2, 0, 1)):
                self.assertTrue(separated(a, b), (ka, a, kb, b))

    def test_lots_and_audience_clearance(self):
        for key, group in self.parts.items():
            if key.startswith("arena-est-"):
                lot, audience, height = (168, -183, 254, -103), (177, -125, 214, -107), 20.665
            else:
                lot, audience, height = (-12, 56, 119, 192), (17, 78, 91, 143), 27.425
            for p in group:
                x, z, h = p.lower
                X, Z, H = p.upper
                self.assertTrue(lot[0] <= x < X <= lot[2] and lot[1] <= z < Z <= lot[3], (key, p))
                self.assertLessEqual(H, height + 1e-8)
                if key.endswith("pavaj"):
                    continue
                self.assertGreaterEqual(h, 0.025 - 1e-8)
                if key == "arena-regie":
                    self.assertTrue(49.6 < x and X < 58.4 and 93.7 < z and Z < 101.3)
                elif key == "arena-insule":
                    self.assertAlmostEqual((z + Z) / 2, 91)
                    self.assertAlmostEqual(abs((x + X) / 2 - 54), 28)
                    self.assertLess(max(Z - z, X - x), 12)
                else:
                    self.assertTrue(X < audience[0] or x > audience[2] or
                                    Z < audience[1] or z > audience[3], (key, p))

    def test_decks_and_stands(self):
        for key, w, d, h, yaw, center in (
            ("arena-podium", 96, 29, 2.45, 180, (54, 169.5)),
            ("arena-est-podium", 46, 16, 1.90, 45, east(0, -8)),
        ):
            deck, = [p for p in self.parts[key] if p.kind == "box" and p.data[3:5] == (w, d)]
            self.assertLess(math.dist(deck.data[:2], center), 1e-9)
            self.assertEqual(deck.data[6], yaw)
            self.assertAlmostEqual(deck.upper[2], h + 0.025)
        for side in ("vest", "est"):
            stands = self.parts["arena-gradene-" + side]
            for width, n, rise in ((36.6, 5, 0.38), (2.4, 10, 0.19)):
                levels = {round(s.upper[2] - 0.025, 5) for s in stands if s.data[3] == width}
                self.assertEqual(levels, {round(i * rise, 5) for i in range(1, n + 1)})

    def test_calibrated_drum_and_returns(self):
        drum = self.parts["arena-disc"]
        disk, = [p for p in drum if p.kind == "beam" and p.data[2] > 9]
        self.assertEqual(disk.data[2] * 2, 18.6)
        self.assertLess(math.dist(disk.data[1], (54, 171.2, 14.825)), 1e-9)
        self.assertAlmostEqual(max(p.upper[2] for p in drum), 27.425)
        shell = [p for p in drum if p.kind == "box" and p.data[4] > 2.8 and p.data[2] > 2.5]
        self.assertAlmostEqual(max(p.upper[2] for p in shell) - min(p.lower[2] for p in shell), 24.5)
        wings = [p for p in self.parts["arena-aripi"] if p.kind == "prism"]
        for h, top, end, z in ((2.60, 5.60, 47.8, 155.50),
                               (7.45, 10.15, 41.1, 158.36), (11.2, 13.85, 31.7, 159.75)):
            row = [p for p in wings if math.isclose(p.lower[2], 0.025 + h)]
            self.assertAlmostEqual(min(p.lower[0] for p in row), 54 - end)
            self.assertAlmostEqual(max(p.upper[0] for p in row), 54 + end)
            self.assertAlmostEqual(min(p.lower[1] for p in row), z)
            self.assertAlmostEqual(max(p.upper[1] for p in row), z + 11.55)
            self.assertTrue(all(math.isclose(p.upper[2], 0.025 + top) for p in row))

    def test_eastern_portal(self):
        screens = self.parts["arena-est-led"]
        self.assertEqual(len(screens), 13)
        self.assertTrue(all(p.data[6] == 45 for p in screens))
        for side in (-1, 1):
            for u, v, w, h in ((11, -1.45, 1.58, 20.2), (20.8, -6.4, 1.35, 16.5),
                               (18.55, -4, 8.35, 5.75)):
                face = east(side * u, v)
                centers = [p.data[:2] for p in screens
                           if p.data[3] == w and math.isclose(p.upper[2], h + 0.025)]
                self.assertAlmostEqual(min(math.dist(face, center) for center in centers), 0.12)
        arch = [end for p in self.parts["arena-est-bolta"] if p.kind == "beam"
                for end in p.data[:2] if end[2] > 13]
        for u, h in ((-8.5, 13.8), (0, 17.65), (8.5, 13.8)):
            self.assertLess(min(math.dist(a, (*east(u, -4.45), h + 0.025)) for a in arch), 1e-9)
        self.assertAlmostEqual(max(p.upper[2] for p in self.parts["arena-est-portal"]), 20.665)


if __name__ == "__main__":
    unittest.main()
