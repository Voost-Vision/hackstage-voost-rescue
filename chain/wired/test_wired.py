"""Două porturi USB și flux SSH simulate în memorie, fără acces la rețea sau aparate."""
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

import read
import receive


def row(n, **changes):
    fields = dict(v=1, session=f"104deedf-00{n}", node=n, size=3, seq=1, mode="loop" if n == 3 else "hop",
                  wall=111111, t=0, event="start", side="app", code="ok", ms=-1, ref="", port=-1, slot=-1, battery=78)
    fields.update(changes)
    return json.dumps(fields).encode("ascii") + b"\n"


def wire(n, raw):
    import hashlib
    return f"VLOG1 {n} {len(raw)} {hashlib.sha256(raw).hexdigest()}\n".encode() + raw


V2 = b"R2 device usb:1-2 model:V2 transport_id:5\n"
V3 = b"R3 device usb:1-3 model:V2 transport_id:7\n"
HEAD = b"List of devices attached\n"
SECOND, THIRD = wire(2, row(2)), wire(3, row(3))
STREAM = SECOND + THIRD


class Laptop(unittest.TestCase):
    def setUp(self):
        for managed in (patch.object(read.time, "time", return_value=read.UNTIL - 1),
                        patch.object(sys, "argv", ["VoostRead.py"]),
                        patch.dict(os.environ, {"SSH_CONNECTION": "test"}, clear=True)):
            managed.start()
            self.addCleanup(managed.stop)

    def test_only_usb_and_live_authorization(self):
        for listing in (V2, V2 * 2, V2 + V3 + V3, V2 + V3.replace(b"device", b"unauthorized"),
                        V2 + V3.replace(b"R3", b"192.0.2.1:5555"), V2 + V3.replace(b"R3", b"emulator-111"),
                        V2 + V3.replace(b"model:V2", b"model:altul"), V2 + V3.replace(b"R3", b"-R3")):
            with patch.object(read, "call", return_value=HEAD + listing), self.assertRaises(ValueError):
                read.connected()

    def test_usb_devpath_on_windows(self):
        for devpath, valid in ((b"usb:1-3", True), (b"unknown", False), (b"tcp:123", False)):
            with patch.object(read, "call", side_effect=[HEAD + V2 + V3.replace(b"usb:1-3 ", b""), devpath]):
                if valid:
                    self.assertEqual(read.connected(), ["R2", "R3"])
                else:
                    with self.assertRaises(ValueError):
                        read.connected()

    def test_no_remote_commands_or_late_sessions(self):
        with patch.object(read, "connected") as devices:
            with patch.dict(os.environ, {"SSH_ORIGINAL_COMMAND": "test"}), self.assertRaises(ValueError):
                read.main()
            with patch.object(sys, "argv", ["read.py", "test"]), self.assertRaises(ValueError):
                read.main()
            with patch.object(read.time, "time", return_value=read.UNTIL), self.assertRaises(ValueError):
                read.main()
            devices.assert_not_called()

    def test_both_reads_start_before_first_finishes(self):
        gate = threading.Barrier(2)
        def adb(*args, **kwargs):
            if args == ("devices", "-l"):
                return HEAD + V3 + V2
            self.assertEqual(args[2:], ("exec-out", "content", "read", "--uri", read.URI))
            gate.wait(timeout=3)
            return row(int(args[1][-1]))
        out = io.BytesIO()
        with patch.object(read, "call", side_effect=adb), patch.object(sys, "stdout", io.TextIOWrapper(out)):
            read.main()
            self.assertEqual(out.getvalue(), STREAM)
            self.assertEqual(set(receive.receive(io.BytesIO(out.getvalue()))), {2, 3})

    def test_local_verification_never_prints_rows(self):
        with patch.dict(os.environ, {}, clear=True), patch.object(read, "connected", return_value=[2, 3]), \
             patch.object(read, "capture", side_effect=lambda n: (n, row(n))), patch.object(sys, "stdout", io.StringIO()) as out:
            read.main()
            self.assertIn("T2 si T3", out.getvalue())
            self.assertNotIn("session", out.getvalue())

    def test_basic_input_checks_on_laptop(self):
        for raw in (row(1), row(2, size=2), row(2, battery="x"), row(2, detail="NEREAL"),
                    row(2) + row(3), row(2)[:-1], row(2, ref="NEREAL"), b"\n"):
            with patch.object(read, "call", return_value=raw), self.assertRaises(ValueError):
                read.capture("test")


class Station(unittest.TestCase):
    def test_invalid_framing_or_traces_do_not_create_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "inexistent"
            for bad in (b"", STREAM[:-1], SECOND, SECOND * 2, THIRD + SECOND, STREAM + b"x",
                        b"prefix" + STREAM, STREAM.replace(b"78", b"76", 1), b"VLOG1 2 99999999 " + b"a"*64 + b"\n",
                        wire(2, row(3)) + THIRD, wire(2, row(2, code="nereal")) + THIRD,
                        SECOND + wire(3, row(3, extra="NEREAL")), SECOND + wire(3, row(3).replace(b"{", b'{"v":1,'))):
                with self.assertRaises(receive.Problem):
                    receive.save(io.BytesIO(bad), None, root, True)
                self.assertFalse(root.exists())

    def test_local_reports_and_no_replacement(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            first = root / "start.jsonl"
            first.write_bytes(row(1))
            one = receive.save(io.BytesIO(STREAM), first, root, True)
            two = receive.save(io.BytesIO(STREAM), None, root, True)
            self.assertNotEqual(one, two)
            self.assertEqual(len(list(one.glob("*.jsonl"))), 3)
            self.assertEqual(len(list(two.glob("*.jsonl"))), 2)
            self.assertIn("Lipsește jurnalul", (two / "raport.html").read_text())
            self.assertIn("SIMULARE", (one / "raport.html").read_text().upper())
            for path in one.iterdir():
                self.assertFalse(path.stat().st_mode & 0o077)
            first.write_bytes(row(3))
            with self.assertRaises(receive.Problem):
                receive.save(io.BytesIO(STREAM), first, root, True)


if __name__ == "__main__":
    unittest.main()
