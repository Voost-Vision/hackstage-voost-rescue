"""Probe HTTP locale cu un ceas controlat și pachete opace fictive."""

import base64
import http.client
import json
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import Mock, patch

from network.server import Mailbox, Server


def packet(byte):
    return base64.b64encode(bytes([byte]) * 46).decode("ascii")


class ConcurrentTests(unittest.TestCase):
    def setUp(self):
        self.now = 0
        self.box = Mailbox(clock=lambda: self.now)
        self.phones = self.listen(False)
        self.desk = self.listen(True)

    def listen(self, operator):
        server = Server(self.box, 0, operator=operator)
        self.addCleanup(server.server_close)
        self.assertEqual(server.server_address[0], "127.0.0.1")
        thread = threading.Thread(target=server.serve_forever, args=(0.01,))
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(server.shutdown)
        return server

    def post(self, server, path, body, headers):
        conn = http.client.HTTPConnection(*server.server_address, timeout=3)
        try:
            conn.request("POST", path, body, headers)
            reply = conn.getresponse()
            data = reply.read()
            self.assertEqual(reply.getheader("Cache-Control"), "no-store")
            self.assertEqual(reply.getheader("Content-Length"), str(len(data)))
            return reply.status, data.decode("ascii")
        finally:
            conn.close()

    def sync(self, action="poll", answers=None):
        headers = {"Content-Type": "application/json", "Origin": "http://" + self.desk.authority}
        body = json.dumps({"action": action, "answers": answers or {}})
        status, data = self.post(self.desk, "/v1/desk", body, headers)
        self.assertEqual(status, 200)
        return json.loads(data)

    def submit(self, slot):
        # Același șir pe ambele sloturi pune în evidență o eventuală confuzie între ele.
        return self.post(self.phones, f"/v1/alert/{slot}", packet(3), {"Content-Type": "text/plain"})

    def copies(self, slots, expected):
        start = threading.Barrier(len(slots), timeout=3)

        def relay(slot):
            start.wait()
            return self.submit(slot)

        with ThreadPoolExecutor(max_workers=len(slots)) as pool:
            self.assertEqual(list(pool.map(relay, slots)), [expected[slot] for slot in slots])

    def test_duplicates_refresh_and_expiry_per_slot(self):
        slots = [0, 1] * 8
        pending = (202, "")
        self.copies(slots, [pending, pending])
        initial = self.sync()
        self.assertEqual([row["slot"] for row in initial], [0, 1])
        old = {row["ticket"]: packet(10 + row["slot"]) for row in initial}
        self.assertEqual(self.sync(answers=old), [])
        self.copies(slots, [(200, packet(10)), (200, packet(11))])

        refreshed = self.sync("refresh")
        self.assertEqual(self.sync(answers=old), refreshed)
        self.copies(slots, [pending, pending])
        fresh = {row["ticket"]: packet(20 + row["slot"]) for row in refreshed}
        self.assertEqual(self.sync(answers=fresh), [])
        self.assertEqual(self.sync(answers=old), [])
        self.copies(slots, [(200, packet(20)), (200, packet(21))])

        self.now = 149
        self.copies([0] * 8, [(200, packet(20))])
        self.now = 150
        self.copies(slots, [(200, packet(20)), pending])
        expired, = self.sync(answers=fresh)
        self.assertEqual(expired["slot"], 1)
        self.assertNotIn(expired["ticket"], fresh)
        self.now = 300
        self.assertEqual(self.sync(), [])

    def test_full_phone_port_keeps_console_available_then_recovers(self):
        self.copies([0, 1], [(202, ""), (202, "")])
        first = self.sync()
        ready = threading.Barrier(17, timeout=3)
        resume = threading.Event()
        submit = self.box.submit

        def hold(slot, body):
            ready.wait()
            if not resume.wait(3):
                raise TimeoutError
            return submit(slot, body)

        with patch.object(self.box, "submit", hold), ThreadPoolExecutor(max_workers=16) as pool:
            busy = [pool.submit(self.submit, i % 2) for i in range(16)]
            try:
                ready.wait()
                with self.assertRaises(ConnectionError):
                    self.submit(0)
                refreshed = self.sync("refresh")
                delayed = {row["ticket"]: packet(45) for row in first}
                self.assertEqual(self.sync(answers=delayed), refreshed)
                replies = {row["ticket"]: packet(50 + row["slot"]) for row in refreshed}
                self.assertEqual(self.sync(answers=replies), [])
            finally:
                resume.set()
            for i, future in enumerate(busy):
                self.assertEqual(future.result(), (200, packet(50 + i % 2)))
        self.assertEqual(self.submit(1), (200, packet(51)))
        self.assertEqual(self.sync(), [])


class WorkerTests(unittest.TestCase):
    def test_failed_start_and_close_return_worker_slots(self):
        with Server(Mailbox(), 0) as server:
            address = ("127.0.0.1", 1)
            with patch.object(threading.Thread, "start", side_effect=RuntimeError("test")):
                for _ in range(16):
                    with self.assertRaises(RuntimeError):
                        server.process_request(Mock(), address)

            client = Mock()
            client.settimeout.side_effect = OSError("test")
            client.close.side_effect = OSError("test")
            for _ in range(16):
                self.assertTrue(server.workers.acquire(blocking=False))
                with self.assertRaises(OSError):
                    server.process_request_thread(client, address)
            for _ in range(16):
                self.assertTrue(server.workers.acquire(blocking=False))
            self.assertFalse(server.workers.acquire(blocking=False))
