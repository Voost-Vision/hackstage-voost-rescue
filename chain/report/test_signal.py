"""Probe locale pentru contractul comun al capturilor și diagnosticului RSSI."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

from diagnostic import Intervals, link_intervals, packets, read_logs, signal_stats, time_sections
from report import render

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "collect"))
from trace_v1 import Problem, snapshot


def row(seq=2, event="signal", side="out", code="rssi_-62", **changes):
    entry = dict(v=1, session="deca0001-001", node=1, size=3, mode="hop",
                 seq=seq, t=seq * 10, wall=10000 - seq, side=side, event=event,
                 code=code, ref="", port=-1, slot=-1, ms=-1, battery=71)
    entry.update(changes)
    return entry


def encode(rows):
    return b"".join(json.dumps(r).encode() + b"\n" for r in rows)


def read(rows, strict=False):
    raw = encode(rows)
    with tempfile.TemporaryDirectory(dir=HERE) as folder:
        path = Path(folder) / "simulare.jsonl"
        path.write_bytes(snapshot(raw).data if strict else raw)
        return read_logs([path])


class SignalTests(unittest.TestCase):
    def test_strict_contract_round_trip(self):
        samples = [row(i + 1, code=f"rssi_-{i}") for i in range(1, 128)]
        samples.append(row(129, "status", "in", "pending", ms=40))
        captured = snapshot(encode(samples))
        self.assertEqual([json.loads(r) for r in captured.data.splitlines()], samples)
        log = read(samples)
        self.assertEqual(len(list(log.events)), 128)
        self.assertFalse(log.warnings)
        self.assertFalse(packets(log))
        self.assertFalse(any(e.incident for e in log.events))

    def test_invalid_signal_cannot_create_a_sample_or_a_packet(self):
        invalid = [row(code=code) for code in (
            "rssi_-0", "rssi_0", "rssi_-01", "rssi_-062", "rssi_-128", "rssi_-180", "rssi_-1000",
            "rssi_1", "rssi_+62", "rssi_-62.0", "rssi_−62", "rssi_-٦٢", "rssi_-62\n", -62, None)]
        invalid.extend(row(**fields) for fields in (
            dict(side="in"), dict(side="net"), dict(mode="usb"), dict(node=3), dict(ms=0),
            dict(ref="ac" * 8, slot=0), dict(port=0), dict(slot=1), dict(extra=1), dict(ms=False)))
        invalid.extend({k: v for k, v in row().items() if k != key} for key in row())
        for sample in invalid:
            with self.subTest(sample=sample), self.assertRaises(Problem):
                snapshot(encode([sample]))
        log = read(invalid)
        self.assertEqual(len(log.warnings), len(invalid))
        self.assertFalse(log.sessions)
        self.assertFalse(packets(log))

    def test_pending_only_on_incoming_link_of_hop(self):
        for changes in (dict(side="out"), dict(side="net"), dict(node=3, mode="loop"),
                        dict(ref="fa" * 8, slot=0), dict(port=1), dict(ms=99)):
            sample = dict(row(2, "status", "in", "pending"), **changes)
            with self.subTest(changes=changes):
                with self.assertRaises(Problem):
                    snapshot(encode([sample]))
                self.assertFalse(read([sample]).sessions)

    def test_three_tablets_two_segments(self):
        paths = sorted((HERE / "examples" / "semnal").glob("*.jsonl"))
        self.assertEqual([snapshot(p.read_bytes()).nodes for p in paths], [{1}, {2}, {3}])
        log = read_logs(reversed(paths))
        self.assertFalse(log.warnings)
        page = render(log, simulation=True)
        self.assertIn("Simulare · Exercițiu", page)
        self.assertIn('option value="signal"', page)
        self.assertEqual(page.count('data-event="signal"'), 7)
        self.assertNotIn("T3 → T4", page)
        first, second = page.split('class="grid links">')[1].split("</article>")[:2]
        for label in ("T1 → T2 · S1", "4 probe", "-61 dBm", "-61,5 dBm", "-84 / -58 dBm",
                      "26 dB", "240 ms", "1100 ms", "1140 ms"):
            self.assertIn(label, first)
        self.assertNotIn("interval incomplet", first)
        for label in ("T2 → T3 · S2", "3 probe", "-74 dBm", "-82 dBm", "-86 / -74 dBm",
                      "12 dB", "170 ms", "precedă o deconectare"):
            self.assertIn(label, second)
        self.assertEqual(second.count("1 interval incomplet"), 2)

    def test_missing_rssi_missing_source_and_legacy_log(self):
        log = read([row(1, "start", "app", "ok"), row(2, "disconnect", "out", "gatt_0")])
        page = render(log)
        self.assertEqual(page.count("Fără măsurare RSSI"), 2)
        self.assertIn("0 probe", page)
        self.assertIn("fără jurnal de ieșire BLE de la T2", page)
        self.assertIn("Deconectări la ieșire</dt><dd>1", page)
        old = read_logs([HERE / "examples" / "simulare-t1.jsonl"])
        self.assertFalse(old.warnings)
        self.assertIn("Fără măsurare RSSI", render(old))
        self.assertIn("926 ms", render(old))
        single = read([row(1, "start", "app", "ok", size=1, mode="loop")])
        self.assertIn("Nu există segmente între tablete", render(single))

    def test_age_stays_local_despite_copies_restarts_and_different_clocks(self):
        data = [row(3, code="rssi_-1"), row(), row(), row(4, "stop", "app", "service"),
                row(2, session="deca0002-002", code="rssi_-127", t=8000)]
        log = read(data, strict=True)
        self.assertEqual(log.duplicates, 1)
        a, b = [signal_stats(s, time_sections(s)) for s in log.sessions]
        self.assertEqual((a.count, a.last_dbm, a.age_ms, a.median), (2, -1, 10, -31.5))
        self.assertEqual((b.count, b.last_dbm, b.age_ms), (1, -127, 0))
        self.assertIn("o singură probă", render(log))

    def test_no_timing_across_gap_conflict_or_clock_regression(self):
        for middle in ([], [row(4), row(4, code="rssi_-44")], [row(4, "connect", "in", "ok", t=1)]):
            with self.subTest(middle=middle):
                log = read([row(), row(3, "status", "in", "pending"), *middle,
                            row(5, "status", "in", "ready")])
                events, = log.sessions
                sections = time_sections(events)
                self.assertIsNone(signal_stats(events, sections).age_ms)
                self.assertEqual(link_intervals(events, sections, "in"), Intervals(incomplete=1))
                self.assertIn("necunoscută", render(log))

    def test_intervals_do_not_double_count_retries_or_mix_directions(self):
        log = read([row(2, "disconnect", "out", "gatt_133"), row(3, "status", "in", "pending"),
                    row(4, "disconnect", "out", "gatt_0"), row(5, "status", "in", "pending"),
                    row(6), row(7, "status", "out", "ready"), row(8, "disconnect", "in", "gatt_0"),
                    row(9, "status", "in", "listen"), row(10, "status", "in", "pending"),
                    row(11, "status", "in", "ready"), row(12, "status", "in", "pending")], strict=True)
        events, = log.sessions
        sections = time_sections(events)
        self.assertEqual(link_intervals(events, sections, "out"), Intervals(1, 50, 0))
        self.assertEqual(link_intervals(events, sections, "in"), Intervals(2, 70, 1))
        self.assertIn("70 ms · 1 interval incomplet", render(log))
        self.assertIn("Deconectări la ieșire</dt><dd>2", render(log))

    def test_retry_without_disconnect_or_pending(self):
        log = read([row(), row(3, "status", "out", "retry"), row(4, "status", "out", "retry"),
                    row(5, "drop", "out", "offline", ref="ef" * 8, slot=1),
                    row(6, "status", "out", "ready")], strict=True)
        page = render(log)
        self.assertIn("Deconectări la ieșire</dt><dd>0", page)
        self.assertIn("Reîncercări la ieșire</dt><dd>2", page)
        self.assertIn("Pachete abandonate offline</dt><dd>1", page)
        self.assertIn("Așteptare la ieșire</dt><dd>30 ms", page)
        self.assertIn("Pauze la intrare</dt><dd>—", page)
        self.assertIn("precedă o reîncercare", page)

    def test_selective_takeover_of_b_with_samples_between_frames(self):
        # Trei răspunsuri fictive distincte. Operatorul preia B în pauză.
        a, b, taken_b = ("0a" * 8, "0b" * 8, "1b" * 8)
        rows = []
        for node in (1, 2, 3):
            events = []

            def emit(name, side, code, **fields):
                events.append(row(len(events) + 1, name, side, code, node=node,
                                  mode="hop" if node < 3 else "loop", **fields))

            emit("start", "app", "ok")
            for ref, slot in ((a, 0), (b, 1), (taken_b, 1)):
                if ref == taken_b and node < 3:
                    emit("disconnect", "out", "gatt_133")
                    emit("status", "in", "pending")
                    emit("connect", "out", "ok")
                    emit("status", "out", "ready")
                    emit("status", "in", "listen")
                emit("receive", "in", "ok", port=2, slot=slot, ref=ref)
                if node < 3:
                    emit("send", "out", "offer", port=2, slot=slot, ref=ref)
                    emit("signal", "out", f"rssi_-{60 + node}")
                    emit("reply", "out", "ok", port=slot, slot=slot, ref=ref)
                emit("return", "in", "queued", port=slot, slot=slot, ref=ref)
            emit("stop", "app", "service")
            rows.extend(events)
        log = read(rows, strict=True)
        self.assertFalse(log.warnings)
        self.assertEqual({p.ref for p in packets(log)}, {a, b, taken_b})
        self.assertEqual(render(log, simulation=True).count("send → reply 20 ms"), 6)
        # Conținutul și livrarea după coada T1 sunt simulate numai în test.
        phones = [[], []]
        messages = {a: "primire", b: "primire"}
        paused = False
        for e in log.sessions[0]:
            if e.code == "pending":
                self.assertEqual(phones, [["primire"], ["primire"]])
                messages[taken_b] = "preluare"
                paused = True
            elif e.code == "listen":
                paused = False
            elif e.event == "return":
                self.assertFalse(paused)
                phones[e.port].append(messages[e.ref])
        self.assertEqual(phones, [["primire"], ["primire", "preluare"]])


if __name__ == "__main__":
    unittest.main()
