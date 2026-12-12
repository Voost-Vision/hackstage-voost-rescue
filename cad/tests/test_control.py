"""Verificări de ansamblu, separate de validarea locală a fiecărui sector."""

import unittest
from hashlib import sha256

from PIL import Image

from cad.controls import compare, placement, sections
from cad.model import assemble, read
from cad.project import project
from cad.project.osm import reference
from cad.project.sentinel import IMAGE, ROOT, corners, pixel


class Control(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scene = assemble()

    def test_check_new_intersections(self):
        self.assertEqual(compare(self.scene), [])
        for name in ("rides-carusel", "rides-leagane"):
            self.assertNotIn(name, self.scene.groups)
        for name in ("edge-leagane", "edge-turn"):
            self.assertEqual(self.scene.groups[name].sector, "rides")

    def test_expose_simulation_limits(self):
        result = {r["group"]: r["fraction_outside"] for r in placement(self.scene)}
        self.assertGreater(result["arena-podium"], 0.65)
        self.assertGreater(result["arena-est-podium"], 0.8)
        self.assertLess(result["sport-padel-e"], 1e-8)

    def test_footprint(self):
        report = sections(project(), reference())
        self.assertAlmostEqual(report["DTAC"]["Y=0"]["span_m"], 506.7761, 3)
        self.assertAlmostEqual(report["DTAC"]["X=-200"]["span_m"], 376.8319, 3)
        self.assertAlmostEqual(report["OSM"]["Y=0"]["span_m"], 506.2164, 3)
        self.assertAlmostEqual(report["OSM"]["X=-200"]["span_m"], 377.0465, 3)

    def test_theater(self):
        g = self.scene.groups["com-cinema"]
        self.assertAlmostEqual(g.describe()["bounds"][5], 10.68, 6)
        self.assertEqual(len([p for p in g.parts if p.kind == "prism" and p.args[2] == 0.146]), 48)
        self.assertEqual(len([p for p in g.parts if p.kind == "prism" and p.args[2] == 8.16]), 32)

    def test_satellite(self):
        meta = read(ROOT / "sentinel.json")
        with Image.open(IMAGE) as im:
            self.assertEqual(im.size, (160, 160))
            self.assertEqual(sha256(im.tobytes()).hexdigest(), meta["sha256_rgb"])
        self.assertLess(corners()["residual_px"], 0.01)
        self.assertTrue(all(76 < u < 84 for u in pixel(0, 0)))
