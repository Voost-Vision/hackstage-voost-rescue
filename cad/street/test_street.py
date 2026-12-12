"""Verifică exclusiv comenzile CAD, fără motorul de export sau acces la internet."""

import math
import unittest
from dataclasses import dataclass, field
from itertools import combinations, pairwise

from cad.street import build


def edges(points):
    return pairwise(points + points[:1])


def area(points):
    return sum(x * v - z * u for (x, z), (u, v) in edges(points)) / 2


def crosses(a, b, c, d):
    def side(p, q, r):
        return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])

    for k in (0, 1):
        if max(a[k], b[k]) < min(c[k], d[k]) or max(c[k], d[k]) < min(a[k], b[k]):
            return False
    return side(a, b, c) * side(a, b, d) <= 0 and side(c, d, a) * side(c, d, b) <= 0


@dataclass
class Part:
    kind: str
    points: list
    h: float
    sizes: tuple
    color: str
    yaw: float = 0

    @property
    def bounds(self):
        # Pentru grinzi folosim un gabarit conservator la capete.
        r = self.sizes[0] if self.kind in ("beam", "cylinder") else 0
        xs, zs = zip(*(p[:2] for p in self.points))
        return min(xs) - r, max(xs) + r, min(zs) - r, max(zs) + r


@dataclass
class Group:
    name: str
    edition: str
    confidence: str
    source: str
    parts: list[Part] = field(default_factory=list)

    def box(self, x, z, h, w, d, height, color, yaw=0):
        c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        corners = [(x + (u * w * c - v * d * s) / 2, z + (u * w * s + v * d * c) / 2)
                   for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.parts.append(Part("box", corners, h, (w, d, height), color, yaw))

    def prism(self, points, h, height, color):
        self.parts.append(Part("prism", list(points), h, (height,), color))

    def cylinder(self, x, z, h, r, height, color):
        self.parts.append(Part("cylinder", [(x, z)], h, (r, height), color))

    def beam(self, a, b, radius, color):
        self.parts.append(Part("beam", [a, b], min(a[2], b[2]), (radius, math.dist(a, b)), color))


class WithPanels(Group):
    def panel(self, pts, thickness, color):
        self.parts.append(Part("panel", pts, min(pt[2] for pt in pts), (thickness,), color))


class Scene(dict):
    def __init__(self, group_type=Group):
        super().__init__()
        self.group_type = group_type

    def group(self, id, name, edition, confidence, source):
        if id in self:
            raise ValueError(f"Grup dublat {id}")
        self[id] = self.group_type(name, edition, confidence, source)
        return self[id]


class StreetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scene = Scene()
        cls.result = build(cls.scene)
        cls.parts = [(key, p) for key, g in cls.scene.items() for p in g.parts]

    def test_api(self):
        self.assertIsNone(self.result)
        self.assertLess(len(self.parts), 950)
        other = Scene()
        build(other)
        self.assertEqual(self.scene, other)
        for key, g in self.scene.items():
            self.assertRegex(key, r"^street-[a-z0-9-]+$")
            self.assertTrue(g.name and g.source and g.parts)
            self.assertEqual(g.edition, "both")
            self.assertIn(g.confidence, {"estimate", "photo"})
        for key, p in self.parts:
            with self.subTest(key=key):
                self.assertRegex(p.color, r"^#[0-9a-f]{6}$")
                self.assertTrue(all(math.isfinite(x) and x > 0 for x in p.sizes))
                self.assertTrue(math.isfinite(p.h) and p.h >= 0)
                self.assertTrue(all(math.isfinite(x) for pt in p.points for x in pt))
                if p.kind == "beam":
                    self.assertTrue(all(len(pt) == 3 for pt in p.points))
                else:
                    self.assertTrue(all(len(pt) == 2 for pt in p.points))

    def test_prisms(self):
        for key, p in self.parts:
            if p.kind != "prism":
                continue
            with self.subTest(key=key):
                self.assertGreaterEqual(len(p.points), 3)
                self.assertGreater(area(p.points), 1e-5)
                # Coordonate întregi în micrometri pentru intersecții.
                points = [(round(x * 1e6), round(z * 1e6)) for x, z in p.points]
                self.assertEqual(len(set(points)), len(points))
                for (i, (a, b)), (j, (c, d)) in combinations(enumerate(edges(points)), 2):
                    if j - i not in (1, len(points) - 1):
                        self.assertFalse(crosses(a, b, c, d), (a, b, c, d))

    def test_inclined_panels(self):
        scene = Scene(WithPanels)
        build(scene)
        parts = [p for g in scene.values() for p in g.parts]
        self.assertLess(len(parts), 950)
        self.assertEqual(list(self.scene), list(scene))
        panels = [p for p in parts if p.kind == "panel"]
        self.assertEqual(len(panels), 4 * 6 + 9 * 4 + 6)
        for p in panels:
            self.assertEqual(len(p.points), 3)
            self.assertGreater(abs(area([q[:2] for q in p.points])), .01)
            self.assertGreater(p.sizes[0], 0)
            self.assertTrue(all(math.isfinite(x) for pt in p.points for x in pt))
        roofs = [p for p in scene["street-nord"].parts if p.kind == "panel"]
        for p in roofs:
            for h, ref in zip(sorted(a[2] for a in p.points), [3.765, 4.385, 7.045], strict=True):
                self.assertAlmostEqual(h, ref)

    def test_reservations(self):
        extended = Scene(WithPanels)
        build(extended)
        for key, p in self.parts + [(k, p) for k, g in extended.items() for p in g.parts]:
            x0, x1, z0, z1 = p.bounds
            with self.subTest(key=key, bounds=p.bounds):
                self.assertTrue((-85 <= x0 and x1 <= 157 and -186 <= z0 and z1 <= -102)
                                or (1 <= x0 and x1 <= 252 and -100 <= z0 and z1 <= 49))
                # Ambele terenuri de padel și zona imediată de jur împrejur.
                self.assertFalse(x0 < -6 and x1 > -34 and z0 < -61 and z1 > -86)
                if key != "street-pavaj":
                    self.assertFalse(x0 < 235 and x1 > -25 and z0 < -23 and z1 > -35)
                    self.assertFalse(x0 < 50 and x1 > 37 and z0 < 49 and z1 > -152)
                    self.assertFalse(x0 < -9 and x1 > -54 and z0 < -103 and z1 > -111)

    def test_paving(self):
        slabs = self.scene["street-pavaj"].parts
        for p in slabs:
            self.assertEqual((p.h, p.sizes[-1]), (0, .025))
        # Trei brațe, două segmente laterale, curți nordice, curți sudice, rozetă.
        expected = 39 * (81 + 46 + 53) + 235 * 50 + 202 * 71 + 211 * 92 + 13 * 12
        self.assertAlmostEqual(sum(area(p.points) for p in slabs), expected)

    def test_inventory(self):
        expected = {f"street-{kind}-{n}" for kind, numbers in [
            ("mancare", range(1, 49)), ("cafea", range(49, 57)), ("moda", range(1, 28))]
                    for n in numbers}
        self.assertEqual({key for key in self.scene if key.split("-")[1] in
                          ("mancare", "cafea", "moda")}, expected)
        for key in expected:
            self.assertGreaterEqual(len(self.scene[key].parts), 3)
        # Centrul firmei în cadrele de control din est, sud și nord.
        for key, x, z in [("mancare-24", 212.835, -68.689), ("mancare-38", 194.352, 19.6),
                          ("cafea-54", 106, -128.752), ("moda-12", 113.5, -57.552)]:
            p = self.scene["street-" + key].parts[2]
            for i, target in enumerate((x, z)):
                self.assertAlmostEqual((p.points[4][i] + p.points[5][i]) / 2, target, places=3)

    def test_shop_clearance(self):
        # Separăm pe axele ambelor fațade, inclusiv volumele în consolă.
        outlines = {}
        for key, group in self.scene.items():
            if not key.startswith(("street-cafea-", "street-mancare-", "street-moda-")):
                continue
            yaw = next(p.yaw for p in group.parts if p.kind == "box")
            c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
            outlines[key] = ([(c, s), (-s, c)], group.parts)

        def limits(parts, u, v):
            values = []
            for p in parts:
                r = p.sizes[0] if p.kind == "cylinder" else 0
                for x, z in p.points:
                    mid = x * u + z * v
                    values.extend((mid - r, mid + r))
            return min(values), max(values)

        for left, right in combinations(outlines, 2):
            axes1, parts1 = outlines[left]
            axes2, parts2 = outlines[right]
            for axis in axes1 + axes2:
                a, b = limits(parts1, *axis)
                c, d = limits(parts2, *axis)
                if b < c or d < a:
                    break
            else:
                self.fail(f"Suprapunere comercială între {left} și {right}")

    def test_menu_positions(self):
        for number in (18, 41, 47, 48):
            parts = self.scene[f"street-mancare-{number}"].parts
            menus = [p for p in parts if p.kind == "box" and p.sizes[2] == 1.84]
            self.assertEqual(len(menus), 4)
            a, b, _, _ = parts[1].bounds
            if number == 18:
                self.assertAlmostEqual(b - a, 10.35)
            for p, ratio in zip(menus, (.14, .46, .56, .96), strict=True):
                x = sum(p.bounds[:2]) / 2
                self.assertAlmostEqual((x - a) / (b - a), ratio if number < 47 else 1 - ratio)

    def test_sunshades(self):
        for x in (82, 110, 161, 196):
            g = self.scene[f"street-umbrar-{x}"]
            self.assertEqual(g.confidence, "photo")
            self.assertEqual(g.parts[0].sizes, (.44, 3.98))
            self.assertEqual(g.parts[1].sizes, (.88, .074))
            tips = [p.points[1] for p in g.parts if p.kind == "beam"]
            self.assertEqual(len(tips), 6)
            for i, tip in enumerate(tips):
                self.assertAlmostEqual(math.dist((x, -19.54), tip[:2]), 3.9)
                self.assertAlmostEqual(tip[2], 6.275)
                self.assertAlmostEqual(math.dist(tip, tips[i - 1]), 3.9)

    def test_stages(self):
        seats = self.scene["street-fool-gradene"].parts
        stairs = [p.h + p.sizes[0] - .025 for p in seats if p.color == "#ffc521"]
        self.assertEqual(len(stairs), 3 * 16)
        for i in range(1, 17):
            self.assertEqual(sum(math.isclose(i * .18, h) for h in stairs), 3)
        self.assertEqual(len([p for p in seats if p.color == "#b47448"]), 4 * 8)
        scene = self.scene["street-fool-scena"].parts
        self.assertEqual(scene[0].sizes[:2], (15, 8.24))
        screen, = [p for p in scene if math.isclose(p.sizes[0], 6.3)]
        self.assertAlmostEqual(screen.sizes[-1], 29.4 * 15 / 110)
        self.assertAlmostEqual(screen.bounds[2], 45.51)
        square = self.scene["street-piateta"].parts
        self.assertEqual([p.sizes[0] for p in square[:3]], [5.81, 5.23, 4.81])
        self.assertTrue(all(p.points == [(133, 6)] for p in square[:3]))


if __name__ == "__main__":
    unittest.main()
