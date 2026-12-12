import math
import tempfile
import unittest
from hashlib import sha256
from pathlib import Path

from shapely import Polygon

from cad.project import local, project, stereo
from cad.project.context import context
from cad.project.geodesy import geographic
from cad.project.maps import source_plan
from cad.project.osm import reference
from cad.project.studies import market_model, schedule_model, site_model


class ProjectTest(unittest.TestCase):
    def setUp(self):
        self.p = project()

    def test_numeric_tables(self):
        for file, expected in zip(
            ["contur", "corpuri", "bilant"],
            [
                "c2c1ce4c45b9d3d4642575d0a0fbaa56d055f9cf3b8bc3e14fb4b43054ef604b",
                "10979878c782db2b95186fe445c71e2864c9fe47c820bd65210708d4ec704077",
                "34926ac568c40385491f990f43de5f4da800143e06f13d0b0c66a3fca33b3ede",
            ],
            strict=True,
        ):
            self.assertEqual(
                sha256(Path(__file__).with_name(file + ".csv").read_bytes()).hexdigest(), expected
            )
        self.assertAlmostEqual(self.p["area_delta_m2"], 11.5229263)
        self.assertEqual(self.p["modules_delta_m2"], -2.26)

    def test_no_axis_swap_or_rescaling(self):
        p = self.p
        self.assertEqual(p["stereo"][0], [792294.0322, 280691.5679])
        self.assertEqual(len(set(map(tuple, p["local"]))), 124)
        poly = Polygon(p["stereo"])
        self.assertTrue(poly.is_valid)
        self.assertAlmostEqual(poly.area, 200510.5229263, 6)
        self.assertAlmostEqual(poly.length, 3689.1099602, 6)
        self.assertLess(max(p["control_deltas_m"]), 0.08)
        for a, b in zip(p["local"], p["stereo"], strict=True):
            self.assertLess(math.dist(a, local(*b, p["frame"])), 1e-8)
            self.assertLess(math.dist(b, stereo(*a, p["frame"])), 1e-8)
        self.assertAlmostEqual(Polygon(p["local"]).length, poly.length, 7)
        self.assertAlmostEqual(p["intersection_studio_m2"] + p["studio_outside_m2"], 520 * 400)

    def test_wgs84(self):
        geo, report = geographic()
        self.assertTrue(
            all(Polygon(e["geometry"]["coordinates"][0]).exterior.is_ccw for e in geo["features"])
        )
        self.assertLess(math.dist(report["parcel_P9_P32_lonlat"][0], (28.647544115, 43.965099906)), 1e-8)
        self.assertLess(report["roundtrip_max_m"], 0.001)
        self.assertTrue(all(38 < x < 39 for x in report["change_from_studio_m"]))

    def test_registry(self):
        groups = list(schedule_model().groups.values())
        self.assertEqual(len(groups), 67)
        for g, b in zip(groups, self.p["buildings"], strict=True):
            _x, _z, _y, w, d, h, _ = g.parts[0].args
            self.assertAlmostEqual(w * d, float(b["AC_m2"]))
            self.assertEqual(h, float(b["Hmax_m"]))
            self.assertEqual(g.id, "echivalent-" + b["corp"].lower())
        self.assertEqual(sorted(self.p["counts"].values()), [2, 2, 6, 57])
        self.assertAlmostEqual(
            Polygon(site_model().groups["dtac-contur"].parts[0].args[0]).area, self.p["area_m2"]
        )

    def test_market(self):
        g = market_model().groups
        p = g["retail-placa"].parts[0]
        self.assertAlmostEqual(p.args[3] * p.args[4], 1211.60)
        self.assertEqual(len([k for k in g if "anexa" in k]), 6)
        self.assertAlmostEqual(
            sum(
                q.parts[0].args[3] * q.parts[0].args[4]
                for k, q in g.items()
                if "anexa" in k and not q.parts[0].args[2]
            ),
            75,
        )
        pts = g["retail-pvc"].parts[0].args[0]
        self.assertAlmostEqual((pts[1][2] - pts[0][2]) / (pts[1][0] - pts[0][0]), 0.325)

    def test_osm_is_distinct(self):
        m = reference()
        self.assertEqual(m["control"]["features"]["walk"], 19)
        self.assertTrue(0.94 < m["control"]["overlap_fraction"] < 0.95)
        self.assertEqual(len(context().groups), 8)
        with tempfile.TemporaryDirectory() as d:
            for name, key, ref in [("ref", "local", m), ("official", "stereo", None)]:
                report = source_plan(Path(d) / (name + ".dxf"), self.p, ref, key)
                self.assertEqual(report["dtac_vertices"], 124)
                self.assertLess(report["dtac_max_delta_m"], 1e-9)
