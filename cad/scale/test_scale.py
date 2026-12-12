"""Probe locale pentru secțiuni, citirea marcajelor și convenția de rotație."""

import contextlib
import importlib.util
import io
import math
import statistics
import unittest

from cad.scale import check


class ScaleTests(unittest.TestCase):
    def test_grid_axis_and_signed_distance(self):
        x9, y9 = check.local(*check.P9)
        x32, y32 = check.local(*check.P32)
        self.assertAlmostEqual(x9, 260)
        self.assertAlmostEqual(x32, 260)
        self.assertAlmostEqual(y9, 206.124104, places=6)
        self.assertAlmostEqual(y9, -y32)
        self.assertLess(check.local(*check.CORNERS[16][:2])[0], x9)

    def test_segment_never_extrapolates(self):
        a, b = (-2, -3), (2, 5)
        self.assertEqual(check.cut(a, b, 0, 0), 1)
        self.assertEqual(check.cut(b, a, 1, 0), -.5)
        self.assertEqual(check.cut(a, b, 0, -2), -3)
        with self.assertRaises(ValueError):
            check.cut(a, b, 0, 3)
        with self.assertRaises(ValueError):
            check.cut((0, 1), (0, 3), 0, 0)

    def test_other_raster_refused(self):
        with self.assertRaisesRegex(ValueError, "PDF diferit"):
            check.measure_scan(b"%PDF-1.4")

    def test_missing_dashes_and_outlier(self):
        # Linie fictivă u = 2v + 1, un gol la fiecare al treilea rând și o pată.
        pixels = {(u, v): (int(v % 3 != 0 and u == 2 * v + (6 if v == 5 else 1)),)
                  for v in range(60) for u in range(-5, 126)}
        line = check.fit(pixels, 0, 60, lambda v: 2 * v + 1, 6, bool)
        self.assertAlmostEqual(line[0], 2)
        self.assertAlmostEqual(line[1], 1)
        with self.assertRaisesRegex(ValueError, "Prea puține"):
            check.fit(pixels, 0, 60, lambda v: 2 * v + 1, 6, lambda value: False)

    def test_scale_independent_of_chord_length(self):
        # 160 px între marcajele aflate la 80 m. Schimbăm numai lungimea coardei.
        lines = ((0, 10), (0, 170), (0, 100), (0, 1080), (0, 100), (0, 860))
        for half in (110, 305):
            obs = check.scan_sections(*lines, (1200, 500 - half), (1200, 500 + half))
            self.assertEqual(obs["px/m"], 2)
            self.assertEqual(obs["P9–P32"], half)
            self.assertEqual(obs["est"] - obs["vest"], 490)
            self.assertEqual(obs["nord"] - obs["sud"], 380)

    def test_geographic_sections(self):
        nodes = check.observations()
        self.assertEqual(len(nodes), 19)
        for e, n, node in check.CORNERS.values():
            self.assertLess(math.dist((e, n), nodes[node][1]), 5)
        result = check.sections(nodes)
        for name, value in (("CF", -322.513), ("vest", -292.806), ("est", 213.410),
                            ("sud", -176.061), ("nord", 200.986)):
            self.assertAlmostEqual(result[name], value, places=3)

    @unittest.skipUnless(importlib.util.find_spec("pyproj"), "control opțional cu pyproj")
    def test_epsg_vs_old_rotation_convention(self):
        with contextlib.redirect_stdout(io.StringIO()):
            errors = check.verify_proj(check.observations())
        before, after = zip(*errors)
        self.assertEqual(len(errors), 10)
        self.assertAlmostEqual(statistics.median(before), 37.942, places=3)
        self.assertAlmostEqual(statistics.median(after), 1.160, places=3)
