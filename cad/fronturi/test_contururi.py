"""Verifică inventarul local fără imaginea de referință."""

import csv
import math
import unittest
from itertools import combinations, product
from pathlib import Path


def dreptunghi(u, v, latime, adancime, unghi):
    t = math.radians(unghi)
    c, s = math.cos(t), math.sin(t)
    colturi = [
        (u + a * c - b * s, v + a * s + b * c)
        for a, b in product((-latime / 2, latime / 2), (-adancime / 2, adancime / 2))
    ]
    return colturi, [(c, s), (-s, c)]


def separate(a, b):
    # Muchiile se pot atinge. Tolerăm doar zgomotul numeric.
    for dx, dy in a[1] + b[1]:
        pa = [x * dx + y * dy for x, y in a[0]]
        pb = [x * dx + y * dy for x, y in b[0]]
        if min(max(pa), max(pb)) - max(min(pa), min(pb)) <= 1e-8:
            return True
    return False


class Inventar(unittest.TestCase):
    def test_contururi(self):
        corpuri = {}
        with Path(__file__).with_name("contururi.csv").open(encoding="utf-8", newline="") as f:
            randuri = csv.reader(f)
            self.assertEqual(next(randuri), [
                "id", "nume", "u", "v", "latime_px", "adancime_px", "unghi_grade"
            ])
            for cod, nume, *valori in randuri:
                self.assertTrue(cod.strip() and nume.strip())
                self.assertNotIn(cod, corpuri)
                u, v, w, h, t = map(float, valori)
                self.assertTrue(0 < h <= w and 0 <= t < 180, cod)
                corpuri[cod] = dreptunghi(u, v, w, h, t)
                for x, y in corpuri[cod][0]:
                    self.assertTrue(0 <= x <= 3840 and 0 <= y <= 2016, cod)
        self.assertTrue(corpuri)
        for a, b in combinations(corpuri, 2):
            self.assertTrue(separate(corpuri[a], corpuri[b]), f"{a} și {b} se suprapun")


if __name__ == "__main__":
    unittest.main()
