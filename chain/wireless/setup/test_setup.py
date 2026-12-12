"""Probe locale. Înlocuim lansarea procesului ADB și ceasul pentru fiecare comandă."""

import base64
import contextlib
import io
import os
import subprocess
import unittest
from unittest.mock import patch

import setup


HEADER = b"List of devices attached\n"
MOTO = b"DEMO_M device usb:1-3.1 model:motorola_edge_50_ultra transport_id:5\n"
SUNMI = b"DEMO_S device usb:251658240X product:demo model:V2 device:demo transport_id:8\n"
PAIR = HEADER + MOTO + SUNMI + b"\n"
HUB = "content://ro.voost.hub.logs"
V2 = "content://ro.voost.chain.logs"


def bundle(value):
    return ("Result: Bundle[{voost=" + value + "}]\r\n").encode("ascii")


def token(kind, slot, length):
    raw = (b"\xfb\xff\xfe" * 256)[:length]
    return f"{kind}.{slot}." + base64.urlsafe_b64encode(raw).decode().rstrip("=")


def exchange(slot="1", size=45):
    return [bundle(token("RQ1", slot, size)), bundle(token("JOIN1", slot, 768)),
            bundle("STARTING")]


def command(uri, method, argument):
    serial = "DEMO_M" if uri == HUB else "DEMO_S"
    return ["adb", "-s", serial, "shell", "content", "call", "--uri", uri,
            "--method", method, "--arg", argument]


class Clock:
    now = 0

    def monotonic(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


class SetupTests(unittest.TestCase):
    def invoke(self, args, replies=(), listing=PAIR, changes=None):
        self.clock = Clock()
        self.calls = []
        self.scans = 0
        replies = iter(replies)
        override = dict(ADB_SERVER_SOCKET="PRIVATE", ANDROID_ADB_SERVER_ADDRESS="PRIVATE",
                        ANDROID_ADB_SERVER_PORT="PRIVATE", ANDROID_SERIAL="PRIVATE",
                        ADB_TRACE="PRIVATE")

        def fake_adb(argv, *, env, stdin, capture_output, timeout, shell):
            self.assertFalse(shell)
            self.assertTrue(capture_output)
            self.assertEqual(stdin, subprocess.DEVNULL)
            self.assertFalse(set(override) & set(env))
            self.assertTrue(0 < timeout <= 10)
            if argv == ["adb", "devices", "-l"]:
                self.scans += 1
                result = (changes or {}).get(self.scans, listing)
            else:
                # Prima selecție și încă o verificare înaintea fiecărui apel.
                self.assertEqual(self.scans, len(self.calls) + 2)
                self.calls.append(argv)
                result = next(replies)
            if callable(result):
                result = result(timeout)
            if isinstance(result, BaseException):
                raise result
            if isinstance(result, tuple):
                code, stdout, stderr = result
            else:
                code, stdout, stderr = 0, result, b""
            return subprocess.CompletedProcess(argv, code, stdout, stderr)

        out, err = io.StringIO(), io.StringIO()
        with patch.dict(os.environ, override, clear=True), patch.object(setup, "time", self.clock), \
                patch.object(subprocess, "run", fake_adb), contextlib.redirect_stdout(out), \
                contextlib.redirect_stderr(err):
            code = setup.main(args)
        self.out, self.err = out.getvalue(), err.getvalue()
        self.assertNotRegex(self.out + self.err, r"DEMO_|PRIVATE|Bundle|RQ1|JOIN1|[-_]{6}|"
                           r"Traceback|content://|--arg|transport_id|usb:|[A-Z]{5,}")
        return code

    def test_exact_flow_all_slots_and_canonical_lengths(self):
        for slot, size in (("1", 45), ("2", 46), ("3", 47)):
            with self.subTest(slot=slot):
                replies = exchange(slot, size) + [
                    bundle("AWAITING"), bundle("STARTING"), bundle("OFFLINE"),
                    b" \tBundle [ { voost = CONNECTED } ]\r\n",
                ]
                self.assertEqual(self.invoke([slot], replies, changes={3: HEADER + SUNMI + MOTO}), 0)
                self.assertEqual(self.calls, [
                    command(V2, "request", slot),
                    command(HUB, "enroll", token("RQ1", slot, size)),
                    command(V2, "apply", token("JOIN1", slot, 768)),
                ] + [command(HUB, "state", slot)] * 4)
                self.assertEqual(self.clock.now, 3)
                self.assertEqual(self.out, "Motorola confirmă conexiunea.\n")
                self.assertEqual(self.err, "")

    def test_status_uses_motorola_only(self):
        for status in ("CONNECTED", "AWAITING", "STARTING", "OFFLINE", "FAILED", "STOPPED"):
            for listing in (HEADER + MOTO, PAIR):
                with self.subTest(status=status):
                    code = self.invoke(["--status", "2"], [bundle(status)], listing)
                    self.assertEqual(code, 0 if status == "CONNECTED" else 1)
                    self.assertEqual(self.calls, [command(HUB, "state", "2")])
                    self.assertTrue(self.out)
                    self.assertEqual(self.err, "")

    def test_stop_uses_v2_only(self):
        for model in (b"V2", b"SUNMI_V2", b"Sunmi-V2"):
            listing = HEADER + SUNMI.replace(b"model:V2", b"model:" + model)
            self.assertEqual(self.invoke(["--stop", "3"], [bundle("STOPPED")], listing), 0)
            self.assertEqual(self.calls, [command(V2, "stop", "3")])
        self.assertEqual(self.invoke(["--stop", "1"], [bundle("CONNECTED")]), 1)
        self.assertEqual(self.calls, [command(V2, "stop", "1")])

    def test_arguments_rejected_before_inventory(self):
        for args in ([], ["0"], ["4"], ["01"], ["+1"], ["١"], ["1", "2"], ["--status"],
                     ["--stop", "PRIVATE"], ["--sta", "1"], ["--stop", "--status", "1"]):
            self.assertEqual(self.invoke(args), 2)
            self.assertEqual(self.scans, 0)

    def test_missing_role_does_not_send_a_command(self):
        for args, listing in ((["1"], HEADER + MOTO), (["2"], HEADER + SUNMI),
                              (["--stop", "1"], HEADER + MOTO),
                              (["--status", "2"], HEADER + SUNMI)):
            self.assertEqual(self.invoke(args, listing=listing), 1)
            self.assertEqual(self.calls, [])

    def test_wrong_ambiguous_or_non_usb_inventory(self):
        for listing in (
            HEADER, MOTO + SUNMI, PAIR + b"PRIVATE\n", PAIR + MOTO, PAIR + SUNMI,
            PAIR + b"DEMO_X device usb:1-8 model:other\n",
            PAIR.replace(b"ultra", b"ultra_plus"), PAIR.replace(b"V2", b"V2s"),
            PAIR.replace(b"V2", b"V2 model:V2"), PAIR.replace(b"V2", b"V2 usb:2-8"),
            PAIR.replace(b"usb:251658240X", b""), PAIR.replace(b"usb:1-3.1", b"usb:"),
            PAIR.replace(b"usb:251658240X", b"usb:1-3.1"), PAIR.replace(b"id:8", b"id:5"),
            PAIR.replace(b"DEMO_S", b"DEMO_M"), PAIR.replace(b"DEMO_S", b"emulator-5554"),
            PAIR.replace(b"DEMO_S", b"adb-DEMO_S._adb-tls-connect._tcp"),
            PAIR.replace(b"DEMO_M", b"192.0.2.1:5555"), PAIR.replace(b"DEMO_S", b"DEMO;X"),
            PAIR.replace(b"device usb", b"offline usb"), PAIR.replace(b"device usb", b"unauthorized usb"),
        ):
            self.assertEqual(self.invoke(["1"], listing=listing), 1)
            self.assertEqual(self.calls, [])

    def test_identity_change_before_each_operation(self):
        for scan, replacement in enumerate((
            PAIR.replace(b"DEMO_M", b"DEMO_X"), PAIR.replace(b"id:8", b"id:9"),
            PAIR.replace(b"usb:1-3.1", b"usb:1-3.2"), PAIR.replace(b"V2", b"SUNMI_V2"),
            HEADER + MOTO,
        ), start=2):
            replies = exchange() + [bundle("AWAITING")]
            self.assertEqual(self.invoke(["1"], replies, changes={scan: replacement}), 1)
            self.assertEqual(len(self.calls), scan - 2)

    def test_corrupt_android_reply(self):
        valid = bundle("CONNECTED")
        for reply in (b"", b"\xff", valid + valid, b"PRIVATE " + valid, valid + b"PRIVATE",
                      b"CONNECTED", b"Bundle[{voost=CONNECTED, other=PRIVATE}]",
                      b"Bundle[{voost=CONNECTED, voost=CONNECTED}]", bundle("PRIVATE"),
                      bundle("CONNECTED."), bundle("connected"), (0, valid, b"PRIVATE")):
            self.assertEqual(self.invoke(["--status", "2"], [reply]), 1)
            self.assertFalse(self.out)
            self.assertTrue(self.err)

    def test_envelopes_must_be_canonical_and_for_this_slot(self):
        for index, kind in enumerate(("RQ1", "JOIN1")):
            prefix = kind + ".1."
            for value in (token(kind, "2", 45), token("PRIVATE", "1", 45),
                          prefix + "A" * 59, prefix + "A" * 1026, prefix + "A" * 61,
                          prefix + "A" * 61 + "B", prefix + "A" * 62 + "B",
                          prefix + "A" * 60 + "=", prefix + "A" * 60 + ";/+",
                          prefix + "A" * 60 + ".PRIVATE"):
                replies = exchange()[:index] + [bundle(value)]
                self.assertEqual(self.invoke(["1"], replies), 1)
                self.assertEqual(len(self.calls), index + 1)
        self.assertEqual(self.invoke(["1"], exchange()[:2] + [bundle("CONNECTED")]), 1)
        self.assertEqual(len(self.calls), 3)

    def test_writes_never_retried_and_raw_errors_hidden(self):
        for error in ((1, b"PRIVATE", b"PRIVATE"), OSError("PRIVATE"),
                      subprocess.TimeoutExpired(["PRIVATE"], 10, output=b"PRIVATE"),
                      subprocess.CalledProcessError(1, ["PRIVATE"]), KeyboardInterrupt()):
            expected = 130 if isinstance(error, KeyboardInterrupt) else 1
            for index in range(4):
                self.assertEqual(self.invoke(["1"], exchange()[:index] + [error]), expected)
                self.assertEqual(len(self.calls), index + 1)
            self.assertEqual(self.invoke(["--stop", "3"], [error]), expected)
            self.assertEqual(len(self.calls), 1)
            self.assertEqual(self.invoke(["1"], listing=error), expected)
            self.assertFalse(self.calls)

    def test_terminal_failure_and_stop(self):
        for status in ("FAILED", "STOPPED"):
            self.assertEqual(self.invoke(["1"], exchange() + [bundle(status)]), 1)
            self.assertEqual(self.clock.now, 0)
            self.assertEqual(len(self.calls), 4)

    def test_whole_poll_budget_includes_inventory_and_adb_time(self):
        def slow_scan(timeout):
            self.assertEqual(timeout, 1)
            self.clock.sleep(0.75)
            return PAIR

        def late_reply(timeout):
            self.assertEqual(timeout, 0.25)
            self.clock.sleep(timeout)
            return bundle("CONNECTED")

        replies = exchange() + [bundle("OFFLINE")] * 44 + [late_reply]
        self.assertEqual(self.invoke(["1"], replies, changes={49: slow_scan}), 1)
        self.assertEqual(self.clock.now, 45)
        self.assertFalse(self.out)
        self.assertIn("expirat", self.err)
        self.assertEqual(self.calls[3:], [command(HUB, "state", "1")] * 45)

    def test_never_connected(self):
        self.assertEqual(self.invoke(["1"], exchange() + [bundle("AWAITING")] * 45), 1)
        self.assertEqual(self.clock.now, 45)
        self.assertEqual(self.scans, 49)
        self.assertIn("expirat", self.err)


if __name__ == "__main__":
    unittest.main()
