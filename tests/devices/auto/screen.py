"""Contractul vizibil al ecranului nativ Lanț 0.5."""

import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from functools import cached_property
from typing import NamedTuple

from sunmi_usb import Refused, require

BADGE = "VOOST / EXERCIȚIU • LANȚ BLE"
START, STOP = "Pornește releul", "Oprește releul"
LOG = "Jurnal pe tabletă"
TOPOLOGY = ("Ordine fixă", "Automat")
ROLE = ("Releu", "Capăt")
NUMBER = ("1", "2", "3")
DESTINATION = ("Retur de probă", "Dispecerat")
MODE = ("Măsoară", "USB", "Rețea")
LABEL = "Etichetă pentru jurnal · orice ordine"
DETAIL = {
    "Retur de probă": "Caută o cale spre capătul de probă. Fără IP.",
    "Dispecerat": "Caută o cale spre dispecerat.",
    "Măsoară": "Întoarce pachetele spre stația de probă de pe telefon. Fără IP.",
    "USB": "Stație de exercițiu prin USB pe portul 18787.",
    "Rețea": "Stație de exercițiu prin rețea.",
}
INVALID = "Ecran Lanț necunoscut, incomplet sau ambiguu."
PARTIAL = "Nu pot confirma toate selecțiile. Verifică poziția paginii și numărul vizibil."
SIGNALS = ("retur local", "așteaptă o alertă", "așteaptă traseul", "conectat",
           "așteaptă legătura", "Bluetooth oprit", "acces refuzat", "BLE indisponibil",
           "reîncearcă", "caută…")


@dataclass(frozen=True)
class Group:
    names: tuple
    selected: str
    disabled: tuple = ()


@dataclass(frozen=True)
class State:
    role: str
    number: int
    target: str
    total: int = 0

    @cached_property
    def rows(self):
        if self.total:
            heading = f"Releu {self.number} din {self.total}"
            detail = (DETAIL[self.target] if self.number == self.total else
                      f"Caută prin Bluetooth numai releul {self.number + 1}.")
            rows = [heading, detail, Group(TOPOLOGY, "Ordine fixă"),
                    "Câte tablete sunt în traseu?", Group(NUMBER, str(self.total)),
                    "Poziția acestei tablete", Group(NUMBER, str(self.number), NUMBER[self.total:])]
        else:
            heading = "Releu automat" if self.role == "Releu" else "Capăt de traseu"
            rows = [heading, DETAIL[self.target], Group(TOPOLOGY, "Automat"),
                    "Ce face această tabletă?", Group(ROLE, self.role)]
            if self.role == "Releu":
                rows.extend(["Unde trimite?", Group(DESTINATION, self.target)])
            rows.extend([LABEL, Group(NUMBER, str(self.number))])
        if self.target in MODE:
            rows.extend(["Ce face ultima tabletă?", Group(MODE, self.target)])
        return tuple(rows)

    def describe(self):
        name = self.rows[0] if self.total else f"Automat · {self.role} · Jurnal T{self.number}"
        return f"{name} · {self.target}"

    def links(self):
        source = "Intrare"
        if self.total:
            source = "Telefon" if self.number == 1 else f"Releu {self.number - 1}"
        if self.target == "Măsoară":
            destinations = ["Măsurare · retur local"]
        else:
            if self.target == "Bluetooth":
                peers = [f"Releu {self.number + 1}"]
            elif self.role == "Releu":
                peers = ["Spre capăt", "Spre capăt · 1 pas", "Spre capăt · 2 pași"]
            else:
                peers = ["Stație"]
            destinations = [f"{peer} · {status}" for peer in peers for status in SIGNALS]
        return [f"{source} · {status}" for status in SIGNALS], destinations


# O fereastră derulată poate arăta numai o parte din formular. Comparăm
# felia vizibilă cu toate variantele valide, inclusiv ambele rânduri 1–3.
STATES = [
    State("Fix", position, target, total)
    for total in range(1, 4) for position in range(1, total + 1)
    for target in (MODE if position == total else ("Bluetooth",))
] + [
    State(role, number, target) for number in range(1, 4)
    for role, targets in zip(ROLE, (DESTINATION, MODE)) for target in targets
]


class Rect(NamedTuple):
    left: int
    top: int
    right: int
    bottom: int


def bounds(node):
    match = re.fullmatch(r"\[(-?\d{1,5}),(-?\d{1,5})\]\[(-?\d{1,5}),(-?\d{1,5})\]", node.get("bounds", ""))
    require(match, INVALID)
    r = Rect(*map(int, match.groups()))
    require(r.left < r.right and r.top < r.bottom, INVALID)
    return r


@dataclass(frozen=True)
class Page:
    running: bool
    area: Rect
    scrollable: bool
    gutter: int
    rows: tuple
    boxes: tuple

    @property
    def live_links(self):
        labels = ("Intrare · ", "Telefon · ", "Releu 1 · ", "Releu 2 · ", "Releu 3 · ",
                  "Spre capăt · ", "Stație · ", "Măsurare · ")
        return [row for row in self.rows[2:] if row.startswith(labels)]

    def active_state(self):
        require(all(isinstance(row, str) for row in self.rows), INVALID)
        matches = [s for s in STATES if self.rows[:2] == s.rows[:2]]
        hints = [row for row in self.rows if row.startswith("Jurnal T")]
        if matches and not matches[0].total:
            matches = [s for s in matches if hints == [f"Jurnal T{s.number} · Poți stinge ecranul."]]
        else:
            require(not hints, INVALID)
        require(len(matches) == 1, "Serviciu pornit. " + PARTIAL)
        state = matches[0]
        titles = {text for s in STATES for text in s.rows[:2]}
        require(not titles.intersection(self.rows[2:]), INVALID)
        sources, destinations = state.links()
        links = self.live_links
        require(len(links) == 2 and links[0] in sources and links[1] in destinations,
                "Legăturile afișate nu confirmă rolul și destinația.")
        return state

    def offset(self, state):
        form = state.rows
        indices = [i for i in range(len(form)) if form[i:i+len(self.rows)] == self.rows]
        require(len(indices) <= 1, INVALID)
        return indices[0] if indices else None


def read_page(data):
    require(b"<!" not in data and b"\x00" not in data, INVALID)
    try:
        tree = ET.fromstring(data.decode("utf-8"))
    except (ET.ParseError, UnicodeError, ValueError, LookupError):
        raise Refused(INVALID) from None
    require(tree.tag == "hierarchy" and tree.get("rotation") == "0" and len(tree) == 1, INVALID)
    nodes = list(tree[0].iter())
    require(all(n.tag == "node" and n.get("package") == "ro.voost.chain"
                and n.get("visible-to-user") != "false"
                and n.get("password") != "true" and n.get("class") != "android.widget.EditText"
                for n in nodes), INVALID)
    scrolls = [n for n in nodes if n.get("class") == "android.widget.ScrollView"]
    require(len(scrolls) == 1, INVALID)
    scroll = scrolls[0]
    frame, area = bounds(tree[0]), bounds(scroll)
    width = area.right - area.left
    height = area.bottom - area.top
    require(scroll.get("enabled") == "true" and frame.left == area.left == 0 and frame.right == area.right
            and 0 <= frame.top < area.top < area.bottom < frame.bottom
            and frame.bottom - frame.top > width and height > width // 2, INVALID)
    body = set(scroll.iter())
    outside, inside = [], []
    for n in nodes:
        kind = n.get("class")
        text = " ".join(n.get("text", "").split())
        if kind == "android.widget.Button":
            require(text and n.get("clickable") == "true" and n.get("enabled") in ("true", "false")
                    and n.get("selected") in ("true", "false"), INVALID)
        else:
            require(n.get("clickable") != "true", INVALID)
            if not text:
                continue
            require(kind == "android.widget.TextView", INVALID)
        r = bounds(n)
        require(area.left <= r.left < r.right <= area.right, INVALID)
        if n in body:
            require(r.top < area.bottom and r.bottom > area.top, INVALID)
            inside.append((n, text, r))
        else:
            outside.append((n, text, r))
    require(len(outside) == 2, INVALID)
    (badge, name, top), (button, action, bottom) = outside
    require(name == BADGE and badge.get("class") == "android.widget.TextView"
            and frame.top <= top.top < top.bottom <= area.top
            and area.bottom <= bottom.top < bottom.bottom <= frame.bottom
            and action in (START, STOP) and button.get("class") == "android.widget.Button"
            and button.get("enabled") == "true", INVALID)
    return read_rows(inside, area, scroll.get("scrollable") == "true", action == STOP)


def read_rows(inside, area, scrollable, running):
    # Le grupăm geometric, fără a depinde de nodurile de layout omise de Android.
    lines = []
    for node, text, box in inside:
        if not lines or box.top != lines[-1][0][2].top:
            require(not lines or box.top >= max(entry[2].bottom for entry in lines[-1]), INVALID)
            lines.append([])
        else:
            require(box.left >= lines[-1][-1][2].right, INVALID)
        lines[-1].append((node, text, box))
    rows, boxes = [], []
    footer = False
    for index, line in enumerate(lines):
        names = tuple(text for _, text, _ in line)
        if line[0][0].get("class") == "android.widget.TextView":
            require(len(line) == 1, INVALID)
            if not running and names[0] in (
                "Pentru scanarea BLE activează Locația. Aplicația nu citește poziția GPS.",
                "Un singur capăt. Celelalte tablete aleg singure traseul.",
                "Păstrează un singur releu la fiecare poziție. Fără asociere Bluetooth.",
            ):
                require(not footer, INVALID)
                footer = True
                continue
            value = names[0]
        elif names == (LOG,):
            require(index == len(lines) - 1, INVALID)
            continue
        else:
            require(names in (TOPOLOGY, ROLE, DESTINATION, NUMBER, MODE)
                    and all(n.get("class") == "android.widget.Button" for n, _, _ in line), INVALID)
            picked = [text for n, text, _ in line if n.get("selected") == "true"]
            disabled = tuple(text for n, text, _ in line if n.get("enabled") != "true")
            require(len(picked) == 1 and picked[0] not in disabled, INVALID)
            value = Group(names, picked[0], disabled)
        require(not footer, INVALID)
        rows.append(value)
        boxes.append(tuple(r for _, _, r in line))
    require(rows, PARTIAL)
    margin = min(r.left for _, _, r in inside) - area.left
    return Page(running, area, scrollable, margin, tuple(rows), tuple(boxes))
