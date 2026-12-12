"""Verifică ieșirea publică a sectorului, fără motor CAD, fișiere sau rețea."""

from dataclasses import dataclass, field
from math import cos, dist, hypot, isfinite, radians, sin, sqrt
from unittest import TestCase

from cad.rides import build
from cad.rides.wheel import wheel


def validate(color, sizes, coordinates):
    if (len(color) != 7 or color[0] != "#" or any(c not in "0123456789abcdef" for c in color[1:])
            or not all(isfinite(x) and x > 0 for x in sizes)
            or not all(isfinite(x) for x in coordinates)):
        raise ValueError((color, sizes, coordinates))


def check_polygon(points):
    if len(points) < 3 or len(set(map(tuple, points))) != len(points):
        raise ValueError("Vârfuri insuficiente sau repetate")
    edges = list(zip(points, points[1:] + points[:1]))

    def turn(a, b, p):
        return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])

    if sum(turn(points[0], a, b) for a, b in edges) <= 1e-8:
        raise ValueError("Arie nulă sau contur invers")
    for i, (a, b) in enumerate(edges):
        for c, d in edges[i + 2:]:
            if a == d:
                continue
            if any(max(a[k], b[k]) < min(c[k], d[k]) or max(c[k], d[k]) < min(a[k], b[k])
                   for k in (0, 1)):
                continue
            if turn(a, b, c) * turn(a, b, d) <= 0 and turn(c, d, a) * turn(c, d, b) <= 0:
                raise ValueError("Contur autointersectat")


@dataclass
class Group:
    name: str
    edition: str
    confidence: str
    source: str
    boxes: list = field(default_factory=list)
    beams: list = field(default_factory=list)
    hoops: list = field(default_factory=list)
    cylinders: list = field(default_factory=list)
    prisms: list = field(default_factory=list)
    bounds: list = field(default_factory=list)

    def extent(self, center, half):
        self.bounds.append(tuple((p - r, p + r) for p, r in zip(center, half, strict=True)))

    def box(self, x, z, h, w, d, height, color, yaw=0):
        validate(color, (w, d, height), (x, z, h, yaw))
        c, s = abs(cos(radians(yaw))), abs(sin(radians(yaw)))
        self.extent((x, z, h + height / 2), ((w*c + d*s)/2, (w*s + d*c)/2, height/2))
        self.boxes.append((x, z, h, w, d, height, yaw))

    def cylinder(self, x, z, h, r, height, color):
        validate(color, (r, height), (x, z, h))
        self.extent((x, z, h + height / 2), (r, r, height / 2))
        self.cylinders.append((x, z, h, r, height))

    def beam(self, a, b, radius, color):
        length = dist(a, b)
        validate(color, (radius, length), (*a, *b))
        half = [abs(u-v)/2 + radius * sqrt(max(0, 1-((u-v)/length)**2)) for u, v in zip(a, b)]
        self.extent([(u+v)/2 for u, v in zip(a, b)], half)
        self.beams.append((a, b, radius))

    def hoop(self, center, radius, tube, normal, color):
        validate(color, (radius - tube, tube), (*center, *normal))
        if abs(hypot(*normal) - 1) > 1e-9:
            raise ValueError("Normală neunitară")
        self.extent(center, [tube + radius * sqrt(1 - n*n) for n in normal])
        self.hoops.append((center, radius, tube, normal))

    def prism(self, points, h, height, color):
        validate(color, (height,), (h, *(v for p in points for v in p)))
        check_polygon(points)
        self.bounds.append((*((min(axis), max(axis)) for axis in zip(*points)), (h, h + height)))
        self.prisms.append((points, h, height))


class Scene(dict):
    group_type = Group

    def group(self, id, name, edition, confidence, source):
        if id in self:
            raise ValueError("Grup duplicat")
        self[id] = self.group_type(name, edition, confidence, source)
        return self[id]


@dataclass
class ExtendedGroup(Group):
    panels: list = field(default_factory=list)

    def panel(self, points, thickness, color):
        validate(color, (thickness,), (v for p in points for v in p))
        check_polygon([p[:2] for p in points])
        axes = [*zip(*points)]
        self.bounds.append(tuple((min(axis), max(axis) + (thickness if i == 2 else 0))
                                 for i, axis in enumerate(axes)))
        self.panels.append((points, thickness))

    def sphere(self, x, z, h, r, color):
        validate(color, (r,), (x, z, h))
        self.extent((x, z, h), (r, r, r))


class RidesTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scene = Scene()
        cls.result = build(cls.scene)

    def test_contract(self):
        self.assertIsNone(self.result)
        repeat = Scene()
        build(repeat)
        self.assertEqual(self.scene, repeat)
        self.assertLess(sum(len(g.bounds) for g in self.scene.values()), 800)
        for key, g in self.scene.items():
            self.assertRegex(key, r"^rides-[a-z0-9]+(-[a-z0-9]+)*$")
            self.assertTrue(g.name and g.source and g.bounds)
            self.assertEqual(g.edition, "both")
            self.assertIn(g.confidence, {"photo", "estimate"})

    def test_double_rejects_bad_geometry(self):
        g = Scene().group("rides-test", "Probă", "both", "estimate", "Test")
        with self.assertRaises(ValueError):
            g.beam((0, 0, 1), (0, 0, 1), 0.1, "#ffffff")
        with self.assertRaises(ValueError):
            g.prism([(0, 0), (3, 0), (0, 2), (2, 1)], 0, 1, "#ffffff")
        with self.assertRaises(ValueError):
            g.hoop((0, 0, 0), 0.1, 0.2, (0, 0, 1), "#ffffff")

    def test_zones(self):
        # Zona roții a fost revizuită după survol în rides.test.mjs.
        zones = {
            (-166, -139, -57, -37): "roata cabine peron",
            (-205, -65, -99, -45): "terase",
            (-199, -90, -190, -104): "pendul banci carusel leagane pista masinute standuri",
            (130, 247, 60, 183): ("gonflabile intrari rodeo escalada umbrare rampe piste cupa "
                                  "platforma tobogane cupola portic vr"),
        }
        seen = {"rides-pavaje"}
        for (x0, x1, z0, z1), names in zones.items():
            for name in names.split():
                key = "rides-" + name
                seen.add(key)
                for (a, b), (c, d), (bottom, top) in self.scene[key].bounds:
                    self.assertTrue(x0 <= a < b <= x1 and z0 <= c < d <= z1, (key, a, b, c, d))
                    self.assertGreaterEqual(bottom, -1e-8, key)
                    self.assertLessEqual(top, 35.1, key)
        self.assertEqual(seen, set(self.scene))
        self.assertEqual([box[:2] for box in self.scene["rides-pavaje"].bounds],
                         [((-205, -65), (-99, -45)), ((-199, -90), (-190, -104)),
                          ((130, 247), (60, 183))])

    def test_surveyed_hub_and_wheel(self):
        x, z, h = -152.516, -47.244, 13.152
        radius = 10.81858064516129
        frame = self.scene["rides-roata"]
        self.assertEqual(len(frame.hoops), 8)
        for side in (-1, 1):
            rings = [ring for ring in frame.hoops if (ring[0][1] - z) * side > 0]
            self.assertEqual(len(rings), 4)
            for (px, pz, ph), r, _, axis in rings:
                self.assertEqual((px, ph, axis), (x, h, (0, 1, 0)))
                self.assertAlmostEqual(pz, z + side * 1.59 * h / 21.7)
            self.assertEqual(sorted(round(v[1] / radius, 3) for v in rings), [0.195, 0.34, 0.64, 1])
        pins = [(a[0], a[2]) for a, b, _ in frame.beams if a[1] != b[1]]
        self.assertEqual(len(pins), 20)
        for i, pin in enumerate(pins):
            self.assertAlmostEqual(dist(pin, (x, h)), radius)
            self.assertAlmostEqual(dist(pin, pins[i-1]), 3.3847977514408045)
        self.assertAlmostEqual(max(b[2][1] for b in frame.bounds), 24.0402801843)

    def test_cabins_and_scale(self):
        original = Scene()
        wheel(original, (-141, -71, 21.7))
        for scene, scale in ((self.scene, 13.152 / 21.7), (original, 1)):
            cabins = scene["rides-cabine"]
            roofs = [(p, h) for p, h, thickness in cabins.prisms if len(p) == 8 and thickness < 0.2]
            self.assertEqual(len(roofs), 20)
            self.assertEqual(sum(len(p) == 6 for p, _, _ in cabins.prisms), 40)
            for points, _ in roofs:
                axis = [x for x, _ in points]
                self.assertAlmostEqual(max(axis) - min(axis), 2.71 * scale)
            platform = max(h + height for _, _, h, w, _, height, _ in scene["rides-peron"].boxes
                           if w > 10 * scale)
            self.assertAlmostEqual(min(b[2][0] for b in cabins.bounds) - platform, 0.025 * scale)

    def test_pendulum_and_swings(self):
        mast = self.scene["rides-pendul"]
        arm = max((p for p in mast.cylinders if p[:2] == (-166, -137)), key=lambda p: p[4])
        self.assertAlmostEqual(arm[4], 0.59 * 15.5)
        self.assertAlmostEqual(arm[2] + arm[4], 19)
        seats = self.scene["rides-banci"]
        self.assertEqual(sum(b[3:5] == (0.84, 0.30) for b in seats.boxes), 16)
        self.assertEqual(sum(b[3:5] == (3.94, 0.99) for b in seats.boxes), 4)
        for (x0, x1), (z0, z1), (low, _) in seats.bounds:
            if low <= 4.2:
                self.assertFalse(x0 < -166 < x1 and z0 < -137 < z1)
        swings = self.scene["rides-leagane"]
        self.assertEqual(len(swings.beams), 20)
        self.assertEqual(sum(b[3:5] == (0.74, 0.83) for b in swings.boxes), 20)
        tips = {a for a, _, _ in swings.beams}
        self.assertEqual(len(tips), 10)
        for tip in tips:
            self.assertAlmostEqual(dist(tip, (-113, -129, 21.1)), 5.45)
            pair = [b for a, b, _ in swings.beams if a == tip]
            self.assertEqual(len(pair), 2)
            center = tuple((u + v) / 2 for u, v in zip(*pair))
            self.assertAlmostEqual(dist(tip, center), 7.3)
            self.assertAlmostEqual(center[2], 15.09229843, places=6)

    def test_vehicles(self):
        cars = [b for b in self.scene["rides-masinute"].boxes if b[3] == 1.52]
        self.assertEqual(len(cars), 12)
        for i, (x, z, _, _, _, _, yaw) in enumerate(cars):
            a, b = (13, 7) if i < 8 else (7, 3)
            self.assertAlmostEqual(((x + 119) / a)**2 + ((z + 171.3) / b)**2, 1)
            self.assertAlmostEqual((x + 119) * -sin(radians(yaw)) / a**2 +
                                   (z + 171.3) * cos(radians(yaw)) / b**2, 0)

    def test_hype_play(self):
        self.assertEqual(self.scene["rides-gonflabile"].boxes[0][:5], (180, 136, 0.025, 68, 16))
        self.assertEqual(len(self.scene["rides-umbrare"].prisms), 11)
        self.assertEqual(len(self.scene["rides-escalada"].beams), 10)
        self.assertAlmostEqual(max(b[2][1] for b in self.scene["rides-escalada"].bounds), 14.015)
        self.assertEqual(len([b for b in self.scene["rides-rodeo"].boxes if b[3] == 9.42]), 2)
        self.assertEqual([round(b[2] + b[5], 2) for b in self.scene["rides-platforma"].boxes
                          if b[1] == 66.59], [11.89, 12.29, 9.94, 14.39, 13.42, 13.79, 12.19])
        ramps = self.scene["rides-rampe"].beams
        self.assertEqual(len({a[0] for a, b, _ in ramps if a[1] == 69 and b[1] > 69}), 10)
        self.assertEqual(len(self.scene["rides-cupa"].hoops), 4)
        for key in ("rides-tobogane", "rides-piste"):
            self.assertEqual(len({a[0] for a, _, _ in self.scene[key].beams if a[1] == 69}), 5)
        for x, z in ((179, 145), (185.3, 124.44)):
            for key in ("rides-intrari", "rides-gonflabile"):
                for (u, v), (a, b), (low, high) in self.scene[key].bounds:
                    self.assertFalse(u < x < v and a < z < b and low < 2.4 < high)
        dome = self.scene["rides-cupola"]
        self.assertAlmostEqual(max(b[2][1] for b in dome.bounds), 9.748)
        self.assertEqual(self.scene["rides-vr"].cylinders[0][:2], (233, 83))
        self.assertEqual(sum(b[3] == 1.56 for b in self.scene["rides-vr"].boxes), 8)
        self.assertEqual(sum(b[3] == 0.97 for b in self.scene["rides-vr"].boxes), 4)

    def test_sloping_surfaces(self):
        extended = Scene()
        extended.group_type = ExtendedGroup
        build(extended)
        self.assertEqual({k: len(v.bounds) for k, v in self.scene.items()},
                         {k: len(v.bounds) for k, v in extended.items()})
        panels = extended["rides-piste"].panels
        self.assertEqual(len(panels), 12)
        heights = {z: round(h + thickness, 3) for pts, thickness in panels for _, z, h in pts}
        self.assertEqual(heights, {69: 9.95, 76: 7.25, 77: 7.18, 84: 4.12,
                                  85.2: 4.03, 94: 0.23, 98: 0.23})
        for g in extended.values():
            self.assertGreaterEqual(min(b[2][0] for b in g.bounds), -1e-8)
