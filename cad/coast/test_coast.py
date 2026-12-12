"""Probe geometrice fără motor STEP, DXF sau acces la rețea."""

from dataclasses import dataclass
from itertools import combinations, pairwise
from math import cos, dist, isfinite, radians, sin
import unittest

if not __package__:  # Permite și pornirea directă a fișierului de probă.
    from pathlib import Path
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from cad.coast import build


def rectangle(x, z, width, depth, angle=0):
    c, t = cos(angle), sin(angle)
    return [(x + c * u - t * v, z + t * u + c * v)
            for u, v in [(-width/2, -depth/2), (width/2, -depth/2),
                         (width/2, depth/2), (-width/2, depth/2)]]


def edges(path):
    return pairwise(path + path[:1])


def area(path):
    return sum(x * b - z * a for (x, z), (a, b) in edges(path)) / 2


def touches(a, b, c, d):
    def side(p, q, r):
        return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])

    for i in (0, 1):
        if max(a[i], b[i]) < min(c[i], d[i]) or max(c[i], d[i]) < min(a[i], b[i]):
            return False
    return side(a, b, c) * side(a, b, d) <= 0 and side(c, d, a) * side(c, d, b) <= 0


@dataclass
class Body:
    path: list
    base: float
    height: float
    color: str
    kind: str

    def intervals(self, z):
        hits = sorted(x + (a - x) * (z - y) / (b - y)
                      for (x, y), (a, b) in edges(self.path) if (y <= z) != (b <= z))
        return zip(hits[::2], hits[1::2], strict=True)

    def covers(self, x, z):
        return any(left <= x <= right for left, right in self.intervals(z))


class Group(list):
    def prism(self, points, h, height, color):
        self.append(Body(list(points), h, height, color, "prism"))

    def box(self, x, z, h, w, d, height, color, yaw=0):
        if min(w, d) <= 0:
            raise ValueError("Dimensiuni nepozitive")
        self.append(Body(rectangle(x, z, w, d, radians(yaw)), h, height, color, "box"))

    # Anvelope conservative pentru cilindri și contrafișele catargelor.
    def cylinder(self, x, z, h, r, height, color):
        if r <= 0:
            raise ValueError("Rază nepozitivă")
        self.append(Body(rectangle(x, z, 2*r, 2*r), h, height, color, "cylinder"))

    def beam(self, a, b, radius, color):
        if radius <= 0 or dist(a, b) <= 0:
            raise ValueError("Bară degenerată")
        x, z, h = ((p + q) / 2 for p, q in zip(a, b, strict=True))
        w, d, height = (abs(p - q) + 2 * radius for p, q in zip(a, b, strict=True))
        self.append(Body(rectangle(x, z, w, d), h - height / 2, height, color, "beam"))


class Scene(dict):
    def __init__(self):
        super().__init__()
        self.labels = {}

    def group(self, id, name, edition, confidence, source):
        if id in self:
            raise ValueError(id)
        self.labels[id] = name, edition, confidence, source
        self[id] = Group()
        return self[id]


class CoastTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scene = Scene()
        cls.result = build(cls.scene)

    def top(self, group, x, z):
        return max((p.base + p.height for p in self.scene["coast-" + group] if p.covers(x, z)),
                   default=None)

    def test_contract(self):
        other = Scene()
        self.assertIsNone(self.result)
        build(other)
        self.assertEqual(self.scene, other)
        self.assertEqual(self.scene.labels, other.labels)
        self.assertLess(sum(map(len, self.scene.values())), 500)
        for key, group in self.scene.items():
            name, edition, confidence, source = self.scene.labels[key]
            self.assertRegex(key, r"^coast-[a-z0-9-]+$")
            self.assertEqual(edition, "both")
            self.assertIn(confidence, {"photo", "estimate"})
            self.assertTrue(group and name.strip() and source.strip())
            for p in group:
                self.assertRegex(p.color, "^#[0-9a-f]{6}$")
                self.assertTrue(isfinite(p.base) and isfinite(p.height) and p.height > 0)
                self.assertTrue(all(isfinite(x) and isfinite(z) for x, z in p.path))
        palettes = [{p.color for p in self.scene["coast-" + key]} for key in ("platou", "mare", "drumuri")]
        for a, b in combinations(palettes, 2):
            self.assertTrue(a.isdisjoint(b))

    def test_simple_polygons(self):
        for group in self.scene.values():
            for p in group:
                self.assertEqual(len(set(p.path)), len(p.path))
                self.assertGreaterEqual(len(p.path), 3)
                self.assertGreater(area(p.path), 1e-6)
                if p.kind != "prism":
                    continue
                for (a, b), (c, d) in combinations(edges(p.path), 2):
                    if b != c and d != a:
                        self.assertFalse(touches(a, b, c, d), (a, b, c, d))

    def test_reserved_land(self):
        plateau, = self.scene["coast-platou"]
        self.assertEqual(plateau.base + plateau.height, 0)
        # Nucleu, camping, parcare și platforma autocarelor.
        for bounds in [(0, 0, 520, 400), (0, -287.5, 520, 185), (-399, -88.5, 132, 537)]:
            region = Body(rectangle(*bounds), 0, 0, "", "")
            for key, group in self.scene.items():
                for p in group:
                    self.assertFalse(any(touches(a, b, c, d) for a, b in edges(p.path)
                                         for c, d in edges(region.path)), key)
                    self.assertEqual(p.covers(*bounds[:2]), p is plateau, key)
                    self.assertFalse(region.covers(*p.path[0]), key)

    def test_partition(self):
        # Două secțiuni pe fiecare interval liniar. Baza trebuie să acopere
        # exact lățimea modelului, fără să umple lacul sau să dubleze apa.
        solids = [body for key in ("platou", "lac", "mare", "plaja")
                  for body in self.scene["coast-" + key] if body.base == -9]
        levels = sorted({z for p in solids for x, z in p.path})
        self.assertEqual((levels[0], levels[-1]), (-500, 4700))
        for a, b in pairwise(levels):
            for z in [(2*a + b) / 3, (a + 2*b) / 3]:
                end = -520
                for left, right in sorted(span for p in solids for span in p.intervals(z)):
                    self.assertAlmostEqual(left, end, msg=f"Discontinuitate la Z={z}")
                    end = right
                self.assertAlmostEqual(end, 1500)

    def test_shore_and_lake(self):
        for z, x in [(-400, 665), (-200, 571), (0, 525), (200, 479), (400, 379),
                     (1000, 233), (1169, 247.24), (1600, 295), (2000, 459), (2200, 555), (2700, 732),
                     (3100, 587), (3600, 653), (4200, 1100), (4500, 1225)]:
            self.assertIsNone(self.top("mare", x - 1, z))
            self.assertEqual(self.top("mare", x + 1, z), -7)
            self.assertGreater(self.top("plaja", x - 1, z), -7)
        edge = min(x for p in self.scene["coast-mare"] for x, _ in p.intervals(174))
        self.assertAlmostEqual(edge, 482.9201, delta=1.3)
        self.assertEqual(self.top("plaja", 343, 2010), 0)
        self.assertGreater(self.top("plaja", 560, 3100), 3)
        self.assertEqual(self.top("lac", 142, 2142), -7)
        water = [p for p in self.scene["coast-lac"] if p.base + p.height == -7]
        self.assertAlmostEqual(max(area(p.path) for p in water), 72270)
        for x in range(276, 474):
            self.assertEqual(self.top("lac", x, 2050), -7)
        self.assertIsNone(self.top("lac", 400, 2039.99))
        self.assertIsNone(self.top("lac", 400, 2060.01))
        self.assertAlmostEqual(self.top("promenada", 312, 2050), .924)

    def test_rail_roads_and_piers(self):
        for z in [-499, -300, -193, 0, 599, 1399]:
            self.assertEqual(self.top("sine", -285, z), .27)
            for dx in [-.7525, .7525]:
                self.assertAlmostEqual(self.top("sine", -285 + dx, z), .465)
        for x, z in [(-316, 0), (0, -392), (278, 0), (0, 213), (118, 951)]:
            self.assertGreater(self.top("drumuri", x, z), 0)
        for x, z in [(760, 429), (338, 604), (571, 1165), (670, 1801),
                     (634, 1951), (807, 1960), (968, 2470)]:
            self.assertGreater(self.top("diguri", x, z), -6)

    def test_wreck(self):
        c, t = cos(radians(26)), sin(radians(26))
        plan = [(x - 718, z - 163) for p in self.scene["coast-epava"] for x, z in p.path]
        for axis, length in [((c, t), 131.5), ((-t, c), 17.47)]:
            values = [axis[0] * x + axis[1] * z for x, z in plan]
            self.assertAlmostEqual(max(values) - min(values), length)

        def deck(u, v=0):
            return self.top("epava", 718 + u*c - v*t, 163 + u*t + v*c)

        for u in (-47, -27, 25):
            self.assertAlmostEqual(deck(u, 6) - deck(u), 4)
        for u in (-38, 37, 8):
            self.assertGreater(deck(u), 13)
        for u in (-13.99, -7, -1.01):
            self.assertIsNone(deck(u))
        self.assertIsNotNone(deck(-14.01))
        self.assertIsNotNone(deck(-.99))
        self.assertIsNotNone(deck(55, 6))
        self.assertIsNone(deck(55, -6))

    def test_obelisk(self):
        c, t = cos(-1.08), sin(-1.08)
        parts = [p for p in self.scene["coast-obelisc"] if p.base >= .28]
        self.assertAlmostEqual(max(p.base + p.height for p in parts), 18.5)
        front, side = zip(*[(c*(x-343) + t*(z-2010), -t*(x-343) + c*(z-2010))
                            for p in parts for x, z in p.path])
        self.assertAlmostEqual(max(front) - min(front), 5.84, delta=.01)
        self.assertAlmostEqual(max(side) - min(side), 4.70)
        for u, h, filled in [(.4, 9.25, True), (1.2, 9.25, True), (2, 9.25, False),
                             (2.7, 12.6, True), (0, 15, False), (1.5, 4, False)]:
            for d in (-u, u):
                self.assertEqual(any(p.base <= h <= p.base + p.height and
                                     p.covers(343 + c*d, 2010 + t*d) for p in parts), filled)


if __name__ == "__main__":
    unittest.main()
