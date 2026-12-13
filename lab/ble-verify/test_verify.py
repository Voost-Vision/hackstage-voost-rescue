"""Exerciții locale cu exporturi fictive. Niciun apel către aparate."""
import io
import itertools
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

import verify


HERE = Path(__file__).resolve().parent


def result(pick="A", raw=True, **changes):
    fields = dict(round=7864321, pick=pick, warm="false", high="false", result="ok",
                  link_ms=100, sent_ms=110, deskA_ms=200, deskB_ms=240, cases=2,
                  receiptA_ms=310, receiptB_ms=360, action_ms=560, reaction_ms=200,
                  selected=pick, takenA_ms=650 if pick == "A" else -1,
                  takenB_ms=650 if pick == "B" else -1, return_ms=90, observed_ms=650,
                  rejected=0)
    fields.update(changes)
    line = " ".join(f"{key}={value}" for key, value in fields.items()) + "\n"
    if raw:
        return "START round=7864321\nprimiri=2\nRESULT " + line
    return line + "high=False warm=False observate=1 ok=1\n"


def traces(route="123", pick="A", fixed=True, size=None, trial=1, branch=False, mac=False):
    """Create independent relay files, including unused automatic relays."""
    size = size or len(route)
    logs = []
    for node in range(1, size + 1):
        label = str(node)
        end = label == route[-1]
        mode = "fixed" if fixed else "end" if end else "auto"
        rows = []
        logs.append(rows)

        def append(side, event, code, port=-1, slot=-1, ref=""):
            seq = len(rows) + 1
            rows.append(dict(v=1, session=f"privat-{trial}-{node}", node=node, mode=mode, size=size,
                             seq=seq, wall=100000 * (4 - node) + seq, t=seq // 2, ms=-1, battery=42,
                             side=side, event=event, code=code, port=port, slot=slot, ref=ref))
            if mac and end:
                rows[-1]["platform"] = "macos"

        index = route.find(label)
        suffix = route[index:] if index >= 0 else label + route[-1]
        append("app", "start", "ok")
        if not end:
            append("out", "status", "ready")
        append("app", "route", "path_" + suffix)
        append("in", "status", "ready")
        if index >= 0 or branch:
            kind = "via_" if index else "entry_" if size == len(route) else "shortcut_"
            for n, (slot, src, dest) in enumerate([(0, 0, 2), (1, 1, 2), (0, 2, 0), (1, 2, 1),
                                                   (0, 2, 0) if pick == "A" else (1, 2, 1)]):
                ref = f"abcd{trial:010x}{n:02x}"
                if index < 0:
                    append("out", "reply", "ok", dest, slot, ref)
                    append("in", "drop", "no_peer_or_full", -1, slot, ref)
                    continue
                append("in", "receive", kind + suffix, src, slot, ref)
                if not end:
                    append("out", "send", "offer", src, slot, ref)
                    append("out", "write", "ok", -1, slot, ref)
                    append("out", "reply", "ok", dest, slot, ref)
                append("in", "return", "queued", dest, slot, ref)
                if mac and end:
                    if n == 1:
                        append("in", "congestion", "busy")
                        append("in", "status", "ready")
                    append("in", "accepted", "corebluetooth", -1, slot, ref)
                else:
                    append("in", "notify", "notify_0", -1, slot, ref)
        append("app", "stop", "ok")
    return logs


def resequence(rows):
    for n, row in enumerate(rows, 1):
        row.update(seq=n, t=n)
    return rows


def move_write(rows, after="return", frame=0):
    write = [r for r in rows if r["event"] == "write"][frame]
    rows.remove(write)
    target = next(i for i, r in enumerate(rows) if r["ref"] == write["ref"] and r["event"] == after)
    rows.insert(target + 1, write)
    resequence(rows)
    return write


def execute(pick, terminal, logs, *options):
    with tempfile.TemporaryDirectory(dir=HERE) as tmp:
        directory = Path(tmp)
        output = directory / "privat-terminal.txt"
        output.write_text(terminal, encoding="utf-8")
        args = [pick, str(output)]
        for i, rows in enumerate(logs):
            path = directory / f"privat-{i}.jsonl"
            content = rows if isinstance(rows, str) else "".join(json.dumps(r) + "\n" for r in rows)
            path.write_text(content, encoding="utf-8")
            args.append(str(path))
        return verify.main(args + list(options))


class Proof(unittest.TestCase):
    def report(self, code, logs, terminal=None, pick="A", last=False):
        stream = io.StringIO()
        with redirect_stdout(stream), redirect_stderr(stream):
            actual = execute(pick, result(pick) if terminal is None else terminal, logs,
                             *(["--last"] if last else []))
        text = stream.getvalue()
        self.assertEqual(code, actual, text)
        self.assertNotRegex(text, r"privat|7864321|abcd|Traceback|DE:AD|mesaj_secret")
        self.assertEqual("compatibile cu o rundă completă" in text, code == 0)
        return text

    def test_fixed_and_all_automatic_orders(self):
        for size in (1, 2, 3):
            labels = "123"[:size]
            plans = [(True, labels)] + [(False, "".join(p)) for p in itertools.permutations(labels)]
            for fixed, route in plans:
                for pick in "AB":
                    with self.subTest(fixed=fixed, route=route, pick=pick):
                        logs = traces(route, pick, fixed)
                        text = self.report(0, logs[::-1], result(pick, raw=fixed), pick)
                        self.assertIn(" → ".join("R" + n for n in route), text)
                        self.assertIn(f"{pick} · Alertă preluată", text)
                        other = "B" if pick == "A" else "A"
                        self.assertIn(f"{other} · Alertă primită", text)
                        self.assertIn("reacție 200 ms · retur 90 ms", text)
                        self.assertIn("primire la 200 ms de la SOS", text)
                        self.assertEqual(text.count("dus și retur verificate"), 5)

    def test_manual_interleaved(self):
        logs = traces("12", "B")
        # Two requests can enter before the first notification comes back.
        for rows in logs:
            first = next(i for i, r in enumerate(rows) if r["event"] == "receive")
            second = next(i for i, r in enumerate(rows) if r["event"] == "receive" and r["slot"] == 1)
            rows.insert(first + 1, rows.pop(second))
            resequence(rows)
        self.report(0, logs, result("B").replace("pick=B", "pick=manual"), "B")

    def test_fixed_mac_end_and_android_reply(self):
        for route, pick in itertools.product(("12", "123"), "AB"):
            with self.subTest(route=route, pick=pick):
                logs = traces(route, pick, mac=True)
                move_write(logs[-2], "notify", frame=4)
                text = self.report(0, logs[::-1], result(pick, raw=pick == "A"), pick)
                self.assertIn(f"R{route[-1]} · capăt Mac", text)
                self.assertIn("nu dovedește livrarea", text)
                self.assertEqual(text.count("CoreBluetooth a acceptat local"), 5)
                self.assertEqual(text.count(f"R{route[-2]} Android · răspuns corelat"), 5)
                self.assertEqual(text.count("dus și retur verificate"), 5)
                self.assertIn("write ok după notify", text)
                self.assertIn(f"{pick} · Alertă preluată", text)
                other = "B" if pick == "A" else "A"
                self.assertIn(f"{other} · Alertă primită", text)

    def test_mac_local_acceptance_cannot_replace_android_or_terminal_evidence(self):
        for route, pick in itertools.product(("12", "123"), "AB"):
            with self.subTest(route=route, pick=pick):
                logs = traces(route, pick, mac=True)
                for changes in (dict(takenA_ms=650, takenB_ms=650),
                                dict(takenA_ms=-1, takenB_ms=-1, return_ms=-1, result="expirat"),
                                dict(takenA_ms=650 if pick == "B" else -1, takenB_ms=650 if pick == "A" else -1)):
                    text = self.report(1, logs, result(pick, **changes), pick)
                    self.assertIn("Rută completă pe relee", text)
                    self.assertNotIn("Confirmare selectivă verificată", text)
                for event in ("reply", "write", "notify"):
                    rows = logs[-2]
                    missing = max(i for i, row in enumerate(rows) if row["event"] == event)
                    partial = resequence([r.copy() for i, r in enumerate(rows) if i != missing])
                    text = self.report(1, logs[:-2] + [partial, logs[-1]], pick=pick)
                    self.assertEqual(text.count("CoreBluetooth a acceptat local"), 5)
                    self.assertIn("4 din 5 cadre", text)
                    self.assertNotIn("Rută completă", text)
                next(r for r in logs[-2] if r["event"] == "reply")["port"] = 0
                self.report(1, logs, pick=pick)

    def test_mac_platform_and_role_are_constant(self):
        self.report(2, traces("1", mac=True))
        self.report(2, traces("12", fixed=False, mac=True))
        for node, platform in ((0, "macos"), (1, "macos"), (2, "mesaj_secret")):
            logs = traces()
            for row in logs[node]:
                row["platform"] = platform
            self.report(2, logs)
        for index in (0, 1, 4, -1):
            logs = traces("12", mac=True)
            row = logs[-1][index]
            row.pop("platform")
            self.report(2, logs)
            row["platform"] = "android"
            self.report(2, logs)
        logs = traces("12", mac=True)
        logs[0][2]["platform"] = "macos"
        self.report(2, logs)
        old = traces("12", trial=2)[-1]
        logs = traces("12", mac=True)
        mixed = [logs[0], old + logs[-1]]
        self.report(2, mixed)
        self.report(0, mixed, last=True)
        self.report(1, [logs[0], mixed[-1][:-1]], last=True)

    def test_mac_requires_exact_evidence_for_each_frame(self):
        for route, pick in itertools.product(("12", "123"), "AB"):
            logs = traces(route, pick, mac=True)
            rows = logs[-1]
            for i, row in enumerate(rows):
                if row["ref"] or row["event"] == "route":
                    with self.subTest(route=route, pick=pick, missing=i):
                        partial = resequence([r.copy() for n, r in enumerate(rows) if n != i])
                        self.report(1, logs[:-1] + [partial], pick=pick)
            self.report(1, logs[:-1] + [traces(route, pick, trial=2, mac=True)[-1]], pick=pick)
            self.report(1, logs[:-1] + [traces(route, "B" if pick == "A" else "A", mac=True)[-1]], pick=pick)

    def test_mac_refuses_wrong_ports_paths_and_substituted_callbacks(self):
        for event, changes in (
                ("route", dict(code="path_23")), ("receive", dict(code="via_2")),
                ("receive", dict(port=2)), ("return", dict(port=0)), ("return", dict(code="fail")),
                ("accepted", dict(code="busy")), ("accepted", dict(port=2)), ("accepted", dict(slot=1)),
                ("accepted", dict(side="out")), ("accepted", dict(ref="abcd0000000000ff")),
                ("accepted", dict(event="notify", code="notify_0")), ("accepted", dict(ref="", slot=-1)),
                ("congestion", dict(event="notify", code="notify_0")), ("congestion", dict(slot=0))):
            with self.subTest(event=event, changes=changes):
                logs = traces(mac=True)
                next(r for r in logs[-1] if r["event"] == event).update(changes)
                self.report(1, logs)
        logs = traces("12", mac=True)
        rows = logs[-1]
        i = next(i for i, r in enumerate(rows) if r["event"] == "accepted")
        rows.insert(i, rows[i].copy())
        self.report(1, [logs[0], resequence(rows)])
        rows.pop(i)
        rows[i], rows[i - 1] = rows[i - 1], rows[i]
        self.report(1, [logs[0], resequence(rows)])
        logs = traces("12")
        next(r for r in logs[-1] if r["event"] == "notify").update(event="accepted", code="corebluetooth")
        self.report(1, logs)

    def test_write_can_follow_the_reply_on_the_same_frame(self):
        for pick in "AB":
            for fixed, route, node in ((True, "123", 2), (False, "13", 1)):
                for after in ("reply", "return", "notify"):
                    with self.subTest(pick=pick, route=route, after=after):
                        logs = traces(route, pick, fixed, 3)
                        move_write(logs[node - 1], after, frame=4)
                        text = self.report(0 if fixed else 1, logs, pick=pick)
                        self.assertIn(f"Al doilea răspuns {pick} · R{node} · write ok după {after}", text)
                        self.assertIn("confirmarea locală", text)
                        self.assertIn("Rută completă" if fixed else "Scurtătură verificată", text)
                        self.assertEqual(text.count("dus și retur verificate"), 5)
                        self.assertIn(f"numai {pick}", text)

    def test_late_write_still_requires_one_matching_success_after_send(self):
        for pick in "AB":
            for change in ("missing", "duplicate", "early", "wrong_frame", "code", "side", "port", "slot"):
                with self.subTest(pick=pick, change=change):
                    logs = traces(pick=pick)
                    rows = logs[1]
                    write = move_write(rows, "receive" if change == "early" else "return")
                    if change == "missing":
                        rows.remove(write)
                    elif change == "duplicate":
                        rows.insert(rows.index(write), write.copy())
                    elif change == "wrong_frame":
                        write["ref"] = next(r["ref"] for r in rows if r["event"] == "receive" and r["slot"] == 1)
                    elif change != "early":
                        write[change] = dict(code="fail", side="in", port=0, slot=1)[change]
                    resequence(rows)
                    text = self.report(1, logs, pick=pick)
                    self.assertNotIn("Rută completă", text)

    def test_late_write_cannot_repair_the_route_or_terminal(self):
        for pick in "AB":
            logs = traces(pick=pick)
            rows = logs[1]
            move_write(rows)
            text = self.report(1, logs, result(pick, takenA_ms=650, takenB_ms=650), pick)
            self.assertNotIn("Confirmare selectivă verificată", text)
            self.report(2, logs, result(pick) * 2, pick)
            reply = next(i for i, r in enumerate(rows) if r["event"] == "reply")
            rows[reply], rows[reply + 1] = rows[reply + 1], rows[reply]
            resequence(rows)
            self.report(1, logs, pick=pick)
            rows[reply], rows[reply + 1] = rows[reply + 1], rows[reply]
            resequence(rows)
            logs[2] = traces(pick=pick, trial=2)[2]
            self.report(1, logs, pick=pick)

    def test_shortcut_to_end_or_through_intermediate(self):
        for route in ("2", "32"):
            text = self.report(1, traces(route, "B", False, 3), pick="B")
            self.assertIn("Scurtătură verificată", text)
            self.assertIn("anunț fără trafic", text)
            self.assertIn("numai B", text)
            self.assertNotIn("Rută completă", text)
            self.assertNotIn("ramură suplimentară", text)

    def test_shortcut_and_correlated_drops_on_another_relay(self):
        for pick in "AB":
            for start, branch, end in itertools.permutations("123"):
                with self.subTest(pick=pick, start=start, branch=branch, end=end):
                    logs = traces(start + end, pick, False, 3, branch=True)
                    move_write(logs[int(start) - 1])
                    text = self.report(1, logs[::-1], pick=pick)
                    self.assertIn(f"Scurtătură verificată · R{start} → R{end} și retur prin 2 din 3 relee", text)
                    self.assertIn(f"R{branch} · ramură suplimentară", text)
                    self.assertIn("5 perechi reply → drop no_peer_or_full", text)
                    self.assertIn("fără receive, send, write, return sau notify", text)
                    self.assertIn(f"numai {pick}", text)
                    self.assertEqual(text.count("dus și retur verificate"), 5)
                    self.assertNotIn("Rută completă", text)
                    self.assertNotIn("anunț fără trafic", text)

    def test_branch_rejects_unrelated_or_incomplete_traffic(self):
        for pick in "AB":
            for event, changes in (
                    ("reply", dict(ref="abcd0000000000ff")), ("reply", dict(slot=1)), ("reply", dict(port=0)),
                    ("reply", dict(side="in")), ("reply", dict(code="fail")), ("drop", dict(side="out")),
                    ("drop", dict(code="invalid")), ("drop", dict(port=2)), ("drop", dict(slot=1)),
                    ("drop", dict(ref="")), ("route", dict(code="path_21")), ("route", dict(code="path_33"))):
                with self.subTest(pick=pick, event=event, changes=changes):
                    logs = traces("13", pick, False, 3, branch=True)
                    next(r for r in logs[1] if r["event"] == event).update(changes)
                    text = self.report(1, logs, pick=pick)
                    self.assertNotIn("Scurtătură verificată", text)
                    self.assertNotIn("Rută completă", text)

    def test_branch_expects_only_ordered_reply_drop_pairs(self):
        logs = traces("13", "B", False, 3, branch=True)
        pairs = [r for r in logs[1] if r["ref"]]
        extra = [dict(pairs[0], event=event) for event in ("send", "write", "return", "notify")]
        extra.append(dict(pairs[0], side="in", event="receive", code="via_23"))
        extra.append(dict(pairs[1], ref="", slot=-1))
        invalid = [pairs[1:], pairs[:-1], pairs[:-2], pairs[::-1], pairs + pairs[:2],
                   pairs[2:4] + pairs[:2] + pairs[4:], [pairs[0], pairs[2], pairs[1]] + pairs[3:],
                   pairs + [dict(r, ref="abcd0000000000ff") for r in pairs[:2]]]
        for traffic in invalid + [pairs + [r] for r in extra]:
            rows = [r for r in logs[1] if not r["ref"]]
            rows[-1:-1] = traffic
            branch = resequence([r.copy() for r in rows])
            text = self.report(1, [logs[0], branch, logs[2]], pick="B")
            self.assertNotIn("Scurtătură verificată", text)
            self.assertNotIn("Rută completă", text)

    def test_branch_cannot_supply_a_missing_step_or_a_confirmation(self):
        for pick in "AB":
            logs = traces("13", pick, False, 3, branch=True)
            text = self.report(1, logs, result(pick, takenA_ms=650, takenB_ms=650), pick)
            self.assertNotIn("Confirmare selectivă verificată", text)
            another = traces("13", pick, False, 3, trial=2, branch=True)
            mixed = [logs[0], logs[1] + another[1], logs[2]]
            self.report(2, mixed, pick=pick)
            text = self.report(1, mixed, pick=pick, last=True)
            self.assertIn("trafic suplimentar necorelat", text)
            self.assertNotIn("Scurtătură verificată", text)
            logs[0] = resequence([r for r in logs[0] if r["event"] != "reply"])
            text = self.report(1, logs, pick=pick)
            self.assertNotIn("Scurtătură verificată", text)
            self.assertIn("0 din 5 cadre", text)

    def test_announcement_only_and_two_unconfirmed(self):
        log = traces("1")[0]
        log = resequence([r for r in log if not r["ref"]])
        timeout = result(result="expirat", cases=0, selected="-", deskA_ms=-1, deskB_ms=-1,
                         receiptA_ms=-1, receiptB_ms=-1, action_ms=-1, reaction_ms=-1,
                         takenA_ms=-1, return_ms=-1, observed_ms=15000)
        text = self.report(1, [log], timeout)
        self.assertIn("anunț fără trafic", text)
        self.assertIn("15000 ms", text)
        self.assertEqual(text.count("Fără confirmare"), 2)
        self.assertNotIn("Rută completă", text)

    def test_lost_last_notification_at_terminal(self):
        text = self.report(1, traces(), result(result="expirat", takenA_ms=-1, return_ms=-1))
        self.assertIn("preluare neconfirmată", text)
        self.assertIn("Rută completă pe relee", text)
        self.assertEqual(text.count("Alertă primită"), 2)
        self.assertNotIn("Alertă preluată", text)

    def test_only_one_receipt_or_no_link(self):
        for connected in (True, False):
            timeout = result(result="expirat", selected="-", cases=int(connected),
                             link_ms=100 if connected else -1, sent_ms=110 if connected else -1,
                             deskA_ms=200 if connected else -1, receiptA_ms=310 if connected else -1,
                             deskB_ms=-1, receiptB_ms=-1, action_ms=-1, reaction_ms=-1,
                             return_ms=-1, takenA_ms=-1)
            rows = traces("1")[0]
            rows = resequence([r for r in rows if not r["ref"] or (connected and r["ref"][-2:] <= "02")])
            text = self.report(1, [rows], timeout)
            if connected:
                self.assertIn("A · Alertă primită", text)
                self.assertIn("B · Fără confirmare", text)
                self.assertIn("1 caz ·", text)
            else:
                self.assertEqual(text.count("SOS în așteptare"), 2)

    def test_missing_or_wrong_confirmation(self):
        for change in (dict(takenB_ms=650), dict(takenA_ms=-1, takenB_ms=650),
                       dict(takenA_ms=-1, return_ms=-1), dict(rejected=1), dict(selected="B")):
            text = self.report(1, traces(), result(**change))
            self.assertNotIn("Confirmare selectivă verificată", text)
        for change in (dict(cases=1), dict(receiptA_ms=100), dict(return_ms=91),
                       dict(reaction_ms=100), dict(observed_ms=100), dict(selected="NA")):
            self.report(2, traces(), result(**change))
        self.report(1, traces("12", "B"))
        self.report(1, traces(), result("B"))
        self.report(1, traces(), "round=7864321 pick=A result=observație_lipsă\n")

    def test_no_terminal_round_selection_by_accident(self):
        for text in ("", result() + result("B"), result() + result(raw=False),
                     result() + "START round=2\n", result().replace("START round=7864321", "START round=2"),
                     result().replace("START ", "START pick=B "), result() + "prefix RESULT round=3",
                     result().replace("cases=2", "cases=1 cases=2")):
            self.report(2, traces(), text, last=True)

    def test_every_frame_step_is_required_even_after_renumbering(self):
        for node in range(3):
            for i, row in enumerate(traces()[node]):
                if row["ref"]:
                    logs = traces()
                    logs[node].pop(i)
                    resequence(logs[node])
                    self.report(1, logs)

    def test_partial_evidence_is_separate_from_mixed_rounds(self):
        logs = traces()
        missing = next(r for r in logs[1] if r["event"] == "notify")
        logs[1].remove(missing)
        resequence(logs[1])
        text = self.report(1, logs)
        self.assertIn("SOS A · R2", text)
        self.assertIn("4 din 5 cadre", text)
        logs[1].insert(5, dict(logs[1][4], ref=traces(trial=2)[1][4]["ref"]))
        resequence(logs[1])
        text = self.report(1, logs)
        self.assertNotIn("dus și retur verificate", text)

    def test_invalid_steps_and_roles(self):
        for event, changes in (("receive", dict(code="via_32")), ("receive", dict(port=2)),
                               ("send", dict(slot=1)), ("write", dict(code="fail")),
                               ("reply", dict(port=0)), ("return", dict(port=1)),
                               ("notify", dict(code="notify_1")), ("notify", dict(ref=""))):
            logs = traces()
            next(r for r in logs[1] if r["event"] == event).update(changes)
            self.report(1, logs)
        self.report(1, traces()[:2])
        self.report(2, [traces()[0]] * 3)
        self.report(2, [traces()[0]] + traces(fixed=False)[1:])
        self.report(1, traces("213"))
        logs = traces("312", fixed=False)
        for r in logs[1]:
            r["mode"] = "auto"
        self.report(2, logs)

    def test_gaps_duplicates_and_different_rounds(self):
        for field in ("seq", "t"):
            logs = traces()
            logs[0][7][field] = 1000
            self.report(1, logs)
        logs = traces()
        logs[2] = traces(trial=2)[2]
        self.report(1, logs)
        first = traces("1")[0]
        second = traces("1", trial=2)[0]
        for r in second:
            r["session"] = first[0]["session"]
        self.report(1, [resequence(first[:-1] + second[3:])])
        self.report(1, [resequence(first[:-1] + [dict(r) for r in first[3:]])])

    def test_disconnected_or_changed_path(self):
        for side, event, code in (("in", "disconnect", "gatt_0"), ("app", "route", "path_12"),
                                  ("out", "status", "retry"), ("in", "release", "freed")):
            logs = traces("12")
            rows = logs[0]
            rows.insert(10, dict(rows[0], side=side, event=event, code=code))
            resequence(rows)
            self.report(1, logs)
        logs = traces("12")
        rows = logs[0]
        rows.insert(3, dict(rows[0], side="out", event="status", code="retry"))
        self.report(1, [resequence(rows), logs[1]])

    def test_session_boundaries_never_supply_missing_steps(self):
        first = traces("1")[0]
        second = traces("1", trial=2)[0]
        self.report(2, [first + second])
        self.report(0, [first + second], last=True)
        self.report(1, [first + second[:-1]], last=True)
        self.report(2, [first + second + first], last=True)
        # Old and new sessions have complementary gaps, even with identical digests.
        for r, old in zip(second, first):
            r["ref"] = old["ref"]
        del first[5]
        del second[8]
        self.report(1, [resequence(first) + resequence(second)], last=True)

    def test_private_values_stay_private_on_errors_and_success(self):
        rows = traces("1")
        rows[0][0]["ignored"] = "DE:AD:00:00:00:00 mesaj_secret"
        self.report(0, rows, result().replace("result=ok", "result=ok extra=mesaj_secret"))
        self.report(2, ["{mesaj_secret DE:AD"])
        self.report(2, [rows[0]], result().replace("selected=A", "selected=mesaj_secret"))
        stream = io.StringIO()
        with redirect_stderr(stream), redirect_stdout(stream), self.assertRaises(SystemExit):
            verify.main(["mesaj_secret", "privat", "privat"])
        self.assertNotRegex(stream.getvalue(), "mesaj_secret|privat")


def demo_mac():
    for route, pick in (("12", "A"), ("123", "B")):
        print(f"\nSIMULARE · date fictive · {len(route)} relee cu Mac la capăt")
        if execute(pick, result(pick), traces(route, pick, mac=True)) != 0:
            raise SystemExit(1)
    print("\nSIMULARE · date fictive · ultimul răspuns lipsește pe R1 și pe terminal")
    android, mac = traces("12", mac=True)
    last_ref = mac[-2]["ref"]
    android = resequence([r for r in android if r["ref"] != last_ref
                          or r["event"] not in ("reply", "return", "notify")])
    timeout = result(result="expirat", takenA_ms=-1, return_ms=-1, observed_ms=15000)
    if execute("A", timeout, [android, mac]) != 1:
        raise SystemExit(1)


if __name__ == "__main__":
    if sys.argv[1:] == ["--demo"]:
        for pick, route, fixed, branch in (("A", "123", True, False), ("B", "32", False, False),
                                            ("B", "13", False, True)):
            print("\nSIMULARE · date fictive")
            logs = traces(route, pick, fixed, 3, branch=branch)
            if fixed or branch:
                move_write(logs[1 if fixed else 0])
            code = execute(pick, result(pick), logs)
            if code != (0 if fixed else 1):
                raise SystemExit(1)
    elif sys.argv[1:] == ["--demo-mac"]:
        demo_mac()
    else:
        unittest.main()
