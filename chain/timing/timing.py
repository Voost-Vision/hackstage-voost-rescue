#!/usr/bin/env python3
"""Rezumat anonim în terminal pentru o rundă Voost · Lanț."""

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from itertools import combinations
from pathlib import Path
from statistics import median
from typing import Optional

# Același contract strict ca la colectarea exporturilor din acest proiect.
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "collect"))
import trace_v1

Event = trace_v1.diagnostic.Event
WAIT_ENDS = {("out", "ready"): "ieșire → ready",
             ("in", "listen"): "intrare → disponibilă",
             ("in", "ready"): "intrare → disponibilă",
             ("app", "desk_ready"): "desk_wait → desk_ready"}


class Invalid(Exception):
    """Mesaje fixe pentru terminal. Nu includem date din jurnal sau căi."""


def select(spec, count):
    if spec == "last":
        return count, count
    if spec == "all":
        return 1, count
    if re.fullmatch(r"[1-9][0-9]{0,5}(-[1-9][0-9]{0,5})?", spec):
        first, _, last = spec.partition("-")
        if int(first) <= int(last or first) <= count:
            return int(first), int(last or first)
    raise Invalid("Selecție de sesiuni invalidă sau absentă din export.")


def read_export(path, spec):
    sessions = {}
    copies = Counter()
    try:
        if not path.is_file():
            raise Invalid("Fișier indisponibil.")
        with path.open("rb") as stream:
            raw = stream.read(trace_v1.MAX_EXPORT + 1)
        if not raw or len(raw) > trace_v1.MAX_EXPORT or not raw.endswith(b"\n"):
            raise Invalid("Export gol, prea mare sau neterminat.")
        for line in raw.split(b"\n")[:-1]:
            if len(line) + 1 > trace_v1.diagnostic.MAX_LINE:
                raise Invalid("Linie prea lungă.")
            data = json.loads(line.decode("utf-8"), object_pairs_hook=trace_v1.diagnostic.unique_keys)
            e = trace_v1.validate(data)
            if e.port >= 0 and e.port not in (e.slot, 2):
                raise Invalid("Port incompatibil cu cadrul.")
            if e.mode == "auto_ble" and e.event in ("receive", "return") and e.port == 2:
                raise Invalid("Sens incompatibil cu dispeceratul BLE.")
            if e.side == "net" and e.event in ("send", "reply") and e.port != e.slot:
                raise Invalid("Sens incompatibil cu stația IP.")
            key = e.node, e.session
            rows = sessions.setdefault(key, {})
            if e.seq in rows:
                if rows[e.seq] != e:
                    raise Invalid("Evenimente contradictorii la aceeași secvență.")
                copies[key] += 1
            rows[e.seq] = e
    except OSError:
        raise Invalid("Citire eșuată.") from None
    except (ValueError, RecursionError):
        raise Invalid("Înregistrare incompatibilă cu TraceLog v1.") from None

    first, last = select(spec, len(sessions))
    tablet = Tablet()
    tablet.omitted = len(sessions) - (last - first + 1)
    for key in list(sessions)[first - 1:last]:
        events = sorted(sessions[key].values(), key=lambda e: e.seq)
        if any(e.event == "stop" for e in events[:-1]):
            raise Invalid("Evenimente după stop în aceeași sesiune.")
        for e in events:
            config = e.node, e.size, e.mode
            if tablet.config and tablet.config != config:
                raise Invalid("Configurații diferite în selecția unei tablete.")
            tablet.config = config
        tablet.count["copii"] += copies[key]
        tablet.add_session(events)
    return tablet


def frame(e):
    return e.ref, e.slot


def opposite(e):
    return e.slot if e.port == 2 else 2


@dataclass
class Attempt:
    queued: Event
    origin: Optional[Event]
    written: Optional[Event] = None


class Segment:
    """Starea tranzitorie a unei porțiuni continue dintr-o singură sesiune."""

    def __init__(self, tablet):
        self.tablet = tablet
        self.starts = {}
        self.queues = {}
        self.echoes = {}

    def begin(self, pending, key, value):
        # Două începuturi suprapuse fac finalurile indistincte. Păstrăm
        # marcajul de ambiguitate până la următoarea întrerupere.
        if key in pending:
            if pending is not self.echoes:
                self.tablet.count["suprapuneri"] += 1
            pending[key] = None
        else:
            pending[key] = value

    @staticmethod
    def finish(pending, key):
        if pending.get(key) is not None:
            return pending.pop(key)
        return None

    def observe(self, e):
        key = frame(e)
        t = self.tablet
        if e.event in ("receive", "reply"):
            t.observed.add(key)
            echo = None
            if e.event == "receive":
                t.received.add((key, e.port))
            elif e.side == "out":
                t.replies.add((key, e.port))
                attempt = self.finish(self.echoes, (key, e.port))
                if attempt and attempt.written:
                    t.times["write → reply (același cadru)"].append(e.t - attempt.written.t)
                    echo = attempt.origin
            self.begin(self.starts, (key, e.event), (e, echo))
        elif e.event in ("send", "return"):
            loop = e.mode in ("loop", "auto_loop")
            source = "receive" if e.event == "send" or loop else "reply"
            origin, echo = self.finish(self.starts, (key, source)) or (None, None)
            if origin:
                expected = opposite(origin) if loop or e.mode == "auto_ble" else origin.port
                if expected != e.port:
                    t.count["sens incert"] += 1
                    origin = None
                else:
                    t.times[f"{source} → {e.event}"].append(e.t - origin.t)
                    if echo:
                        t.times["receive → return"].append(e.t - echo.t)
            attempt = Attempt(e, origin)
            if e.side == "out":
                self.begin(self.echoes, (key, opposite(e)), attempt)
            if e.side != "net":
                self.begin(self.queues, (key, e.side), attempt)
        elif e.event in ("write", "notify"):
            pair = self.finish(self.queues, (key, e.side))
            if not pair:
                t.count["final fără pereche"] += 1
                return
            queued, origin = pair.queued, pair.origin
            delta = e.t - queued.t
            if e.ms >= 0 and e.ms != delta:
                t.count["ms discordant"] += 1
                return
            t.times[f"{queued.event} → {e.event}"].append(delta)
            if origin:
                t.times[f"{origin.event} → {e.event}"].append(e.t - origin.t)
            if e.event == "write":
                pair.written = e
                t.written.add((key, queued.port))
            elif queued.event == "return":
                t.notified.add((key, queued.port))
        elif e.event in ("drop", "error"):
            # Un abandon nu închide neapărat prima dintre mai multe copii.
            if e.side == "out":
                self.finish(self.echoes, (key, 2))
                self.finish(self.echoes, (key, e.slot))
            self.finish(self.queues, (key, e.side))
            for source in ("receive", "reply"):
                self.finish(self.starts, (key, source))


class Tablet:
    def __init__(self):
        self.config = None
        self.omitted = 0
        self.count = Counter()
        self.times = defaultdict(list)
        self.rssi = []
        self.observed = set()
        self.received = set()
        self.written = set()
        self.replies = set()
        self.notified = set()

    def add_session(self, events):
        c = self.count
        c["sesiuni"] += 1
        c["fără start"] += events[0].event != "start"
        c["fără stop"] += events[-1].event != "stop"
        c["secvențe lipsă"] += events[-1].seq - len(events)
        segment = Segment(self)
        waits = {}
        previous = None
        continuous = events[0].event == "start"
        for e in events:
            if previous and (e.seq != previous.seq + 1 or e.t < previous.t):
                continuous = False
                c["regresii"] += e.t < previous.t
                c["pauze neînchise"] += len(waits)
                waits.clear()
                segment = Segment(self)
            previous = e
            c[e.event] += 1
            c[e.side, e.event] += 1
            if e.event == "stop" and continuous:
                self.times["start → stop"].append(e.t - events[0].t)
            if e.event in ("status", "route", "drop"):
                c[e.code] += 1
            if e.event == "signal":
                self.rssi.append(int(e.code[5:]))
            if e.event == "disconnect" and e.code != "gatt_0":
                c["GATT nenul"] += 1
                c["GATT 133"] += e.code == "gatt_133"
            if e.event == "error" and e.code.endswith("_timeout"):
                c["timeout"] += 1

            if e.side == "out" and (e.event == "disconnect" or e.code == "retry"):
                waits.setdefault("ieșire → ready", e.t)
            if e.code == "pending":
                waits.setdefault("intrare → disponibilă", e.t)
            if e.code == "desk_wait":
                waits.setdefault("desk_wait → desk_ready", e.t)
            if e.event == "status":
                end = WAIT_ENDS.get((e.side, e.code))
                if end in waits:
                    self.times[end].append(e.t - waits.pop(end))

            if (e.event in ("disconnect", "release", "scan", "route")
                    or (e.event == "error" and not e.ref)
                    or e.code in ("pending", "retry", "disabled", "unsupported", "permission", "desk_wait")):
                segment = Segment(self)
            elif e.ref:
                segment.observe(e)
        c["pauze neînchise"] += len(waits)


def latencies(times):
    if not times:
        return ["  Latențe locale indisponibile."]
    lines = ["  Durate locale (ms)               n   mediană       p95       max"]
    for name, values in sorted(times.items()):
        ordered = sorted(values)
        n = len(ordered)
        p95 = ordered[(95 * n - 1) // 100]
        lines.append(f"  {name:<29}{n:5} {median(ordered):9} {p95:9} {ordered[-1]:9}")
    return lines


def describe(tablet):
    node, _, mode = tablet.config
    c = tablet.count
    times = tablet.times
    rssi = tablet.rssi
    signal = f"{min(rssi)}…{max(rssi)} dBm (n={len(rssi)})" if rssi else "fără probe"
    first_step = "receive → return" if mode in ("loop", "auto_loop") else "receive → send"
    lines = [
        f"T{node} · {mode} · sesiuni {c['sesiuni']} (omise {tablet.omitted}) · opriri {c['stop']}",
        f"  Fără start {c['fără start']} · fără stop {c['fără stop']} · secvențe lipsă {c['secvențe lipsă']}"
        f" · regresii t {c['regresii']} · copii eliminate {c['copii']}",
        f"  Intrări {c['receive']} · oferte BLE {c['out','send']} · write {c['write']}"
        f" · reply {c['reply']} · retururi în coadă {c['return']} · notify total {c['notify']}",
        f"  Cadre distincte la receive/reply {len(tablet.observed)}"
        f" · repetări {c['receive'] + c['reply'] - len(tablet.observed)}",
    ]
    if mode == "auto_ble":
        lines.append(f"  Spre dispecerat în coadă {c['in','send']} · de la dispecerat {c['in','reply']}"
                     f" · desk_ready {c['desk_ready']} · desk_wait {c['desk_wait']}")
    if mode in ("usb", "ip", "auto_usb", "auto_ip"):
        lines.append(f"  Oferte IP {c['net','send']} · răspunsuri IP {c['net','reply']}")
    if mode in ("hop", "auto_hop"):
        lines.append(f"  RSSI spre vecin {signal}")
    if mode == "auto_hop":
        lines.append(f"  Anunțuri depth_2 {c['depth_2']} · depth_3 {c['depth_3']} · release {c['release']}")
    lines.extend([
        f"  Erori {c['error']} (timeout {c['timeout']}) · drop {c['drop']} (queue_full {c['queue_full']},"
        f" no_peer_or_full {c['no_peer_or_full']}, offline {c['offline']}, notify_rejected {c['notify_rejected']})",
        f"  Deconectări {c['disconnect']} (GATT nenul {c['GATT nenul']}, cod 133 {c['GATT 133']}) · retry {c['retry']}"
        f" · pauze neînchise {c['pauze neînchise']} · indisponibil {c['permission']+c['disabled']+c['unsupported']}",
        f"  Fără pereche sigură · {first_step} {c['receive'] - len(times.get(first_step, []))}"
        f" · reply → return {c['reply'] - len(times.get('reply → return', []))}",
        f"  Fără pereche sigură · ofertă BLE → write {c['out','send'] - len(times.get('send → write', []))}"
        f" · spre dispecerat → notify {c['in','send'] - len(times.get('send → notify', []))}"
        f" · retur → notify {c['return'] - len(times.get('return → notify', []))}",
        f"  Suprapuneri {c['suprapuneri']} · final fără început sigur {c['final fără pereche']}"
        f" · ms discordant {c['ms discordant']} · sens incert {c['sens incert']}",
    ])
    for side in ("in", "out", "net"):
        if any(c[side, step] for step in ("error", "drop", "disconnect")):
            lines.append(f"  {side} · erori {c[side,'error']} · drop {c[side,'drop']}"
                         f" · deconectări {c[side,'disconnect']}")
    return lines + latencies(times)


def summarize(paths, specs):
    if not 1 <= len(paths) <= 3 or len(specs) != len(paths):
        raise Invalid("Sunt necesare 1–3 exporturi și o selecție pentru fiecare.")
    tablets = {}
    for i, (path, spec) in enumerate(zip(paths, specs), 1):
        try:
            tablet = read_export(path, spec)
        except Invalid as error:
            raise Invalid(f"Export {i} · {error}") from None
        node = tablet.config[0]
        if node in tablets:
            raise Invalid("Etichetă repetată. Alege un singur export pe tabletă.")
        tablets[node] = tablet
    _, size, mode = next(iter(tablets.values())).config
    automatic = mode.startswith("auto_")
    roots = 0
    contacts = Counter()
    pooled = defaultdict(list)
    for tablet in tablets.values():
        _, length, role = tablet.config
        if size != length or automatic != role.startswith("auto_"):
            raise Invalid("Lungimi sau moduri de rutare incompatibile.")
        roots += role not in ("hop", "auto_hop")
        contacts.update(tablet.observed)
        for label, values in tablet.times.items():
            pooled[label].extend(values)
    if roots > 1:
        raise Invalid("Mai multe capete într-o singură rundă.")
    counts = Counter(contacts.values())
    totals = sum((tablet.count for tablet in tablets.values()), Counter())
    lines = [
        "EXERCIȚIU · TraceLog v1 · " + ("Automat" if automatic else f"Ordine fixă · {size} poziții"),
        f"Tablete {len(tablets)} · capete observate {roots} · cadre distincte la receive/reply {len(contacts)}",
        f"  Pe o etichetă {counts[1]} · pe două {counts[2]} · pe trei {counts[3]}",
        f"  Erori {totals['error']} · drop {totals['drop']} · retururi în coadă {totals['return']}"
        f" · opriri {totals['stop']} · sesiuni fără stop {totals['fără stop']}",
    ]
    if not automatic:
        for missing in sorted(set(range(1, size + 1)) - tablets.keys()):
            lines.append(f"  Lipsește exportul T{missing}.")
    if not roots:
        lines.append("  Lipsește jurnalul capătului.")
    if not contacts:
        lines.append("  Fără cadre la intrare sau răspuns.")
    for node, tablet in sorted(tablets.items()):
        if tablet.config[2] not in ("hop", "auto_hop"):
            continue
        others = [other for label, other in tablets.items()
                  if label != node and (automatic or label == node + 1)]
        unmatched = tablet.written.difference(*(other.received for other in others))
        unpaired = tablet.replies.difference(*(other.notified for other in others))
        lines.append(f"  T{node} · write fără receive corelat {len(unmatched)}"
                     f" · reply fără retur notificat corelat {len(unpaired)}")
    if len(tablets) > 1:
        lines.append("  Coincidențe de cadru și port între etichete · fără ordine temporală")
        for a, b in combinations(sorted(tablets), 2):
            for x, y in ((a, b), (b, a)):
                sender, receiver = tablets[x], tablets[y]
                if sender.config[2] not in ("hop", "auto_hop") or (not automatic and x + 1 != y):
                    continue
                lines.append(f"  T{x} write / T{y} receive {len(sender.written & receiver.received)}"
                             f" · T{y} retur notificat / T{x} reply {len(receiver.notified & sender.replies)}")
        lines.extend(["", "Rundă · observații locale grupate pe segment", *latencies(pooled)])
    for node in sorted(tablets):
        lines.extend(["", *describe(tablets[node])])
    lines.extend(["", "Coincidențele nu stabilesc vecinii, traseul complet sau o încercare comună.",
                  "Coada și notify nu dovedesc livrarea, primirea sau preluarea pe telefon.",
                  "Duratele sunt locale. Nu le aduna. O pereche lipsă nu dovedește pierderea."])
    return "\n".join(lines)


class Parser(argparse.ArgumentParser):
    def error(self, message):
        self.exit(2, "Argumente invalide. Folosește timing.py --help.\n")


def main():
    parser = Parser(prog="timing.py", description=__doc__, allow_abbrev=False)
    parser.add_argument("exports", metavar="EXPORT", type=Path, nargs="+", help="1–3 fișiere JSONL locale")
    parser.add_argument("--simulare", action="store_true", help="Marchează exemplele cu date fictive.")
    parser.add_argument("--sessions", metavar="LISTĂ",
                        help="O selecție per fișier, de exemplu last,1-2,all. Implicit ultima.")
    args = parser.parse_args()
    specs = args.sessions.split(",") if args.sessions is not None else ["last"] * len(args.exports)
    try:
        report = summarize(args.exports, specs)
        if args.simulare:
            print("SIMULARE · date fictive")
        print(report)
    except Invalid as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
