"""Verificăm separarea măsurătorilor de imaginile ilustrative."""

import math
import unittest

from cad.controls import footprint
from cad.model import assemble
from cad.project import SOURCES
from cad.project.layout import ARCHIVES, fit, mapped, projected, shops


class Layout(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.master = assemble()
        cls.results = {key: mapped(key, cls.master) for key in ARCHIVES}

    def test_registration(self):
        for key, (_, r) in self.results.items():
            self.assertEqual(SOURCES[key], ARCHIVES[key]["url"])
            self.assertEqual(sum(row["used"] for row in r["controls"]), 5)
            self.assertEqual(r["independent_in_fit_only"]["count"], 4)
            self.assertAlmostEqual(
                r["independent_in_fit_only"]["median_m"], 3.042 if key == "bpmap" else 3.636, 3
            )
            for row in r["controls"]:
                self.assertAlmostEqual(math.dist(row["target"], projected(r, row["pixel"])), row["delta_m"])
            for p in r["locations"]:
                self.assertTrue(
                    all(0 <= q < n for q, n in zip(p["pixel"], ARCHIVES[key]["size"], strict=True))
                )

    def test_known_similarity(self):
        u, v = fit([{"pixel": [0, 0], "target": [3, 4]}, {"pixel": [0, -1], "target": [1, 4]}])
        self.assertAlmostEqual(abs(u - 2j), 0)
        self.assertAlmostEqual(abs(v - complex(3, 4)), 0)

    def test_structures_preserve_size(self):
        for key, (s, r) in self.results.items():
            self.assertEqual(key + "-berarie" in s.groups, key == "nbmap")
            self.assertEqual(key + "-main" in s.groups, key == "bpmap")
            self.assertIn(key + "-roata", s.groups)
            for item in r["locations"]:
                if item["id"].startswith("cupola"):
                    continue
                original = [p for g in item["groups"] for p in self.master.groups[g].parts]
                moved = s.groups[key + "-" + item["id"]].parts
                for a, b in zip(original, moved, strict=True):
                    self.assertEqual(a.kind, b.kind)
                    self.assertAlmostEqual(a.bounds()[2], b.bounds()[2], 10)
                    self.assertAlmostEqual(footprint(a)[0].area, footprint(b)[0].area, 6)

    def test_markers_are_separate(self):
        park, r = self.results["nbmap"]
        markers = [k for k in park.groups.values() if k.sector == "markers"]
        self.assertEqual(len(markers), 85)
        self.assertEqual(len({code.rstrip("b") for code, *_ in shops(r)}), 83)
        self.assertEqual(sum(k.sector == "fronturi" for k in park.groups.values()), 143)
        for key, (s, r) in self.results.items():
            self.assertEqual(sum(k.sector == "activitati" for k in s.groups.values()), 22)
            self.assertEqual(len(r["envelopes"]), 165 if key == "nbmap" else 22)
