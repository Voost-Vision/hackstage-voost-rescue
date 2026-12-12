"""Observații de exercițiu. T1–T3 sunt etichete locale în modul automat."""
import unittest

from diagnostic import packets
from report import render
from test_signal import read, row, encode
from trace_v1 import Problem, snapshot


def route(seq=2, code="depth_2", **options):
    return dict(row(seq, "route", "app", code, mode="auto_hop", node=3), **options)


class AutoRouteTests(unittest.TestCase):
    def test_any_label_can_be_a_relay_or_a_return_point(self):
        for label in (1, 2, 3):
            with self.subTest(label=label):
                for mode in ("auto_loop", "auto_ip", "auto_usb", "auto_hop"):
                    first = row(1, "start", "app", "ok", node=label, mode=mode)
                    data = [first]
                    if mode == "auto_hop":
                        data += [route(node=label), row(3, node=label, mode=mode)]
                    elif mode == "auto_loop":
                        data.append(row(2, "status", "app", "loop", node=label, mode=mode))
                    else:
                        data.append(row(2, "status", "net", "ready", node=label, mode=mode))
                    log = read(data, strict=True)
                    self.assertFalse(log.warnings)
                    self.assertEqual(len(log.sessions), 1)
                    self.assertIn(f"Jurnal T{label} · S1", render(log))
                    self.assertFalse(packets(log))

    def test_exact_vocabulary_and_missing_data(self):
        bad = [route(code=code) for code in (
            "depth_0", "depth_1", "depth_4", "depth_02", "depth_٢", "depth_3\n", "hops_1", None)]
        for changes in (dict(node=4), dict(size=2, node=1), dict(mode="auto_loop"),
                        dict(mode="auto_ip"), dict(mode="auto_usb"), dict(mode="hop", node=1),
                        dict(ms=0), dict(side="out"), dict(port=1), dict(slot=1, ref="fa"*8),
                        dict(extra=0)):
            bad.append(route(**changes))
        bad.extend({k: v for k, v in route().items() if k != key} for key in route())
        for sample in bad:
            with self.subTest(sample=sample):
                with self.assertRaises(Problem):
                    snapshot(encode([sample]))
                self.assertFalse(read([sample]).sessions)
        for sample in (row(mode="auto_loop"), row(mode="auto_ip"),
                       row(2, "status", "net", "ready", mode="auto_hop"),
                       row(2, "status", "app", "loop", mode="auto_usb")):
            with self.assertRaises(Problem):
                snapshot(encode([sample]))

    def test_new_path_and_missing_signal_do_not_imply_numbered_links(self):
        data = [row(1, "start", "app", "ok", node=3, mode="auto_hop"), route(),
                row(3, "disconnect", "out", "gatt_133", node=3, mode="auto_hop"),
                route(4, "depth_3")]
        page = render(read(data, strict=True))
        for marker in ("T3 → vecin ales", "Pași BLE spre capăt la conectare · 1, 2",
                       "Fără măsurare RSSI", "Releu automat"):
            self.assertIn(marker, page)
        for marker in ("T1 → T2", "T2 → T3", "T3 → T4", "fără jurnal de ieșire",
                       "T3 din 3", "Lipsește jurnalul"):
            self.assertNotIn(marker, page)

    def test_correlates_packets_without_assuming_route_from_label(self):
        fixed = dict(ref="ac" * 8, slot=0, port=0)
        data = [row(2, "receive", "in", "ok", **fixed),
                row(2, "receive", "in", "ok", session="abdc1234-002", mode="auto_loop", **fixed),
                row(3, "return", "in", "queued", session="abdc1234-002", mode="auto_loop", **fixed),
                row(2, "receive", "in", "ok", node=3, session="facd1234-003", mode="auto_hop", **fixed)]
        log = read(data, strict=True)
        self.assertFalse(log.warnings)
        groups = packets(log)
        self.assertEqual(len(groups), 2)
        auto, = (packet for packet in groups if packet.automatic)
        normal, = (packet for packet in groups if not packet.automatic)
        self.assertEqual(len(auto.tracks), 2)
        self.assertTrue(auto.returned and auto.loop)
        self.assertEqual(auto.route(), [])
        self.assertFalse(normal.returned or normal.loop)
        self.assertNotEqual(normal.route(), [])
        page = render(read(data[1:], strict=True))
        self.assertIn("Retur local observat", page)
        self.assertIn("ecou de probă", page)
        self.assertIn("Rută automată", page)
        self.assertNotIn("Etape neobservate", page)
        self.assertNotIn("Fără retur la T1", page)
        self.assertNotIn("Fără observații", page)

    def test_release_is_never_an_acknowledgement(self):
        rows = [row(2, "release", "in", "freed", mode="auto_hop"),
                row(3, "release", "out", "ok", mode="auto_hop"),
                row(2, "release", "in", "freed", mode="auto_ip", session="11111111-123")]
        self.assertFalse(packets(read(rows, strict=True)))
        for fields in (dict(mode="hop"), dict(ms=1), dict(ref="ac"*8, slot=1),
                       dict(code="ok"), dict(port=1), dict(side="out"), dict(extra=1)):
            with self.assertRaises(Problem):
                snapshot(encode([dict(rows[0], **fields)]))
        with self.assertRaises(Problem):
            snapshot(encode([dict(rows[1], mode="auto_loop")]))

    def test_bluetooth_desk_uses_a_separate_port_and_distinct_packet_directions(self):
        def sample(*args, **fields):
            return row(*args, mode="auto_ble", **fields)
        data = [sample(1, "start", "app", "ok"), sample(2, "status", "app", "desk_wait"),
                sample(3, "status", "app", "desk_ready"),
                sample(4, "receive", "in", "ok", port=0, slot=0, ref="ac"*8),
                sample(5, "send", "in", "queued", port=2, slot=0, ref="ac"*8),
                sample(6, "reply", "in", "ok", port=2, slot=0, ref="ad"*8),
                sample(7, "return", "in", "queued", port=0, slot=0, ref="ad"*8)]
        log = read(data, strict=True)
        self.assertIn("Capăt · Mac BLE", render(log))
        self.assertEqual(len(packets(log)), 2)
        self.assertEqual(sum(p.returned for p in packets(log)), 1)
        self.assertFalse(any(p.loop for p in packets(log)))
        for invalid in [dict(data[1],mode="auto_usb"), dict(data[4],port=1), dict(data[5],mode="auto_hop"),
                        dict(data[5],port=0), dict(data[4],side="net"), dict(data[5],side="out")]:
            with self.assertRaises(Problem):
                snapshot(encode([invalid]))
