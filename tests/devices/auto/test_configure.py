"""Ecrane fictive, construite local. Nu rulăm un client ADB."""

import contextlib
import io
import unittest
import xml.etree.ElementTree as ET
from itertools import product
from unittest.mock import patch

import configure
import sunmi_usb


class Tablet:
    def __init__(self, role="fix", number=2, target="Retur de probă", *, total=3,
                 running=False, height=1170, width=720):
        self.role, self.number, self.total = role, number, total
        self.destination, self.mode = "Retur de probă", "Măsoară"
        if target in ("USB", "Măsoară", "Rețea"):
            self.mode = target
        else:
            self.destination = target
        self.running, self.height, self.width = running, height, width
        self.top, self.offset = 130, 0
        self.actions, self.swipes, self.samples = [], [], 0
        self.mutate = lambda root: None
        self.freeze = False

    def draw(self):
        tree = ET.Element("hierarchy", rotation="0")
        width, end = self.width, self.top + self.height
        y = self.top + 10 - self.offset
        self.controls = []

        def node(parent, kind, text, left, top, right, bottom, **attrs):
            n = ET.SubElement(parent, "node", text=text, package="ro.voost.chain",
                              bounds=f"[{left},{top}][{right},{bottom}]", **attrs)
            n.set("class", "android.widget." + kind)
            n.set("clickable", str(kind == "Button").lower())
            n.attrib.setdefault("enabled", "true")
            n.attrib.setdefault("selected", "false")
            return n

        frame = node(tree, "FrameLayout", "", 0, 0, width, end + 140)
        node(frame, "TextView", "VOOST    /    EXERCIȚIU     •     LANȚ BLE", 0, 38, width, self.top)
        body = node(frame, "ScrollView", "", 0, self.top, width, end)

        def row(group, names, active="", disabled=()):
            nonlocal y
            step = 100 if group else 85
            if y < end and y + step - 10 > self.top:
                parent = node(body, "LinearLayout", "", 32, y, width - 32, y + step)
                space = (width - 72) // len(names)
                for i, caption in enumerate(names):
                    a, b = 36 + i * space, 30 + (i + 1) * space
                    c, d = max(y, self.top), min(y + step - 10, end)
                    node(parent, "Button" if group else "TextView", caption, a, c, b, d,
                         selected=str(caption == active).lower(),
                         enabled=str(caption not in disabled).lower())
                    if group:
                        self.controls.append((a, y, b, y + step - 10, group, caption))
            y += step

        def title(text):
            row("", [text])

        if self.role == "fix":
            title(f"Releu {self.number} din {self.total}")
        else:
            title("Capăt de traseu" if self.role == "capat" else "Releu automat")
        if self.role == "fix" and self.number < self.total:
            title(f"Caută prin Bluetooth numai releul {self.number + 1}.")
        elif self.role == "releu":
            title("Caută o cale spre dispecerat." if self.destination == "Dispecerat" else
                  "Caută o cale spre capătul de probă. Fără IP.")
        else:
            title({"Măsoară": "Întoarce pachetele spre stația de probă de pe telefon. Fără IP.",
                   "USB": "Stație de exercițiu prin USB pe portul 18787.",
                   "Rețea": "Stație de exercițiu prin rețea."}[self.mode])
        if self.running:
            source = "Intrare"
            if self.role == "fix":
                source = "Telefon" if self.number == 1 else f"Releu {self.number - 1}"
            title(source + " · conectat")
            if self.role == "releu":
                title("Spre capăt · 1 pas · conectat")
            elif self.role == "fix" and self.number < self.total:
                title(f"Releu {self.number + 1} · conectat")
            else:
                title("Măsurare · retur local" if self.mode == "Măsoară" else "Stație · așteaptă o alertă")
            title("0 primite    /    0 puse pe retur")
            title("Linie suplimentară de diagnostic")
            if self.role != "fix":
                title(f"Jurnal T{self.number} · Poți stinge ecranul.")
        else:
            fixed = self.role == "fix"
            row("route", ["Ordine fixă", "Automat"], "Ordine fixă" if fixed else "Automat")
            digits = ["1", "2", "3"]
            if fixed:
                title("Câte tablete sunt în traseu?")
                row("total", digits, str(self.total))
                title("Poziția acestei tablete")
            else:
                title("Ce face această tabletă?")
                row("role", ["Releu", "Capăt"], "Releu" if self.role == "releu" else "Capăt")
                if self.role == "releu":
                    title("Unde trimite?")
                    row("target", ["Retur de probă", "Dispecerat"], self.destination)
                title("Etichetă pentru jurnal · orice ordine")
            row("position" if fixed else "label", digits, str(self.number),
                digits[self.total:] if fixed else [])
            if self.role == "capat" or (fixed and self.number == self.total):
                title("Ce face ultima tabletă?")
                row("mode", ["Măsoară", "USB", "Rețea"], self.mode)
            title("Un singur capăt. Celelalte tablete aleg singure traseul.")
        row("log", ["Jurnal pe tabletă"])
        self.limit = max(0, y + self.offset + 10 - end)
        body.set("scrollable", str(self.limit > 0).lower())
        node(frame, "Button", "Oprește releul" if self.running else "Pornește releul",
             4, end + 6, width - 4, end + 118)
        self.mutate(tree)
        return tree

    def view(self):
        self.samples += 1
        return ET.tostring(self.draw(), encoding="utf-8")

    def gesture(self, x, y, end=None):
        assert not self.running and self.top < y < self.top + self.height
        if end is not None:
            assert 0 < x < 36 and self.top < end < self.top + self.height
            self.swipes.append((y, end))
            if not self.freeze:
                self.offset = min(self.limit, max(0, self.offset + y - end))
            return
        hit = [(group, name) for a, c, b, d, group, name in self.controls
               if a < x < b and self.top < c < y < d < self.top + self.height]
        assert len(hit) == 1, hit
        group, name = hit[0]
        self.actions.append((group, name))
        if self.freeze:
            return
        if group == "route" and name == "Automat":
            self.role = "releu"
        elif group == "role":
            self.role = "capat" if name == "Capăt" else "releu"
        elif group == "target" and name == "Retur de probă":
            self.destination = name
        elif group == "label":
            self.number = int(name)
        elif group == "mode" and name == "Măsoară":
            self.mode = name
        else:
            raise AssertionError(f"Acțiune nepermisă {group}")
        self.draw()
        self.offset = min(self.limit, self.offset)


def find(root, text):
    return next(n for n in root.iter("node") if n.get("text") == text)


def goal(role="capat", n=1):
    return ["--role", role, "--label", str(n)]


class ConfigureTests(unittest.TestCase):
    def run_cli(self, tablet, *argv, expected=0):
        stream = io.StringIO()
        with patch.object(configure, "connect", return_value=contextlib.nullcontext(tablet)), \
                contextlib.redirect_stdout(stream), contextlib.redirect_stderr(stream):
            result = configure.main(argv)
        output = stream.getvalue()
        self.assertEqual(result, expected, output)
        self.assertEqual("OK ·" in output, expected == 0)
        self.assertNotIn("PRIVATE", output)
        return output

    def test_read_only_default_and_requested_comparison(self):
        for role, expected in (("fix", "Releu 2 din 3"), ("capat", "Capăt"), ("releu", "Retur de probă")):
            for running in (True, False):
                t = Tablet(role, running=running)
                self.assertIn(expected, self.run_cli(t))
                self.run_cli(t, *goal("releu", 1), expected=1)
                self.assertEqual((t.actions, t.swipes), ([], []))

    def test_correct_numbers_even_when_fixed_length_is_smaller(self):
        for role in ("capat", "releu"):
            for number in (1, 2, 3):
                with self.subTest(role=role, number=number):
                    t = Tablet(number=1, total=2)
                    result = self.run_cli(t, "--apply", *goal(role, number))
                    self.assertIn(f"Jurnal T{number}", result)
                    self.assertEqual((t.role, t.number, t.total), (role, number, 2))
                    expected = [("route", "Automat")]
                    if role == "capat":
                        expected.append(("role", "Capăt"))
                    if number != 1:
                        expected.append(("label", str(number)))
                    self.assertEqual(t.actions, expected)
                    self.run_cli(t, "--apply", *goal(role, number))
                    self.assertEqual(t.actions, expected)

    def test_switch_role_correct_target_and_label_only_if_needed(self):
        t = Tablet("releu", 3, "Dispecerat")
        self.run_cli(t, "--apply", *goal("releu", 3))
        self.assertEqual(t.actions, [("target", "Retur de probă")])
        t.mode = "USB"
        self.run_cli(t, "--apply", *goal("capat", 2))
        self.assertEqual(t.actions[1:], [("role", "Capăt"), ("mode", "Măsoară"), ("label", "2")])
        self.run_cli(t, "--apply", *goal("releu", 2))
        self.assertEqual(t.actions[4:], [("role", "Releu")])
        self.assertFalse(t.swipes)

    def test_small_viewport_clipped_rows_initial_scroll_and_rescaling(self):
        for width, height, offset in ((540, 410, 0), (600, 502, 210), (720, 615, 90), (960, 736, 0)):
            with self.subTest(width=width, height=height):
                t = Tablet("fix", 1, "USB", total=1, height=height, width=width)
                t.offset = offset
                self.run_cli(t, *goal("capat", 3), expected=1)
                self.assertFalse(t.actions or t.swipes)
                self.run_cli(t, "--apply", *goal("capat", 3))
                self.assertTrue(t.swipes)
                self.assertEqual(t.actions, [("route", "Automat"), ("role", "Capăt"),
                                             ("mode", "Măsoară"), ("label", "3")])
                self.run_cli(t, "--apply", *goal("capat", 3))
                self.assertEqual(len(t.actions), 4)

    def test_portrait_layouts_and_initial_scroll_positions(self):
        sizes = [408, 524, 616, 722, 758, 792, 805, 860, 909, 1170]
        goals = [configure.State("Capăt", 2, "Măsoară"), configure.State("Releu", 3, "Retur de probă")]
        for role, height, start, ratio, target, wanted in product(
                ["releu", "capat", "fix"], sizes, [1, 3], [0, 0.5, 1], ["USB", "Dispecerat"], goals):
            with self.subTest(role=role, height=height, start=start, ratio=ratio, target=target, wanted=wanted):
                t = Tablet(role, start, target, height=height, width=540 if height == 408 else 720)
                t.draw()
                t.offset = int(t.limit * ratio)
                configure.configure(t, wanted, True)
                self.assertEqual(t.number, wanted.number)
                self.assertEqual(t.role, "capat" if wanted.role == "Capăt" else "releu")
                self.assertEqual(t.mode if t.role == "capat" else t.destination, wanted.target)

    def test_running_never_stopped_no_restarts_or_gestures(self):
        t = Tablet("releu", 2, running=True)
        self.assertIn("pornit", self.run_cli(t, "--apply", *goal("releu", 2)))
        self.run_cli(t, "--apply", *goal("releu", 1), expected=1)
        self.run_cli(t, "--apply", *goal("capat", 2), expected=1)
        t.mutate = lambda root: find(root, "Jurnal T2 · Poți stinge ecranul.").set("text", "PRIVATE")
        self.run_cli(t, "--apply", *goal("releu", 2), expected=1)
        self.assertFalse(t.swipes or t.actions)

    def test_running_checks_incoming_and_outgoing_state(self):
        t = Tablet("capat", 2, running=True)
        t.mutate = lambda r: find(r, "Intrare · conectat").set("text", "Intrare · Bluetooth oprit")
        report = self.run_cli(t, *goal("capat", 2))
        self.assertIn("Intrare · Bluetooth oprit", report)
        self.assertIn("Măsurare · retur local", report)
        for wrong in ("Stație · conectat", "Spre capăt · conectat", "PRIVATE"):
            t.mutate = lambda r: find(r, "Măsurare · retur local").set("text", wrong)
            self.run_cli(t, "--apply", *goal("capat", 2), expected=1)
        self.assertFalse(t.swipes or t.actions)

    def test_fail_closed_before_first_tap(self):
        for mutation in (
            lambda r: r.set("rotation", "1"),
            lambda r: r.append(ET.Element("node")),
            lambda r: find(r, "1").set("package", "PRIVATE"),
            lambda r: find(r, "1").set("bounds", "[0,2][0,3]"),
            lambda r: find(r, "3").set("text", "1"),
            lambda r: find(r, "1").set("selected", "true"),
            lambda r: find(r, "Releu").set("selected", "false"),
            lambda r: find(r, "Capăt").set("enabled", "false"),
            lambda r: find(r, "Capăt").set("clickable", "false"),
            lambda r: find(r, "Releu automat").set("text", "Capăt de traseu"),
            lambda r: find(r, "Unde trimite?").set("text", "PRIVATE"),
            lambda r: find(r, "1").set("class", "android.widget.EditText"),
            lambda r: find(r, "Capăt").set("visible-to-user", "false"),
            lambda r: find(r, "Pornește releul").set("text", "Oprește releul"),
            lambda r: find(r, "Jurnal pe tabletă").set("text", "Capăt"),
            lambda r: find(r, "Etichetă pentru jurnal · orice ordine").set("text", "Poziția acestei tablete"),
        ):
            t = Tablet("releu")
            t.mutate = mutation
            self.run_cli(t, "--apply", *goal(), expected=1)
            self.assertFalse(t.swipes or t.actions)

    def test_invalid_xml_or_unknown_data_is_not_printed(self):
        for raw in (b"", b"<hierarchy>PRIVATE", b"\xff", b"<!DOCTYPE x><x/>"):
            t = Tablet()
            t.view = lambda: raw
            self.run_cli(t, "--apply", *goal(), expected=1)
            self.assertFalse(t.swipes or t.actions)

    def test_no_retry_after_failed_confirmation_or_stuck_page(self):
        for height in (538, 1170):
            t = Tablet(height=height)
            t.freeze = True
            self.run_cli(t, "--apply", *goal(), expected=1)
            self.assertEqual(len(t.swipes) + len(t.actions), 1)

    def test_wrong_number_after_tap_and_unexpected_secondary_change(self):
        for role in ("fix", "capat"):
            t = Tablet(role)
            def change(x, y, end=None):
                Tablet.gesture(t, x, y, end)
                t.number = 3
            t.gesture = change
            self.run_cli(t, "--apply", *goal(), expected=1)
            self.assertEqual(len(t.actions), 1)

    def test_interrupt_after_tap_does_not_repeat_or_undo_it(self):
        t = Tablet()
        original = t.view
        def abort():
            if t.actions:
                raise KeyboardInterrupt
            return original()
        t.view = abort
        self.run_cli(t, "--apply", *goal(), expected=130)
        self.assertEqual(t.actions, [("route", "Automat")])
        t.view = original
        self.run_cli(t, "--apply", *goal())
        self.assertEqual(t.actions, [("route", "Automat"), ("role", "Capăt"), ("label", "1")])

    def test_incomplete_or_duplicate_arguments_never_connect(self):
        for args in (["--app", *goal()], ["--apply"], ["--label", "1"], ["--role", "capat"],
                     goal("PRIVATE"), goal("releu", 4), goal("releu", 0),
                     [*goal(), "--label", "2"], [*goal(), "--role", "releu"],
                     [*goal(), "--apply", "--apply"]):
            stream = io.StringIO()
            with patch.object(sunmi_usb.subprocess, "Popen") as process, \
                    contextlib.redirect_stderr(stream), self.assertRaises(SystemExit) as result:
                configure.main(args)
            self.assertEqual(result.exception.code, 2)
            self.assertNotIn("PRIVATE", stream.getvalue())
            process.assert_not_called()
