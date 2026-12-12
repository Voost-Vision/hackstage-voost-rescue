"""Probe cu date TraceLog inventate aici. Niciun acces la aparate."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import timing


HERE = Path(__file__).resolve().parent
REQUEST = "0123456789abcdef"
REPLY = "fedcba9876543210"
SESSION = "1234abcd-abc"


class Trace:
    def __init__(self, node=1, mode="auto_hop", size=3, session=SESSION):
        self.rows = []
        self.config = dict(node=node, mode=mode, size=size, session=session)
        self.add(0, "app", "start", "ok")

    def add(self, t, side, event, code="ok", ref="", port=-1, slot=0, ms=-1):
        self.rows.append(dict(v=1, seq=len(self.rows) + 1, t=t, side=side, event=event,
                              code=code, ref=ref, port=port, slot=slot if ref else -1, ms=ms,
                              wall=1900000000000 - t, battery=87, **self.config))

    def stop(self, t):
        self.add(t, "app", "stop", "service", ms=t)

    def raw(self):
        return b"".join((json.dumps(row) + "\n").encode() for row in self.rows)

    def forward(self, t, ref=REQUEST, slot=0):
        self.add(t, "in", "receive", "ok", ref, slot, slot)
        self.add(t + 1, "out", "send", "offer", ref, slot, slot)
        self.add(t + 11, "out", "write", "ok", ref, -1, slot, 10)

    def back(self, t, ref=REPLY, slot=0):
        self.add(t, "out", "reply", "ok", ref, slot, slot)
        self.add(t + 1, "in", "return", "queued", ref, slot, slot)
        self.add(t + 4, "in", "notify", "notify_0", ref, -1, slot, 3)

    def desk(self, t, request, reply, slot):
        self.add(t, "in", "receive", "ok", request, slot, slot)
        self.add(t + 2, "in", "send", "queued", request, 2, slot)
        self.add(t + 10, "in", "notify", "notify_0", request, -1, slot, 8)
        self.add(t + 50, "in", "reply", "ok", reply, 2, slot)
        self.add(t + 51, "in", "return", "queued", reply, slot, slot)
        self.add(t + 55, "in", "notify", "notify_0", reply, -1, slot, 4)


class TimingTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(dir=HERE)
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def save(self, *logs, name="cale-privata"):
        path = self.folder / name
        path.write_bytes(b"".join(x.raw() if isinstance(x, Trace) else x for x in logs))
        return path

    def cli(self, *args):
        return subprocess.run([sys.executable, "-B", str(HERE / "timing.py"), *args],
                              capture_output=True, text=True, timeout=10)

    def read(self, *logs, spec="last"):
        return timing.read_export(self.save(*logs), spec)

    def test_auto_ble_independent_clocks_and_anonymous_cli(self):
        root = Trace(1, "auto_ble")
        root.add(1, "app", "status", "desk_wait")
        root.add(10, "app", "status", "desk_ready")
        root.desk(20, REQUEST, REPLY, 0)
        root.stop(100)
        relay = Trace(3)
        relay.add(2, "app", "route", "depth_2")
        relay.forward(999999)
        relay.back(1000100)
        relay.stop(1000200)
        r = self.read(root)
        self.assertEqual(dict(r.times), {
            "start → stop": [100], "desk_wait → desk_ready": [9], "receive → send": [2], "send → notify": [8],
            "receive → notify": [10], "reply → return": [1], "return → notify": [4],
            "reply → notify": [5]})
        p = self.cli(self.save(relay), self.save(root, name="autre"))
        self.assertEqual((p.returncode, p.stderr), (0, ""))
        for token in ("pe două 2 · pe trei 0", "T3 write / T1 receive 1", "T1 retur notificat / T3 reply 1",
                      "Spre dispecerat în coadă 1", "retururi în coadă 1", "notify total 2"):
            self.assertIn(token, p.stdout)
        for token in (SESSION, REQUEST, REPLY, "cale-privata", "autre", "1900000", "99999", "1000100"):
            self.assertNotIn(token, p.stdout)

    def test_examples_and_partial_evidence(self):
        examples = HERE / "examples"
        result = self.cli("--simulare", "--sessions", "1,last", examples / "t3.jsonl", examples / "t1.jsonl")
        self.assertEqual(result.returncode, 0)
        for token in ("SIMULARE", "write fără receive corelat 0", "reply fără retur notificat corelat 0",
                      "queue_full 1", "RSSI spre vecin -73…-61 dBm", "pauze neînchise 2"):
            self.assertIn(token, result.stdout)
        partial = self.cli(examples / "t3.jsonl")
        self.assertIn("write fără receive corelat 1", partial.stdout)
        self.assertIn("reply fără retur notificat corelat 1", partial.stdout)
        self.assertIn("Lipsește jurnalul capătului", partial.stdout)

    def test_three_labels_and_selective_takeover_simulation(self):
        # Răspunsurile și livrarea în telefon sunt furnizate separat de simulator.
        for selected in (0, 1):
            phones = [None, None]
            desk = [None, None]
            relay = Trace(3)
            middle = Trace(2)
            root = Trace(1, "auto_ble")
            relay.add(10, "app", "route", "depth_3")
            middle.add(10, "app", "route", "depth_2")
            messages = {}
            for cycle in (0, 1):
                if cycle == 1:
                    relay.add(400, "out", "disconnect", "gatt_133")
                    desk[selected] = "preluată"
                    self.assertEqual(phones, ["primită", "primită"])
                    relay.add(500, "out", "status", "ready")
                for slot in (0, 1):
                    t = 20 + cycle * 600 + slot * 150
                    request = f"{slot+1:016x}"
                    reply = f"{10+cycle*2+slot:016x}"
                    relay.forward(t, request, slot)
                    middle.forward(t + 2000, request, slot)
                    desk[slot] = desk[slot] or "primită"
                    messages[reply] = slot, desk[slot]
                    root.desk(t + 50, request, reply, slot)
                    middle.back(t + 2100, reply, slot)
                    relay.back(t + 110, reply, slot)
                    final = relay.rows[-1]
                    intended, state = messages[final["ref"]]
                    self.assertEqual(intended, final["slot"])
                    phones[intended] = state
            self.assertEqual(phones[selected], "preluată")
            self.assertEqual(phones[1-selected], "primită")
            self.assertEqual(desk.count("preluată"), 1)
            paths = [self.save(x, name=str(i)) for i, x in enumerate((relay, root, middle))]
            report = timing.summarize(paths, ["last"] * 3)
            self.assertIn("pe trei 6", report)
            self.assertIn("T3 write / T2 receive 2", report)
            self.assertIn("T2 retur notificat / T3 reply 4", report)
            self.assertNotIn("preluată", report)
            self.assertNotIn("write → reply", report)

    def test_fixed_echo_round_trip_and_missing_input(self):
        hop = Trace(1, "hop", 2)
        hop.forward(10)
        hop.add(50, "out", "reply", "ok", REQUEST, 2)
        hop.add(53, "in", "return", "queued", REQUEST, 2)
        hop.add(60, "in", "notify", "notify_0", REQUEST, ms=7)
        tablet = self.read(hop)
        self.assertEqual(tablet.times["write → reply (același cadru)"], [29])
        self.assertEqual(tablet.times["receive → return"], [43])
        self.assertEqual(tablet.times["return → notify"], [7])
        report = timing.summarize([self.save(hop)], ["last"])
        self.assertIn("Lipsește exportul T2", report)
        self.assertIn("fără stop 1", report)
        for mode, size in (("loop", 1), ("auto_loop", 3)):
            loop = Trace(1, mode, size)
            loop.add(10, "in", "receive", "ok", REQUEST, 0)
            loop.add(14, "in", "return", "queued", REQUEST, 2)
            self.assertEqual(self.read(loop).times["receive → return"], [4])

    def test_ip_no_pair_by_time_or_slot(self):
        for mode in ("ip", "usb", "auto_ip", "auto_usb"):
            log = Trace(3, mode)
            log.add(12, "in", "receive", "ok", REQUEST, 0)
            log.add(13, "net", "send", "offer", REQUEST, 0)
            log.add(2000, "net", "reply", "ok", REPLY, 0)
            log.add(2005, "in", "return", "queued", REPLY, 0)
            self.assertEqual(dict(self.read(log).times), {"receive → send": [1], "reply → return": [5]})

    def test_overlapping_offers_are_not_a_route_or_measurable(self):
        log = Trace()
        for t in (1, 2, 3):
            log.add(t, "in", "receive", "ok", REQUEST, 0)
            log.add(t, "out", "send", "offer", REQUEST, 0)
        log.add(6, "out", "write", "ok", REQUEST, ms=3)
        log.add(7, "out", "reply", "ok", REQUEST, 2)
        tablet = self.read(log)
        self.assertEqual(dict(tablet.times), {"receive → send": [0, 0, 0]})
        report = timing.summarize([self.save(log)], ["last"])
        self.assertIn("Pe o etichetă 1 · pe două 0 · pe trei 0", report)
        self.assertIn("ofertă BLE → write 3", report)

    def test_slot_and_port_mismatch_are_not_same_evidence(self):
        log = Trace()
        log.forward(1)
        log.back(20, REQUEST, 0)
        log.add(30, "out", "send", "offer", REPLY, 0)
        log.add(31, "out", "write", "ok", REPLY, slot=1)
        root = Trace(2, "auto_ble")
        root.add(40, "in", "receive", "ok", REQUEST, 1, 1)
        tablet = self.read(log)
        self.assertNotIn("write → reply (același cadru)", tablet.times)
        self.assertEqual(tablet.times["send → write"], [10])
        report = timing.summarize([self.save(log), self.save(root, name="root")], ["last"] * 2)
        self.assertIn("pe două 0", report)
        self.assertIn("T1 write / T2 receive 0", report)

    def test_gaps_regressions_and_restarts(self):
        first = Trace()
        first.add(1, "out", "send", "offer", REQUEST, 0)
        second = Trace(session="abababab-123")
        second.add(5, "out", "write", "ok", REQUEST, ms=4)
        second.add(8, "out", "send", "offer", REQUEST, 0)
        second.add(6, "out", "write", "ok", REQUEST)
        second.add(10, "out", "send", "offer", REQUEST, 0)
        second.add(13, "out", "write", "ok", REQUEST, ms=3)
        second.rows[-1]["seq"] += 1
        self.assertEqual(self.read(first, second).omitted, 1)
        for spec in ("1-2", "all"):
            tablet = self.read(first, second, spec=spec)
            self.assertEqual(tablet.count["regresii"], 1)
            self.assertEqual(tablet.count["secvențe lipsă"], 1)
            self.assertFalse(tablet.times)
        self.assertEqual(self.read(first, second, spec="1").count["write"], 0)

    def test_duplicate_conflict_truncation_and_missing_start(self):
        log = Trace()
        log.forward(15)
        log.rows.pop(0)
        tablet = self.read(log, log)
        self.assertEqual(tablet.count["fără start"], 1)
        self.assertEqual(tablet.count["copii"], 3)
        self.assertEqual(tablet.times["send → write"], [10])
        data = log.raw()
        log.rows[0]["t"] += 1
        with self.assertRaises(timing.Invalid):
            self.read(data, log)
        with self.assertRaises(timing.Invalid):
            self.read(data.rstrip())

    def test_signal_recovery_and_drops(self):
        log = Trace()
        log.add(2, "out", "signal", "rssi_-127")
        log.add(3, "out", "signal", "rssi_-1")
        log.add(4, "out", "send", "offer", REQUEST, 0)
        log.add(5, "out", "drop", "queue_full", REQUEST)
        log.add(7, "out", "write", "ok", REQUEST, ms=3)
        log.add(10, "out", "disconnect", "gatt_133")
        log.add(12, "out", "status", "retry")
        log.add(14, "in", "status", "pending")
        log.add(30, "out", "status", "ready")
        log.add(35, "in", "status", "listen")
        log.add(40, "out", "error", "scan_timeout")
        log.add(45, "out", "status", "retry")
        log.stop(50)
        tablet = self.read(log)
        self.assertEqual(dict(tablet.times), {"ieșire → ready": [20], "intrare → disponibilă": [21],
                                             "start → stop": [50]})
        self.assertEqual(tablet.count["pauze neînchise"], 1)
        out = timing.summarize([self.save(log)], ["last"])
        for text in ("-127…-1 dBm", "cod 133 1", "timeout 1", "queue_full 1", "opriri 1"):
            self.assertIn(text, out)

    def test_no_pair_after_release_or_mismatched_ms(self):
        log = Trace()
        log.add(1, "in", "return", "queued", REQUEST, 0)
        log.add(2, "in", "release", "freed")
        log.add(5, "in", "notify", "notify_0", REQUEST, ms=4)
        log.add(9, "in", "return", "queued", REQUEST, 0)
        log.add(10, "in", "notify", "notify_0", REQUEST, ms=9)
        tablet = self.read(log)
        self.assertFalse(tablet.times)
        self.assertEqual(tablet.count["ms discordant"], 1)

    def test_return_is_not_a_notification_or_a_phone_result(self):
        root = Trace(1, "auto_ble")
        root.add(5, "in", "reply", "ok", REPLY, 2)
        root.add(6, "in", "return", "queued", REPLY, 0)
        root.add(7, "in", "drop", "notify_rejected", REPLY)
        root.add(10, "in", "receive", "ok", REQUEST, 0)
        root.add(11, "in", "drop", "no_peer_or_full", REQUEST, 2)
        report = timing.summarize([self.save(root)], ["last"])
        for token in ("retururi în coadă 1", "notify total 0", "retur → notify 1",
                      "no_peer_or_full 1", "notify_rejected 1", "queue_full 0"):
            self.assertIn(token, report)
        self.assertNotIn("reply → notify", report)

    def test_error_without_frame_interrupts_pending_measurements(self):
        log = Trace()
        log.add(4, "out", "send", "offer", REQUEST, 0)
        log.add(6, "out", "error", "gatt_timeout")
        log.add(10, "out", "write", "ok", REQUEST, ms=6)
        tablet = self.read(log)
        self.assertFalse(tablet.times)
        self.assertEqual(tablet.count["final fără pereche"], 1)

    def test_incompatible_exports_and_selection(self):
        a = self.save(Trace(1, "auto_ble"))
        b = self.save(Trace(2, "auto_ip"), name="b")
        c = self.save(Trace(2, "hop"), name="c")
        for paths in ([], [a] * 4, [a, a], [a, b], [a, c]):
            with self.assertRaises(timing.Invalid):
                timing.summarize(paths, ["last"] * len(paths))
        for spec in ("", "2", "2-1", "0", "1.5"):
            with self.assertRaises(timing.Invalid):
                timing.summarize([a], [spec])

    def test_invalid_cli_never_echoes_private_input(self):
        for args in (["--cale-privata"], [self.folder / "cale-privata"],
                     [self.save(b'{"cale-privata":1,"cale-privata":2}\n')]):
            p = self.cli(*args)
            self.assertNotEqual(p.returncode, 0)
            self.assertEqual(p.stdout, "")
            self.assertNotIn("cale-privata", p.stderr)
            self.assertNotIn("Traceback", p.stderr)

    def test_invalid_schema(self):
        for fields in (dict(code="rssi_-128"), dict(code="rssi_-01"), dict(extra="privat"),
                       dict(seq=True), dict(side="in"), dict(v=2), dict(slot=0), dict(t=-1)):
            log = Trace()
            log.add(3, "out", "signal", "rssi_-45")
            log.rows[-1].update(fields)
            with self.assertRaises(timing.Invalid):
                self.read(log)

    def test_nearest_rank_p95_and_even_median(self):
        line = timing.latencies({"test": list(range(20, 0, -1))})[-1]
        self.assertEqual(line.split(), ["test", "20", "10.5", "19", "20"])


if __name__ == "__main__":
    unittest.main()
