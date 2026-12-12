"""Probe locale pentru Exercițiu · Reconstrucție 3D. Fără rețea sau randare."""

import csv
import io
from types import SimpleNamespace
import unittest

from PIL import Image

if __package__:
    from . import tonuri as t
else:
    import tonuri as t


class FotometrieRelativa(unittest.TestCase):
    def test_srgb_si_luminanta_pe_pixeli(self):
        for cod, y in ((0, 0), (10, 0.00303527), (11, 0.00334654), (128, 0.21586050), (255, 1)):
            self.assertAlmostEqual(t.liniar(cod), y, places=7)
        im = Image.new("RGB", (4, 1), "white")
        im.putdata([(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 255)])
        r = t.statistici(im, [0, 0, 3, 1])
        self.assertEqual((r["r50"], r["g50"], r["b50"]), (0, 0, 0))
        self.assertEqual(r["y50"], 0.2126)
        self.assertEqual((r["max250_pct"], r["min250_pct"]), (100, 0))

    def test_interpolare_limite_si_miez(self):
        im = Image.new("RGB", (3, 3), "black")
        im.putpixel((1, 1), (255, 255, 255))
        r = t.statistici(im, [0, 0, 3, 3])
        self.assertEqual((r["y50"], r["y90"], r["y50_miez"]), (0, 0.2, 1))
        self.assertEqual((r["max5_pct"], r["min250_pct"]), (88.889, 11.111))
        self.assertEqual(t.statistici(im, [1, 1, 3, 2])["r50"], 127.5)
        for zona in ([-1, 0, 2, 2], [1, 0, 1, 1], [1, 0, 2, 4], [1.5, 0, 2, 2]):
            with self.assertRaises(ValueError):
                t.statistici(im, zona)

    def test_intrare_curba_si_semn(self):
        for exponent in (0.47, 0.46, 0.455):
            for cod in (6, 42, 127.5, 223, 249):
                c = t.intrare_curba(cod, exponent)
                q = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14)
                self.assertAlmostEqual(255 * q ** exponent, cod, delta=0.005)
        self.assertEqual(t.intrare_curba(250, 0.47), "")
        self.assertEqual((t.trepte(0.1, 0.2), t.trepte(0.2, 0.1)), (-1, 1))
        self.assertEqual(t.trepte(0.7, 0.0003), "")

    def test_amprenta_dimensiuni_si_alpha(self):
        buf = io.BytesIO()
        im = Image.new("RGBA", (8, 8), "white")
        im.putpixel((0, 0), (0, 0, 0, 0))
        im.save(buf, format="PNG")
        date, zone = buf.getvalue(), {"led": [1, 1, 8, 8]}
        self.assertEqual(t.masoara(date, zone, [8, 8])["led"]["y50"], 1)
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            t.masoara(date, zone, sha256="0" * 64)
        with self.assertRaisesRegex(ValueError, "Rezoluție"):
            t.masoara(date, zone, [9, 8])
        with self.assertRaisesRegex(ValueError, "transparenți"):
            t.masoara(date, {"led": [0, 0, 2, 2]})


class DateLocale(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (t.AICI / "masuratori.csv").open(encoding="utf-8") as f:
            cls.randuri = list(csv.DictReader(f))
        cls.date = {(r["cadru"], r["zona"]): r for r in cls.randuri}

    def test_acoperire_si_ordine(self):
        self.assertEqual(len(self.date), len(self.randuri))
        self.assertEqual(len(self.date), sum(len(c["zone"]) for c in t.CADRE.values()))
        self.assertEqual(len(t.CADRE), len({c["sha256"] for c in t.CADRE.values()}))
        for nume, cadru in t.CADRE.items():
            self.assertRegex(cadru["sha256"], r"^[0-9a-f]{64}$")
            w, h = cadru["dimensiuni"]
            for zona, (x, y, u, v) in cadru["zone"].items():
                r = self.date[nume, zona]
                self.assertTrue(0 <= x < u <= w and 0 <= y < v <= h)
                self.assertEqual(int(r["n"]), (u - x) * (v - y))
                ys = [float(r[k]) for k in ("y10", "y50", "y90", "y99")]
                self.assertEqual(ys, sorted(ys))
                self.assertTrue(0 <= ys[0] <= ys[-1] <= 1)

    def test_martori_din_calibrarea_arenei(self):
        # Ferestrele și medianele consemnate în ../arena/CALIBRARE.md.
        for cheie, rgb in {
            ("rock", "aripa_d"): (8, 49, 140),
            ("retro", "aripa_d"): (253, 204, 125),
            ("nebula", "sus_s"): (253, 253, 253),
            ("centrala", "arc"): (249, 183, 75.5),
            ("centrala", "pilon"): (249, 139, 80),
        }.items():
            self.assertEqual(tuple(float(self.date[cheie][c + "50"]) for c in "rgb"), rgb)

    def test_poster_din_git_si_zone_explicite(self):
        studio = t.AICI.parents[1]
        args = SimpleNamespace(studio=studio, cadru="studio-poster", consulta_public=False)
        for rand in t.recalculeaza(args):
            self.assertEqual({k: str(v) for k, v in rand.items()}, self.date[args.cadru, rand["zona"]])
        zone = {"cer": t.CADRE[args.cadru]["zone"]["cer"]}
        proba = SimpleNamespace(cadru="amurg", captura=studio / t.CADRE[args.cadru]["fisier"], zone=zone)
        (rand,) = t.compara(proba)
        self.assertEqual(rand["studio"], t.CADRE[args.cadru]["sha256"])
        self.assertEqual(rand["trepte_y50"], 0.944)

    def test_comparatii_offline(self):
        args = SimpleNamespace(cadru=None, captura=None, zone=None)
        with (t.AICI / "comparatii.csv").open(encoding="utf-8") as f:
            self.assertEqual(list(csv.DictReader(f)),
                             [{k: str(v) for k, v in r.items()} for r in t.compara(args)])


if __name__ == "__main__":
    unittest.main()
