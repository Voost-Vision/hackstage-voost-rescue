"""Cadre sintetice, generate integral în memorie sau într-un director temporar local."""
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import unittest
import zlib

import check_signal


GREEN = bytes.fromhex("52ff58")
BLUE = bytes.fromhex("42afff")
INK = bytes.fromhex("061d2b")
ROOT = Path(__file__).resolve().parent


def chunk(name, body=b""):
    return struct.pack(">I", len(body)) + name + body + struct.pack(">I", zlib.crc32(name + body))


def png(w, h, raw, *, rgba=False, extra=b"", compress=zlib.compress):
    header = struct.pack(">IIBBBBB", w, h, 8, 6 if rgba else 2, 0, 0, 0)
    data = compress(raw)
    mid = len(data) // 2
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + extra
            + chunk(b"IDAT", data[:mid]) + chunk(b"IDAT", data[mid:]) + chunk(b"IEND"))


def solid(color=GREEN, w=100, h=200, **options):
    return png(w, h, (b"\0" + color * w) * h, rgba=len(color) == 4, **options)


def frame(color=GREEN, *, w=100, h=200, top=0, bottom=0, left=0, right=0):
    gap = b"\0" + INK * w
    line = b"\0" + INK * left + color * (w - left - right) + INK * right
    return png(w, h, gap * top + line * (h - top - bottom) + gap * bottom)


class SignalTests(unittest.TestCase):
    def test_sunmi_with_dark_interior_marks(self):
        for color, name in [(GREEN, "green"), (BLUE, "blue")]:
            with self.subTest(name=name):
                line = b"\0" + color * 720
                mark = b"\0" + color * 180 + INK * 360 + color * 180
                image = png(720, 1440, line * 400 + mark * 432 + line * 608)
                result = check_signal.inspect(image, (720, 1440), name)
                self.assertTrue(result["ok"], result)
                self.assertEqual(result["coverage_pct"][name], 85)
                self.assertEqual(set(result["possible_system_bars_px"].values()), {0})

    def test_opaque_rgba_and_color_tolerance(self):
        # Toate cele trei canale la exact 16 unități de verde.
        image = solid(bytes.fromhex("62ef48ff"), 320, 160, extra=chunk(b"sRGB", b"\0"))
        self.assertTrue(check_signal.inspect(image, (320, 160), "green")["ok"])
        self.assertTrue(check_signal.inspect(solid(bytes.fromhex("32bfefff")), expect="blue")["ok"])
        self.assertFalse(check_signal.inspect(solid(bytes.fromhex("63ff58")))["ok"])

    def test_all_scanline_filters(self):
        # Verde constant. Prima linie este brută, următoarele folosesc rândul anterior.
        zero = bytes(3 * 100)
        sub = GREEN + zero[3:]
        average = bytes(value - value // 2 for value in GREEN) + zero[3:]
        raw = (b"\0" + GREEN * 100 + b"\1" + sub + b"\2" + zero
               + b"\3" + average + b"\4" + zero) * 40
        self.assertEqual(check_signal.inspect(png(100, 200, raw))["coverage_pct"]["green"], 100)
        # Paeth cu vecinii diferiți, inclusiv egalități.
        for a, b, c in [(0, 100, 75), (0, 90, 60), (90, 0, 60), (4, 5, 0)]:
            closest = min([a, b, c], key=lambda v: abs(a + b - c - v))
            self.assertEqual(check_signal.paeth(a, b, c), closest)

    def test_each_outer_line_is_required(self):
        for side in ("top", "bottom", "left", "right"):
            with self.subTest(side=side):
                result = check_signal.inspect(frame(**{side: 1}))
                self.assertFalse(result["ok"])
                self.assertIn(side, result["reasons"])
                self.assertEqual(result["edges"][side]["outer_pct"], 0)
                self.assertEqual(result["possible_system_bars_px"][side], 1)

    def test_bars_count_even_with_high_coverage(self):
        result = check_signal.inspect(frame(BLUE, w=720, h=1440, top=48, bottom=96))
        self.assertFalse(result["ok"])
        self.assertEqual(result["coverage_pct"]["blue"], 90)
        self.assertEqual(result["possible_system_bars_px"],
                         {"top": 48, "bottom": 96, "left": 0, "right": 0})

    def test_thin_outer_frame_cannot_hide_missing_margins(self):
        green = b"\0" + GREEN * 100
        dark = b"\0" + INK * 100
        result = check_signal.inspect(png(100, 200, green + dark * 4 + green * 195))
        self.assertIn("top", result["reasons"])
        self.assertEqual(result["edges"]["top"]["outer_pct"], 100)

    def test_corner_gap_with_good_side_averages(self):
        green = b"\0" + GREEN * 100
        missing = b"\0" + GREEN * 97 + INK * 3
        result = check_signal.inspect(png(100, 200, green * 194 + missing * 6))
        self.assertEqual(result["reasons"], ["bottom_right"])
        self.assertEqual(result["corners_pct"]["bottom_right"], 0)

    def test_compact_signal_and_no_signal(self):
        for data in (frame(bottom=185), frame(BLUE, right=90), solid(INK)):
            result = check_signal.inspect(data)
            self.assertIn("coverage", result["reasons"])
            self.assertIsNone(result["possible_system_bars_px"])

    def test_ambiguous_frames(self):
        for second in (2, 100):
            raw = (b"\0" + GREEN * 100) * (200 - second) + (b"\0" + BLUE * 100) * second
            result = check_signal.inspect(png(100, 200, raw))
            self.assertIn("ambiguous", result["reasons"])
            self.assertIsNone(result["candidate"])
            self.assertFalse(result["ok"])

    def test_wrong_direction_and_reencoded_crop(self):
        result = check_signal.inspect(solid(BLUE, 720, 1296), (720, 1440), "green")
        self.assertEqual(result["reasons"], ["size", "unexpected_color"])

    def test_reject_invalid_or_incomplete_png(self):
        valid = solid()
        wrong_crc = valid[:-1] + bytes([valid[-1] ^ 1])
        for data in (b"", valid[:40], valid[:-12], valid[:-1], wrong_crc, valid + b"x",
                     solid(compress=lambda raw: zlib.compress(raw)[:-1]),
                     solid(compress=lambda raw: zlib.compress(raw) + zlib.compress(raw)),
                     png(100, 200, bytes(301 * 199)), png(100, 200, bytes(301 * 201)),
                     png(100, 200, (b"\5" + GREEN * 100) * 200),
                     png(99999, 99999, b""), solid(GREEN + b"\0"),
                     solid(extra=chunk(b"tRNS", bytes(6))), solid(extra=chunk(b"acTL", bytes(8)))):
            with self.subTest(length=len(data)), self.assertRaises(ValueError):
                check_signal.inspect(data)

    def test_cli_exit_codes_and_anonymous_output(self):
        with tempfile.TemporaryDirectory(dir=ROOT) as folder:
            path = Path(folder) / "secret-local.png"
            for data, code in [(solid(BLUE), 0), (solid(), 1), (b"bad", 2), (None, 2)]:
                if data is None:
                    path.unlink()
                else:
                    path.write_bytes(data)
                result = subprocess.run(
                    [sys.executable, "-B", str(ROOT / "check_signal.py"), str(path),
                     "--size", "100x200", "--expect", "blue"],
                    capture_output=True, text=True, check=False)
                self.assertEqual(result.returncode, code, result.stderr)
                self.assertEqual(json.loads(result.stdout)["ok"], code == 0)
                self.assertNotIn(path.name, result.stdout)
                self.assertEqual(result.stderr, "")


if __name__ == "__main__":
    unittest.main()
