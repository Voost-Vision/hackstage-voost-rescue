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
else:
    from server import HERE, LIMIT, LOCAL, TTL, Mailbox, Server, private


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

    def start(self, operator):
        server = Server(self.box, 0, operator=operator)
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
        for path in ("/", "/mesh.js", "/desk.js", "/style.css", "/console.css", "/console.js",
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
        subprocess.run(["node", str(HERE / "test_browser.cjs"), str(self.phones.server_address[1]),
                        str(self.desk.server_address[1])], check=True, timeout=45)


if __name__ == "__main__":
    unittest.main(verbosity=2)
