import unittest

from score import score, times


class MeshScore(unittest.TestCase):
    def setUp(self):
        self.ref = {"mode": "simulation", "alerts": [
            {"id": "a", "sender": "p", "sent_ms": 10, "end_ms": 110},
            {"id": "b", "sender": "q", "sent_ms": 20, "end_ms": 220},
        ]}

    def run_events(self, *rows):
        events = [dict(id=key, ms=ms, kind=kind, phone=phone) for key, ms, kind, phone in rows]
        return score(self.ref, {"revision": "test", "events": events})

    def test_out_of_order_records_and_no_response(self):
        result = self.run_events(("a", 110, "acceptance_shown", "p"),
                                 ("a", 21, "receipt_shown", "p"),
                                 ("a", 18, "received", None),
                                 ("a", 91, "accepted", None))
        self.assertEqual(result["sent"], 2)
        self.assertEqual(result["no_receipt_shown"], 1)
        self.assertEqual(result["unconfirmed_windows_ms"]["p50"], 200)
        self.assertEqual(result["operator_wait_ms"]["p50"], 73)
        self.assertEqual(result["acceptance_to_phone_ms"]["p95"], 19)
        self.assertEqual(result["send_to_acceptance_shown_ms"]["p95"], 100)

    def test_invalid_feedback_never_counts_as_success(self):
        result = self.run_events(("a", 30, "received", None),
                                 ("a", 31, "received", None),
                                 ("a", 32, "receipt_shown", "q"),
                                 ("a", 29, "receipt_shown", "p"),
                                 ("a", 33, "acceptance_shown", "p"),
                                 ("a", 111, "receipt_shown", "p"))
        self.assertEqual(result["no_receipt_shown"], 2)
        self.assertIsNone(result["send_to_receipt_shown_ms"]["p50"])
        self.assertEqual(result["extra_cases"], 1)
        self.assertEqual(result["unsupported_feedback"], 2)
        self.assertEqual(result["wrong_phone"], 1)
        self.assertEqual(result["late_events"], 1)

    def test_duplicates_and_missing_confirmation(self):
        result = self.run_events(("a", 30, "received", None),
                                 ("a", 32, "receipt_shown", "p"),
                                 ("a", 31, "receipt_shown", "p"),
                                 ("a", 40, "accepted", None))
        self.assertEqual(result["repeated_feedback"], 1)
        self.assertEqual(result["send_to_receipt_shown_ms"]["p50"], 21)
        self.assertEqual(result["accepted_without_feedback"], 1)

    def test_invalid_traces(self):
        for row in [("a", 20, "accepted", None), ("a", 0, "received", None),
                    ("c", 30, "received", None), ("b", 50, "unknown", None),
                    ("a", True, "received", None), ("a", 31, "receipt_shown", "")]:
            with self.subTest(row=row), self.assertRaises(ValueError):
                self.run_events(row)

    def test_no_events_and_percentiles(self):
        self.assertEqual(self.run_events()["no_receipt_shown"], 2)
        self.assertEqual(times(range(1, 21)), {"n": 20, "p50": 10, "p95": 19})
