#!/usr/bin/env python3
"""Exercițiu A/B pe Motorola și un releu USB din lanțul de trei Sunmi."""
import argparse
from dataclasses import dataclass
import re
import time
from typing import Optional

from chain_usb import CHAIN, PHONE, Device, Failure, Later, Screen, check, devices


START, STOP = "Pornește releul", "Oprește releul"
IDLE, PENDING = "Pregătit", "Livrare neconfirmată"
RECEIPT, TAKEN = "Primire confirmată", "Preluare confirmată"
LINK = "Conectate prin releu · A, B, dispecerat"
PLACE = "Arcul de Mentă"


def wait(description, read, timeout=20):
    """Un răspuns sosit după termen nu poate valida etapa."""
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        try:
            result = read()
            if time.monotonic() <= end and result:
                return result
        except Later:
            pass
        time.sleep(0.35)
    raise Failure("Timp depășit · " + description)


@dataclass
class Relay:
    screen: Screen
    position: int
    active: bool
    connected: bool
    counts: tuple

    @classmethod
    def read(cls, tablet):
        screen = tablet.screen()
        words = screen.words
        positions = {"Releu 1 din 3": 1, "Releu 2 din 3": 2}
        heads = [w for w in words if w.startswith("Releu ") and " din " in w]
        check(len(heads) == 1 and heads[0] in positions, "Aștept releul 1 sau 2 din 3.")
        position = positions[heads[0]]
        check("VOOST / EXERCIȚIU • LANȚ BLE" in words and
              f"Caută prin Bluetooth numai releul {position + 1}." in words
              and words.count(START) + words.count(STOP) == 1, "Ecran Lanț neașteptat.")
        active = STOP in words
        if tablet.service() != active:
            raise Later
        lower = "Telefon" if position == 1 else "Releu 1"
        connected = (active and lower + " · conectat" in words
                     and f"Releu {position + 1} · conectat" in words)
        counts = [tuple(map(int, m.groups())) for w in words
                  if (m := re.fullmatch(r"([0-9]+) primite / ([0-9]+) puse pe retur", w))]
        if connected and len(counts) != 1:
            raise Later
        return cls(screen, position, active, connected, counts[0] if counts else (0, 0))


def participant(words, name):
    send = "Trimite alerta " + name
    states = [IDLE if w == send else w for w in words if w in (send, PENDING, RECEIPT, TAKEN)]
    check(len(states) == 1, "Stare absentă sau contradictorie pe " + name + ".")
    if states[0] != IDLE:
        check(words.count(PLACE) == 1, "Verifică reperul participantului " + name + ".")
    check("Reia aceeași alertă" not in words, "Încercarea s-a oprit pe " + name + ".")
    return states[0]


def durations(words, state):
    # Numai duratele standard ale celor două trepte, fără a copia ore sau texte.
    pattern = r"[0-9]{1,2}:[0-9]{2}:[0-9]{2} · după ([0-9]{1,3}),([0-9]) s"
    values = [(int(m[1]), int(m[2])) for w in words if (m := re.fullmatch(pattern, w))]
    if len(values) != {RECEIPT: 1, TAKEN: 2}.get(state, 0):
        return ""
    return "".join(f" · {label} după {s},{d} s"
                   for label, (s, d) in zip(("primire", "preluare"), values))


def desk(words):
    # Ordinea cazurilor depinde de transport. Citim fiecare card în parte.
    starts = [i for i, w in enumerate(words) if w.startswith("Caz ")]
    names, taken = set(), []
    for i, end in zip(starts, starts[1:] + [len(words)]):
        card = words[i:end]
        name = card[0][4:]
        check(name in ("A", "B") and name not in names and card.count(PLACE) == 1,
              "Caz duplicat, necunoscut sau cu alt reper.")
        names.add(name)
        actions = [w for w in card if w.startswith("Preiau cazul ")]
        stamps = [w for w in card if re.fullmatch(r"Preluat la [0-9]{1,2}:[0-9]{2}:[0-9]{2}", w)]
        if stamps:
            check(len(stamps) == 1 and not actions, "Preluare contradictorie.")
            taken.append(name)
        else:
            check(actions == ["Preiau cazul " + name], "Acțiune greșită în fișa cazului.")
    count = len(names)
    total = ("1 caz" if count == 1 else f"{count} cazuri") + " · "
    total += "1 preluat" if taken else "0 preluate"
    totals = [w for w in words if re.match(r"[0-9]+ caz", w)]
    check(len(taken) <= 1 and totals == [total], "Total inconsecvent sau mai multe preluări.")
    return names, taken[0] if taken else None


@dataclass
class Round:
    screen: Screen
    linked: bool
    phones: dict
    cases: set
    owner: Optional[str]
    delays: dict

    @classmethod
    def read(cls, phone):
        screen = phone.screen()
        words = screen.words
        check("Probă cu două dispozitive" in words and "BLUETOOTH" in words
              and not any("BLE + IP" in w or "Rută IP configurată" in w for w in words),
              "Pregătește Probă cu două dispozitive, numai prin Bluetooth.")
        titles = ["Telefon A", "Telefon B", "Dispecerat"]
        check([w for w in words if w in titles] == titles, "Panou A/B incomplet sau ambiguu.")
        a, b, d = map(words.index, titles)
        sections = {"A": words[a:b], "B": words[b:d]}
        phones = {name: participant(section, name) for name, section in sections.items()}
        delays = {name: durations(section, phones[name]) for name, section in sections.items()}
        cases, owner = desk(words[d:])
        check(all(state in (IDLE, PENDING) or name in cases for name, state in phones.items()),
              "Confirmare fără caz la dispecerat.")
        check(LINK in words or "Se caută releul Bluetooth…" in words
              or "Legătură întreruptă. Încercăm din nou." in words,
              "Starea legăturii Bluetooth nu este disponibilă.")
        return cls(screen, LINK in words, phones, cases, owner, delays)


class Probe:
    def __init__(self, options):
        self.started = time.monotonic()
        self.take = options.take
        self.pause = not options.no_interruption
        self.previous = None
        pair = devices()
        self.phone = Device(pair, PHONE)
        self.tablet = Device(pair, CHAIN)
        self.position = None

    def event(self, text):
        print(f"{time.monotonic() - self.started:6.1f} s · {text}", flush=True)

    def relay(self):
        state = Relay.read(self.tablet)
        check(self.position in (None, state.position), "Poziția releului s-a schimbat.")
        self.position = state.position
        return state

    def connected(self, baseline=None):
        state = self.relay()
        if state.connected and (baseline is None or all(
                new > old for new, old in zip(state.counts, baseline))):
            return state

    def stopped(self):
        state = self.relay()
        return state if not state.active else None

    def observe(self, commanded=False, resumed=False):
        view = Round.read(self.phone)
        summary = (f"A · {view.phones['A']}{view.delays['A']} / B · {view.phones['B']}{view.delays['B']} / "
                   f"cazuri {len(view.cases)} / preluat {view.owner or 'niciunul'}")
        if summary != self.previous:
            self.event(summary)
            self.previous = summary
        check(view.owner is None or (commanded and view.owner == self.take),
              "Operatorul a preluat un caz neașteptat.")
        for name, status in view.phones.items():
            if status == TAKEN:
                check(commanded and resumed and name == self.take and view.owner == name,
                      "Confirmare de preluare prematură sau la alt participant.")
        return view

    def ready(self):
        view = self.observe()
        check(not view.cases and all(s == IDLE for s in view.phones.values()),
              "Pregătește o rundă nouă, fără alerte.")
        return view

    def button(self, label, locate):
        # După fiecare derulare refacem toate verificările ecranului.
        for _ in range(6):
            view = wait(label, locate)
            if view.screen.press(label):
                self.event(label)
                return
        raise Failure("Butonul nu a intrat în ecran.")

    def before_send(self, name):
        if name == "A":
            view = self.ready()
        else:
            view = self.observe()
            check(view.phones["B"] == IDLE and "B" not in view.cases, "B nu mai este pregătit.")
            if view.phones["A"] == IDLE:
                return None
        return view if view.linked else None

    def receipts(self, paused=False, commanded=False):
        view = self.observe(commanded)
        if not all(s == RECEIPT for s in view.phones.values()):
            return None
        if paused:
            check(not self.tablet.service(), "Releul a repornit în timpul pauzei.")
            # La întreruperea T2, Motorola poate rămâne conectat la T1.
            if self.position == 1 and view.linked:
                return None
        elif not view.linked:
            return None
        if commanded and view.owner != self.take:
            return None
        return view

    def final(self):
        view = self.observe(commanded=True, resumed=True)
        expected = {name: TAKEN if name == self.take else RECEIPT for name in "AB"}
        return view if view.linked and view.phones == expected and view.owner == self.take else None

    def returning(self, baseline):
        # O reconectare nereușită nu trebuie să ascundă o confirmare greșită.
        self.observe(commanded=True, resumed=True)
        return self.connected(baseline)

    def interrupt(self):
        wait("oprirea serviciului Lanț", self.stopped)
        self.event(f"Releu {self.position} din 3 oprit · serviciu absent")
        self.button("Preiau cazul " + self.take, lambda: self.receipts(paused=True))
        for sample in (1, 2):
            view = wait("preluarea la stație în pauză",
                        lambda: self.receipts(paused=True, commanded=True))
            self.event(f"Pauză {sample}/2 · doar primirea pe A și B · stația a preluat {view.owner}")
            if sample == 1:
                time.sleep(3)

    def run(self, start_relay):
        wait("rundă nouă", self.ready)
        relay = wait("starea Lanț", self.relay)
        self.event(f"Releu {self.position} din 3 · " + ("cu pauză" if self.pause else "fără pauză comandată"))
        if not relay.active:
            check(start_relay, "Releu oprit. Pentru pornire explicită folosește --start-relay.")
            self.button(START, self.stopped)
        first = wait("legăturile inițiale pe Sunmi", self.connected, 60)
        for name in "AB":
            self.button("Trimite alerta " + name, lambda: self.before_send(name))
        wait("primirea ambelor alerte", self.receipts, 60)
        live = wait("trafic în ambele sensuri", lambda: self.connected(first.counts))
        if self.pause:
            self.button(STOP, self.connected)
            try:
                self.interrupt()
            except (Exception, KeyboardInterrupt):
                # Păstrăm cauza inițială. Nici la recuperare nu apăsăm un comutator ambiguu.
                try:
                    self.button(START, self.stopped)
                except Failure:
                    self.event("Reluare nesigură · verifică manual starea Lanț.")
                raise
            self.button(START, self.stopped)
            baseline = (0, 0)
        else:
            self.button("Preiau cazul " + self.take, self.receipts)
            baseline = live.counts
        self.previous = None
        wait("legături și trafic de retur pe Sunmi", lambda: self.returning(baseline), 75)
        self.event("Sunmi · legături conectate și trafic în ambele sensuri")
        wait("preluarea exclusiv pe " + self.take, self.final, 40)
        time.sleep(3)
        wait("reverificarea participanților și a cazurilor", self.final)
        self.event(f"OK · două cazuri · doar {self.take} are preluarea · celălalt are doar primirea")


class Arguments(argparse.ArgumentParser):
    def error(self, message):
        self.exit(2, "Argumente invalide. Vezi --help. Proba necesită --run.\n")


def main(argv=None):
    parser = Arguments(description=__doc__, allow_abbrev=False)
    parser.add_argument("--run", required=True, action="store_true", help="Execută proba fizică.")
    parser.add_argument("--take", choices=["A", "B"], default="A", help="Caz preluat, implicit A.")
    parser.add_argument("--start-relay", action="store_true", help="Pornește și un releu inițial oprit.")
    parser.add_argument("--no-interruption", action="store_true", help="Diagnostic fără oprirea releului.")
    args = parser.parse_args(argv)
    probe = None
    try:
        probe = Probe(args)
        probe.run(args.start_relay)
        return 0
    except KeyboardInterrupt:
        print("Întrerupt. Verifică starea releului.")
        return 130
    except Failure as error:
        (probe.event if probe else print)("Oprire · " + str(error))
    except Exception:
        print("Oprire · date neașteptate. Verifică ecranele și starea releului.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
