"""Probe independente de motorul de export. Rulare din rădăcina proiectului."""

import math
import re
import unittest
from itertools import combinations, pairwise
from typing import NamedTuple

from cad.main import build


def edges(points):
    return pairwise(points + points[:1])


def area(points):
    return sum(x * v - z * u for (x, z), (u, v) in edges(points)) / 2


def cross(a, b, p):
    return (b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1])


def simple(points):
    if len(set(points)) != len(points) or len(points) < 3 or area(points) <= 0:
        return False
    for (a, b), (c, d) in combinations(edges(points), 2):
        if a in (c, d) or b in (c, d):
            continue
        if any(max(a[i], b[i]) < min(c[i], d[i]) or max(c[i], d[i]) < min(a[i], b[i])
               for i in (0, 1)):
            continue
        if cross(a, b, c) * cross(a, b, d) <= 0 and cross(c, d, a) * cross(c, d, b) <= 0:
            return False
    return True


def intersections(points, x):
    """Intersecțiile conturului cu dreapta X constant, ordonate după Z."""
    return sorted(z + (x - a) * (v - z) / (b - a)
                  for (a, z), (b, v) in edges(points) if min(a, b) <= x < max(a, b))


class Solid(NamedTuple):
    kind: str
    plan: tuple
    low: float
    high: float
    color: str

    @property
    def bounds(self):
        xs, zs = zip(*self.plan)
        return min(xs), max(xs), min(zs), max(zs)


class Group(list):
    def add(self, kind, points, base, height, color):
        if height <= 0 or not re.fullmatch("#[0-9a-f]{6}", color):
            raise ValueError((kind, height, color))
        self.append(Solid(kind, tuple(points), base, base + height, color))

    def box(self, x, z, h, w, d, height, color, yaw=0):
        if min(w, d) <= 0:
            raise ValueError((w, d))
        angle = math.radians(yaw)
        c, s = math.cos(angle), math.sin(angle)
        plan = [(x + u * c - v * s, z + u * s + v * c)
                for u, v in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))]
        self.add("box", plan, h, height, color)

    def prism(self, points, h, height, color):
        if not simple(points):
            raise ValueError(points)
        self.add("prism", points, h, height, color)

    # Dreptunghiuri exterioare pentru piesele rotunde.
    def cylinder(self, x, z, h, r, height, color):
        if r <= 0:
            raise ValueError(r)
        self.add("cylinder", [(x-r, z-r), (x+r, z+r)], h, height, color)

    def beam(self, a, b, radius, color):
        length = math.dist(a, b)
        if radius <= 0 or length <= 0:
            raise ValueError((a, b, radius))
        # Capetele sunt discuri normale pe axa barei. Proiectăm raza
        # pe fiecare axă pentru a măsura și bara înclinată de la coronament.
        projections = [radius * math.sqrt(max(0, 1 - ((v-u)/length)**2)) for u, v in zip(a, b)]
        x, z, h = (min(u, v) - r for u, v, r in zip(a, b, projections))
        u, v, top = (max(u, v) + r for u, v, r in zip(a, b, projections))
        self.add("beam", [(x, z), (u, v)], h, top - h, color)

    def hoop(self, center, radius, tube, normal, color):
        if not radius > tube > 0 or not math.isclose(math.hypot(*normal), 1):
            raise ValueError((radius, tube, normal))
        x, z, h = center
        r = radius + tube
        self.add("hoop", [(x-r, z-r), (x+r, z+r)], h-r, 2*r, color)


class PanelGroup(Group):
    """Interfața extinsă a motorului din 0bf2ab3."""

    def panel(self, pts, thickness, color):
        plan = [(x, z) for x, z, _ in pts]
        if len(pts) != 3 or abs(area(plan)) < 1e-8 or thickness <= 0:
            raise ValueError(pts)
        heights = [h for _, _, h in pts]
        self.add("panel", plan, min(heights), max(heights) - min(heights) + thickness, color)


class Scene(dict):
    def __init__(self, group_type=Group):
        super().__init__()
        self.group_type = group_type

    def group(self, id, name, edition, confidence, source):
        if id in self or not re.fullmatch("main-[a-z0-9-]+", id):
            raise ValueError(id)
        if edition != "festival" or confidence not in {"estimate", "photo"} or not (name and source):
            raise ValueError((name, edition, confidence, source))
        self[id] = self.group_type()
        return self[id]


class MainTest(unittest.TestCase):
    def setUp(self):
        self.s = Scene()
        self.assertIsNone(build(self.s))

    def test_contract(self):
        again = Scene()
        build(again)
        self.assertEqual(self.s, again)
        self.assertEqual(len(self.s), 17)
        self.assertTrue(all(self.s.values()))
        self.assertLess(sum(map(len, self.s.values())), 700)
        for group in self.s.values():
            for p in group:
                self.assertTrue(all(math.isfinite(a) for pt in p.plan for a in pt))
                self.assertTrue(math.isfinite(p.high) and p.high > p.low >= 0)
        with self.assertRaises(ValueError):
            Group().prism([(0, 0), (3, 3), (0, 3), (2, 0)], 0, 1, "#ffffff")
        with self.assertRaises(ValueError):
            Group().box(1, 2, 3, 4, 0, 6, "#ffffff")

    def test_sector_and_audience(self):
        empty = [(-222, -153, -30, 126), (-127, -58, -30, 126), (-38, 252, -100, 49)]
        for a, b in ((-153, -147), (-133, -127)):
            empty.extend([(a, b, -30, 42), (a, b, 60, 126)])
        for name, group in self.s.items():
            for p in group:
                a, b, c, d = p.bounds
                self.assertTrue(-253 <= a < b <= -22 and -42 <= c < d <= 192, (name, p))
                if name != "main-sol":
                    self.assertGreaterEqual(p.low, 0.025 - 1e-8, (name, p))
                    for x, u, z, v in empty:
                        self.assertTrue(b <= x or a >= u or d <= z or c >= v, (name, p))

    def test_floor_partition(self):
        floor = self.s["main-sol"]
        self.assertTrue(all((p.low, p.high) == (0, 0.025) for p in floor))
        self.assertAlmostEqual(sum(area(p.plan) for p in floor), 210 * 226)
        xs = sorted({round(x, 8) for p in floor for x, _ in p.plan})
        self.assertEqual((xs[0], xs[-1]), (-250, -40))
        for a, b in pairwise(xs):
            for x in ((2*a+b)/3, (a+2*b)/3):
                strips = []
                for p in floor:
                    hits = intersections(p.plan, x)
                    strips.extend(zip(hits[::2], hits[1::2], strict=True))
                end = -36
                for start, stop in sorted(strips):
                    self.assertAlmostEqual(start, end)
                    end = stop
                self.assertAlmostEqual(end, 190)

    def test_leds_and_sightlines(self):
        panels = self.s["main-led-portret"] + self.s["main-led-fundal"]
        self.assertEqual(len(panels), 9)
        total = 0
        for p in panels:
            a, b, face, back = p.bounds
            self.assertAlmostEqual(back - face, 0.05)
            total += (b-a) * (p.high-p.low)
            x, h = (a+b)/2, (p.low+p.high)/2
            for name, group in self.s.items():
                for q in group:
                    if q is p or not q.low <= h <= q.high:
                        continue
                    left, right, near, far = q.bounds
                    if left < x < right and near < face and far > 95:
                        self.fail(f"Centru LED mascat la {(x, h)} de {name} {q}")
        self.assertAlmostEqual(total, 1108)

    def test_suspended_screens(self):
        anchors = self.s["main-rame-led"]
        straps = [p for p in anchors if p.kind == "beam"]
        self.assertEqual(len(straps), 8)
        for screen in self.s["main-led-portret"]:
            a, b, _, back = screen.bounds
            cables = [p for p in straps if a < p.bounds[0] < p.bounds[1] < b]
            self.assertEqual(len(cables), 2)
            for cable in cables:
                self.assertLess(cable.low, screen.high)
                self.assertGreater(cable.high, screen.high)
                self.assertTrue(back <= cable.bounds[2] <= back + 0.5)
                self.assertAlmostEqual(cable.bounds[3], 158, delta=0.1)

    def test_wings(self):
        wings = self.s["main-aripa-vest"] + self.s["main-aripa-est"]
        self.assertEqual(min(p.bounds[0] for p in wings), -211)
        self.assertEqual(max(p.bounds[1] for p in wings), -69)
        self.assertAlmostEqual(max(p.high for p in wings), 30.605)
        tips = [p.plan[1] for p in wings if p.kind == "prism" and p.high - p.low > 2]
        self.assertEqual(len(tips), 22)
        self.assertEqual({x for x, _ in tips if abs(x+140) == 46}, {-186, -94})
        self.assertEqual({x for x, z in tips if z == 141.66}, {-161.5, -118.5})

    def test_inclined_panels(self):
        scene = Scene(PanelGroup)
        build(scene)
        self.assertEqual(scene.keys(), self.s.keys())
        self.assertLess(sum(map(len, scene.values())), 700)
        panels = [p for group in scene.values() for p in group if p.kind == "panel"]
        self.assertEqual(len(panels), 23)
        triangle, = [p for p in scene["main-fronton"] if p.kind == "panel"]
        self.assertEqual(triangle.plan, ((-145.4, 140.95), (-134.6, 140.95), (-140, 146.95)))
        self.assertAlmostEqual(triangle.low, 14.925)
        self.assertAlmostEqual(triangle.high, 22.705)
        for side in ("vest", "est"):
            joints = [p for p in scene["main-aripa-" + side] if p.kind == "panel"]
            self.assertEqual(len(joints), 11)
            self.assertAlmostEqual(max(p.high for p in joints), 30.605)

    def test_runway_staircase(self):
        podium = self.s["main-podium"]
        self.assertEqual(max(p.bounds[3] for p in podium), 142)
        self.assertAlmostEqual(min(p.bounds[2] for p in podium), 97.6)
        self.assertAlmostEqual(max(p.bounds[1] for p in podium) - min(p.bounds[0] for p in podium), 10.8)
        for i in range(12):
            z = 97.75 + 0.3*i
            below = [p for p in podium if sum(v < z for v in intersections(p.plan, -140)) % 2]
            self.assertEqual(len(below), 1)
            self.assertAlmostEqual(below[0].high, 0.025 + 2.18*(i+1)/12)
        self.assertAlmostEqual(below[0].high, max(p.high for p in podium if p.kind == "prism"))

    def test_booth_stands_and_towers(self):
        self.assertIn((-151.2, -128.8, 44.07, 57.93), [p.bounds for p in self.s["main-regie"]])
        for p in self.s["main-bariere"]:
            a, b, c, d = p.bounds
            if a > -148 and b < -132:
                self.assertTrue(d <= 34.55 or c >= 64.95)
        for side, sign in (("vest", -1), ("est", 1)):
            rows = [p for p in self.s["main-tribuna-" + side]
                    if math.isclose(p.bounds[1] - p.bounds[0], 1.16)]
            self.assertEqual(len(rows), 13)
            for i, row in enumerate(sorted(rows, key=lambda p: p.high)):
                self.assertAlmostEqual(row.high, 0.025 + (i+1)*0.49)
                self.assertEqual(row.bounds[2:], (54, 110))
            landing, = [p for p in self.s["main-tribuna-" + side]
                        if p.low == 0.025 and math.isclose(p.high, 6.395) and p not in rows]
            self.assertAlmostEqual(landing.bounds[0 if sign > 0 else 1], row.bounds[1 if sign > 0 else 0])
            for name, z in (("nord", 20), ("sud", 122)):
                tower = self.s[f"main-turn-{name}-{side}"]
                points = [p.bounds for p in tower if p.kind == "cylinder"]
                self.assertEqual(len(points), 4)
                self.assertAlmostEqual(sum(a+b for a, b, _, _ in points)/8, -140 + sign*88)
                self.assertAlmostEqual(sum(c+d for _, _, c, d in points)/8, z)
                self.assertAlmostEqual(max(p.high for p in tower), 16.865)
