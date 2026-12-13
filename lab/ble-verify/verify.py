#!/usr/bin/env python3
"""Verifică local o singură rundă de exercițiu A/B din ble-hop și ble-route."""
import argparse
import json
import re
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path


class Ambiguous(Exception):
    """Date care nu delimitează o probă. Mesajele nu includ date din fișiere."""


class Incomplete(Exception):
    """Proba nu are toate dovezile necesare."""


class NotSent(Incomplete):
    """Rezultat coerent, fără legătură stabilită și fără SOS trimis."""


def unique(pairs):
    fields = {}
    for key, value in pairs:
        if key in fields:
            raise Ambiguous("Câmp repetat în export.")
        fields[key] = value
    return fields


def read_result(path):
    """Accept the raw VoostHop log or hop.py output, never its aggregate."""
    start, row = None, None
    with path.open(encoding="utf-8") as source:
        for line in source:
            words = line.split()
            if not words:
                continue
            if words[0] == "START":
                if start is not None or row is not None:
                    raise Ambiguous("Mai multe runde în jurnalul terminalului.")
                start = unique(word.split("=", 1) for word in words[1:] if "=" in word)
            elif words[0] == "RESULT" or words[0].startswith("round="):
                if row is not None:
                    raise Ambiguous("Păstrează un singur rezultat A/B.")
                fields = words[1:] if words[0] == "RESULT" else words
                row = unique(word.split("=", 1) for word in fields)
            elif "RESULT" in words or "START" in words:
                raise Ambiguous("Folosește jurnalul brut al terminalului, fără prefixe.")
    if row is None:
        raise Ambiguous("Lipsește rezultatul A/B.")
    if not re.fullmatch(r"-?[0-9]{1,10}", row["round"]) or row["pick"] not in ("A", "B", "manual"):
        raise Ambiguous("Rundă sau alegere invalidă.")
    if start is not None:
        config = ("pick", "warm", "high", "phy_pref", "meters", "timeout_ms", "delay_ms")
        if start.get("round") != row["round"] or any(start[k] != row.get(k) for k in config if k in start):
            raise Ambiguous("Pornirea și rezultatul provin din runde diferite.")
    return row


def report_terminal(path, pick):
    report_terminal_row(read_result(path), pick)


def report_terminal_row(row, pick):
    status = row["result"]
    if status in ("indisponibil", "observație_lipsă"):
        raise Incomplete("Observație indisponibilă. Nu putem stabili starea alertelor.")
    selected = row["selected"]
    if selected not in ("A", "B", "-"):
        raise Ambiguous("Lipsește alegerea operatorului.")

    def number(key):
        if not re.fullmatch(r"-1|[0-9]{1,8}", row[key]):
            raise Ambiguous("Valoare numerică invalidă în rezultatul A/B.")
        return int(row[key])

    link, sent = number("link_ms"), number("sent_ms")
    action, end = number("action_ms"), number("observed_ms")
    desk = {p: number(f"desk{p}_ms") for p in "AB"}
    receipt = {p: number(f"receipt{p}_ms") for p in "AB"}
    taken = {p: number(f"taken{p}_ms") for p in "AB"}
    cases, rejected = number("cases"), number("rejected")
    reaction, back = number("reaction_ms"), number("return_ms")
    if (end < 0 or rejected < 0 or cases != sum(t >= 0 for t in desk.values())
            or link > end or (sent >= 0 and not 0 <= link <= sent <= end)
            or any(t >= 0 and not 0 <= sent <= t <= end for t in desk.values())
            or any(receipt[p] >= 0 and not 0 <= desk[p] <= receipt[p] <= end for p in "AB")
            or (action >= 0) != (selected != "-")
            or (action >= 0 and (min(receipt.values()) < 0 or not max(receipt.values()) <= action <= end))
            or reaction != (action - max(receipt.values()) if action >= 0 else -1)
            or any(t >= 0 and not 0 <= action <= t <= end for t in taken.values())
            or back != (end - action if max(taken.values()) == end else -1)):
        raise Ambiguous("Numărul de cazuri sau timpii terminalului sunt contradictorii.")

    print(f"Dispecerat · {cases} {'caz' if cases == 1 else 'cazuri'} · observație {end} ms")
    for p in "AB":
        if taken[p] >= 0:
            state = "Alertă preluată"
        elif receipt[p] >= 0:
            state = "Alertă primită"
        else:
            state = "Fără confirmare" if sent >= 0 else "SOS în așteptare"
        timing = f" · primire la {receipt[p] - sent} ms de la SOS" if receipt[p] >= 0 else ""
        print(f"  {p} · {state}{timing}")
    if selected != "-":
        delay = f"retur {back} ms" if back >= 0 else "preluare neconfirmată pe terminal"
        print(f"Operatorul a ales {selected} · reacție {reaction} ms · {delay}")
    else:
        print("Operatorul nu a preluat niciun caz.")
    other = "B" if pick == "A" else "A"
    if row["pick"] not in ("manual", pick) or selected not in ("-", pick) or taken[other] >= 0:
        raise Incomplete("Alegerea sau confirmarea nu corespunde participantului așteptat.")
    if rejected:
        raise Incomplete("Terminalul a respins cadre. Verificarea A/B nu a trecut.")
    if status != "ok" or cases != 2 or selected != pick or taken[pick] != end:
        reason = "Timp expirat" if status == "expirat" else "Probă neîncheiată cu succes"
        failure = NotSent if link == sent == -1 and status != "ok" else Incomplete
        raise failure(f"{reason} · confirmarea selectivă rămâne neverificată.")
    print(f"Confirmare selectivă verificată pe terminal · numai {pick}.")


@dataclass
class Relay:
    node: int
    size: int
    mode: str
    platform: str
    announced: bool
    frames: dict
    entries: list
    traffic: list


def last_session(path, last):
    rows = []
    seen = set()
    with path.open(encoding="utf-8") as source:
        for line in source:
            row = json.loads(line, object_pairs_hook=unique)
            session = row["session"]
            if not isinstance(session, str) or not session:
                raise Ambiguous("Sesiune necunoscută.")
            if not rows or rows[-1]["session"] != session:
                if session in seen:
                    raise Ambiguous("Sesiuni amestecate în același export.")
                if rows and not last:
                    raise Ambiguous("Mai multe sesiuni. Izolează proba sau alege explicit --last.")
                seen.add(session)
                rows = []
            rows.append(row)
    if not rows:
        raise Incomplete("Jurnal gol.")
    return rows


STEPS = {
    "receive": "primirea cadrului",
    "send": "trimiterea spre următorul releu",
    "write": "confirmarea scrierii",
    "reply": "răspunsul de la următorul releu",
    "return": "punerea în coada de retur",
    "notify": "ultima notificare de retur",
    "accepted": "acceptarea locală CoreBluetooth",
    "drop": "abandonarea cadrului",
}


def session_events(rows):
    """Validează sesiunea întreagă în ordinea locală, fără a reface secvența."""
    first = rows[0]
    node, size, mode = first["node"], first["size"], first["mode"]
    platform = first.get("platform", "android")
    previous = -1
    for seq, row in enumerate(rows, 1):
        if row.get("platform", "android") != platform:
            raise Ambiguous("Platforme diferite în aceeași sesiune.")
        if (any(type(row[k]) is not int for k in ("v", "seq", "t", "node", "size", "slot", "port"))
                or row["v"] != 1 or (row["node"], row["size"], row["mode"]) != (node, size, mode)):
            raise Ambiguous("Format sau configurație schimbată în aceeași sesiune.")
        if row["seq"] != seq or row["t"] < max(0, previous):
            raise Incomplete(f"R{node} · jurnal incomplet sau ordine locală incertă.")
        previous = row["t"]
        side, event, code = row["side"], row["event"], row["code"]
        ref, slot, port = row["ref"], row["slot"], row["port"]
        if side not in ("in", "out", "app") or not all(isinstance(s, str) for s in (event, code, ref)):
            raise Ambiguous("Eveniment de releu invalid.")
        if seq == 1 or seq == len(rows) or event in ("start", "stop"):
            expected = "start" if seq == 1 else "stop" if seq == len(rows) else None
            if (len(rows) < 2 or (side, event, code) != ("app", expected, "ok")
                    or ref or slot != -1 or port != -1):
                raise Incomplete(f"R{node} · jurnal incomplet. Verifică începutul și oprirea sesiunii.")
            continue
        yield side, event, code, ref, slot, port


def read_relay(path, last):
    rows = last_session(path, last)
    first = rows[0]
    node, size, mode = first["node"], first["size"], first["mode"]
    platform = first.get("platform", "android")
    if not (1 <= node <= size <= 3 and mode in ("fixed", "auto", "end")):
        raise Ambiguous("Configurație de releu invalidă.")
    if platform not in ("android", "macos"):
        raise Ambiguous("Platformă de releu necunoscută.")
    if platform == "macos" and not (mode == "fixed" and node == size and size in (2, 3)):
        raise Ambiguous("Mac poate fi doar capătul fix R2 din 2 sau R3 din 3.")
    frames = defaultdict(list)
    entries = []
    traffic = []
    announcement = None
    announced = False
    interrupted = False
    for side, event, code, ref, slot, port in session_events(rows):
        if platform == "macos":
            if event == "notify" or code == "notify_0":
                raise Incomplete(f"R{node} · notificare Android incompatibilă cu un capăt Mac.")
            if event == "route" and (announced or side != "app" or code != f"path_{node}"
                                     or ref or slot != -1 or port != -1):
                raise Incomplete(f"R{node} · anunț incompatibil cu traseul fix pe Mac.")
        if (side, event) == ("app", "route"):
            if not re.fullmatch(r"path_[123]{1,3}", code):
                raise Ambiguous("Anunț de traseu invalid.")
            announcement = code
            announced = True
            interrupted |= bool(frames)
        if side == "out" and (event == "disconnect" or (event == "status" and code != "ready")):
            announcement = None
            interrupted |= bool(frames)
        if event in ("disconnect", "release"):
            interrupted |= bool(frames)
        if not ref and event not in STEPS and slot == -1:
            continue
        if interrupted:
            raise Incomplete(f"R{node} · schimb de cadre întrerupt. Izolează o singură rundă.")
        if not re.fullmatch(r"[a-f0-9]{16}", ref) or slot not in (0, 1):
            raise Incomplete(f"R{node} · cadru imposibil de urmărit.")
        if event == "receive":
            kind, _, suffix = code.partition("_")
            if (side != "in" or kind not in ("entry", "shortcut", "via")
                    or not re.fullmatch(r"[123]{1,3}", suffix) or announcement != "path_" + suffix):
                raise Incomplete(f"R{node} · intrare fără traseu local corespunzător.")
            if kind != "via":
                entries.append((ref, suffix, slot, port))
        step = (side, event, code, port, slot)
        frames[ref].append(step)
        # Also keep local order across frames and the path active at each event.
        traffic.append((announcement, ref, step))
    return Relay(node, size, mode, platform, announced, frames, entries, traffic)


def destination(slot, port):
    return slot if port == 2 else 2


def ordered_steps(suffix, kind, slot, port, platform):
    dest = destination(slot, port)
    yield "in", "receive", kind + "_" + suffix, port, slot
    if len(suffix) > 1:
        yield "out", "send", "offer", port, slot
        yield "out", "reply", "ok", dest, slot
    yield "in", "return", "queued", dest, slot
    if platform == "macos":
        yield "in", "accepted", "corebluetooth", -1, slot
    else:
        yield "in", "notify", "notify_0", -1, slot


def check_frame(relays, entry, name, shortcut):
    ref, route, slot, port = entry
    # Show local acceptance even when the adjacent Android has no matching reply.
    mac = relays[int(route[-1])].platform == "macos"
    indices = range(len(route))
    for i in reversed(indices) if mac else indices:
        label = route[i]
        relay = relays[int(label)]
        kind = "via" if i else ("shortcut" if shortcut else "entry")
        observed = relay.frames.get(ref, [])
        suffix = route[i:]
        steps = list(ordered_steps(suffix, kind, slot, port, relay.platform))
        # The local write callback and the incoming reply are independent.
        intermediate = len(suffix) > 1
        ordered = [s for s in observed if s[1] != "write"] if intermediate else observed
        for pos, step in enumerate(steps):
            if pos >= len(ordered) or ordered[pos] != step:
                raise Incomplete(f"{name} · R{label} · jurnal incomplet sau incorect la {STEPS[step[1]]}.")
        if len(ordered) > len(steps):
            raise Incomplete(f"{name} · R{label} · evenimente suplimentare pentru același cadru.")
        if relay.platform == "macos":
            print(f"  {name} · R{label} Mac · CoreBluetooth a acceptat local cele 4 fragmente.")
        if intermediate:
            write = ("out", "write", "ok", -1, slot)
            # receive and send must precede the only write for this frame.
            if len(observed) != len(ordered) + 1 or write not in observed[2:]:
                raise Incomplete(f"{name} · R{label} · lipsește o confirmare unică și corectă a scrierii după send.")
            position = observed.index(write)
            if position > 2:
                previous = ordered[position - 1][1]
                print(f"  {name} · R{label} · write ok după {previous} · "
                      "confirmarea locală a scrierii a fost înregistrată mai târziu decât răspunsul.")
            if mac and len(suffix) == 2:
                print(f"  {name} · R{label} Android · răspuns corelat cu returul de pe Mac.")


def report_branch(relay, route, entries):
    if not relay.traffic:
        return
    node = relay.node
    counts = f"{len(relay.traffic)} evenimente pentru {len(relay.frames)} cadre"
    path = relay.traffic[0][0]
    if path not in {f"path_{node}{route[i:]}" for i in range(len(route))}:
        raise Incomplete(f"R{node} · {counts} în afara traseului, fără o cale anunțată compatibilă.")
    expected = []
    for ref, _, slot, port in entries:
        expected.append((path, ref, ("out", "reply", "ok", destination(slot, port), slot)))
        expected.append((path, ref, ("in", "drop", "no_peer_or_full", -1, slot)))
    if len(entries) != 5 or relay.traffic != expected:
        raise Incomplete(f"R{node} · trafic suplimentar necorelat în afara traseului · {counts}. "
                         "Așteptam exact o pereche reply → drop no_peer_or_full pentru fiecare dintre cele 5 cadre.")
    print(f"  R{node} · ramură suplimentară în afara traseului indicat · 5 perechi reply → drop no_peer_or_full "
          "pentru aceleași cadre, fără receive, send, write, return sau notify.")


def report_route(paths, pick, last):
    if last:
        print("Selecție explicită · ultima sesiune din fiecare export.")
    logs = [read_relay(path, last) for path in paths]
    relays = {r.node: r for r in logs}
    size = logs[0].size
    fixed = all(r.mode == "fixed" for r in logs)
    if len(relays) != len(logs) or any(r.size != size for r in logs):
        raise Ambiguous("Releu repetat sau număr diferit de relee în exporturi.")
    if len(logs) != size:
        raise Incomplete("Lipsește jurnalul unui releu configurat.")
    ends = [r.node for r in logs if r.mode == "end"]
    if not fixed and (any(r.mode == "fixed" for r in logs) or len(ends) != 1):
        raise Ambiguous("Moduri incompatibile sau capăt automat neclar.")
    end = size if fixed else ends[0]
    print("Ordine fixă" if fixed else "Alegere automată")
    for node, r in sorted(relays.items()):
        role = "capăt" if node == end else "configurat ca intermediar"
        if r.platform == "macos":
            role += " Mac"
        if r.entries:
            role += " · intrare de la terminal"
        traffic = "cadre observate" if r.frames else "anunț fără trafic" if r.announced else "fără traseu sau trafic"
        print(f"  R{node} · {role} · {traffic}")
    if relays[end].platform == "macos":
        print("Acceptarea locală pe Mac nu dovedește livrarea. Verificăm separat răspunsul pe Android "
              "și confirmările pe terminal.")

    entries = [e for r in logs for e in r.entries]
    if not entries:
        if any(r.frames for r in logs):
            raise Incomplete("Jurnal incomplet · cadre fără intrare observată de la terminal.")
        raise Incomplete("Niciun cadru observat pe relee.")
    route = entries[0][1]
    if (len(set(route)) != len(route) or int(route[-1]) != end
            or any(int(label) not in relays for label in route)
            or (fixed and route != "123"[:size])
            or any(r.entries and str(r.node) != route[0] for r in logs)
            or any(e[1] != route for e in entries)):
        raise Incomplete("Trasee diferite sau incompatibile cu rolurile. Nu combinăm cadrele.")
    shortcut = len(route) < size
    arrows = " → ".join("R" + label for label in route)
    print(f"Traseu indicat la intrare · {arrows}")
    refs = [e[0] for e in entries]
    if len(refs) > 5 or len(set(refs)) != len(refs):
        raise Incomplete("Cadre repetate sau mai multe runde în sesiune. Izolează o singură rundă.")
    expected = [(0, 0), (1, 1), (0, 2), (1, 2), ("AB".index(pick), 2)]
    if [(slot, port) for _, _, slot, port in entries] != expected[:len(entries)]:
        raise Incomplete("Ordinea, sensul sau destinatarul cadrelor nu corespunde probei A/B.")
    for node, r in relays.items():
        if str(node) not in route:
            report_branch(r, route, entries)
            continue
        expected_refs = [ref for ref in refs if ref in r.frames]
        if list(r.frames) != expected_refs:
            raise Incomplete(f"R{node} · altă ordine sau cadre suplimentare. Nu combinăm rundele.")
    names = ["SOS A", "SOS B", "Răspuns A", "Răspuns B", f"Al doilea răspuns {pick}"]
    verified = 0
    for name, entry in zip(names, entries):
        try:
            check_frame(relays, entry, name, shortcut)
        except Incomplete as exc:
            print(f"  {exc}")
        else:
            verified += 1
            print(f"  {name} · dus și retur verificate pe relee")
    if len(entries) != 5:
        raise Incomplete(f"Jurnal incomplet · doar {len(entries)} din 5 cadre la intrare.")
    if verified != 5:
        raise Incomplete(f"Jurnal incomplet · {verified} din 5 cadre verificate pe întregul traseu.")
    if shortcut:
        raise Incomplete(f"Scurtătură verificată · {arrows} și retur prin {len(route)} din {size} relee.")
    print(f"Rută completă pe relee · {arrows} și retur pentru toate cele 5 cadre.")


class Parser(argparse.ArgumentParser):
    def error(self, message):
        # argparse normally echoes untrusted values, including file names.
        self.print_usage()
        self.exit(2, "Argumente invalide. Folosește --help.\n")


def main(argv=None):
    parser = Parser(prog="verify.py", description=__doc__, allow_abbrev=False,
                    usage="%(prog)s [--last] A|B rezultat.txt r1.jsonl [r2.jsonl [r3.jsonl]]")
    parser.add_argument("--last", action="store_true", help="alege ultima sesiune din fiecare export")
    parser.add_argument("pick", choices=("A", "B"), help="preluarea așteptată")
    parser.add_argument("result", type=Path, help="o rundă din RESULT sau hop.py")
    parser.add_argument("logs", nargs="+", type=Path, help="câte un export JSONL pentru fiecare releu")
    args = parser.parse_args(argv)
    if len(args.logs) > 3:
        parser.error("logs")
    print(f"Exercițiu BLE · A/B și dispecerat pe același aparat · preluare așteptată pe {args.pick}")
    print("Asocierea rezultatului cu jurnalele este declarată de operator. Nu există o cheie comună.")
    exit_code = 0
    for label, check, params in [
        ("Terminal", report_terminal, (args.result, args.pick)),
        ("Relee", report_route, (args.logs, args.pick, args.last)),
    ]:
        try:
            check(*params)
        except Incomplete as exc:
            print(f"{label} · {exc}")
            exit_code = max(exit_code, 1)
        except Ambiguous as exc:
            print(f"{label} · {exc}")
            exit_code = 2
        except (OSError, ValueError, KeyError, TypeError, RecursionError):
            print(f"{label} · export absent, incomplet sau invalid.")
            exit_code = 2
    if not exit_code:
        print("Probele sunt compatibile cu o rundă completă.")
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
