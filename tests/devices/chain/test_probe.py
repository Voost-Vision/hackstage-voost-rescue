"""Simulări locale. Toate apelurile de proces ale probei sunt înlocuite."""
import contextlib
from io import StringIO
import os
import re
import subprocess
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

import chain_usb
import probe


LIST = """List of devices attached
PRIVATE_TABLET device usb:1-3 product:x model:V2 device:y transport_id:5
PRIVATE_PHONE device usb:1-4 product:a model:motorola_edge_50_ultra device:b transport_id:9

"""
SERVICE = "ACTIVITY MANAGER SERVICES (dumpsys activity services)\n"
RECORD = " * ServiceRecord{abc u0 ro.voost.chain/ro.voost.mesh.ChainService}\n isForeground=true\n"
PRIVATE = "PRIVATE_PIN 9158 PRIVATE_CODE 0123456789012345"
REAL_RUN = subprocess.run


def ui(package, items):
    root = ET.Element("hierarchy", rotation="0")
    bounds = "[0,0][1220,2712]" if package == "ro.voost.mesh" else "[0,0][720,1440]"
    frame = ET.SubElement(root, "node", package=package, bounds=bounds)
    ET.SubElement(frame, "node", package="elsewhere", text=PRIVATE)
    ET.SubElement(frame, "node", package="elsewhere", text="Preluare confirmată")
    for item in items:
        button = isinstance(item, tuple)
        text, y = item if button else (item, 500)
        value = "true" if button else "false"
        ET.SubElement(frame, "node", {
            "text": text, "package": package, "enabled": "true", "clickable": value,
            "class": "android.widget.Button" if button else "android.widget.TextView",
            "bounds": f"[100,{y - 50}][600,{y + 50}]",
        })
    return ET.tostring(root, encoding="unicode") + "UI hierchary dumped to: /dev/tty\n"


class Fixture:
    """Un telefon și T1 sau T2. Gesturile determină următorul ecran."""
    def __init__(self, position=2):
        self.position = position
        self.listing = LIST
        self.now = 0
        self.calls = []
        self.actions = []
        self.sent = []
        self.running = True
        self.owner = None
        self.behavior = ""
        self.off_samples = self.final_samples = self.reads = 0
        self.scrolled = False
        self.started_at = None
        self.stopped_at = None
        self.taken_at = None
        self.delay = 0
        self.incomplete = 0

    def monotonic(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds

    def stale(self, at):
        return at is not None and self.now < at + self.delay

    def connected(self):
        return self.running and not self.stale(self.started_at) and not (
            self.started_at is not None and self.behavior in ("lost", "lost_wrong"))

    def tablet(self):
        n = self.position
        lines = ["VOOST    /    EXERCIȚIU     •     LANȚ BLE", f"Releu {n} din 3",
                 f"Caută prin Bluetooth numai releul {n + 1}."]
        if self.running:
            peer = "Telefon" if n == 1 else "Releu 1"
            status = "conectat" if self.connected() else "caută…"
            count = 2 * len(self.sent) + int(bool(self.owner))
            if self.behavior == "silent" or not self.connected():
                count = 0
            lines += [f"{peer} · {status}", f"Releu {n + 1} · {status}",
                      f"{count} primite    /    {count} puse pe retur"]
        lines += [("Jurnal pe tabletă", 880), ("Oprește releul" if self.running else "Pornește releul", 1300)]
        return ui("ro.voost.chain", lines)

    def phone(self):
        linked = self.connected() or self.position == 2 or self.stale(self.stopped_at)
        lines = ["EXERCIȚIU", "BLE + IP" if self.behavior == "ip" else "BLUETOOTH",
                 "Probă cu două dispozitive", "Conectate prin releu · A, B, dispecerat" if linked
                 else "Legătură întreruptă. Încercăm din nou.", PRIVATE]
        case = self.owner if not self.stale(self.taken_at) else None
        confirmed = case if self.connected() or self.behavior == "leak" else None
        if case and not self.running:
            self.off_samples += 1
        if confirmed:
            self.final_samples += 1
        if confirmed and self.behavior == "other":
            confirmed = "B" if case == "A" else "A"
        if self.started_at and self.behavior == "lost_wrong":
            confirmed = "B"
        if self.behavior == "no_ack":
            confirmed = None
        for name in "AB":
            lines += ["Telefon " + name]
            if name not in self.sent:
                lines += [("Trimite alerta " + name, 700 if name == "A" else 1100)]
            else:
                lines += ["Arcul de Mentă"]
                if self.behavior == "pending" or self.stale(self.last_send):
                    lines += ["Livrare neconfirmată"]
                elif name == confirmed or (confirmed and self.behavior == "both"):
                    lines += ["Preluare confirmată", "10:11:12 · după 2,1 s", "10:11:20 · după 10,4 s"]
                else:
                    lines += ["Primire confirmată", "10:11:12 · după 2,1 s"]
                if self.behavior == "contradiction":
                    lines += ["Preluare confirmată"]
        total = ["0 cazuri", "1 caz", "2 cazuri"][len(self.sent)]
        lines += ["Dispecerat", total + (" · 1 preluat" if case else " · 0 preluate")]
        # B poate apărea înaintea lui A la dispecerat.
        for name in reversed(self.sent):
            lines += ["Caz " + name, "Primit la 10:11:12", "Arcul de Mentă"]
            if name == case:
                lines += ["Preluat la 10:11:17"]
            else:
                y = 1800 if name == "A" else 1500
                lines += [("Preiau cazul " + name, y if self.scrolled else 2980)]
        if case and self.behavior == "duplicate":
            lines += ["Caz B", "Arcul de Mentă", ("Preiau cazul B", 2000)]
        data = ui("ro.voost.mesh", lines)
        if self.behavior == "foreign":
            return data.replace('package="ro.voost.mesh"', 'package="elsewhere"')
        if self.behavior == "disabled":
            return data.replace('enabled="true"', 'enabled="false"')
        if self.behavior == "split":
            return data.replace("[0,0][1220,2712]", "[0,0][1220,1356]")
        return data

    def gesture(self, phone, kind, y):
        if kind == "swipe" and phone:
            self.scrolled = True
        elif phone and y in (700, 1100):
            name = "A" if y == 700 else "B"
            self.actions.append("send " + name)
            self.sent.append(name)
            self.last_send = self.now
        elif phone and y in (1800, 1500):
            self.owner = "A" if y == 1800 else "B"
            self.actions.append("take " + self.owner)
            self.taken_at = self.now
        elif not phone and y == 1300:
            self.running = not self.running
            if self.running:
                self.actions.append("start")
                self.started_at = self.now
            else:
                self.actions.append("stop")
                self.stopped_at = self.now
        else:
            self.actions.append("unsafe")

    def run(self, args, **kwargs):
        self.calls.append(args)
        self.now += 0.01
        if args == ["adb", "devices", "-l"]:
            return subprocess.CompletedProcess(args, 0, self.listing.encode(), PRIVATE.encode())
        if args[:2] != ["adb", "-t"] or args[2] not in ("5", "9"):
            return subprocess.CompletedProcess(args, 1, PRIVATE.encode(), PRIVATE.encode())
        phone = args[2] == "9"
        cmd = args[3:]
        if cmd == ["shell", "getprop", "ro.product.model"]:
            data = "motorola edge 50 ultra" if phone else "V2"
        elif cmd == ["shell", "getprop", "ro.product.manufacturer"]:
            data = "motorola" if phone else "SUNMI"
        elif cmd == ["shell", "wm", "size"]:
            data = "Physical size: " + ("1220x2712" if phone else "720x1440")
        elif cmd == ["shell", "dumpsys", "activity", "services", "ro.voost.chain"] and not phone:
            data = SERVICE + (RECORD if self.running or self.stale(self.stopped_at) else "  (nothing)\n")
            if self.behavior in ("parallel_logs", "missing_ble_foreground"):
                second = RECORD.replace("ChainService", "DiagnosticService")
                ble = RECORD if self.behavior == "parallel_logs" else RECORD.replace("true", "false")
                data = SERVICE + (ble if self.running else "") + second
            if self.behavior == "unknown_service" and not self.running:
                data = PRIVATE
        elif cmd == ["exec-out", "uiautomator", "dump", "/dev/tty"]:
            self.reads += 1
            if self.behavior == "slow_dump" and self.reads == 1:
                self.now += kwargs["timeout"]
                raise subprocess.TimeoutExpired(PRIVATE, kwargs["timeout"])
            data = self.phone() if phone else self.tablet()
            if self.incomplete:
                self.incomplete -= 1
                data = PRIVATE + "<hierarchy>"
            if self.behavior == "swapped":
                self.listing = LIST.replace("PRIVATE_PHONE", "REPLACEMENT")
        elif len(cmd) == 2 and cmd[0] == "shell" and cmd[1].startswith("focus=$("):
            data = "VOOST_OK"
            gesture = re.search(r"input (tap|swipe) \d+ (\d+)", cmd[1])
            if gesture:
                if self.behavior == "lost_focus":
                    return subprocess.CompletedProcess(args, 1, PRIVATE.encode(), PRIVATE.encode())
                self.gesture(phone, gesture[1], int(gesture[2]))
        else:
            self.actions.append("unsafe")
            return subprocess.CompletedProcess(args, 1, PRIVATE.encode(), PRIVATE.encode())
        return subprocess.CompletedProcess(args, 0, data.encode(), b"")


class Tests(unittest.TestCase):
    def run_probe(self, fixture, *args, expected=0):
        output = StringIO()
        with patch.object(chain_usb.subprocess, "run", fixture.run), patch.object(probe, "time", fixture), \
                contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            code = probe.main(["--run", *args])
        report = output.getvalue()
        self.assertEqual(code, expected, report)
        self.assertEqual("OK ·" in report, expected == 0)
        self.assertNotIn("unsafe", fixture.actions)
        for private in ("PRIVATE", "9158", "0123456789012345", "elsewhere", "Traceback", "transport_id"):
            self.assertNotIn(private, report)
        return report

    def test_selective_confirmation_after_pause_at_either_position(self):
        for position, name in [(1, "A"), (2, "B")]:
            with self.subTest(position=position):
                f = Fixture(position)
                report = self.run_probe(f, "--take", name)
                self.assertEqual(f.actions, ["send A", "send B", "stop", "take " + name, "start"])
                self.assertGreaterEqual(f.off_samples, 2)
                self.assertGreaterEqual(f.final_samples, 2)
                self.assertGreaterEqual(f.started_at - f.taken_at, 3)
                self.assertIn("Pauză 2/2", report)
                self.assertIn("primire după 2,1 s · preluare după 10,4 s", report)
                self.assertIn("doar " + name + " are preluarea", report)

    def test_without_interruption(self):
        f = Fixture()
        report = self.run_probe(f, "--no-interruption")
        self.assertEqual(f.actions, ["send A", "send B", "take A"])
        self.assertNotIn("Pauză", report)

    def test_slow_snapshots_missing_xml_delayed_service_and_confirmations(self):
        f = Fixture(1)
        f.behavior = "slow_dump"
        f.incomplete = 2
        f.delay = 2.5
        self.run_probe(f)
        self.assertEqual(f.actions, ["send A", "send B", "stop", "take A", "start"])

    def test_reconnect_and_confirmation_are_separate(self):
        for fault, expected in [("lost", "trafic de retur"), ("no_ack", "preluarea exclusiv")]:
            with self.subTest(fault=fault):
                f = Fixture()
                f.behavior = fault
                report = self.run_probe(f, expected=1)
                self.assertIn("Timp depășit", report)
                self.assertIn(expected, report)
                self.assertEqual(f.actions.count("start"), 1)

    def test_bad_confirmation_is_detected_even_while_waiting_for_reconnect(self):
        f = Fixture()
        f.behavior = "lost_wrong"
        report = self.run_probe(f, expected=1)
        self.assertIn("alt participant", report)
        self.assertNotIn("Timp depășit", report)

    def test_independent_log_service_does_not_invalidate_a_cut(self):
        f = Fixture()
        f.behavior = "parallel_logs"
        self.run_probe(f)
        self.assertEqual(f.actions, ["send A", "send B", "stop", "take A", "start"])

    def test_other_foreground_service_is_not_the_ble_relay(self):
        f = Fixture()
        f.behavior = "missing_ble_foreground"
        self.run_probe(f, expected=1)
        self.assertNotIn("take A", f.actions)

    def test_unknown_service_state_cannot_prove_a_cut_or_authorize_a_tap(self):
        f = Fixture()
        f.behavior = "unknown_service"
        report = self.run_probe(f, expected=1)
        self.assertIn("oprirea serviciului", report)
        self.assertIn("verifică manual", report)
        self.assertEqual(f.actions, ["send A", "send B", "stop"])

    def test_read_finishing_after_deadline_is_not_evidence(self):
        f = Fixture()
        with patch.object(probe, "time", f), self.assertRaises(probe.Failure):
            probe.wait("citire prea lungă", lambda: f.sleep(4) or True, timeout=3)

    def test_reject_incorrect_confirmations_and_duplicate_cases(self):
        for fault in ("leak", "both", "other", "duplicate", "contradiction", "pending", "silent"):
            with self.subTest(fault=fault):
                f = Fixture()
                f.behavior = fault
                self.run_probe(f, expected=1)
                self.assertTrue(f.running)
                if fault in ("pending", "silent", "contradiction"):
                    self.assertIsNone(f.owner)

    def test_requires_explicit_start(self):
        f = Fixture()
        f.running = False
        self.run_probe(f, expected=1)
        self.assertFalse(f.actions)
        self.run_probe(f, "--start-relay", "--no-interruption")
        self.assertEqual(f.actions, ["start", "send A", "send B", "take A"])

    def test_unsafe_targets_never_receive_an_action(self):
        for listing in (LIST.replace("usb:1-3", ""), LIST.replace("device usb:", "offline usb:"),
                        LIST.replace("PRIVATE_PHONE", "192.0.2.1:5555"),
                        LIST.replace("PRIVATE_TABLET", "PRIVATE_PHONE"),
                        LIST.replace("transport_id:5", "transport_id:9"),
                        LIST.replace("usb:1-4", "usb:1-3"), LIST.replace("V2", "V20"),
                        LIST + "other device usb:1-5 model:V2 transport_id:7\n"):
            f = Fixture()
            f.listing = listing
            self.run_probe(f, expected=1)
            self.assertEqual(f.calls, [["adb", "devices", "-l"]])
        for fault in ("ip", "lost_focus", "swapped", "wrong_position", "foreign", "disabled", "split"):
            f = Fixture(3 if fault == "wrong_position" else 2)
            f.behavior = fault
            self.run_probe(f, expected=1)
            self.assertFalse(f.actions)

    def test_existing_round_preserved(self):
        f = Fixture()
        f.sent = ["A"]
        f.last_send = 0
        self.run_probe(f, expected=1)
        self.assertFalse(f.actions)

    def test_no_implicit_run_or_argument_echo(self):
        with patch.object(chain_usb.subprocess, "run") as run:
            for args in ([], ["--ru"], ["--no-interruption"], ["--run", "--take", PRIVATE]):
                output = StringIO()
                with contextlib.redirect_stderr(output), self.assertRaises(SystemExit) as result:
                    probe.main(args)
                self.assertEqual(result.exception.code, 2)
                self.assertNotIn(PRIVATE, output.getvalue())
            run.assert_not_called()

    def test_local_adb_only_and_silent_errors(self):
        with patch.dict(os.environ, {"ANDROID_SERIAL": PRIVATE, "ADB_TRACE": "all",
                                     "ANDROID_ADB_SERVER_PORT": "5038", "ADB_SERVER_SOCKET": PRIVATE}):
            for fault in (OSError(PRIVATE), subprocess.TimeoutExpired(PRIVATE, 16)):
                output = StringIO()
                with patch.object(chain_usb.subprocess, "run", side_effect=fault) as run, \
                        contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
                    self.assertEqual(probe.main(["--run"]), 1)
                env = run.call_args.kwargs["env"]
                self.assertEqual(env["ADB_SERVER_SOCKET"], "tcp:127.0.0.1:5037")
                self.assertFalse(set(env) & {"ANDROID_SERIAL", "ADB_TRACE", "ANDROID_ADB_SERVER_PORT"})
                self.assertNotIn(PRIVATE, output.getvalue())

    def test_focus_filter_in_local_shell_with_fake_window_and_input(self):
        # Executăm numai expresia de filtrare, cu două funcții locale fictive.
        f = Fixture()
        self.run_probe(f)
        for target, expected in [("5", "ro.voost.chain/ro.voost.mesh.ChainActivity"),
                                 ("9", "ro.voost.mesh/.MainActivity")]:
            guard = next(cmd[-1] for cmd in f.calls if cmd[2] == target and "input tap" in cmd[-1])
            fake = 'dumpsys() { printf "%s\\n" "$WINDOW"; }\ninput() { echo gesture; }\n'
            focus = "  mCurrentFocus=Window{ab12 u0 " + expected + "}"
            for window in (focus, focus.replace("u0", "u1"), focus.replace("ro.voost", "other"),
                           focus + "\n  mCurrentFocus=null", "mCurrentFocus=null"):
                result = REAL_RUN(["/bin/sh", "-c", fake + guard], capture_output=True,
                                  env={"WINDOW": window, "PATH": "/usr/bin:/bin"})
                self.assertEqual(b"gesture" in result.stdout, window == focus)


if __name__ == "__main__":
    unittest.main()
