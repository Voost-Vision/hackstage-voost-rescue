"""Probe proprii, izolate. PATH conține exclusiv un ADB fictiv."""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import collect
import usb
from trace_v1 import MAX_EXPORT, Problem, diagnostic, snapshot

HERE = Path(__file__).resolve().parent
HEAD = "List of devices attached\n"
PHONE = "FAKE_PHONE device usb:1-1 product:other model:PrivateName device:other\n"
V2 = "FAKE_V2 device usb:1-2 product:demo model:V2 device:example transport_id:2\n"
LIST = HEAD + PHONE + V2
A, B, TAKEN, LOST = (s * 16 for s in "abcd")
FAKE = r'''
import os, sys, time
from pathlib import Path
args = sys.argv[1:]
home = Path(__file__).parent
kind = "unexpected"
if args == ["devices", "-l"]:
    kind = "list"
elif args == ["-s", "FAKE_V2", "exec-out", "content", "read", "--uri",
              "content://ro.voost.chain.logs/events"]:
    kind = "read"
with (home / "calls").open("a") as sink:
    print(kind, file=sink)
if (os.environ.get("ADB_SERVER_SOCKET") != "tcp:127.0.0.1:5037" or
    any(k in os.environ for k in ("ADB_TRACE", "ANDROID_SERIAL", "ANDROID_ADB_SERVER_ADDRESS",
                                  "ANDROID_ADB_SERVER_PORT"))):
    sys.exit(15)
if kind == "list":
    print("PrivateName FAKE_PHONE", file=sys.stderr)
    sys.stdout.write(os.environ["LISTING"])
elif kind == "read":
    sys.stdout.buffer.write((home / "payload").read_bytes())
    sys.stdout.flush()
    if os.environ.get("HANG"):
        time.sleep(5)
    if os.environ.get("FAIL"):
        print("PrivateName FAKE_V2 44.12345", file=sys.stderr)
    sys.exit(int(os.environ.get("STATUS", "0")))
else:
    sys.exit(16)
'''


def event(seq=1, name="start", side="app", code="ok", node=1, size=2, ref="", **overrides):
    data = dict(v=1, session=f"{node:08x}-abc", node=node, size=size,
                mode="hop" if node < size else "loop", seq=seq, wall=10000 + seq * 10,
                t=seq * 10, event=name, side=side, code=code, ms=-1, ref=ref,
                port=-1, slot=-1, battery=88)
    data.update(overrides)
    return data


def encode(*rows):
    return b"".join(json.dumps(row).encode() + b"\n" for row in rows)


class Contract(unittest.TestCase):
    def test_exact_v1_serialization(self):
        rows = [event(), event(2, "status", "out", "dial"), event(3, "scan", "out", "start"),
                event(4, "error", "out", "scan_timeout"),
                event(5, "receive", "in", ref=A, port=0, slot=0),
                event(6, "send", "out", "offer", ref=A, port=0, slot=0),
                event(7, "write", "out", ref=A, slot=0, ms=10),
                event(8, "error", "out", "write_133", ref=A, slot=0),
                event(9, "disconnect", "out", "gatt_0", ref=A, slot=0),
                event(10, "stop", "app", "service", ms=100)]
        for mode in ("usb", "ip"):
            rows.append(event(2, "send", "net", "offer", node=2, mode=mode,
                              session="aabbccdd-012", ref=B, port=1, slot=1))
        captured = snapshot(encode(*rows))
        self.assertEqual([json.loads(r) for r in captured.data.splitlines()], rows)
        self.assertEqual((captured.nodes, captured.skipped), ({1, 2}, 0))

    def test_untrusted_fields_and_streams(self):
        changes = dict(v=True, session="simulare-01", code="PrivateName", side="other",
                       battery=101, port=3, slot=2, event="PrivateName", mode="loop",
                       node=0, size=4, t=1.2, ms=11, wall=2**63, seq=0, ref=A, coord="44.12345")
        for field, value in changes.items():
            row = event()
            row[field] = value
            with self.subTest(field=field), self.assertRaises(Problem):
                snapshot(encode(row))
        for key in event():
            row = event()
            del row[key]
            with self.subTest(missing=key), self.assertRaises(Problem):
                snapshot(encode(row))
        for ref in ("", "FF" * 8, "a" * 15, "a" * 17, "g" * 16, False):
            with self.subTest(ref=ref), self.assertRaises(Problem):
                snapshot(encode(event(2, "receive", "in", ref=ref, slot=0, port=0)))
        sample = encode(event())
        for data in (b"", b"\xff\n", b"[]\n", b"\n", sample[:-1], sample + b"{}\n",
                     sample.replace(b'{', b'{"v":1,'), b" " * diagnostic.MAX_LINE + b"\n",
                     b" " * MAX_EXPORT + b"\n", encode(event(2, "error", "out", "write_2147483648"))):
            with self.subTest(length=len(data)), self.assertRaises(Problem):
                snapshot(data)

    def test_radio_recovery_codes(self):
        for name,side,code in (("status","app","desk_stale"), ("status","app","desk_cycle"),
                               ("status","app","desk_failed"), ("found","out","shortcut"),
                               ("subscribe","out","renew_0"), ("error","out","renew_133"),
                               ("error","out","peer_missing"), ("error","in","register_timeout")):
            mode = "auto_ble" if side == "app" else "auto_hop"
            line = event(2, name, side, code, size=3, mode=mode)
            self.assertEqual(snapshot(encode(line)).skipped, 0)
            with self.assertRaises(Problem):
                snapshot(encode(dict(line, code=code + "_unknown")))
            if side == "app":
                with self.assertRaises(Problem):
                    snapshot(encode(dict(line, mode="auto_hop")))

    def test_t1_discovery_is_not_a_new_connection(self):
        import report
        line = event(4, "status", "in", "desk_readvertise", size=3, mode="auto_ble", ms=10)
        rows = [event(1, size=3, mode="auto_ble"),
                event(2, "status", "in", "ready", size=3, mode="auto_ble"),
                event(3, "status", "app", "desk_stale", size=3, mode="auto_ble"), line]
        data = snapshot(encode(*rows)).data
        events = [diagnostic.parse(json.loads(raw), "", []) for raw in data.splitlines()]
        card = report.session_card(events, 1)
        self.assertIn("in ready · app desk_stale", card)
        self.assertIn("#4 status desk_readvertise", card)
        for change in (dict(node=2), dict(mode="auto_hop"), dict(side="app"), dict(event="connect"),
                       dict(code="desk_readvertise_unknown"), dict(port=2), dict(ref=A, slot=0)):
            with self.subTest(change=change), self.assertRaises(Problem):
                snapshot(encode(dict(line, **change)))

    def test_transport_gate(self):
        for line in (PHONE, V2 * 2, V2 + PHONE.replace("FAKE_PHONE", "FAKE_V2"),
                     V2.replace("usb:1-2", ""), V2.replace("model:V2", "model:V2s"),
                     V2.replace("FAKE_V2", "emulator-5554"), V2.replace("FAKE_V2", "host:5555"),
                     V2.replace("FAKE_V2", "adb-STUB._adb-tls-connect._tcp"),
                     V2.replace(" device ", " unauthorized "), V2.replace(" device ", " offline ")):
            with self.subTest(line=line), self.assertRaises(Problem):
                usb.tablet((HEAD + line).encode())
        self.assertEqual(usb.tablet(LIST.replace("model:V2", "model:SUNMI_V2").encode()), "FAKE_V2")


class Collector(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(dir=HERE)
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.root = self.folder / "local"
        self.series = self.root / "s1"
        self.adb = self.folder / "adb"
        self.adb.write_text(f"#!{sys.executable}\n" + FAKE)
        self.adb.chmod(0o700)
        self.env = dict(os.environ, PATH=str(self.folder), LISTING=LIST, ADB_TRACE="all",
                        ANDROID_SERIAL="FAKE_PHONE", ANDROID_ADB_SERVER_ADDRESS="invalid",
                        ANDROID_ADB_SERVER_PORT="9999", ADB_SERVER_SOCKET="tcp:invalid:9999")
        self.cli("start", "1")
        self.start = int((self.series / "start.ms").read_text())

    def cli(self, *args, status=0, **env):
        cmd = [sys.executable, "-B", str(HERE / "collect.py"), *args, "--dir", str(self.root)]
        done = subprocess.run(cmd, capture_output=True, timeout=10, env={**self.env, **env})
        text = (done.stdout + done.stderr).decode()
        self.assertEqual(done.returncode, status, text)
        self.assertNotIn("Traceback", text)
        stored = [str(x.relative_to(self.root)) + x.read_text() for x in self.root.rglob("*") if x.is_file()]
        for private in ("FAKE_PHONE", "FAKE_V2", "PrivateName", "44.12345", "transport_id", "usb:1-2"):
            self.assertNotIn(private, text + "".join(stored))
        return text

    def read(self, raw, series="1", **kwargs):
        (self.folder / "payload").write_bytes(raw)
        return self.cli("read", series, **kwargs)

    def calls(self):
        path = self.folder / "calls"
        return path.read_text().splitlines() if path.exists() else []

    def test_single_tablet_and_private_failures(self):
        for listing in (HEAD + PHONE, LIST + V2.replace("FAKE_V2", "SECOND"), LIST[:-1]):
            self.read(encode(event()), LISTING=listing, status=1)
        self.assertEqual(self.calls(), ["list"] * 3)
        sample = encode(event())
        for raw in (b"", sample + b'{"secret":"PrivateName"}\n', sample[:-1],
                    sample + b"PrivateName FAKE_V2\n", sample + b'{"v":1'):
            self.read(raw, status=1)
        self.read(sample, STATUS="1", status=1)
        self.read(sample, FAIL="1", status=1)
        self.cli("read", "PrivateName", status=2)
        self.cli("read", "1", "--serial", "FAKE_V2", status=2)
        self.assertEqual(list(self.series.iterdir()), [self.series / "start.ms"])
        self.assertEqual(self.calls(), ["list"] * 3 + ["list", "read"] * 7)

    def test_timeout_limit_and_missing_adb(self):
        (self.folder / "payload").write_bytes(encode(event()))
        with patch.dict(os.environ, {**self.env, "HANG": "1"}, clear=True):
            with patch.object(usb, "TIMEOUT", 0.25), self.assertRaisesRegex(Problem, "expirat"):
                usb.export()
            with patch.object(usb, "MAX_EXPORT", 10), self.assertRaisesRegex(Problem, "prea mare"):
                usb.export()
        self.cli("read", "1", PATH=str(self.root), status=1)
        self.assertFalse(list(self.series.glob("*.jsonl")))

    def test_start_recovery_selection_and_preservation(self):
        self.cli("start", "1", status=1)
        self.assertEqual(int((self.series / "start.ms").read_text()), self.start)
        self.cli("report", "1", status=1)
        old = event(session="88888888-000", wall=self.start - 1)
        row = event(wall=self.start)
        self.read(encode(old, row))
        self.read(encode(old, row))
        self.cli("start", "2")
        newer = event(session="22222222-012", wall=int((self.root / "s2/start.ms").read_text()))
        self.read(encode(newer), "2")
        self.assertEqual(self.calls(), ["list", "read"] * 3)
        self.assertEqual([json.loads(x) for x in (self.series / "c1.jsonl").read_text().splitlines()], [old, row])
        self.assertEqual((self.series / "c1.jsonl").stat().st_mode & 0o777, 0o600)
        self.cli("report", "1.3", status=1)
        summary = self.cli("report", "1", "1.1")
        self.assertIn("capturi 2 · evenimente 1 · copii ignorate 1", summary)
        page = (self.root / "raport1.html").read_text()
        self.assertIn("F1 · L2", page)
        self.assertIn("rânduri excluse 2", page)
        self.assertNotIn(old["session"], page)
        self.assertNotIn(newer["session"], page)
        self.cli("report", "1.2", "2", "--full")
        other = (self.root / "raport2.html").read_text()
        self.assertNotIn("s1/c1.jsonl", other)
        self.assertIn("s1/c2.jsonl", other)
        self.assertIn("Serii reunite explicit", other)
        self.assertIn(old["session"], other)
        self.assertIn(newer["session"], other)
        self.assertEqual(page, (self.root / "raport1.html").read_text())
        self.assertEqual(self.calls(), ["list", "read"] * 3)

    def test_retrospective_read_without_start(self):
        self.read(b"invalid\n", "3", status=1)
        self.assertFalse((self.root / "s3").exists())
        self.assertIn("fără marcaj", self.read(encode(event()), "3"))
        self.cli("start", "3", status=1)
        self.cli("report", "3")
        page = (self.root / "raport1.html").read_text()
        self.assertIn("Istoric complet", page)
        self.assertIn("00000001-abc", page)

    def test_missing_local_capture_and_untrusted_import(self):
        self.read(encode(event()))
        (self.series / "c1.jsonl").rename(self.series / "c2.jsonl")
        self.assertIn("s1/c3.jsonl", self.read(encode(event())))
        self.cli("report", "1", "--full")
        self.assertIn("lipsesc capturi", (self.root / "raport1.html").read_text())
        (self.series / "c4.jsonl").write_bytes(encode(event(other="unexpected")))
        self.cli("report", "1", "--full", status=1)
        self.assertFalse((self.root / "raport2.html").exists())

    def test_rotation_gaps_and_conflicts(self):
        rows = [event(6, "receive", "in", ref=A, port=0, slot=0),
                event(8, "return", "in", "queued", ref=A, port=2, slot=0),
                event(9, "disconnect", "out", "gatt_133")]
        self.assertIn("--full", self.read(encode(*rows[:2])))
        self.read(encode(*rows[1:]))
        self.cli("report", "1", status=1)
        self.cli("report", "1", "--full")
        page = (self.root / "raport1.html").read_text()
        for text in ("lipsește start", "lipsă #7", "lipsește stop", "Lipsește jurnalul T2",
                     "gatt_133", "durată incertă", "Copii identice ignorate la import · 1"):
            self.assertIn(text, page)
        self.assertNotIn("receive → return 20 ms", page)
        self.read(encode(dict(rows[1], battery=1)))
        self.cli("report", "1", "--full")
        page = (self.root / "raport2.html").read_text()
        self.assertIn("în conflict, secvență exclusă", page)
        self.assertNotIn('data-event="return"', page)

    def test_bad_local_input_and_exclusive_publication(self):
        self.read(encode(event()))
        dest = self.series / "c1.jsonl"
        before = dest.read_bytes()
        with self.assertRaises(FileExistsError):
            collect.publish(dest, b"")
        self.assertEqual(dest.read_bytes(), before)
        (self.series / "c2.jsonl").symlink_to(dest)
        self.cli("report", "1", "--full", status=1)
        (self.series / "c3.jsonl").write_bytes(before[:-1])
        self.cli("report", "1.3", "--full", status=1)
        self.assertFalse(list(self.root.glob("*.html")))
        with patch("collect.os.fsync", side_effect=OSError), self.assertRaises(OSError):
            collect.publish(self.series / "c4.jsonl", before)
        self.assertEqual(sorted(p.name for p in self.series.iterdir()),
                         ["c1.jsonl", "c2.jsonl", "c3.jsonl", "start.ms"])

    def test_ab_after_reconnect(self):
        # T1 intermediar, T2 ecou. În test, stația fictivă trimite răspunsuri pe portul 2.
        for node in (2, 1):
            rows = []

            def emit(name, side, code, **values):
                rows.append(event(len(rows) + 1, name, side, code, node=node, **values))

            def response(ref, slot):
                emit("receive", "in", "ok", port=2, slot=slot, ref=ref)
                if node == 1:
                    emit("send", "out", "offer", port=2, slot=slot, ref=ref)
                    emit("reply", "out", "ok", port=slot, slot=slot, ref=ref)
                emit("return", "in", "queued", port=slot, slot=slot, ref=ref)

            emit("start", "app", "ok")
            side = "out" if node == 1 else "in"
            emit("connect", side, "ok")
            response(A, 0)
            response(B, 1)
            emit("disconnect", side, "gatt_133")
            if node == 1:
                emit("receive", "in", "ok", ref=LOST, slot=0, port=2)
                emit("send", "out", "offer", ref=LOST, slot=0, port=2)
                emit("drop", "out", "offline", ref=LOST, slot=0)
            emit("connect", side, "ok")
            response(TAKEN, 0)
            emit("stop", "app", "service")
            self.read(encode(*rows))
        self.read(encode(*rows))  # aceeași T1 reconectată la USB
        self.cli("report", "1", "--full", "--simulare")
        html = (self.root / "raport1.html").read_text()
        self.assertIn("Simulare · Exercițiu", html)
        self.assertIn("receive → return 30 ms", html)
        self.assertIn("receive → return 10 ms", html)
        self.assertIn("receive → drop 20 ms", html)
        self.assertIn("Lipsește receive pe T2", html)
        self.assertEqual(html.count('data-event="return"'), 6)
        self.assertIn("offline", html)
        # Simulăm separat conținutul, acțiunea operatorului și livrarea după coadă.
        phones = [[], []]
        messages = {A: "primire", B: "primire"}
        log = diagnostic.read_logs(sorted(self.series.glob("c*.jsonl")))
        online = False
        for e in log.events:
            if e.node != 1:
                continue
            if e.event == "connect":
                online = True
            if e.event == "disconnect":
                self.assertEqual(phones, [["primire"], ["primire"]])
                online = False
                messages[TAKEN] = "preluare"
            if e.event == "return":
                self.assertTrue(online)
                phones[e.port].append(messages[e.ref])
        self.assertEqual(phones, [["primire", "preluare"], ["primire"]])


if __name__ == "__main__":
    unittest.main()
