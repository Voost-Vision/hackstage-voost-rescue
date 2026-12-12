"""Probe proprii, numai cu forme geometrice generate aici."""

import csv
import hashlib
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import frames

SCRIPT = Path(frames.__file__).resolve()
FFMPEG = ["ffmpeg", "-nostdin", "-loglevel", "error", "-cpucount", "1",
          "-filter_threads", "1", "-threads", "1"]
LEFT = (b"\xff" * 48 + b"\x00" * 48) * 54
RIGHT = (b"\x00" * 48 + b"\xff" * 48) * 54
SOFT = (b"\xff" * 44 + bytes(range(240, 0, -30)) + b"\x00" * 44) * 54
BLACK = bytes(96 * 54)


class FrameTests(unittest.TestCase):
    def setUp(self):
        frames.BUILD.mkdir(exist_ok=True)
        temp = tempfile.TemporaryDirectory(dir=frames.BUILD)
        self.addCleanup(temp.cleanup)
        self.video = Path(temp.name) / "probă locală.mkv"

    def clip(self, pixels):
        # Debut la 2 s, pauză de 60 s înaintea cadrului 3.
        subprocess.run(FFMPEG + [
            "-f", "rawvideo", "-pixel_format", "gray", "-video_size", "96x54",
            "-framerate", "4", "-i", "pipe:0", "-vf", "setpts=PTS+8+floor(N/3)*240",
            "-fps_mode", "passthrough", "-threads", "1", "-c:v", "ffv1", str(self.video),
        ], input=pixels, check=True)

    def cli(self, *args, success=True):
        result = subprocess.run([sys.executable, "-B", str(SCRIPT), *args],
                                text=True, capture_output=True)
        if not success:
            self.assertNotEqual(result.returncode, 0)
            return result.stderr
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(frames.MARK, result.stdout)
        folder = Path(result.stdout.splitlines()[-1])
        self.assertEqual(folder.parent, frames.BUILD)
        self.assertTrue(folder.name.startswith("cadre-"))
        self.addCleanup(shutil.rmtree, folder)
        return folder

    def rows(self, folder):
        with (folder / "index.csv").open(newline="", encoding="utf-8") as data:
            return list(csv.DictReader(data))

    def test_timing_selection_notes_and_pixels(self):
        self.clip(SOFT + LEFT + LEFT + BLACK + RIGHT)
        folder = self.cli("--autorizat", self.video, "--editie", "festival")
        rows = self.rows(folder)
        self.assertEqual([r["pts"] for r in rows], ["2000", "2250", "2500", "62750", "63000"])
        self.assertEqual([r["timp_relativ"] for r in rows],
                         ["00:00.000", "00:00.250", "00:00.500", "01:00.750", "01:01.000"])
        self.assertTrue(all(r["baza_timp_s"] == "1/1000" and r["marcaj"] == frames.MARK for r in rows))
        self.assertGreater(float(rows[1]["claritate"]), float(rows[0]["claritate"]))
        self.assertEqual([r["cadru"] for r in rows if r["selectie"] == "automat"], ["1", "4"])
        notes = (folder / "fisa.md").read_text(encoding="utf-8")
        for text in [frames.MARK, hashlib.sha256(self.video.read_bytes()).hexdigest(),
                     "festival", "01:01.000 · cadru 4", "plansa-01.png", *frames.SECTORS]:
            self.assertIn(text, notes)

        # Verificăm ordinea imaginilor în PNG, inclusiv prezența titlului și a legendelor.
        pixels = subprocess.check_output(FFMPEG + [
            "-i", str(folder / "plansa-01.png"), "-threads", "1",
            "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1",
        ])
        width = 1496
        self.assertGreater(max(pixels[:64 * width]), 150)
        for x, white in [(100, True), (420, False), (592, False), (912, True)]:
            self.assertEqual(pixels[200 * width + x] > 128, white)
        for x in (28, 520):
            self.assertTrue(any(max(pixels[y * width + x:y * width + x + 150]) > 150
                                for y in range(350, 390)))

    def test_portrait_with_b_frames(self):
        video = self.video.with_suffix(".mp4")
        subprocess.run(FFMPEG + [
            "-f", "lavfi", "-i", "testsrc2=s=180x320:r=30000/1001:d=1.5",
            "-c:v", "libx264", "-threads", "1", "-x264-params", "threads=1:lookahead-threads=1",
            "-bf", "2", str(video),
        ], check=True)
        folder = self.cli("--autorizat", video, "--cadru", "0", "--cadru", "44")
        rows = self.rows(folder)
        self.assertEqual([int(row["pts"]) for row in rows], [i * 1001 for i in range(45)])
        self.assertEqual(rows[-1]["baza_timp_s"], "1/30000")
        self.assertEqual(rows[-1]["timp_relativ"], "00:01.468")

    def test_pages_manual_and_preservation(self):
        self.clip(LEFT * 10)
        args = [arg for i in range(10) for arg in ("--cadru", str(i))]
        folder = self.cli(self.video, "--autorizat", *args)
        self.assertTrue((folder / "plansa-02.png").is_file())
        last = self.rows(folder)[-1]
        self.assertEqual((last["selectie"], last["plansa"], last["pozitie"]), ("manual", "2", "1"))
        (folder / "fisa.md").write_text("observație", encoding="utf-8")
        other = self.cli(self.video, "--autorizat", "--limita", "1")
        self.assertNotEqual(folder, other)
        self.assertEqual((folder / "fisa.md").read_text(encoding="utf-8"), "observație")

    def test_blank_and_bad_frame(self):
        self.clip(BLACK * 2)
        folder = self.cli("--autorizat", self.video)
        self.assertEqual(len(self.rows(folder)), 2)
        self.assertFalse(list(folder.glob("*.png")))
        self.assertIn("Niciun cadru", (folder / "fisa.md").read_text(encoding="utf-8"))
        self.assertIn("numerele", self.cli("--autorizat", self.video, "--cadru", "2", success=False))

    def test_reject_inputs(self):
        self.clip(LEFT)
        self.assertIn("--autorizat", self.cli(self.video, success=False))
        self.assertIn("festival/build", self.cli("--autorizat", SCRIPT, success=False))
        link = self.video.with_name("link.mp4")
        link.symlink_to(self.video)
        self.assertIn("fișier video", self.cli("--autorizat", link, success=False))
        broken = self.video.with_name("defect.mp4")
        broken.write_bytes(b"nu este o filmare")
        self.assertIn("decoda", self.cli("--autorizat", broken, success=False))
        prefix = hashlib.sha256(broken.read_bytes()).hexdigest()[:12]
        self.assertFalse(list(frames.BUILD.glob(f"cadre-{prefix}-*")))


if __name__ == "__main__":
    unittest.main()
