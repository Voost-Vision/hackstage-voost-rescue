"""Exerciții proprii pe primitive și pe coordonatele de integrare."""

import math
import tempfile
import unittest
from pathlib import Path

from cad.drawing import check_plan, save_parcel, save_plan
from cad.model import Scene, assemble
from cad.optics import audit
from cad.solids import bounds, inspect_step, save_step, solid


class GeometryTests(unittest.TestCase):
    def setUp(self):
        self.scene = Scene()
        self.g = self.scene.group("test-a", "Stand", "both", "estimate", "test")

    def test_bad_values_and_duplicate_ids(self):
        with self.assertRaises(ValueError):
            self.scene.group("test-a", "Stand", "park", "estimate", "test")
        with self.assertRaises(ValueError):
            self.g.box(0, 0, 0, 0, 1, 1, "#112233")
        with self.assertRaises(ValueError):
            self.g.box(float("nan"), 0, 0, 1, 1, 1, "#112233")
        with self.assertRaises(ValueError):
            self.g.beam((0, 0, 0), (0, 0, 0), 1, "#112233")
        with self.assertRaises(ValueError):
            self.g.prism([(1, 1), (-1, -1), (0, 1), (0, -1)], 0, 2, "#112233")
        with self.assertRaises(ValueError):
            self.g.hoop((0, 0, 0), 1, 2, (0, 1, 0), "#112233")
        with self.assertRaises(ValueError):
            self.g.ring(0, 0, 0, 1.1, 1.1, 0.01, "#112233")
        with self.assertRaises(ValueError):
            self.g.perforated([(0, 0), (2, 0), (2, 2), (0, 2)], [[(1, 1), (3, 1), (3, 3)]], 0, 1, "#112233")

    def test_axes_and_rotation(self):
        self.g.box(10, 30, -5, 2, 6, 9, "#f93161", 90)
        wanted = [7000, -31000, -5000, 13000, -29000, 4000]
        self.assertLess(math.dist(bounds(solid(self.g.parts[0])), wanted), 0.0001)
        self.g.beam((0, 0, 3), (4, 0, 0), 1, "#f93161")
        self.assertLess(
            math.dist(bounds(solid(self.g.parts[1])), [-600, -1000, -800, 4600, 1000, 3800]), 0.0001
        )

    def test_step_round_trip(self):
        g = self.g
        c = "#321eff"
        g.box(3, 5, 0, 2, 1, 2, c, 47)
        g.cylinder(0, -1, 0, 0.2, 9, c)
        g.prism([(1, 1), (5, 1), (5, 4), (2, 2), (1, 4)], 1, 2, c)
        g.hoop((3, 4, 5), 2, 0.15, (0, 1, 0), c)
        g.sphere(0, 0, 2, 3, c, -0.4)
        g.panel([(0, 2, 3), (2, 0, 3), (2, 2, 4)], 0.04, c)
        g.beam((3, 2, 4), (5, 3, 7), 0.2, c)
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "test.step"
            meta = save_step([g], path)
            self.assertEqual(inspect_step(path, meta)["solids"], 7)
            self.assertIn(b"test-a.007", path.read_bytes())

    def test_two_seasons_and_optical_control(self):
        scene = assemble(["sports", "commons"])
        summer = {g.id for g in scene.visible("park")}
        july = {g.id for g in scene.visible("festival")}
        self.assertEqual(sum(name.startswith("sport-glob-") for name in summer - july), 10)
        self.assertIn("com-cablu-vest", july - summer)
        self.assertIn("sport-padel-v", july & summer)
        self.assertNotIn("sport-pavilion", july)
        result = audit(scene)["frames"]
        self.assertEqual(len(result[0]["errors_px"]), 9)
        self.assertLess(result[0]["max_px"], 2.1)
        self.assertLess(max(v["max_px"] for v in result), 4)
        e = scene.groups["sport-padel-e"].parts[0].bounds()
        w = scene.groups["sport-padel-v"].parts[0].bounds()
        self.assertAlmostEqual(e[0] - w[3], 2.9192)

    def test_dxf_in_meters(self):
        scene = assemble(["sports"])
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "plan.dxf"
            save_parcel(path)
            self.assertEqual(check_plan(path)["max_parcel_error_m"], 0)
            save_plan(path, scene, "park")
            self.assertEqual(check_plan(path, scene.visible("park"))["dimensions"], 6)
