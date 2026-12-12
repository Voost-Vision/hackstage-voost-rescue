"""Probe strict pe loopback. Se rulează cu python3 -B network/test_network.py."""

import base64
import http.client
import json
import os
import subprocess
import threading
import unittest

if __package__:
    from .server import HERE, LIMIT, LOCAL, TTL, Mailbox, Server, private
    from .mac.serve import local_console
    from .mac.screen import console as display_console
else:
    from server import HERE, LIMIT, LOCAL, TTL, Mailbox, Server, private
    from mac.serve import local_console
    from mac.screen import console as display_console


def packet(n):
    return base64.b64encode(n.to_bytes(46, "big")).decode()


class QueueTests(unittest.TestCase):
    def test_capacity_per_slot_and_expiry(self):
        now = 0
        box = Mailbox(lambda: now)
        box.submit(1, packet(0))
        for i in range(LIMIT):
            box.submit(0, packet(i))
        now += 1
        box.submit(0, packet(0))
        box.submit(0, packet(LIMIT))
        pending = box.sync("poll", {})
        self.assertEqual(len(pending), LIMIT + 1)
        self.assertEqual(sum(p["packet"] == packet(0) for p in pending), 2)
        self.assertNotIn(packet(1), [p["packet"] for p in pending])
        now = TTL
        self.assertEqual(len(box.sync("poll", {})), 2)
        now += 1
        self.assertEqual(box.sync("poll", {}), [])

    def test_late_upload_after_take_or_reset(self):
        box = Mailbox()
        box.submit(0, packet(0))
        before, = box.sync("poll", {})
        after, = box.sync("refresh", {})
        old = {before["ticket"]: packet(1)}
        self.assertEqual(box.sync("poll", old), [after])
        box.sync("poll", {after["ticket"]: packet(2)})
        box.sync("poll", old)
        self.assertEqual(box.submit(0, packet(0)), packet(2))
        box.sync("reset", {})
        box.submit(0, packet(0))
        box.sync("poll", old)
        self.assertIsNone(box.submit(0, packet(0)))

    def test_private_literal_only(self):
        for value in ("0.0.0.0", "127.0.0.1", "::", "localhost", "192.0.2.1",
                      "169.254.1.1", "172.32.0.1", "10.0.0.256"):
            with self.assertRaises(ValueError):
                private(value)
        for value in ("10.0.0.8", "192.168.10.1", "172.31.0.9"):
            self.assertEqual(private(value), value)


class HTTPTests(unittest.TestCase):
    def setUp(self):
        self.box = Mailbox()
        self.phones = self.start(False)
        self.desk = self.start(True)

    def start(self, operator, *, ble=False, screen=False):
        server = display_console(0) if screen else local_console(0) if ble else Server(self.box, 0, operator=operator)
        self.assertEqual(server.server_address[0], LOCAL)
        thread = threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return server

    def request(self, server, path, body=None, **headers):
        conn = http.client.HTTPConnection(*server.server_address, timeout=3)
        try:
            conn.request("GET" if body is None else "POST", path, body, headers)
            response = conn.getresponse()
            return response.status, response.read()
        finally:
            conn.close()

    def test_separate_listeners_and_console_origin(self):
        for path in ("/", "/mesh.js", "/desk.js", "/fast.js", "/style.css", "/console.css", "/console.js",
                     "/desktop/transport.js"):
            self.assertEqual(self.request(self.phones, path)[0], 404)
            self.assertEqual(self.request(self.desk, path)[0], 200)
        for path in ("/desktop/", "/desktop/station.js", "/desktop/app.js", "/desktop/simulator.js"):
            self.assertEqual(self.request(self.desk, path)[0], 404)
        self.assertEqual(self.request(self.desk, "/", Host="test.invalid")[0], 404)
        self.assertEqual(self.request(self.desk, "/v1/alert/0", packet(1))[0], 404)
        body = json.dumps({"action": "reset", "answers": {}})
        headers = {"Content-Type": "application/json", "Origin": "http://" + self.desk.authority}
        self.assertEqual(self.request(self.phones, "/v1/desk", body, **headers)[0], 404)
        self.assertEqual(self.request(self.desk, "/v1/desk", body)[0], 403)
        self.assertEqual(self.request(self.desk, "/v1/desk", "[]", **headers)[0], 400)
        headers["Origin"] = "http://" + self.phones.authority
        self.assertEqual(self.request(self.desk, "/v1/desk", body, **headers)[0], 403)

    def test_operator_ble_static_only(self):
        desk = self.start(True, ble=True)
        self.assertIsNone(desk.box)
        for path in ("/", "/mentor", "/mentor.css", "/mentor.js", "/fast.js"):
            self.assertEqual(self.request(self.phones, path)[0], 404)
            self.assertEqual(self.request(desk, path)[0], 200)
        self.assertIn(b"<div hidden inert>", self.request(desk, "/mentor")[1])
        self.assertNotIn(b"<div hidden inert>", self.request(desk, "/")[1])
        headers = {"Content-Type": "application/json", "Origin": "http://" + desk.authority}
        body = json.dumps({"action": "poll", "answers": {}})
        self.assertEqual(self.request(desk, "/v1/desk", body, **headers)[0], 404)
        self.assertEqual(self.request(desk, "/v1/alert/0", packet(1),
                                      **{"Content-Type": "text/plain"})[0], 404)
        with self.assertRaises(ValueError):
            Server(None, 0, static_only=True)

    def test_screen_one_click_and_offline(self):
        desk = self.start(True, screen=True)
        for path in ("/chrome", "/harta", "/board.css", "/board.js", "/screen.js"):
            self.assertEqual(self.request(desk, path)[0], 200)
            self.assertEqual(self.request(self.phones, path)[0], 404)
            self.assertEqual(self.request(self.desk, path)[0], 404)
        for path in ("/chrome", "/harta"):
            html = self.request(desk, path)[1]
            for script in (b"/console.js", b"/desk.js", b"/fast.js"):
                self.assertNotIn(script, html)
        self.assertNotIn(b"code0", self.request(desk, "/harta")[1])
        self.assertIsNone(desk.box)
        headers = {"Content-Type": "application/json", "Origin": "http://" + desk.authority}
        def screen(message, expected=200):
            body = json.dumps(message, ensure_ascii=False).encode()
            status, data = self.request(desk, "/screen", body, **headers)
            self.assertEqual(status, expected)
            return json.loads(data) if data else None
        self.assertIsNone(screen({}))
        self.assertEqual(self.request(desk, "/v1/desk", "{}", **headers)[0], 404)
        self.assertEqual(self.request(desk, "/v1/alert/0", packet(1), **headers)[0], 404)
        self.assertEqual(self.request(desk, "/screen", "{}")[0], 403)
        a = ["a", "Caz A · #1", "Primit la 10:11:12", "Arcul de Mentă", "Doar reperul",
             "Mă simt rău", "Preiau A", "", ""]
        b = ["b", "Caz B · #2", *a[2:6], "Preiau B", "", "true"]
        view = {"radio": "Conectat", "ready": True, "total": "2 cazuri", "cards": [b, a]}
        for bad in (dict(ready="da"), dict(radio=0), dict(total=[]), dict(cards=[a,a]),
                    dict(cards=[b[:-1]]), dict(cards=[[1, *a[1:]]])):
            screen({"view": {**view, **bad}}, 400)
        self.assertEqual(screen({"view": view}), {"take": None})
        self.assertEqual(screen({}), view)
        screen({"take": "absent"}, 409)
        screen({"take": "a"})
        screen({"take": "b"}, 409)
        self.assertEqual(screen({"view": view}), {"take": "a"})
        self.assertEqual(screen({"view": view}), {"take": None})
        screen({"take": "a"})
        a[6] = ""
        self.assertEqual(screen({"view": view}), {"take": None})
        screen({"take": "a"}, 409)
        screen({"take": "b"})
        desk.expiry = 0
        self.assertEqual(screen({"view": view}), {"take": None})
        desk.seen -= 3
        self.assertIsNone(screen({}))
        screen({"take": "b"}, 409)

    def test_contract(self):
        path = "/v1/alert/0"
        headers = {"Content-Type": "text/plain; charset=UTF-8"}
        for bad in (b"", b"?", packet(0) + "\n", "a" * 64, b"\xff" * 62 + b"=="):
            self.assertEqual(self.request(self.phones, path, bad, **headers)[0], 400)
        for wrong in ("/v1/alert/2", "/v1/alert/00", path + "?extra"):
            self.assertEqual(self.request(self.phones, wrong, packet(0), **headers)[0], 404)
        self.assertEqual(self.request(self.phones, path, packet(0))[0], 400)
        for mime in ("text", "application/json"):
            self.assertEqual(self.request(self.phones, path, packet(0), **{"Content-Type": mime})[0], 400)
        self.assertEqual(self.box.sync("poll", {}), [])
        for _ in range(3):
            self.assertEqual(self.request(self.phones, path, packet(0), **headers), (202, b""))
        single, = self.box.sync("poll", {})
        self.box.sync("poll", {single["ticket"]: packet(1)})
        self.assertEqual(self.request(self.phones, path, packet(0), **headers), (200, packet(1).encode()))
        self.assertEqual(self.request(self.phones, "/v1/alert/1", packet(0), **headers), (202, b""))

    def test_bad_reply_does_not_consume_pending_work(self):
        self.box.submit(0, packet(0))
        pending, = self.box.sync("poll", {})
        headers = {"Content-Type": "application/json", "Origin": "http://" + self.desk.authority}
        for reply in ("", "A" * 64, 42):
            body = json.dumps({"action": "poll", "answers": {pending["ticket"]: reply}})
            self.assertEqual(self.request(self.desk, "/v1/desk", body, **headers)[0], 400)
        self.assertEqual(self.box.sync("poll", {}), [pending])

    def test_two_phones(self):
        subprocess.run(["node", str(HERE / "test_e2e.cjs"), str(self.phones.server_address[1]),
                        str(self.desk.server_address[1])], check=True, timeout=20)

    @unittest.skipUnless(os.environ.get("CHROME"), "Setează CHROME pentru proba consolei în browser.")
    def test_browser(self):
        ble = self.start(True, ble=True)
        display = self.start(True, screen=True)
        subprocess.run(["node", str(HERE / "test_browser.cjs"), str(self.phones.server_address[1]),
                        str(self.desk.server_address[1]), str(ble.server_address[1]),
                        str(display.server_address[1])], check=True, timeout=100)


if __name__ == "__main__":
    unittest.main(verbosity=2)
