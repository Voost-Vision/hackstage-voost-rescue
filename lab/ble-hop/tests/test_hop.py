"""Probes for the controller. No adb subprocess or device is used."""
import io
import os
import sys
import unittest
from contextlib import redirect_stdout, redirect_stderr
from types import SimpleNamespace
from unittest.mock import patch

import hop


def fake_log(number=42, pick="A"):
    return [f"RESULT round={number} warm=false high=false phy_pref=auto meters=3 pick={pick} "
            f"timeout_ms=20000 delay_ms=300 result=ok link_ms=900 priority=implicit "
            f"phy_request=nu rssi_scan=-66 cases=2 selected={pick} sent_ms=902 "
            "deskA_ms=960 deskB_ms=990 receiptA_ms=1010 receiptB_ms=1030 action_ms=1330 "
            f"reaction_ms=300 takenA_ms={1400 if pick == 'A' else -1} "
            f"takenB_ms={1400 if pick == 'B' else -1} return_ms=70 rejected=0 observed_ms=1400",
            f"rssi_legătură=-61 round={number}"]


def coded_log(number=42, pick="A"):
    base = fake_log(number, pick)[0].replace("phy_pref=auto", "phy_pref=Coded")
    return base.replace("phy_request=nu", "phy_request=cerut") + (
        " discovery=Coded scan_legacy=false scan_primary=Coded scan_secondary=Coded"
        " connect_phy_request=Coded initial_tx=Coded initial_rx=Coded"
        " before_tx=Coded before_rx=Coded exchange_tx=Coded exchange_rx=Coded")


class Control(unittest.TestCase):
    def setUp(self):
        no_hardware = patch.object(hop.subprocess, "run", side_effect=AssertionError("ADB interzis"))
        no_hardware.start()
        self.addCleanup(no_hardware.stop)

    def test_round_identity(self):
        self.assertIsNone(hop.read_result(fake_log(420), 42))
        with self.assertRaisesRegex(RuntimeError, "parametrii"):
            hop.read_result(fake_log(42), 42, {"warm": "true"})
        for pick in "AB":
            lines = fake_log(42, pick) + fake_log(43) + ["rssi_legătură=-30 round=43"]
            row = hop.read_result(lines, 42)
            self.assertTrue(hop.verify(row, pick))
            self.assertFalse(hop.verify(row, "A" if pick == "B" else "B"))
            self.assertEqual(row["rssi_dbm"], -61)
            self.assertEqual(row["return_ms"], 70)
            self.assertNotIn("pick", row)
            row["takenA_ms"] = row["takenB_ms"] = 1400
            self.assertFalse(hop.verify(row, pick))

    def test_missing_and_refused(self):
        row = dict(hop.read_result(fake_log(), 42), high=True, phy_pref="auto", priority="refuzată")
        lost = dict(row, result="expirat", takenA_ms=-1, return_ms=-1)
        none = dict(lost, action_ms=-1, receiptA_ms=-1, receiptB_ms=-1)
        unavailable = hop.read_result(["RESULT round=33 result=indisponibil observed_ms=0"], 33)
        summary = hop.summarize([row, lost, none, unavailable])
        self.assertEqual(summary, "observate=3 indisponibile=1 ok=1 primiri_lipsă=2 retururi_lipsă=1 pentru_mediane=0")
        with self.assertRaises(RuntimeError):
            hop.read_result(["RESULT round=33 result=ok"], 33)

    def test_automatic_series(self):
        calls = []

        def fake_adb(*args):
            if args[0] == "shell":
                self.assertEqual(args[:7], ("shell", "am", "start", "-n", "ro.voost.blehop/.Main", "--es", "cmd"))
                self.assertEqual(args[7], "run")
                calls.append({args[i]: args[i + 1] for i in range(9, len(args), 3)})
                return ""
            self.assertEqual(args, ("logcat", "-d", "-v", "raw", "-s", "VoostHop:I", "*:S"))
            log = fake_log(calls[-1]["round"], calls[-1]["pick"])
            log[0] = log[0].replace("warm=false", "warm=" + calls[-1]["warm"])
            if calls[-1]["high"] == "true":
                log[0] = log[0].replace("high=false", "high=true").replace("priority=implicit", "priority=cerută")
            return "\n".join(log)

        report = io.StringIO()
        with patch.object(hop, "adb", fake_adb), patch.object(hop.time, "sleep"), \
                patch.dict(hop.os.environ, ANDROID_SERIAL="fictiv"), \
                patch.object(sys, "argv", ["hop.py", "series", "3", "--repeat", "2"]), redirect_stdout(report):
            self.assertEqual(hop.main(), 0)
        self.assertEqual(len(calls), 16)
        self.assertEqual(len({c["round"] for c in calls}), 16)
        self.assertEqual("".join(c["pick"] for c in calls), "AB" * 8)
        self.assertEqual([c["high"] for c in calls], ["false"] * 4 + ["true"] * 8 + ["false"] * 4)
        self.assertEqual([c["warm"] for c in calls], ["false", "false", "true", "true"] * 4)
        self.assertNotIn("fictiv", report.getvalue())
        self.assertEqual(report.getvalue().count("mediană_return_ms=70"), 4)

    def test_missing_log(self):
        args = SimpleNamespace(meters=3, timeout=250, delay=1, phy="auto")
        with patch.object(hop, "adb", return_value=""), patch.object(hop.time, "monotonic", side_effect=[0, 7]):
            with self.assertRaisesRegex(RuntimeError, "lipsește"):
                hop.exercise(args, 42, "A", False, True)

    def test_coded_evidence(self):
        for pick in "AB":
            line = coded_log(pick=pick)
            self.assertTrue(hop.verify(hop.read_result([line], 42), pick))
            self.assertFalse(hop.verify(hop.read_result([line.replace("selected=" + pick, "")], 42), pick))
            for key, value in (("warm", "true"), ("scan_legacy", "true"), ("phy_request", "nu"),
                               ("scan_primary", "1M"), ("scan_secondary", "NA"), ("connect_phy_request", "nu"),
                               ("initial_rx", "2M"), ("initial_tx", "1M"), ("before_tx", "NA"),
                               ("before_rx", "1M"), ("exchange_tx", "2M"), ("exchange_rx", "NA")):
                token = next(pair for pair in line.split() if pair.startswith(key + "="))
                for bad in (line.replace(token, key + "=" + value), line.replace(token, "")):
                    row = hop.read_result([line, bad], 42)
                    self.assertFalse(hop.verify(row, pick), bad)
                    self.assertEqual(row["result"], "phy_neconfirmat")
                    self.assertIn("pentru_mediane=0", hop.summarize([row]))
            with self.assertRaises(RuntimeError):
                hop.read_result([line + " scan_primary=1M"], 42)
            with self.assertRaises(RuntimeError):
                hop.read_result([line], 42, {"phy_pref": "Coded"})
            with self.assertRaises(RuntimeError):
                hop.read_result(fake_log(), 42, {"discovery": "Coded"})

    @unittest.skipUnless(os.getenv("HOP_JVM_RESULTS"), "rulează ./test.sh pentru rezultatele JVM")
    def test_jvm_results(self):
        with open(os.environ["HOP_JVM_RESULTS"], encoding="utf-8") as source:
            lines = source.read().splitlines()
        self.assertEqual(len(lines), 4)
        for number, (line, pick) in enumerate(zip(lines, "ABAB"), 1):
            expected = {"pick": pick, "warm": "false", "discovery": "Coded"}
            self.assertTrue(hop.verify(hop.read_result([line], number, expected), pick))

    def test_coded_unavailable(self):
        rows = []
        for cause in ("coded_indisponibil", "scanare_4", "gatt_deja_conectat", "permisiune_refuzată"):
            status = "indisponibil reason=" + cause if cause == "permisiune_refuzată" else cause
            row = hop.read_result(["RESULT round=42 discovery=Coded result=" + status], 42)
            self.assertEqual(row, {"result": "indisponibil", "reason": cause, "discovery": "Coded"})
            rows.append(row)
        self.assertIn("observate=0 indisponibile=4 ok=0 primiri_lipsă=0", hop.summarize(rows))

    def test_coded_commands(self):
        calls = []

        def fake_adb(*args):
            if args[0] == "shell":
                self.assertEqual(args[-3:], ("--ez", "codedDiscovery", "true"))
                calls.append({args[i]: args[i + 1] for i in range(6, len(args), 3)})
                return ""
            call = calls[-1]
            self.assertEqual(call["cmd"], "run")
            self.assertEqual((call["warm"], call["phy"]), ("false", "Coded"))
            line = coded_log(call["round"], call["pick"])
            if call["high"] == "true":
                line = line.replace("high=false", "high=true").replace("priority=implicit", "priority=cerută")
            return line

        def run(*args):
            out = io.StringIO()
            with patch.object(hop, "adb", fake_adb), patch.object(hop.time, "sleep"), \
                    patch.dict(hop.os.environ, ANDROID_SERIAL="fictiv"), \
                    patch.object(sys, "argv", ["hop.py", *args, "--coded-discovery"]), \
                    redirect_stdout(out), redirect_stderr(out):
                self.assertEqual(hop.main(), 0)
            self.assertNotIn("fictiv", out.getvalue())
            return out.getvalue()

        for invalid in [("stop",), ("A", "--warm"), ("B", "--phy", "1M"), ("relay", "--phy", "2M")]:
            with self.assertRaises(SystemExit):
                run(*invalid)
        self.assertEqual(calls, [])
        run("relay")
        self.assertEqual(calls.pop(), {"cmd": "relay", "codedDiscovery": "true"})
        report = run("series", "3")
        self.assertEqual([c["pick"] for c in calls], list("ABAB"))
        self.assertEqual([c["high"] for c in calls], ["false", "false", "true", "true"])
        self.assertEqual(report.count("exchange_rx=Coded"), 4)
        self.assertEqual(report.count("mediană_return_ms=70"), 2)


if __name__ == "__main__":
    unittest.main()
