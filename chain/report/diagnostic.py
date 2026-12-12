"""Citire JSONL v1 și analiză locală a traseului unui pachet."""

import json
import re
from collections import defaultdict
from dataclasses import dataclass, field
from itertools import chain
from statistics import median
from typing import Optional

STEPS = ("receive", "send", "reply", "return")
SIDES = {"receive": ("in",), "return": ("in",), "send": ("out", "net"), "reply": ("out", "net")}
GATT = {"scan", "found", "connect", "discover", "subscribe", "register",
        "write", "notify", "disconnect"}
MAX_LINE = 64 * 1024
LONG_MAX = (1 << 63) - 1
V1_FIELDS = frozenset("v session node size mode seq wall t event side code ms ref port slot battery".split())
AUTO_MODES = ("auto_hop", "auto_loop", "auto_usb", "auto_ip", "auto_ble")
RSSI_CODE = r"rssi_-(?:[1-9][0-9]?|1[01][0-9]|12[0-7])"


@dataclass(frozen=True)
class Event:
    session: str
    node: int
    size: int
    mode: str
    seq: int
    event: str
    t: int
    wall: Optional[int]
    side: str
    code: str
    ms: int
    ref: str
    port: int
    slot: int
    battery: int
    source: str = field(compare=False)

    @property
    def automatic(self):
        return self.mode in AUTO_MODES

    @property
    def incident(self):
        if self.event == "disconnect":
            return "Deconectare GATT"
        if self.event == "drop":
            return "Pachet abandonat"
        if self.event == "error":
            prefix = self.code.lower().split("_", 1)[0]
            gatt = prefix == "gatt" or (self.side in ("in", "out") and
                                        (self.code.isdecimal() or prefix in GATT))
            return "Eroare GATT" if gatt else "Eroare"
        if self.event == "status" and self.code in ("retry", "disabled", "permission", "unsupported"):
            return "Stare de verificat"
        if self.event in GATT or self.event.startswith("gatt"):
            status = re.fullmatch(r"(?:(?:gatt|status)[ :=_-]+)?[+-]?(\d+)", self.code, re.I)
            if status and status[1].strip("0"):
                return "Cod GATT nenul"
            if re.search(r"fail|error|timeout|refused|denied|invalid", self.code, re.I):
                return "Problemă GATT"
        return ""


def integer(value, low=0, high=LONG_MAX):
    return type(value) is int and low <= value <= high


def string(value):
    return isinstance(value, str) and value.isprintable()


def parse(data, source, warnings):
    if not isinstance(data, dict) or not integer(data.get("v"), 1, 1):
        raise ValueError("format necunoscut, se așteaptă v=1")
    if not integer(data.get("size"), 1, 3) or not integer(data.get("node"), 1, data["size"]):
        raise ValueError("poziție sau lungime de lanț invalidă")
    if data.get("mode") not in ("hop", "loop", "usb", "ip", *AUTO_MODES) or not integer(data.get("seq")):
        raise ValueError("mod sau secvență invalidă")
    if data["mode"] in AUTO_MODES and data["size"] != 3:
        raise ValueError("capacitate nevalidă pentru traseu automat")
    if not all(string(data.get(k)) and data[k].strip() for k in ("session", "event")):
        raise ValueError("sesiune sau eveniment invalid")

    # Păstrăm observația dacă lipsesc citiri secundare.
    missing = []
    for key, low, high in (("t", 0, LONG_MAX), ("wall", -(1 << 63), LONG_MAX),
                           ("ms", -1, LONG_MAX), ("port", -1, 2),
                           ("slot", -1, 1), ("battery", -1, 100)):
        if not integer(data.get(key), low, high):
            missing.append(key)
            data[key] = None if key == "wall" else -1
    if data.get("side") not in ("in", "out", "net", "app"):
        missing.append("side")
        data["side"] = ""
    elif data["side"] == "in" and data["event"] in ("send", "reply"):
        # On the BLE root one server carries both directions, including the dedicated desk.
        expected = "queued" if data["event"] == "send" else "ok"
        if (data["mode"] != "auto_ble" or data["port"] != 2 or data.get("code") != expected
                or data["slot"] not in (0, 1) or missing):
            raise ValueError("etapă incompatibilă cu stația Bluetooth")
    elif data["event"] in SIDES and data["side"] not in SIDES[data["event"]]:
        raise ValueError("sens incompatibil cu etapa")
    if not string(data.get("code")):
        missing.append("code")
        data["code"] = str(data["code"]) if integer(data.get("code"), -(1 << 63)) else ""
    if not isinstance(data.get("ref"), str) or not re.fullmatch(r"(?:[a-fA-F0-9]{16})?", data["ref"]):
        missing.append("ref")
        data["ref"] = ""
    if not data["ref"] and data["event"] in STEPS and "ref" not in missing:
        missing.append("ref")
    if data["code"] == "desk_readvertise":
        if (missing or data["event"] != "status" or data["side"] != "in" or data["node"] != 1
                or data["mode"] != "auto_ble" or data["port"] != -1 or data["slot"] != -1
                or data["ref"] or data.keys() != V1_FIELDS):
            raise ValueError("reînnoire incompatibilă cu intrarea BLE a T1")
    if data["event"] == "status" and data["code"] in ("desk_ready", "desk_wait", "desk_stale", "desk_cycle", "desk_failed"):
        if (missing or data["mode"] != "auto_ble" or data["side"] != "app" or data["port"] != -1
                or data["slot"] != -1 or data["ref"] or data.keys() != V1_FIELDS):
            raise ValueError("stare incompatibilă cu stația Bluetooth")
    # Un câmp înlocuit cu -1 sau "" la import nu dovedește lipsa cadrului.
    # Numai modul automat semnalează plecarea unui participant pe o ramură.
    if data["event"] == "release":
        if (missing or data.keys() != V1_FIELDS or data["mode"] not in AUTO_MODES or data["ref"]
                or data["port"] != -1 or data["slot"] != -1 or data["ms"] != -1 or not (
                    (data["side"] == "in" and data["code"] == "freed") or
                    (data["mode"] == "auto_hop" and data["side"] == "out" and data["code"] == "ok"))):
            raise ValueError("eliberare incompatibilă cu ruta")
    # Observațiile următoare apar numai pe un releu cu ieșire BLE.
    signal = data["event"] == "signal"
    pending = data["event"] == "status" and data["code"] == "pending"
    route = data["event"] == "route"
    if signal or pending or route:
        bridge = data["mode"] == "auto_hop" or (data["mode"] == "hop" and data["node"] < data["size"])
        if (missing or data.keys() != V1_FIELDS or not bridge
                or data["ref"] or data["port"] != -1 or data["slot"] != -1 or data["ms"] > data["t"]):
            raise ValueError("date incompatibile cu măsurarea RSSI sau pauza de intrare")
        if route and (data["mode"] != "auto_hop" or data["side"] != "app" or data["ms"] != -1
                      or data["code"] not in ("depth_2", "depth_3")):
            raise ValueError("cale automată invalidă")
        if signal and (data["side"] != "out" or data["ms"] != -1 or not re.fullmatch(RSSI_CODE, data["code"])):
            raise ValueError("măsurare RSSI invalidă")
        if pending and data["side"] != "in":
            raise ValueError("pauză pe altă legătură decât intrarea")
    if missing:
        warnings.append(f"{source} · câmpuri lipsă sau invalide — {', '.join(missing)}")
    return Event(data["session"], data["node"], data["size"], data["mode"],
                 data["seq"], data["event"], data["t"], data["wall"], data["side"],
                 data["code"], data["ms"], data["ref"].lower(), data["port"],
                 data["slot"], data["battery"], source)


def unique_keys(items):
    obj = {}
    for key, value in items:
        if key in obj:
            raise ValueError("cheie JSON repetată")
        obj[key] = value
    return obj


def records(stream, name, warnings):
    line = 0
    has_data = False
    while True:
        raw = stream.readline(MAX_LINE + 1)
        if not raw:
            break
        line += 1
        if len(raw) <= MAX_LINE and not raw.strip():
            continue
        has_data = True
        source = f"{name} · L{line}"
        if len(raw) > MAX_LINE:
            while raw and not raw.endswith(b"\n"):
                raw = stream.readline(MAX_LINE + 1)
            warnings.append(f"{source} · linie omisă, peste 64 KiB")
            continue
        try:
            data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_keys)
            yield parse(data, source, warnings)
        except (UnicodeError, json.JSONDecodeError, RecursionError):
            warnings.append(f"{source} · linie omisă, JSON incomplet sau UTF-8 invalid")
        except ValueError as exc:
            warnings.append(f"{source} · linie omisă, {exc}")
    if not has_data:
        warnings.append(f"{name} · fișier gol")


@dataclass
class Log:
    sources: list = field(default_factory=list)
    warnings: list = field(default_factory=list)
    sessions: list = field(default_factory=list)
    duplicates: int = 0

    @property
    def events(self):
        return chain.from_iterable(self.sessions)


def read_logs(paths):
    log = Log()
    sessions = defaultdict(dict)
    for i, path in enumerate(paths, 1):
        name = f"F{i}"
        log.sources.append(f"{name} · {path.name}")
        try:
            with path.open("rb") as stream:
                for e in records(stream, name, log.warnings):
                    entries = sessions[e.node, e.session]
                    if e.seq not in entries:
                        entries[e.seq] = e
                    elif entries[e.seq] == e:
                        log.duplicates += 1
                    elif entries[e.seq] is not None:
                        other = entries[e.seq]
                        log.warnings.append(f"{other.source} și {e.source} · T{e.node} #{e.seq} "
                                            "în conflict, secvență exclusă")
                        entries[e.seq] = None
        except OSError as exc:
            log.warnings.append(f"{name} · citire eșuată ({exc.strerror})")
    for key, entries in sorted(sessions.items()):
        events = [e for _, e in sorted(entries.items()) if e is not None]
        if len({(e.size, e.mode) for e in events}) > 1:
            log.warnings.append(f"T{key[0]} · {key[1]} · mod sau lungime în conflict, sesiune exclusă")
        elif events:
            log.sessions.append(events)
    return log


def discontinuity(a, b):
    if b.event == "start" or a.event == "stop":
        return f"limită de sesiune neașteptată la #{b.seq}"
    if b.seq != a.seq + 1:
        gap = f"#{a.seq + 1}" if b.seq == a.seq + 2 else f"#{a.seq + 1}–{b.seq - 1}"
        return f"lipsă {gap}"
    if b.t < 0 or a.t < 0:
        return "t necunoscut"
    if b.t < a.t:
        return f"t scade la #{b.seq}"
    return ""


def session_notes(events):
    if events[0].event != "start":
        yield "lipsește start"
    for a, b in zip(events, events[1:]):
        problem = discontinuity(a, b)
        if problem:
            yield problem
    if events[-1].event != "stop":
        yield "lipsește stop"


def rounds(events):
    """O nouă recepție delimitează încercările doar în această sesiune și pentru acest ref."""
    result = []
    for e in events:
        if e.event not in STEPS + ("error", "drop"):
            continue
        if not result or e.event == "receive":
            result.append([])
        result[-1].append(e)
    return result


def time_sections(events):
    """Un interval e măsurabil numai între două evenimente din aceeași porțiune continuă."""
    section = 0
    sections = {events[0].seq: section}
    for a, b in zip(events, events[1:]):
        if discontinuity(a, b):
            section += 1
        sections[b.seq] = section
    return sections


@dataclass(frozen=True)
class Signal:
    count: int
    latest: Event
    last_dbm: int
    low: int
    high: int
    median: float
    age_ms: Optional[int]


def signal_stats(events, sections):
    """Probele unei singure ieșiri, în ordine locală, după eliminarea copiilor."""
    samples = [e for e in events if e.event == "signal"]
    if not samples:
        return None
    values = [int(e.code[len("rssi_"):]) for e in samples]
    latest, end = samples[-1], events[-1]
    age = end.t - latest.t if sections[latest.seq] == sections[end.seq] else None
    return Signal(len(values), latest, values[-1], min(values), max(values), median(values), age)


@dataclass
class Intervals:
    complete: int = 0
    elapsed_ms: int = 0
    incomplete: int = 0


def link_intervals(events, sections, side):
    """Un retry poate apărea fără disconnect. Nu numărăm de două ori aceeași așteptare."""
    resume = ("ready",) if side == "out" else ("listen", "ready")
    result = Intervals()
    start = None
    for e in events:
        if e.side != side:
            continue
        if start is not None and sections[start.seq] != sections[e.seq]:
            result.incomplete += 1
            start = None
        if side == "out":
            begins = e.event == "disconnect" or (e.event == "status" and e.code == "retry")
        else:
            begins = e.event == "status" and e.code == "pending"
        if begins and start is None:
            start = e
        elif start is not None and e.event == "status" and e.code in resume:
            result.elapsed_ms += e.t - start.t
            result.complete += 1
            start = None
    if start is not None:
        result.incomplete += 1
    return result


def durations(attempt, sections):
    """Nu împerechem etape lipsă, repetate sau în ordine ambiguă."""
    names = [e.event for e in attempt]
    if sections[attempt[0].seq] != sections[attempt[-1].seq]:
        return []
    if any(e.t < 0 or not e.side for e in attempt):
        return []
    if names in (["receive", "send"], ["receive", "drop"], ["receive", "error"],
                 ["receive", "send", "drop"], ["receive", "send", "error"]):
        return [(f"receive → {names[-1]}", attempt[-1].t - attempt[0].t)]
    if names not in (list(STEPS), list(STEPS[:3]), ["receive", "return"],
                     ["receive", "reply", "return"]):
        return []
    times = {e.event: e.t for e in attempt}
    return [(f"{a} → {b}", times[b] - times[a])
            for a, b in (("receive", "return"), ("send", "reply")) if a in times and b in times]


@dataclass
class Packet:
    ref: str
    size: int
    tracks: list = field(default_factory=list)

    @property
    def events(self):
        return chain.from_iterable(self.tracks)

    @property
    def automatic(self):
        return bool(self.tracks) and self.tracks[0][0].automatic

    @property
    def returned(self):
        if self.automatic:
            return any(e.event == "return" for e in self.events)
        return any(e.node == 1 and e.event == "return" for e in self.events)

    @property
    def loop(self):
        return any(e.mode in ("loop", "auto_loop") for e in self.events)

    @property
    def repeated(self):
        steps = [(e.node, e.event) for e in self.events if e.event in STEPS]
        return len(set(steps)) < len(steps) or len({t[0].node for t in self.tracks}) < len(self.tracks)

    def route(self):
        if self.automatic:
            return []  # Inventory labels imply neither hop order nor number of active bridges.
        # Ordine de protocol, niciodată o cronologie globală. În loop ecoul
        # poate fi pus direct în coada de retur, fără un schimb cu stația.
        path = []
        end = {e.event for e in self.events if e.node == self.size}
        for n in range(1, self.size + 1):
            path.append((n, "receive"))
            if n < self.size or not self.loop or "send" in end:
                path.append((n, "send"))
        reverse = [(n, "return" if step == "receive" else "reply") for n, step in reversed(path)]
        if self.loop and "reply" in end and "send" not in end:
            path.append((self.size, "reply"))
        return path + reverse

    def diagnosis(self):
        if self.automatic:
            return ("Rută automată · observații locale",
                    "Numerele identifică jurnalele. Ordinea și livrarea finală nu se pot deduce din ele.")
        observed = {(e.node, e.event) for e in self.events}
        if self.repeated:
            return ("Runde sau etape repetate",
                    "Verifică ultima etapă din fiecare rundă locală. Asocierea între tablete este incertă.")
        for track in self.tracks:
            order = [STEPS.index(e.event) for e in track if e.event in STEPS]
            if order != sorted(order):
                return ("Ordine locală incertă", f"Etape în ordine neașteptată pe T{track[0].node}.")
        path = self.route()
        seen = [i for i, step in enumerate(path) if step in observed]
        if not seen:
            return "Fără etapă de transport identificabilă", "Verifică evenimentele tehnice."
        index = seen[-1]
        node, step = path[index]
        last = f"Ultima etapă de transport observată · T{node} {step}"
        if index + 1 < len(path):
            next_node, next_step = path[index + 1]
            if next_node != node:
                check = f"legătura T{node} → T{next_node} și jurnalul T{next_node}"
            elif next_step == "reply":
                check = "schimbul cu stația"
            elif next_step == "return":
                check = "coada de retur"
            else:
                check = "starea releului"
            return last, f"Lipsește {next_step} pe T{next_node}. Verifică {check}."
        if len(seen) < len(path):
            return last, "Retur în coadă la T1. Lipsesc etape pe traseu."
        return last, "Retur în coadă la T1. Livrarea pe telefon rămâne necunoscută."


def packets(log):
    result = {}
    for events in log.sessions:
        by_ref = defaultdict(list)
        for e in events:
            if e.ref:
                by_ref[e.ref].append(e)
        for ref, track in by_ref.items():
            size = track[0].size
            result.setdefault((size, ref, track[0].automatic), Packet(ref, size)).tracks.append(track)
    return sorted(result.values(), key=lambda p: (p.returned, p.ref, p.size))
