"""Probe locale pentru /screen. Rulează din rădăcina proiectului ca modul unittest."""
import http.client
import json
import os
from pathlib import Path
import subprocess
import threading
import time
import unittest

from network.mac.screen import MAX_CARDS, MAX_SCREEN_BYTES, console


HERE = Path(__file__).resolve().parent


class Continuity(unittest.TestCase):
    def setUp(self):
        self.desk = console(0)
        self.addCleanup(self.desk.server_close)
        threading.Thread(target=self.desk.serve_forever, args=(.02,), daemon=True).start()
        self.addCleanup(self.desk.shutdown)

    def post(self, message, expected=200, *, length=None, mime="application/json", extra=()):
        body = message if isinstance(message, bytes) else json.dumps(
            message, ensure_ascii=False, separators=(",", ":")).encode()
        client = http.client.HTTPConnection(*self.desk.server_address, timeout=3)
        try:
            client.putrequest("POST", "/screen")
            client.putheader("Origin", "http://" + self.desk.authority)
            client.putheader("Content-Type", mime)
            client.putheader("Content-Length", str(len(body) if length is None else length))
            for name, value in extra:
                client.putheader(name, value)
            client.endheaders(body)
            reply = client.getresponse()
            self.assertEqual(reply.status, expected)
            data = reply.read()
            return json.loads(data) if data else None
        finally:
            client.close()

    def test_round(self):
        point = dict(lat=44.123456, lon=26.123456, accuracy=9.9, ageMs=3400)
        cards = [[str(i).zfill(36), f"Caz A · #{i}", "Primit la 10:11:12",
                  "Locul SOS" if i % 2 else "Fără locație",
                  ("Poziție aproximativă la SOS · 44.123456, 26.123456 · ±10 m · veche de 4 s la trimitere"
                   if i % 2 else "Poziție indisponibilă la SOS."),
                  "Mă simt rău", f"Preiau cazul A · #{i}", "", "true" if i == 500 else "",
                  point if i % 2 else None] for i in range(500, 0, -1)]
        view = dict(cards=cards, total="500 cazuri", ready=True, radio="Conectat")
        body = json.dumps(dict(view=view), ensure_ascii=False, separators=(",", ":")).encode()
        self.assertGreater(len(body), 99999)
        self.assertEqual(self.post(body, mime="application/json; charset=utf-8"), {"take": None})
        self.assertEqual(self.post({}), view)
        newest = cards[0][0]
        self.assertEqual(self.post({"take": newest}), view)
        self.post({"take": cards[-1][0]}, 409)
        for bad in (cards + [cards[0]], cards + [["bad", *cards[0][1:9], dict(point, lat=91)]]):
            self.post({"view": dict(view, cards=bad)}, 400)
        self.assertEqual(self.post({}), view)
        self.assertEqual(self.post(body), {"take": newest})
        self.assertEqual(self.post(body), {"take": None})

    def test_limits(self):
        cards = [[str(i)] + [""] * 8 for i in range(MAX_CARDS)]
        view = dict(radio="", ready=False, total="", cards=cards)
        body = json.dumps(dict(view=view)).encode()
        self.assertLess(len(body), MAX_SCREEN_BYTES)
        self.assertEqual(self.post(body.ljust(MAX_SCREEN_BYTES)), {"take": None})
        self.post({"view": dict(view, cards=cards + [["extra"] + [""] * 8])}, 400)
        for length in (MAX_SCREEN_BYTES + 1, "00000002", "2x", "-1"):
            self.post(b"{}", 400, length=length)
        for header in (("Content-Length", "2"), ("Content-Type", "application/json"),
                       ("Transfer-Encoding", "chunked")):
            self.post(b"{}", 400, extra=[header])
        self.post({}, 400, mime="text/plain")
        self.post(b'"\xff"', 400)
        self.assertEqual(self.post({}), view)

    def test_late_command(self):
        card = ["a", "Caz A · #1", "", "", "", "", "Preiau", "", "true"]
        view = dict(radio="", ready=True, total="1 caz", cards=[card])
        self.post({"view": view})
        client = http.client.HTTPConnection(*self.desk.server_address, timeout=3)
        self.addCleanup(client.close)
        body = b'{"take":"a"}'
        client.request("POST", "/screen", body[:-1], {
            "Origin": "http://" + self.desk.authority,
            "Content-Type": "application/json", "Content-Length": str(len(body))})
        time.sleep(1.6)
        # Stația a continuat să publice în timpul cererii incomplete.
        self.assertEqual(self.post({"view": view}), {"take": None})
        self.assertEqual(self.post({}), view)
        client.send(body[-1:])
        self.assertEqual(client.getresponse().status, 400)
        self.assertEqual(self.post({"view": view}), {"take": None})

    def test_chrome(self):
        subprocess.run(["node", str(HERE / "round.mjs"), str(self.desk.server_address[1])],
                       env=dict(os.environ, CHROME=str(HERE / "chrome-offline.sh")),
                       check=True, timeout=60)


if __name__ == "__main__":
    unittest.main()
