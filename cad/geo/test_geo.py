"""Probe offline pentru inventar, geometrie și încadrarea în platou."""

import hashlib
import math
import unittest
from itertools import combinations, pairwise
from pathlib import Path

from cad.geo import _read_mm, parcel


SOURCE = Path(__file__).with_name("114172.csv").read_text(encoding="ascii")


def _intersect(a, b, c, d):
    """Intersecție inclusiv la capete și în cazul coliniar, în mm întregi."""
    for i in (0, 1):
        if max(a[i], b[i]) < min(c[i], d[i]) or max(c[i], d[i]) < min(a[i], b[i]):
            return False

    def side(p, q, r):
        return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])

    return (side(a, b, c) * side(a, b, d) <= 0
            and side(c, d, a) * side(c, d, b) <= 0)


class ParcelTests(unittest.TestCase):
    def test_inventory(self):
        # Amprenta celor 67 de rânduri verificate pe pp. 14–15, cu antet și LF.
        self.assertEqual(hashlib.sha256(SOURCE.encode("ascii")).hexdigest(),
                         "dce39e701e075ab73b0eaaba6b896a3edebdfc8077b0265aec7c5327d06f7d43")
        stereo = parcel()["stereo"]
        rows = SOURCE.splitlines()[1:]
        self.assertEqual(len(stereo), 67)
        for i, (row, pair) in enumerate(zip(rows, stereo, strict=True), 1):
            number, north, east = row.split(",")
            self.assertEqual(int(number), i)
            self.assertEqual(pair, [float(east), float(north)])
        self.assertEqual(stereo[28:30], [[792641.453, 280170.996], [792685.727, 280157.407]])
        self.assertEqual(stereo[8], [792816.731, 280511.729])
        self.assertEqual(stereo[31], [792674.222, 280124.896])

    def test_invalid_inventories(self):
        for old, new in (("X_N_m,Y_E_m", "Y_E_m,X_N_m"), ("30,280157", "31,280157"),
                         ("67,280576.341", "67,280576.342"), ("792636.965", "792636.9655"),
                         ("35,280158.844,792636.965", "35,280158.841,792636.973")):
            with self.subTest(change=new), self.assertRaises(ValueError):
                _read_mm(SOURCE.replace(old, new).splitlines())
        with self.assertRaises(ValueError):
            _read_mm(SOURCE.splitlines()[:-1])

    def test_simple_ring(self):
        edges = list(pairwise(_read_mm(SOURCE.splitlines())))
        for (i, (a, b)), (j, (c, d)) in combinations(enumerate(edges), 2):
            if j != i + 1 and (i, j) != (0, len(edges) - 1):
                self.assertFalse(_intersect(a, b, c, d), (i + 1, j + 1))

    def test_scale_and_winding(self):
        data = parcel()
        self.assertEqual(data["area_m2"], 53719.4631985)
        for ring in (data["stereo"], data["local"]):
            self.assertEqual(len(ring), 67)
            self.assertEqual(ring[0], ring[-1])
            self.assertEqual(len(set(map(tuple, ring))), 66)
            lengths = [math.dist(a, b) for a, b in pairwise(ring)]
            self.assertAlmostEqual(math.fsum(lengths), 1619.435301841, places=7)
            self.assertEqual(lengths.index(min(lengths)), 33)  # 34 → 35
            self.assertAlmostEqual(lengths[33], math.sqrt(73) / 1000, places=9)
            # Arie prin trapeze, cu originea deplasată în primul vârf.
            area = math.fsum((x - u) * (y + v - 2 * ring[0][1]) / 2
                             for (x, y), (u, v) in pairwise(ring))
            self.assertAlmostEqual(area, -data["area_m2"], places=6)
        for (a, x), (b, y) in combinations(zip(data["stereo"], data["local"], strict=True), 2):
            self.assertAlmostEqual(math.dist(a, b), math.dist(x, y), places=9)

    def test_studio(self):
        points = parcel()["local"]
        for index, direction in ((8, 1), (31, -1)):
            self.assertAlmostEqual(points[index][0], 260)
            self.assertAlmostEqual(points[index][1], direction * 206.124103982)
        east, north = zip(*points)
        self.assertAlmostEqual(min(east), 76.0113354)
        self.assertAlmostEqual(max(east), 260)
        self.assertAlmostEqual(min(north), -208.6909651)
        self.assertAlmostEqual(max(north), 240.3201922)
        outside = [i for i, (x, y) in enumerate(points[:-1], 1) if abs(x) > 260 or abs(y) > 200]
        self.assertEqual(outside, [*range(1, 10), 32, 33, 36, 37])
