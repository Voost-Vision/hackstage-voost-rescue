"""Executăm programul de pe tabletă într-un shell local cu dubluri."""

import contextlib
import io
import os
import subprocess
import unittest
from unittest.mock import patch

import configure
import sunmi_usb
from test_configure import Tablet, goal


POPEN = subprocess.Popen
FOCUS = "  mCurrentFocus=Window{f827 u0 ro.voost.chain/ro.voost.mesh.ChainActivity}"
VERSION = "  versionCode=5 minSdk=24 targetSdk=33\n  versionName=0.5"
ABSENT = "ACTIVITY MANAGER SERVICES\n  (nothing)"
ACTIVE = ("ACTIVITY MANAGER SERVICES\n"
          " * ServiceRecord{abc u0 ro.voost.chain/ro.voost.mesh.ChainService}\n"
          "  isForeground=true")
DOUBLES = r"""
exec 3<<END
$WINDOW
END
exec 4<<END
$XML
END
getprop() {
    case "$1" in
        ro.product.manufacturer) echo "$MAKER" ;;
        ro.product.model) echo "$MODEL" ;;
        *) exit 1 ;;
    esac
}
dumpsys() {
    case "$*" in
        "package ro.voost.chain") printf '%s\n' "$VERSION" ;;
        window) IFS= read -r line <&3 && printf '%s\n' "$line" || printf '%s\n' "$NEXT_WINDOW" ;;
        "activity services ro.voost.chain") printf '%s\n' "$SERVICE" ;;
        *) exit 1 ;;
    esac
}
uiautomator() {
    [ "$*" = "dump /proc/self/fd/1" ] || exit 1
    IFS= read -r line <&4 || line=$CURRENT
    # Pe Linux redeschidem efectiv conducta, fără un fișier intermediar.
    if [ -e "$2" ]; then
        printf '%s' "$line" > "$2"
    else
        printf '%s' "$line"
    fi
    echo "UI hierchary dumped to: $2"
}
input() {
    if [ "$*" != "$ALLOWED" ]; then echo UNEXPECTED; exit 1; fi
    CURRENT=$AFTER
}
"""


def fake_env(**overrides):
    t = Tablet("capat", 2)
    xml = t.view().decode()
    a, c, b, d, _, _ = next(row for row in t.controls if row[-2:] == ("label", "1"))
    return dict({"PATH": "/usr/bin:/bin", "VERSION": VERSION, "MODEL": "V2", "MAKER": "SUNMI",
                 "WINDOW": FOCUS, "NEXT_WINDOW": FOCUS, "SERVICE": ABSENT, "XML": xml,
                 "CURRENT": xml, "AFTER": Tablet("capat", 1).view().decode(),
                 "ALLOWED": f"tap {(a + b) // 2} {(c + d) // 2}"}, **overrides)


class UsbTests(unittest.TestCase):
    def shell(self, *args, **changes):
        request = "\n".join(args) + "\n"
        result = subprocess.run(["/bin/sh", "-c", DOUBLES + sunmi_usb.SESSION], timeout=5,
                                env=fake_env(**changes), capture_output=True, input=request.encode())
        self.assertNotIn(b"PRIVATE", result.stdout + result.stderr)
        self.assertNotIn(b"UNEXPECTED", result.stdout)
        return result.stdout.splitlines()

    def test_refuse_wrong_window_model_or_version_before_dump(self):
        for field, value, error in (
                ("MODEL", "V20", b"MODEL"), ("MAKER", "Android", b"MODEL"),
                ("VERSION", VERSION.replace("0.5", "0.50"), b"VERSION"),
                ("VERSION", VERSION.replace("Code=5", "Code=15"), b"VERSION"),
                ("WINDOW", FOCUS.replace("u0", "u1"), b"FOCUS"),
                ("WINDOW", FOCUS.replace("chain/", "chain.dialog/"), b"FOCUS"),
                ("WINDOW", "  mCurrentFocus=null", b"FOCUS"),
                ("WINDOW", FOCUS.replace("ChainActivity", "OtherActivity"), b"FOCUS"),
                ("NEXT_WINDOW", FOCUS.replace("f827", "dd5a"), b"FOCUS")):
            with self.subTest(field=field):
                self.assertEqual(self.shell("view", XML="PRIVATE", **{field: value}), [error])

    def test_filter_foreign_or_editable_screen_on_device(self):
        xml = fake_env()["XML"]
        for unsafe in (xml.replace("ro.voost.chain", "PRIVATE", 1),
                       xml.replace("TextView", "EditText", 1).replace("Capăt", "PRIVATE"),
                       xml.replace("VOOST", "PRIVATE"),
                       xml.replace('text=""', 'password="true" text="PRIVATE"', 1)):
            self.assertEqual(self.shell("view", XML=unsafe), [b"SCREEN"])

    def test_service_must_confirm_action(self):
        self.assertEqual(self.shell("view", SERVICE=ACTIVE), [b"SERVICE"])
        self.assertEqual(self.shell("view", SERVICE="PRIVATE"), [b"SERVICE"])
        live = Tablet("capat", running=True).view().decode()
        self.assertEqual(self.shell("view", XML=live), [b"SERVICE"])
        for ambiguous in (ACTIVE.replace("=true", "=false"), ACTIVE + "\n  (nothing)",
                          ACTIVE + "\n  isForeground=true", ACTIVE.replace("u0", "u1")):
            self.assertEqual(self.shell("view", XML=live, SERVICE=ambiguous), [b"SERVICE"])
        self.assertEqual(self.shell("view", XML=live, SERVICE=ACTIVE), [live.encode()])
        self.assertEqual(self.shell("view", "tap 1 1", XML=live, SERVICE=ACTIVE)[-1], b"SCREEN")

    def test_change_between_snapshot_and_tap_aborts(self):
        for change, expected in (({"CURRENT": Tablet("releu").view().decode()}, b"CHANGED"),
                                 ({"WINDOW": "\n".join([FOCUS] * 4),
                                   "NEXT_WINDOW": FOCUS.replace("f827", "dd5a")}, b"FOCUS")):
            replies = self.shell("view", "tap 1 2", ALLOWED="", **change)
            self.assertEqual(replies, [fake_env()["XML"].encode(), expected])
        self.assertEqual(self.shell("tap 1 2"), [b"SCREEN"])

    def test_one_observation_per_gesture(self):
        self.assertEqual(self.shell("view", "swipe 20 500 320", "swipe 20 500 320",
                                    ALLOWED="swipe 20 500 20 320 650")[1:], [b"OK", b"SCREEN"])

    def test_full_cli_over_one_pipe_to_fake_android(self):
        def fake_process(cmd, **kw):
            self.assertEqual(cmd, ["adb", "-d", "shell", "-T", sunmi_usb.SESSION])
            env = kw.pop("env")
            self.assertEqual(env["ADB_SERVER_SOCKET"], "tcp:127.0.0.1:5037")
            self.assertFalse({"ANDROID_SERIAL", "ADB_TRACE", "ANDROID_ADB_SERVER_PORT"} & env.keys())
            self.assertIs(kw["stderr"], subprocess.DEVNULL)
            return POPEN(["/bin/sh", "-c", DOUBLES + cmd[-1]], env=fake_env(), **kw)

        stream = io.StringIO()
        with patch.dict(os.environ, {"ANDROID_SERIAL": "PRIVATE", "ADB_TRACE": "all",
                                     "ANDROID_ADB_SERVER_PORT": "5038", "ADB_SERVER_SOCKET": "PRIVATE"}), \
                patch.object(subprocess, "Popen", side_effect=fake_process) as process, \
                contextlib.redirect_stdout(stream), contextlib.redirect_stderr(stream):
            code = configure.main(["--apply", *goal("capat", 1)])
        process.assert_called_once()
        self.assertEqual(code, 0, stream.getvalue())
        self.assertIn("Jurnal T1", stream.getvalue())
        self.assertNotIn("PRIVATE", stream.getvalue())

    def test_usb_failure_or_deadline_is_terminal_and_silent(self):
        def closed(*args, **kwargs):
            return POPEN(["/bin/sh", "-c", "read -r line; echo PRIVATE >&2; exit 1"], **kwargs)
        for failure in (closed, OSError("PRIVATE")):
            stream = io.StringIO()
            with patch.object(subprocess, "Popen", side_effect=failure) as process, \
                    contextlib.redirect_stdout(stream), contextlib.redirect_stderr(stream):
                self.assertEqual(configure.main(["--apply", *goal()]), 1)
            process.assert_called_once()
            self.assertNotIn("PRIVATE", stream.getvalue())
        with POPEN(["/bin/sh", "-c", "read -r line; exit 1"], stdin=subprocess.PIPE,
                   stdout=subprocess.PIPE) as process:
            with patch.object(sunmi_usb.time, "monotonic", side_effect=[0, 21]), \
                    self.assertRaisesRegex(sunmi_usb.Refused, "expirat"):
                sunmi_usb.Connection(process).view()
