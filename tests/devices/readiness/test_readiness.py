"""Toate comenzile ADB sunt înlocuite. Niciun proces extern, radio sau server."""

import contextlib
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import readiness as check

HEADER = b"List of devices attached\n"
PHONE = b"PRIVATE_M device usb:1-5 model:motorola_edge_50_ultra transport_id:91\n"
SERVICES = "ACTIVITY MANAGER SERVICES (dumpsys activity services)\n"
COMPONENT = "ro.voost.chain/ro.voost.mesh.ChainActivity"
CONNECTED = "Bluetooth · Conectat"
DESK = "Dispecerat pregătit · cazuri 2 · preluate 1"


def tablet(n, model="V2"):
    return f"PRIVATE_{n} device usb:1-{n} model:{model} transport_id:8{n}\n".encode()


def row(node=2, seq=2, side="in", code="ready", event="status", **fields):
    data = dict(v=1, session="abcdef12-345", node=node, size=3, mode="auto_hop",
                seq=seq, wall=10000, t=seq, event=event, side=side, code=code,
                ms=-1, ref="", port=-1, slot=-1, battery=60)
    data.update(fields)
    return json.dumps(data).encode() + b"\n"


def record(service, active=True):
    return f" * ServiceRecord{{abc u0 ro.voost.chain/ro.voost.mesh.{service}}}\n isForeground={str(active).lower()}\n"


def window(component=COMPONENT, flags="80000080", visible="true"):
    return (f"Window #0 Window{{abc u0 {component}}}:\n"
            f" mAttrs=WM.LayoutParams{{fl=#{flags}}}\n isVisible={visible}\n")


class SimulatedADB:
    """Refuză orice comandă care nu este prevăzută explicit de exercițiu."""

    def __init__(self, listing):
        self.listing = listing
        self.labels = {"81": 1, "82": 2, "83": 3}
        self.calls = []
        self.data = {}

    def __call__(self, *args, limit=check.SMALL):
        self.calls.append(args)
        if args == ("devices", "-l"):
            return self.listing
        target, transport, command, *params = args
        assert target == "-t" and transport in ("81", "82", "83", "91")
        phone = transport == "91"
        package = "ro.voost.mesh" if phone else "ro.voost.chain"
        if command == "exec-out":
            assert not phone and limit == check.trace_v1.MAX_EXPORT
            assert params == ["content", "read", "--uri", "content://ro.voost.chain.logs/events"]
            return self.data.get(transport, row(int(transport[-1])))
        assert command == "shell" and len(params) == 1
        query = params[0]
        if query == f"pidof {package} >/dev/null && echo running":
            return b"running\n"
        if query in ("settings get global bluetooth_on", "settings get global wifi_on"):
            return b"1\n" if query.endswith("bluetooth_on") else b"0\n"
        component = "ro.voost.mesh/ro.voost.mesh.MainActivity" if phone else COMPONENT
        if query == f"dumpsys window {component} | grep -E 'Window #[0-9]+ Window|mAttrs=|isVisible='":
            return window(component).encode()
        providers = ("ro.voost.mesh", "ro.voost.hub") if phone else ("ro.voost.chain",)
        for app in providers:
            if query == (f"dumpsys activity services {app} | "
                         r"grep -E 'ACTIVITY MANAGER SERVICES|\* ServiceRecord\{|isForeground=|\(nothing\)'"):
                if phone:
                    return (SERVICES + "(nothing)\n").encode()
                return (SERVICES + record("ChainService") + record("DiagnosticService")).encode()
        for n in (1, 2, 3):
            if query == f"content call --uri content://{providers[-1]}.logs --method state --arg {n}":
                state = "CONNECTED" if phone or n == self.labels[transport] else "FAILED"
                return f"Result: Bundle[{{voost={state}}}]\r\n".encode()
        raise AssertionError(query)


class Readiness(unittest.TestCase):
    def setUp(self):
        guard = patch.object(subprocess, "Popen", side_effect=AssertionError("proces extern"))
        self.guard = guard.start()
        self.addCleanup(guard.stop)

    def report(self, fake, args=(), expected=0):
        out = io.StringIO()
        with patch.object(check, "adb", fake), contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            self.assertEqual(check.main(list(args)), expected)
        self.assertNotRegex(out.getvalue(), r"PRIVATE|abcdef12|ff00ff|transport_id|usb:|Bundle|Traceback|ro\.voost")
        return out.getvalue()

    def test_all_counts_and_optional_phone(self):
        tablets = [tablet(3), tablet(1, "SUNMI-V2"), tablet(2, "Sunmi_V2")]
        for n in range(4):
            for phone in (b"", PHONE):
                out = self.report(SimulatedADB(HEADER + phone + b"".join(tablets[:n])))
                self.assertIn(f"Sunmi V2 detectate {n}", out)
                self.assertEqual(out.count("probabil activ"), n)
                self.assertEqual(out.count("Bluetooth pornit · Wi-Fi oprit"), n + bool(phone))
                self.assertEqual(out.count("fără jurnal exportabil"), bool(phone))
                self.assertNotIn("Dispecerat", out)
                self.assertNotIn("operator.log", out)
                for label in (3, 1, 2)[:n]:
                    self.assertIn(f"Lanț · T{label}\n", out)
                    self.assertIn(f"Jurnal Lanț · T{label} · in/ready", out)
                if phone:
                    self.assertIn("T1 conectat · T2 conectat · T3 conectat", out)

    def test_only_authorized_usb(self):
        for changed in (b"unauthorized", b"offline", b"recovery"):
            self.report(SimulatedADB(HEADER + tablet(4).replace(b"device", changed)))
        for wrong in (b"PRIVATE device model:V2 transport_id:9\n", tablet(4, "V2s"),
                      tablet(4).replace(b"PRIVATE_4", b"192.0.2.1:5555"),
                      tablet(4).replace(b"PRIVATE_4", b"emulator-5554"),
                      tablet(4).replace(b"transport_id:84", b""), tablet(4, "motorola_edge_50")):
            fake = SimulatedADB(HEADER + wrong + tablet(2))
            self.assertIn("Intrări omise", self.report(fake))
            self.assertEqual({call[1] for call in fake.calls[1:]}, {"82"})

    def test_ambiguous_never_inspected(self):
        for raw in (b"", b"PRIVATE\n", HEADER + tablet(1).rstrip(), HEADER + b"\xff\n",
                    HEADER + tablet(1) + tablet(2).replace(b":82", b":81"),
                    HEADER + tablet(1) + tablet(2).replace(b"1-2", b"1-1"),
                    HEADER + tablet(1).replace(b"model:", b"model:V2 model:"),
                    HEADER + PHONE + PHONE.replace(b":91", b":92").replace(b"1-5", b"1-6"),
                    HEADER + b"".join(tablet(n) for n in range(1, 5))):
            fake = SimulatedADB(raw)
            self.report(fake, expected=1)
            self.assertEqual(fake.calls, [("devices", "-l")])

    def test_local_transport_failure_does_not_print_exception(self):
        self.guard.side_effect = OSError("PRIVATE")
        with patch.dict(os.environ, {"ANDROID_SERIAL": "PRIVATE", "ADB_TRACE": "all",
                                     "ADB_SERVER_SOCKET": "PRIVATE", "ANDROID_ADB_SERVER_PORT": "8888"}):
            self.report(check.adb, expected=1)
        args, kwargs = self.guard.call_args
        self.assertEqual(args[0], ["adb", "devices", "-l"])
        env = kwargs["env"]
        self.assertEqual(env["ADB_SERVER_SOCKET"], "tcp:127.0.0.1:5037")
        self.assertEqual(env["ADB_MDNS_AUTO_CONNECT"], "0")
        for key in ("ADB_TRACE", "ANDROID_SERIAL", "ANDROID_ADB_SERVER_PORT"):
            self.assertNotIn(key, env)

    def test_pipe_limits_and_errors(self):
        # Testează și cititorul de proces pe două conducte anonime locale.
        for data, error, expected in ((b"1", b"", b"1"), (b"1", b"PRIVATE", None),
                                      (b"PRIVATE", b"", None)):
            with contextlib.ExitStack() as stack:
                self.guard.side_effect = None
                proc = self.guard.return_value.__enter__.return_value
                proc.wait.return_value = 0
                proc.poll.return_value = 0
                for attr, value in (("stdout", data), ("stderr", error)):
                    read, write = os.pipe()
                    setattr(proc, attr, stack.enter_context(os.fdopen(read, "rb")))
                    with os.fdopen(write, "wb") as stream:
                        stream.write(value)
                self.assertEqual(check.adb("-t", "81", "shell", "settings get global wifi_on", limit=2),
                                 expected)

    def test_duplicates_mismatch_and_unconfirmed_label(self):
        fake = SimulatedADB(HEADER + tablet(1) + tablet(2) + tablet(3))
        fake.labels.update({"81": 2, "83": None})
        out = self.report(fake)
        self.assertEqual(out.count("etichetă duplicată"), 2)
        self.assertIn("diferă", out)
        self.assertIn("Lanț · etichetă neconfirmată", out)
        self.assertIn("Jurnal Lanț · T3", out)

    def test_provider_partial_or_extra_fields(self):
        for value in ("Result: Bundle[{voost=CONNECTED, private=PRIVATE}]", "PRIVATE", ""):
            states = check.diagnostic(lambda _: value, check.CHAIN)
            self.assertEqual(set(states.values()), {check.UNKNOWN})

    def test_service_isolated_from_diagnostic(self):
        def relay(rows):
            return check.service(SERVICES + rows, check.CHAIN, "ro.voost.mesh.ChainService")
        self.assertEqual(relay(record("DiagnosticService")), "absent")
        self.assertEqual(relay(record("ChainService", False) + record("DiagnosticService")),
                         "prezent, fără prim-plan")
        self.assertEqual(relay(record("ChainService") * 2), check.UNKNOWN)
        self.assertEqual(relay(record("ChainService").replace("u0", "u1")), check.UNKNOWN)
        self.assertEqual(relay("(nothing)"), "absent")
        self.assertEqual(relay("PRIVATE"), check.UNKNOWN)

    def test_no_light_claim_from_service_alone(self):
        for text in ("", window("PRIVATE"), window() * 2, window(flags="invalid")):
            self.assertEqual(check.window(text, COMPONENT, check.ACTIVE)[1], check.UNKNOWN)
        self.assertEqual(check.window(window(), COMPONENT, check.UNKNOWN)[1], check.UNKNOWN)
        self.assertEqual(check.window(window(flags="80000000"), COMPONENT, check.ACTIVE)[1], "probabil inactiv")
        self.assertEqual(check.window(window(visible="false"), COMPONENT, check.ACTIVE)[1], "inactiv")
        bright = window().replace("fl=", "sbrt=1.0 fl=")
        self.assertIn("luminozitate maximă", check.window(bright, COMPONENT, check.ACTIVE)[1])

    def test_latest_session_per_side_and_stop(self):
        raw = (row(3, session="abcdef12-123", wall=20000) + row(seq=1, side="app", code="ok", event="start")
               + row(side="out") + row(seq=3, code="listen") + row(seq=4, side="out", code="retry")
               + row(seq=5, event="receive", code="ok", ref="ff00ff00ff00ff00", port=0, slot=0)
               + row(seq=6, side="app", event="stop", code="service"))
        fake = SimulatedADB(HEADER + tablet(2))
        fake.data["82"] = raw
        out = self.report(fake)
        self.assertIn("T2 · in/listen · out/retry · sesiune oprită", out)
        self.assertNotIn("ready", out)
        self.assertIn("fără status", check.journal(row() + row(seq=1, side="app", code="ok",
                      event="start", session="abcdef12-555"))[1])

    def test_invalid_export_never_reuses_old_status(self):
        for bad in (b"PRIVATE\n", b"{", row(code="PRIVATE"), row(node=True), row(seq=2),
                    row(side=[]), row().replace(b'"v": 1', b'"v": 1, "v": 1')):
            self.assertIsNone(check.journal(row() + bad)[0])
        fake = SimulatedADB(HEADER + tablet(1) + tablet(2) + tablet(3))
        fake.data.update({"81": None, "82": b""})
        out = self.report(fake)
        for message in ("citire eșuată", "jurnal gol", "T3 · in/ready"):
            self.assertIn(message, out)

    def test_gaps_and_ble_desk(self):
        start = row(seq=1, side="app", code="ok", event="start", mode="auto_ble")
        wait = row(seq=2, side="app", code="desk_wait", mode="auto_ble")
        ready = row(seq=4, side="app", code="desk_ready", mode="auto_ble")
        _, summary = check.journal(start + wait + ready)
        self.assertIn("app/desk_ready", summary)
        self.assertNotIn("desk_wait", summary)
        self.assertIn("sesiune incompletă", summary)
        self.assertIn("intrare BLE necunoscută", summary)
        self.assertNotIn("ieșire BLE", summary)

    def test_operator_latest_and_private_lines(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as tmp:
            path = Path(tmp) / "operator.log"
            args = ["--operator-log", str(path)]
            self.assertIn("fișier absent", self.report(SimulatedADB(HEADER), args))
            data = "PRIVATE\n" + CONNECTED + "\n" + DESK.replace("2", "0").replace("1", "0") + "\n" + DESK
            path.write_text(data, encoding="utf-8")
            out = self.report(SimulatedADB(None), args, expected=1)
            self.assertIn(CONNECTED + " · " + DESK, out)
            self.assertEqual(path.read_text(encoding="utf-8"), data)
            for extra in ("Bluetooth · Deconectat", "Bluetooth · PRIVATE", "Dispecerat PRIVATE",
                          DESK + " PRIVATE", DESK.replace("1", "3")):
                path.write_text(data + "\n" + extra, encoding="utf-8")
                out = self.report(SimulatedADB(HEADER), args)
                self.assertNotIn(DESK, out)
                if extra.startswith("Bluetooth"):
                    self.assertNotIn(CONNECTED, out)
            path.unlink()
            path.symlink_to("PRIVATE")
            self.assertIn("citire eșuată", self.report(SimulatedADB(HEADER), args))

    def test_wrong_arguments_are_private(self):
        self.report(SimulatedADB(None), ["--PRIVATE"], expected=2)
        self.assertNotIn("PRIVATE", check.operator("PRIVATE"))


if __name__ == "__main__":
    unittest.main()
