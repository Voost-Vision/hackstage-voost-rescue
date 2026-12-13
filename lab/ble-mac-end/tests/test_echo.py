"""Offline only. The probe's stderr is the real JSONL writer with a fake clock origin and session."""
import base64
import hashlib
import json
from pathlib import Path
import plistlib
import subprocess
import sys
import unittest

PROBE = Path(sys.argv.pop(1)).resolve()


def frame(header, number):
    # No keys, positions or real alerts. Five distinct 46-byte test strings.
    packet = base64.b64encode(bytes([number]) * 46)
    ref = hashlib.sha256(packet).hexdigest()[:16]
    return [bytes([header, i]) + packet[i*16:i*16+16] for i in range(4)], ref


def simulate(commands, n=2):
    lines = [c.hex() if isinstance(c, bytes) else c for c in commands]
    run = subprocess.run([PROBE, f"fixed:{n}:{n}"], input="\n".join(lines)+"\n",
                         text=True, capture_output=True, check=True)
    records = [json.loads(row) for row in run.stderr.splitlines()]
    result = run.stdout.splitlines()
    assert result[0] == f"service f4e0b7{n}{n}-198a-43ac-a213-7992257d2309"
    replies = [int(line[4:]) for line in result if line.startswith("att ")]
    values = [bytes.fromhex(line[6:]) for line in result if line.startswith("value ")]
    return replies, values, records


class TestEnd(unittest.TestCase):
    def test_isolated_app(self):
        with open("Info.plist", "rb") as f:
            info = plistlib.load(f)
        self.assertEqual(info["CFBundleIdentifier"], "ro.voost.lab.ble-mac-end")
        self.assertTrue(info["NSBluetoothAlwaysUsageDescription"])
        for mode in ("fixed:1:1", "fixed:1:2", "fixed:2:3", "fixed:4:4", "auto:2:2", "end:2:2", ""):
            p = subprocess.run([PROBE, mode], capture_output=True)
            self.assertEqual((p.returncode, p.stdout, p.stderr), (2, b"", b""))

    def test_two_alerts_one_action(self):
        for n in (2, 3):
            for chosen in (0, 1):
                headers = [0, 1, 2, 3, 2 + chosen]
                frames = [frame(h, i) for i, h in enumerate(headers)]
                writes = [v for parts, _ in frames for v in parts]
                replies, values, rows = simulate(["f004", *writes], n)
                self.assertEqual(replies, [0] * 21)
                self.assertEqual(values, writes)
                self.assertEqual([r["seq"] for r in rows], list(range(1, len(rows)+1)))
                self.assertEqual([r["t"] for r in rows], sorted(r["t"] for r in rows))
                self.assertEqual((rows[0]["event"], rows[-1]["event"]), ("start", "stop"))
                self.assertEqual(len([r for r in rows if r["ref"]]), 15)
                for r in rows:
                    self.assertEqual((r["v"], r["platform"], r["node"], r["size"], r["mode"]),
                                     (1, "macos", n, n, "fixed"))
                    self.assertNotIn(r["event"], ("notify", "drop"))
                    self.assertNotIn("notify_0", r["code"])
                for (parts, ref), h in zip(frames, headers):
                    self.assertNotIn(b"".join(v[2:] for v in parts).decode(), str(rows))
                    steps = [(r["side"], r["event"], r["code"], r["port"], r["slot"])
                             for r in rows if r["ref"] == ref]
                    slot = h & 1
                    self.assertEqual(steps, [
                        ("in", "receive", f"via_{n}", slot if h < 2 else 2, slot),
                        ("in", "return", "queued", 2 if h < 2 else slot, slot),
                        ("in", "accepted", "corebluetooth", -1, slot)])
                self.assertEqual([v[0] for v in values[::4]], headers)

    def test_backpressure_and_stop(self):
        a, b = frame(0, 0)[0], frame(1, 1)[0]
        for part in range(4):
            start = ["f004", f"limit {part}", *a, "limit -1", *b]
            _, values, rows = simulate(start + ["ready"])
            self.assertEqual(values, a+b)
            self.assertEqual([(r["code"], r["part"]) for r in rows if r["event"] == "flow"],
                             [("blocked", part), ("ready", part)])
            _, values, rows = simulate(start + ["stop", "ready", *a])
            self.assertEqual(values, a[:part])
            self.assertEqual([r["part"] for r in rows if r["event"] == "drop"], [part, 0])
            self.assertFalse(any(r["event"] == "accepted" for r in rows))
            self.assertEqual(sum(r["event"] == "stop" for r in rows), 1)

    def test_invalid_and_partial(self):
        a, b = frame(0, 0)[0], frame(1, 1)[0]
        for bad in (["f000"], ["f00400"], ["f100"], [a[1]], [a[0], b[1]], [*a[:2], a[3]],
                    [b"\x04"+a[0][1:]], [*a[:3], a[3][:-1]+b"?"],
                    [a[0], b"\x00"], [b"\x00\x00!"+a[0][3:], *a[1:]]):
            status, values, rows = simulate([a[0], "f004", *bad, *a, b[0]])
            self.assertNotEqual(status[0], 0)
            self.assertNotEqual(status[len(bad)+1], 0)
            self.assertEqual(values, a)
            self.assertEqual(sum(r["event"] == "receive" for r in rows), 1)
            self.assertEqual(rows[-2]["event"], "partial")

    def test_full_fifo(self):
        parts = [frame(i % 4, i)[0] for i in range(10)]
        writes = [v for f in parts[:9] for v in f]
        status, values, rows = simulate(["f004", "limit 0", *writes, "limit -1", "ready", *parts[9]])
        self.assertEqual(status[36], 4)
        self.assertEqual(values, writes[:32]+parts[9])
        self.assertEqual([r["code"] for r in rows if r["event"] == "drop"], ["queue_full"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
