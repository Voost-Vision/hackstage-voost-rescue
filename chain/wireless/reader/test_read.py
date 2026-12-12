"""Probe locale. În PATH există numai executabilul ADB fictiv creat de test."""

import hashlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch

import read

HERE = Path(__file__).resolve().parent
HEAD = b"List of devices attached\n"
MOTO = b"DEMO_SERIAL device usb:2-1 model:motorola_edge_50_ultra transport_id:5\n"
OTHER = b"OTHER_SERIAL device usb:2-2 model:V2 transport_id:4\n"
FAKE = r'''
import os
import sys
import time
from pathlib import Path

home = Path(__file__).parent
args = sys.argv[1:]
if args == ["devices", "-l"]:
    print("DEMO_SECRET", file=sys.stderr)
    sys.stdout.buffer.write((home / "listing").read_bytes())
    sys.exit(0)
base = ["-s", "DEMO_SERIAL", "exec-out", "content", "read", "--uri"]
targets = {"content://ro.voost.hub.logs/events/" + n: n for n in "123"}
if args[:-1] != base or args[-1] not in targets:
    sys.exit(8)
n = targets[args[-1]]
with (home / "calls").open("a") as out:
    print(n, file=out)
# Fiecare citire așteaptă pornirea tuturor celorlalte înainte să trimită ceva.
deadline = time.monotonic() + 4
while not set(os.environ["EXPECTED"]) <= set((home / "calls").read_text()):
    if time.monotonic() >= deadline:
        sys.exit(9)
    time.sleep(0.01)
sys.stdout.buffer.write((home / n).read_bytes())
if n == os.environ.get("ERROR"):
    print("DEMO_SECRET DEMO_SERIAL", file=sys.stderr)
if n == os.environ.get("FAIL"):
    sys.exit(1)
'''


def event(node, seq=1, name="start", side="app", code="ok", **changes):
    row = dict(v=1, session=f"ca11ab1e-{node:03x}", node=node, size=3,
               mode="loop" if node == 3 else "hop", seq=seq, wall=5000 + seq, t=seq,
               event=name, side=side, code=code, ms=-1, ref="", port=-1, slot=-1, battery=67)
    row.update(changes)
    return json.dumps(row).encode() + b"\n"


def frame(node, data):
    sha = hashlib.sha256(data).hexdigest().encode()
    return b"VLOG1 %d %d %s\n" % (node, len(data), sha) + data


class Contract(unittest.TestCase):
    def test_only_one_authorized_physical_model(self):
        self.assertEqual(read.motorola(HEAD + OTHER + MOTO), "DEMO_SERIAL")
        for line in (b"", OTHER, MOTO[:-1], MOTO + MOTO.replace(b"DEMO", b"SECOND"),
                     MOTO + OTHER.replace(b"OTHER", b"DEMO"),
                     MOTO.replace(b"device", b"unauthorized"), MOTO.replace(b"device", b"offline"),
                     MOTO.replace(b"usb:2-1", b""), MOTO.replace(b"usb:2-1", b"usb:"),
                     MOTO.replace(b"ultra", b"ultra_plus"), MOTO.replace(b"ultra", b"ultra model:V2"),
                     MOTO.replace(b"DEMO_SERIAL", b"emulator-5554"),
                     MOTO.replace(b"DEMO_SERIAL", b"host:5555"),
                     MOTO.replace(b"DEMO_SERIAL", b"adb-DEMO._adb-tls-connect._tcp")):
            with self.subTest(line=line), self.assertRaises(read.Problem):
                read.motorola(HEAD + line)

    def test_exact_framing_and_full_history(self):
        old = event(2, wall=9999)
        raw = old + event(1)
        good = frame(1, raw)
        header, _, body = good.partition(b"\n")
        self.assertEqual([json.loads(r) for r in read.unpack(good, 1).splitlines()],
                         [json.loads(old), json.loads(event(1))])
        invalid = (
            b"", b"DEMO_SECRET\n", frame(1, b""), frame(2, raw), good[:-1], good + b"x",
            header.upper() + b"\n" + body, header + b"\r\n" + body, header + b"\n\n" + body,
            good.replace(b"VLOG1 ", b"VLOG1  "), good.replace(b"VLOG1", b"VLOG2"),
            good.replace(b" %d " % len(body), b" %d " % (len(body) + 1)),
            header + b"\n" + body.replace(b"67", b"65"), frame(1, raw[:-1]), frame(1, raw + old),
            frame(1, b'{"bad":"DEMO_SECRET"}\n' + raw), frame(1, b"\xff\n"),
            frame(1, raw.replace(b"{", b'{"v":1,')), frame(1, event(1, secret="DEMO_SECRET")),
        )
        for data in invalid:
            with self.subTest(length=len(data)), self.assertRaises(read.Problem):
                read.unpack(data, 1)
        with patch.object(read, "MAX_EXPORT", len(raw)):
            self.assertTrue(read.unpack(good, 1))
            with self.assertRaises(read.Problem):
                read.unpack(frame(1, b" " + raw), 1)


class Reader(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(dir=HERE)
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.root = self.home / "DEMO_PRIVATE"
        self.series = self.root / "s1"
        self.calls = self.home / "calls"
        self.listing = self.home / "listing"
        self.listing.write_bytes(HEAD + MOTO + OTHER)
        adb = self.home / "adb"
        adb.write_text(f"#!{sys.executable}\n" + FAKE)
        adb.chmod(0o700)
        for n in (1, 2, 3):
            self.payload(n, event(n))

    def payload(self, n, data):
        (self.home / str(n)).write_bytes(frame(n, data))

    def cli(self, *args, expected="123", status=0, **env):
        self.calls.write_text("")
        result = subprocess.run(
            [sys.executable, "-B", str(HERE / "read.py"), *args, "--dir", str(self.root)],
            capture_output=True, timeout=12, text=True,
            env=dict(PATH=str(self.home), EXPECTED=expected, **env))
        text = result.stdout + result.stderr
        self.assertEqual(result.returncode, status, text)
        self.assertCountEqual(self.calls.read_text().splitlines(), expected)
        self.assertNotIn("Traceback", text)
        self.assertNotIn("ca11ab1e", text)
        stored = "".join(p.name + p.read_text() for p in self.root.rglob("*") if p.is_file())
        for secret in ("DEMO_SERIAL", "OTHER_SERIAL", "DEMO_SECRET", "DEMO_PRIVATE", "usb:2-1"):
            self.assertNotIn(secret, text + stored)
        return text

    def test_parallel_selection_fresh_private_series(self):
        self.assertIn("capturi 3/3", self.cli())
        self.assertEqual(self.series.stat().st_mode & 0o777, 0o700)
        before = {p.name: p.read_bytes() for p in self.series.iterdir()}
        self.assertEqual(set(before), {"raport.html", "t1.jsonl", "t2.jsonl", "t3.jsonl"})
        for p in self.series.iterdir():
            self.assertEqual(p.stat().st_mode & 0o777, 0o600)
        self.payload(3, event(3, session="facade00-001"))
        self.assertIn("capturi 2/2", self.cli("3", "1", expected="13"))
        page = (self.root / "s2" / "raport.html").read_text()
        self.assertIn("facade00-001", page)
        self.assertNotIn("ca11ab1e-003", page)
        self.assertNotIn("t2.jsonl", page)
        self.assertIn("capturi 1/1", self.cli("2", expected="2"))
        self.assertEqual(before, {p.name: p.read_bytes() for p in self.series.iterdir()})

    def test_ambiguous_and_invalid_choices_never_request_logs(self):
        self.listing.write_bytes(HEAD + MOTO + MOTO)
        self.cli(status=1, expected="")
        for args in (("2", "2"), ("0",), ("4",), ("01",), ("--serial", "DEMO_SECRET")):
            self.cli(*args, expected="", status=2)
        self.assertFalse(self.root.exists())

    def test_partial_and_total_failure_no_fallback(self):
        self.cli()
        self.payload(2, event(2) + event(1))
        self.payload(3, event(3, code="DEMO_SECRET"))
        text = self.cli(status=1)
        for detail in ("Serie parțială", "T2 · eșec", "T3 · eșec", "capturi 1/3"):
            self.assertIn(detail, text)
        folder = self.root / "s2"
        self.assertEqual({p.name for p in folder.iterdir()}, {"t1.jsonl", "raport.html"})
        page = (folder / "raport.html").read_text()
        self.assertIn("Serie parțială", page)
        self.assertNotIn("ca11ab1e-002", page)
        self.payload(1, b"")
        self.assertIn("Nicio captură", self.cli(status=1))
        self.assertFalse((self.root / "s3").exists())

    def test_stderr_and_adb_exit_override_valid_responses(self):
        self.assertIn("capturi 1/3", self.cli(ERROR="1", FAIL="2", status=1))
        self.assertEqual({p.name for p in self.series.iterdir()}, {"t3.jsonl", "raport.html"})

    def test_stream_limit_and_truncated_frame(self):
        (self.home / "1").write_bytes(b"x" * (read.MAX_REPLY + 1))
        (self.home / "2").write_bytes(frame(2, event(2))[:-1])
        text = self.cli(status=1)
        self.assertIn("Răspuns ADB prea mare", text)
        self.assertIn("capturi 1/3", text)
        self.assertEqual({p.name for p in self.series.iterdir()}, {"t3.jsonl", "raport.html"})

    def test_transport_and_storage_errors_are_isolated(self):
        def fake_adb(args, limit):
            if args == ["devices", "-l"]:
                return HEAD + MOTO
            n = int(args[-1][-1])
            if n == 1:
                raise RuntimeError("DEMO_SECRET")
            return frame(n, event(n))

        publish = read.collect.publish

        def save(path, data):
            if path.name == "t2.jsonl":
                raise OSError("DEMO_SECRET")
            publish(path, data)

        output = io.StringIO()
        with patch.object(read.usb, "adb", fake_adb), patch.object(read.collect, "publish", save), \
                redirect_stdout(output), redirect_stderr(output):
            self.assertEqual(read.main(["--dir", str(self.root)]), 1)
        self.assertNotIn("DEMO_SECRET", output.getvalue())
        self.assertIn("capturi 1/3", output.getvalue())
        self.assertEqual({p.name for p in self.series.iterdir()}, {"t3.jsonl", "raport.html"})

    def test_ab_after_reconnect(self):
        # Stația și telefoanele sunt simulate separat de jurnalele celor trei relee.
        a, b, taken = ("ab" * 8, "ba" * 8, "cd" * 8)
        for node in (1, 2, 3):
            rows = [event(node)]

            def emit(name, side, code, **fields):
                rows.append(event(node, len(rows) + 1, name, side, code, **fields))

            def relay(ref, slot):
                emit("receive", "in", "ok", port=2, slot=slot, ref=ref)
                if node != 3:
                    emit("send", "out", "offer", port=2, slot=slot, ref=ref)
                    emit("reply", "out", "ok", port=slot, slot=slot, ref=ref)
                emit("return", "in", "queued", port=slot, slot=slot, ref=ref)

            relay(a, 0)
            relay(b, 1)
            emit("disconnect", "in", "gatt_133")
            emit("connect", "in", "ok")
            relay(taken, 0)
            self.payload(node, b"".join(rows))

        self.cli("--simulare")
        page = (self.series / "raport.html").read_text()
        self.assertIn("Simulare · Exercițiu", page)
        self.assertIn("gatt_133", page)
        self.assertEqual(page.count('data-event="return"'), 9)
        log = read.diagnostic.read_logs(sorted(self.series.glob("*.jsonl")))
        phones = [[], []]
        messages = {a: "primire", b: "primire"}
        connected = True
        for e in log.events:
            if e.node != 1:
                continue
            if e.event == "disconnect":
                self.assertEqual(phones, [["primire"], ["primire"]])
                connected = False
                messages[taken] = "preluare"
            elif e.event == "connect":
                connected = True
            elif e.event == "return":
                self.assertTrue(connected)
                phones[e.port].append(messages[e.ref])
        self.assertEqual(phones, [["primire", "preluare"], ["primire"]])
