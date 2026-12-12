"""Probe independente de motorul STEP, pe toate apelurile publice ale sectorului."""

import unittest
from dataclasses import dataclass, field
from itertools import combinations
from math import cos, degrees, dist, hypot, isfinite, radians, sin, sqrt

from cad.edge import build


@dataclass
class Group:
    name: str
    edition: str
    confidence: str
    source: str
    solids: list = field(default_factory=list)

    def box(self, x, z, h, w, d, height, color, yaw=0):
        self.solids.append(("box", (x, z, h, w, d, height, yaw), color))

    def cylinder(self, x, z, h, r, height, color):
        self.solids.append(("cylinder", (x, z, h, r, height), color))

    def beam(self, p, q, radius, color):
        self.solids.append(("beam", (p, q, radius), color))

    def prism(self, points, h, height, color):
        self.solids.append(("prism", (points, h, height), color))

    def hoop(self, center, radius, tube, normal, color):
        self.solids.append(("hoop", (center, radius, tube, normal), color))

    def of(self, kind):
        return [args for k, args, _ in self.solids if k == kind]


class ExtendedGroup(Group):
    def panel(self, pts, thickness, color):
        self.solids.append(("panel", (pts, thickness), color))

    def sphere(self, x, z, h, r, color):
        self.solids.append(("sphere", (x, z, h, r), color))


class Scene(dict):
    group_type = Group

    def group(self, id, name, edition, confidence, source):
        if id in self:
            raise ValueError(f"Grup duplicat {id}")
        self[id] = self.group_type(name, edition, confidence, source)
        return self[id]


def _cross(a, b, p):
    return (b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1])


def _simple(points):
    if len(points) < 3 or len(set(points)) != len(points):
        return False
    edges = list(zip(points, points[1:] + points[:1]))
    if sum(_cross((0, 0), a, b) for a, b in edges) <= 0:
        return False
    for (a, b), (c, d) in combinations(edges, 2):
        if b == c or d == a:
            continue
        if max(a[1], b[1]) < min(c[1], d[1]) or max(c[1], d[1]) < min(a[1], b[1]):
            continue
        if max(a[0], b[0]) < min(c[0], d[0]) or max(c[0], d[0]) < min(a[0], b[0]):
            continue
        if (_cross(a, b, c) * _cross(a, b, d) <= 0
                and _cross(c, d, a) * _cross(c, d, b) <= 0):
            return False
    return True


def _bounds(solid):
    """Intervale X, Z și H. Pentru tuburi folosim limite exterioare prudente."""
    kind, args, _ = solid
    if kind == "beam":
        p, q, r = args
        return [(min(a, b) - r, max(a, b) + r) for a, b in zip(p, q, strict=True)]
    if kind == "hoop":
        p, r, tube, normal = args
        span = [tube + r * sqrt(1 - v**2) for v in normal]
        return [(a - b, a + b) for a, b in zip(p, span, strict=True)]
    if kind == "prism":
        points, h, height = args
        return [(min(v), max(v)) for v in zip(*points)] + [(h, h + height)]
    if kind == "box":
        x, z, h, w, d, height, yaw = args
        c, t = abs(cos(radians(yaw))), abs(sin(radians(yaw)))
        dx, dz = (w * c + d * t) / 2, (w * t + d * c) / 2
    else:
        x, z, h, dx, height = args
        dz = dx
    return [(x - dx, x + dx), (z - dz, z + dz), (h, h + height)]


class EdgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scene = Scene()
        cls.result = build(cls.scene)

    def test_contract(self):
        self.assertIsNone(self.result)
        second = Scene()
        build(second)
        self.assertEqual(self.scene, second)
        self.assertLess(sum(len(g.solids) for g in self.scene.values()), 800)
        for key, group in self.scene.items():
            self.assertRegex(key, r"^edge-[a-z0-9-]+$")
            self.assertEqual(group.edition, "both")
            self.assertIn(group.confidence, {"estimate", "photo"})
            self.assertTrue(group.name and group.solids and group.source)
            for kind, args, color in group.solids:
                self.assertRegex(color, r"^#[0-9a-f]{6}$")
                if kind == "box":
                    self.assertTrue(all(map(isfinite, args)))
                    self.assertGreater(min(args[3:6]), 0)
                elif kind == "cylinder":
                    self.assertTrue(all(map(isfinite, args)))
                    self.assertGreater(min(args[3:]), 0)
                elif kind == "beam":
                    p, q, r = args
                    self.assertTrue(all(map(isfinite, (*p, *q, r))))
                    self.assertGreater(min(dist(p, q), r), 0)
                elif kind == "hoop":
                    p, r, tube, normal = args
                    self.assertTrue(all(map(isfinite, (*p, r, tube, *normal))))
                    self.assertTrue(0 < tube < r)
                    self.assertAlmostEqual(hypot(*normal), 1)
                else:
                    points, h, height = args
                    self.assertTrue(all(isfinite(x) and isfinite(z) for x, z in points))
                    self.assertTrue(isfinite(h) and isfinite(height) and height > 0)
                    self.assertTrue(_simple(points), key)

    def test_reject_crossing_and_closed_contours(self):
        self.assertFalse(_simple([(0, 0), (3, 0), (0, 3), (2, 2)]))
        self.assertFalse(_simple([(0, 0), (1, 0), (0, 1), (0, 0)]))

    def test_sloped_roofs_when_supported(self):
        extended = Scene()
        extended.group_type = ExtendedGroup
        build(extended)
        self.assertEqual(list(extended), list(self.scene))
        self.assertLess(sum(len(g.solids) for g in extended.values()), 800)
        for key, count, peak in (("edge-berarie-scena", 6, 8.36), ("edge-magazin", 6, 9.34),
                                 ("edge-corturi", 56, 2.145)):
            panels = extended[key].of("panel")
            self.assertEqual(len(panels), count)
            for pts, d in panels:
                self.assertGreater(d, 0)
                self.assertEqual(len(pts), 3)
                self.assertTrue(_simple([(x, z) for x, z, _ in pts]))
                self.assertAlmostEqual(max(p[2] for p in pts) + d, peak)
        trees = extended["edge-berarie-arbori"].of("sphere")
        self.assertEqual(len(trees), 12)
        for _, _, h, r in trees:
            self.assertGreater(h, r)
            self.assertAlmostEqual(2 * r, 2.3)

    def test_reservations(self):
        zones = {
            "berarie": (-250, -205, -176.5, -108.5, 9.3),
            "parcare masini insule": (-465, -333, -250, 180, 9.5),
            "autocare peron terminal": (-465, -333, -356.5, -253.5, 5.1),
            "camping corturi glamping": (-217, 193, -369, -227, 3.4),
            "magazin": (251, 272, -168, -98, 9.5),
            "turn leagane": (-125, -101, -141, -116, 35.29),
            "gard portal arcada": (-260, 260, -200, 200, 10.35),
        }
        for key, group in self.scene.items():
            tag = key.split("-")[1]
            l, r, n, s, h = next(v for k, v in zones.items() if tag in k.split())
            for solid in group.solids:
                for (a, b), (lo, hi) in zip(_bounds(solid), [(l, r), (n, s), (0, h)], strict=True):
                    self.assertTrue(lo - 1e-8 <= a < b <= hi + 1e-8, (key, a, b, lo, hi))

    def test_pedestrian_clearance(self):
        # La 1,60 m verificăm întreaga lățime de 10 m și prezența
        # gardului la 10 m de ambele părți ale axului fiecărei intrări.
        entrances = [(-226, -198), (43.5, -198), (162, -198), (258, -29),
                     (-17, 198), (124.5, 198), (-258, -73)]
        for x, z in entrances:
            vertical = abs(x) == 258
            u, v = (z, x) if vertical else (x, z)
            spans = []
            for group in self.scene.values():
                for solid in group.solids:
                    a, b, (base, top) = _bounds(solid)
                    (start, end), (left, right) = (b, a) if vertical else (a, b)
                    if base <= 1.6 <= top and left < v + 2 and right > v - 2:
                        spans.append((start, end))
            self.assertTrue(all(a >= u + 5 or b <= u - 5 for a, b in spans), (x, z))
            for sign in (-1, 1):
                self.assertTrue(any(a <= u + sign * 10 <= b for a, b in spans), (x, z))
        for solid in self.scene["edge-gard-est"].solids:
            lo, hi = _bounds(solid)[1]
            self.assertTrue(hi <= -169 + 1e-8 or lo >= -98 - 1e-8)
        self.assertIn((261.5, -135, 0, 16, 64, 6.6, 0), self.scene["edge-magazin"].of("box"))

    def test_beer_garden(self):
        scene = self.scene["edge-berarie-scena"].of("box")
        eave = next(b for b in scene if b[3:5] == (9.6, 7.35))
        screen = next(b for b in scene if b[3] == 6.54)
        front = eave[1] - eave[4] / 2
        self.assertAlmostEqual(front, -121.4)
        self.assertEqual(eave[2], 7.2)
        self.assertAlmostEqual(max(b[2] + b[5] for b in scene if b[4] == 7.35), 8.36)
        self.assertAlmostEqual(screen[1] - screen[4] / 2 - front, 4.55)
        self.assertEqual((screen[0], screen[2], screen[5]), (-227.5, 1.32, 4.35))
        self.assertEqual(sorted(b[5] for b in scene if b[3] == .58), [4.8, 4.8, 6, 6])
        tops = [b for b in self.scene["edge-berarie-mese"].of("box") if b[4] == 2.46]
        self.assertEqual(len({(x, z) for x, z, *_ in tops}), 40)
        self.assertEqual(len(self.scene["edge-berarie-arbori"].of("box")), 12)

    def test_parking_rows(self):
        banks = self.scene["edge-parcare"].of("prism")
        self.assertEqual(len(banks), 24)
        occupied = set()
        for pts, _, _ in banks:
            xx, zz = zip(*pts)
            self.assertAlmostEqual(max(xx) - min(xx), 10.38)
            self.assertAlmostEqual(max(zz) - min(zz), 32 * 2.8 + .075)
            self.assertEqual(len({z for x, z in pts if x == max(xx)}), 66)
        for x, z, *_ in self.scene["edge-masini"].of("box"):
            centers = [(u, v) for u in (-450.25, -429.75, -409.25, -388.75, -368.25, -347.75)
                       for v in (-189, -87, 17, 119) if abs(x - u) < 5.19 and abs(z - v) < 44.8]
            self.assertEqual(len(centers), 1)
            occupied.add(centers[0])
        self.assertEqual(len(occupied), 24)

    def test_coach_rotation_and_empty_bay(self):
        vehicles = self.scene["edge-autocare"].of("box")
        bodies = [b for b in vehicles if b[3] == 11.98]
        self.assertEqual([b[1] for b in bodies], [-341, -329, -317, -305, -281, -269])
        for x, _, _, _, _, _, yaw in bodies:
            self.assertEqual(x, -375)
            self.assertAlmostEqual(yaw, degrees(.52))
        stripes = [b for b in self.scene["edge-terminal"].of("box") if b[3] == 16]
        self.assertEqual(len(stripes), 14)

    def test_camping(self):
        self.assertEqual(len(self.scene["edge-camping"].of("prism")), 8)
        tents = [b for b in self.scene["edge-corturi"].of("box") if b[3] == 3.72]
        bells = [b for b in self.scene["edge-glamping"].of("cylinder") if b[3] == 2.48]
        self.assertEqual((len(tents), len(bells)), (14, 2))
        for x, z, *_ in bells:
            self.assertTrue(-204 < x < -108 and z < -298)

    def test_swings(self):
        crown = self.scene["edge-leagane"]
        tips = {b for a, b, r in crown.of("beam") if r == .095}
        self.assertEqual(len(tips), 10)
        for x, z, h in tips:
            self.assertAlmostEqual(hypot(x + 113, z + 129), 5.45)
            self.assertAlmostEqual(h, 21.1)
        chairs = crown.of("box")
        self.assertEqual(len(chairs), 20)
        for a, b in zip(chairs[::2], chairs[1::2], strict=True):
            self.assertAlmostEqual(dist(a[:3], b[:3]), .92)
            r = hypot((a[0] + b[0]) / 2 + 113, (a[1] + b[1]) / 2 + 129)
            drop = 21.1 - (a[2] + b[2] + a[5]) / 2
            self.assertAlmostEqual(hypot(r - 5.45, drop), 7.3)
            self.assertAlmostEqual((r - 5.45) / drop, .84**2 * r / 9.81)


if __name__ == "__main__":
    unittest.main()
