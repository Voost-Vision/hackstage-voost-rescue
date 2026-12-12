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

    def test_puz(self):
        from cad.project.zoning import zone_model, zones

        area = zones()
        self.assertEqual(len(zone_model().groups), 8)
        self.assertEqual(area["document_total_m2"], 201413)
        self.assertAlmostEqual(area["calculated_total_m2"], 201510.6549, 3)
        self.assertAlmostEqual(area["outside_dtac_m2"], 1000.1320, 3)
        self.assertEqual(sorted(area["inferred"]), ["E", "W"])

    def test_pavement(self):
        from math import pi

        from OCP.BRepGProp import BRepGProp
        from OCP.GProp import GProp_GProps

        from cad.project.plaza import RATIOS, estimate
        from cad.solids import solid

        p = estimate()
        self.assertAlmostEqual(p["R_m"], 12.38679, 4)
        self.assertAlmostEqual(estimate(length=32.05)["R_m"], p["R_m"] * 32.05 / 33, 6)
        g = self.scene.groups["com-inele"]
        for ring, factor in zip(g.parts[:-1], RATIOS, strict=True):
            self.assertEqual(ring.kind, "ring")
            a, b, t = ring.args[-3:]
            self.assertAlmostEqual((a + b) / 2, factor * p["R_m"])
            props = GProp_GProps()
            BRepGProp.VolumeProperties_s(solid(ring), props)
            self.assertAlmostEqual(props.Mass() / 1e9, pi * (a * a - b * b) * t, 8)

    def test_twelve_fountain_units(self):
        parts = self.scene.groups["com-fantana"].parts
        self.assertEqual(sum(p.kind == "cylinder" and p.args[3] == 0.052 for p in parts), 12)

    def test_pierced_promenade(self):
        import csv
        import tempfile
        from pathlib import Path

        from OCP.BRepGProp import BRepGProp
        from OCP.GProp import GProp_GProps
        from shapely.geometry import shape

        from cad.project.context import promenade
        from cad.project.maps import paving_plan
        from cad.project.osm import pavement, paving_data
        from cad.solids import solid

        osm = reference()
        plan = pavement(osm)
        self.assertEqual(len(plan.interiors), 18)
        self.assertAlmostEqual(plan.area, 41992.9245058, 5)
        self.assertAlmostEqual(plan.area, pavement(osm, "stereo").area, 5)
        self.assertAlmostEqual(
            plan.area, osm["control"]["paved_in_dtac_m2"] + osm["control"]["paved_outside_dtac_m2"], 5
        )
        original = promenade(osm).groups["osm-pavaj"].parts[0]
        props = GProp_GProps()
        BRepGProp.VolumeProperties_s(solid(original), props)
        self.assertAlmostEqual(props.Mass() / 1e7, plan.area, 5)
        with tempfile.TemporaryDirectory() as td:
            out = Path(td)
            paving_data(out, project())
            dxf = paving_plan(out / "pavaj.dxf", project(), osm)
            self.assertEqual(dxf["islands"], 18)
            self.assertAlmostEqual(dxf["area_m2"], plan.area, 5)
            poly = shape(read(out / "Pavaj-OSM.geojson")["features"][0]["geometry"])
            self.assertTrue(poly.is_valid and poly.exterior.is_ccw)
            self.assertEqual(len(poly.interiors), 18)
            with (out / "sectiuni-pavaj.csv").open() as fp:
                rows = list(csv.DictReader(fp))
                sect = [row for row in rows if row["Y_local_m"] == "0"]
                self.assertEqual(len(sect), 5)
                self.assertAlmostEqual(float(sect[-1]["lungime_pe_X_m"]), 24.6, 1)

    def test_commercial_area_multiples(self):
        from cad.project import commercial_rows

        rows = list(commercial_rows(project()))
        self.assertEqual(len(rows), 57)
        compatible = [r for r in rows if r["echivalent_aritmetic_3x6_m"]]
        self.assertEqual(len(compatible), 20)
        for row in compatible:
            self.assertEqual(row["echivalent_aritmetic_3x6_m"] * 18, float(row["AC_m2"]))

    def test_garden_views(self):
        from math import dist

        from cad.project.garden import controls, garden

        audit = controls()
        self.assertAlmostEqual(audit["lawn_spacing_m"][0], 30.0972, 3)
        self.assertAlmostEqual(audit["lawn_spacing_m"][1], 30.2769, 3)
        self.assertGreater(audit["deltas_m"]["cupola-dreapta"], 9)
        groups = garden().groups
        left, right = groups["gradina-ronduri"].parts
        self.assertAlmostEqual(dist(left.args[:2], right.args[:2]), audit["lawn_spacing_m"][0])
        for name in ("gradina-est", "gradina-vest"):
            self.assertEqual(sum(p.kind == "beam" for p in groups[name].parts), 65)
