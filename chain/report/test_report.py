"""Probe fictive pentru citire, corelare, raportul autonom și CLI."""

import base64
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path

from diagnostic import MAX_LINE, packets, read_logs, rounds
from report import render

HERE = Path(__file__).resolve().parent
SAMPLES = HERE / "examples"
A, B, C, D = (s * 16 for s in "abcd")


def event(seq, name, **changes):
    side = {"receive": "in", "return": "in", "send": "net", "reply": "net"}.get(name, "app")
    row = dict(v=1, session="test", node=1, size=1, mode="ip", seq=seq,
               wall=90000 - seq, t=seq * 10, event=name, side=side, code="",
               ms=-1, ref=A, port=-1, slot=-1, battery=-1)
    row.update(changes)
    return row


class Tags(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, attrs))


class ReportTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(dir=HERE)
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def write(self, *rows, filename="test.jsonl"):
        path = self.folder / filename
        path.write_bytes(b"\n".join(row if isinstance(row, bytes) else json.dumps(row).encode()
                                    for row in rows))
        return path

    def log(self, *rows):
        return read_logs([self.write(*rows)])

    def test_simulated_ab_after_reconnect(self):
        log = read_logs([SAMPLES / "simulare-t2.jsonl", SAMPLES / "simulare-t1.jsonl"])
        self.assertFalse(log.warnings)
        paths = {p.ref: p for p in packets(log)}
        self.assertEqual(set(paths), {A, B, C})
        self.assertTrue(paths[A].repeated)
        self.assertFalse(paths[B].repeated)
        self.assertEqual([len(rounds(t)) for t in paths[A].tracks], [2, 2])
        self.assertEqual([len(rounds(t)) for t in paths[B].tracks], [1, 1])

        # Simulăm separat dispeceratul și telefoanele. Mesajele vin din
        # scenariu, niciodată din interpretarea unui cod GATT.
        replies = {A: "primire", B: "primire"}
        phones = {A: [], B: []}
        deliveries = {}
        for ref in phones:
            for attempt in rounds(paths[ref].tracks[0]):
                delivery = attempt[-1]
                self.assertEqual((delivery.node, delivery.event), (1, "return"))
                deliveries[delivery.seq] = ref
        connected = False
        for e in log.events:
            if e.node != 1:
                continue
            if e.event == "connect":
                connected = True
            elif e.event == "disconnect":
                connected = False
                if replies[A] == "primire":
                    replies[A] = "preluare"
                    self.assertEqual(phones, {A: ["primire"], B: ["primire"]})
            elif e.event == "return":
                self.assertTrue(connected)
                phones[deliveries[e.seq]].append(replies[e.ref])
        self.assertEqual(phones, {A: ["primire", "preluare"], B: ["primire"]})
        page = render(log, simulation=True)
        self.assertIn("Simulare · Exercițiu", page)
        self.assertIn("receive → return 80 ms", page)
        self.assertIn("send → reply 16 ms", page)
        self.assertIn("receive → return 76 ms", page)
        self.assertNotIn("preluare confirmată", page.lower())

    def test_interruption_and_gatt(self):
        log = read_logs(sorted(SAMPLES.glob("*.jsonl")))
        self.assertEqual(len(list(log.events)), 46)
        incidents = [e for e in log.events if e.incident]
        self.assertEqual(len(incidents), 5)
        self.assertEqual([e.code for e in incidents if e.ref == C], ["133", "133"])
        path = packets(log)[0]
        self.assertEqual(path.ref, C)
        self.assertFalse(path.returned)
        self.assertIn("T1 send", path.diagnosis()[0])
        self.assertIn("Lipsește receive pe T2", path.diagnosis()[1])
        page = render(log)
        self.assertIn("Eroare GATT", page)
        self.assertIn("Deconectare GATT", page)
        self.assertIn("receive → error 24 ms", page)

    def test_loop_is_an_echo(self):
        log = read_logs([SAMPLES / "simulare-loop.jsonl"])
        path, = packets(log)
        self.assertEqual(path.ref, D)
        self.assertEqual(path.route(), [(1, "receive"), (1, "return")])
        self.assertIn("loop · ecou de probă", render(log))
        self.assertIn("nu putem confirma primirea", render(log))
        self.assertNotIn("Lipsește reply", render(log))
        local = self.log(event(1, "receive", mode="loop"), event(2, "reply", mode="loop", side="out"),
                         event(3, "return", mode="loop"))
        self.assertNotIn("Etape neobservate", render(local))
        self.assertIn("receive → return 20 ms", render(local))

    def test_incomplete_retry_is_visible_even_with_previous_return(self):
        log = self.log(event(1, "receive"), event(2, "return"), event(3, "receive"),
                       event(4, "send"), event(5, "drop", code="offline"))
        self.assertTrue(packets(log)[0].returned)
        page = render(log)
        self.assertIn("R2", page)
        self.assertEqual(page.count("Fără retur local observat"), 1)
        self.assertIn("Pachet abandonat", page)
        self.assertIn("receive → drop 20 ms", page)

    def test_gatt_operation_codes(self):
        log = self.log(event(1, "error", code="write_133", side="out"),
                       event(2, "error", code="notify_timeout", side="in"),
                       event(3, "disconnect", code="gatt_0", side="in"))
        self.assertEqual([e.incident for e in log.events],
                         ["Eroare GATT", "Eroare GATT", "Deconectare GATT"])
        self.assertIn("write_133", render(log))

    def test_three_tablets_return_interrupted(self):
        data = []
        for n in (3, 1, 2):
            steps = ("receive", "send", "reply", "return") if n > 1 else ("receive", "send")
            for seq, stage in enumerate(steps):
                data.append(event(seq, stage, node=n, session=str(n), size=3, mode="hop" if n < 3 else "ip",
                                  t=n * 999999 + seq, wall=12000000 - n * 700000 - seq))
        log = self.log(*reversed(data))
        path, = packets(log)
        self.assertIn("T2 return", path.diagnosis()[0])
        self.assertIn("Lipsește reply pe T1", path.diagnosis()[1])
        self.assertEqual(render(log).count("receive → return 3 ms"), 2)
        self.assertNotIn("999999 ms", render(log))

    def test_overlapping_retries_and_separate_starts(self):
        log = self.log(event(1, "receive"), event(2, "receive"), event(3, "return"),
                       event(4, "receive"), event(5, "return", session="other"))
        path, = packets(log)
        self.assertTrue(path.repeated)
        self.assertIn("Runde", path.diagnosis()[0])
        self.assertNotRegex(render(log), r"receive → return [0-9]+ ms")
        self.assertIn("durată incertă", render(log))

    def test_same_ref_different_chain_sizes(self):
        log = self.log(event(1, "receive", size=2, mode="hop"),
                       event(2, "return", session="later", size=1))
        self.assertEqual(len(packets(log)), 2)
        self.assertIn("Lipsește jurnalul T2", render(log))
        self.assertNotRegex(render(log), r"receive → return [0-9]+ ms")

    def test_gap_and_monotonic_regression_do_not_taint_clean_round(self):
        log = self.log(event(1, "receive"), event(3, "return"),
                       event(4, "receive"), event(5, "return", t=12),
                       event(6, "receive"), event(7, "return"))
        page = render(log)
        self.assertIn("lipsă #2", page)
        self.assertIn("t scade la #5", page)
        self.assertEqual(page.count("durată incertă"), 2)
        self.assertIn("receive → return 10 ms", page)
        self.assertNotIn("receive → return 20 ms", page)

    def test_order_does_not_depend_on_file_or_wall(self):
        path1 = self.write(event(2, "return", wall=4), event(1, "receive", wall=8000))
        path2 = self.write(event(1, "receive", wall=8000), filename="copie.jsonl")
        log = read_logs([path1, path2])
        self.assertEqual([e.seq for e in log.events], [1, 2])
        self.assertEqual(log.duplicates, 1)
        self.assertFalse(packets(log)[0].repeated)
        self.assertIn("receive → return 10 ms", render(log))

    def test_conflicting_sequence_excluded(self):
        log = self.log(event(1, "receive"), event(2, "send"), event(2, "return"))
        self.assertFalse(packets(log)[0].returned)
        self.assertIn("conflict", render(log))

    def test_reversed_steps_are_uncertain(self):
        log = self.log(event(1, "return"), event(2, "send"))
        self.assertIn("Ordine locală incertă", render(log))

    def test_partial_and_corrupt_records(self):
        partial = event(2, "send")
        del partial["t"], partial["battery"], partial["wall"]
        log = self.log(b"\xff", b"[]", b'{"v":1,"v":2}', b"x" * (MAX_LINE + 3),
                       event(1, "receive"), partial, event(3, "reply"), event(4, "return"),
                       event(5, "start", v=True), event(6, "send", node=2),
                       event(7, "send", side="in"), b'{"v":1')
        self.assertEqual([e.seq for e in log.events], [1, 2, 3, 4])
        self.assertEqual(len(log.warnings), 9)
        page = render(log)
        for label in ("64 KiB", "L12", "t, wall, battery", "cheie JSON repetată", "durată incertă"):
            self.assertIn(label, page)
        self.assertNotIn("receive → return 30 ms", page)

    def test_unknown_gatt_and_invalid_reference(self):
        log = self.log(event(1, "connect", code="0"), event(2, "discover", code="status:133"),
                       event(3, "notify", code="timeout"), event(4, "new_event", code="xyz"),
                       event(5, "error", code=19, side="in"), event(6, "return", ref="1234"))
        self.assertEqual([e.seq for e in log.events if e.incident], [2, 3, 5])
        self.assertFalse(packets(log)[0].returned)
        self.assertIn("new_event", render(log))

    def test_untrusted_fields_stay_text(self):
        payload = '"></option></script><img src=x onerror="oops"><script>alert(1)</script>&'
        log = read_logs([self.write(event(1, payload, session=payload, code=payload, ref=payload),
                                    event(2, "status", session=payload, code=payload),
                                    filename="<svg onload=oops>.jsonl")])
        page = render(log)
        tags = Tags()
        tags.feed(page)
        self.assertIn("&lt;img", page)
        self.assertIn("&lt;svg onload=oops&gt;.jsonl", page)
        self.assertEqual([t for t, _ in tags.tags].count("script"), 1)
        for tag, attrs in tags.tags:
            self.assertNotIn(tag, ("img", "iframe", "object", "link"))
            self.assertFalse(any(name.startswith("on") or name == "src" for name, _ in attrs))
        script = page.split("<script>")[1].split("</script>")[0]
        digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
        self.assertIn(f"script-src 'sha256-{digest}'", page)
        self.assertNotIn("innerHTML", script)

    def test_cli_partial_missing_empty_and_same_file(self):
        def run(*paths):
            return subprocess.run([sys.executable, HERE / "report.py", *paths],
                                  cwd=self.folder, capture_output=True, text=True)
        path = self.write(event(1, "start"))
        original = path.read_bytes()
        dest = self.folder / "rapport.html"
        self.assertEqual(run(path, "absent.jsonl", "-o", dest).returncode, 0)
        self.assertIn("citire eșuată", dest.read_text(encoding="utf-8"))
        self.assertNotEqual(run(path, "-o", path).returncode, 0)
        self.assertEqual(path.read_bytes(), original)
        self.assertEqual(run(self.write(b"", filename="gol"), "-o", dest).returncode, 1)
        self.assertIn("fișier gol", dest.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
