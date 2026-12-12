"""Texturi plate pentru filmul Voost Rescue Mesh. Coordonate în pixeli, de sus."""

import argparse
from functools import lru_cache
from math import cos, radians, sin
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFont

PHONE = (600, 1200)
DESK = (1440, 900)
SEND = (300, 800)
TAKE_A = (380, 720)
TAKE_B = (1060, 720)
S = 3  # desen la rezoluție triplă, inclusiv pentru diagonale și contururi

INK = "#0d1026"
IVORY = "#fff8e9"
CORAL = "#ff664e"
GOLD = "#ffc064"
AQUA = "#51eddb"
MINT = "#9df7b3"
LAVENDER = "#b9baff"
MUTED = "#bdc4e1"
RULE = "#303655"
FONT_DIR = Path("/usr/share/fonts/truetype/liberation")


def tint(base, color, fraction):
    a, b = ImageColor.getrgb(base), ImageColor.getrgb(color)
    return tuple(round(x + (y - x) * fraction) for x, y in zip(a, b))


def polar(x, y, radius, angle):
    return x + radius * cos(radians(angle)), y + radius * sin(radians(angle))


def scaled(*values):
    return tuple(round(n * S) for n in values)


@lru_cache(maxsize=48)
def font(size, bold):
    weight = "Bold" if bold else "Regular"
    return ImageFont.truetype(str(FONT_DIR / f"LiberationSans-{weight}.ttf"), size * S)


class Art:
    def __init__(self, size, transparent=False):
        self.size = size
        mode, color = ("RGBA", (0, 0, 0, 0)) if transparent else ("RGB", INK)
        self.image = Image.new(mode, scaled(*size), color)
        self.draw = ImageDraw.Draw(self.image)

    def finish(self):
        return self.image.resize(self.size, Image.Resampling.LANCZOS)

    def glow(self, x, y, rx, ry, color, amount):
        # Lumina scade până la indigo în afara undelor.
        mask = Image.radial_gradient("L").point(
            lambda v: round(255 * amount * max(0, 1 - v / 174) ** 2)
        )
        mask = mask.resize(scaled(rx * 2, ry * 2), Image.Resampling.BILINEAR)
        self.image.paste(color, scaled(x - rx, y - ry, x + rx, y + ry), mask)

    def label(self, x, baseline, words, size, color=IVORY, *, align="m", bold=True):
        self.draw.text(scaled(x, baseline), words, font=font(size, bold),
                       fill=color, anchor=align + "s")

    def box(self, x1, y1, x2, y2, radius, fill, edge=None, width=1):
        self.draw.rounded_rectangle(scaled(x1, y1, x2, y2), round(radius * S),
                                    fill, edge, round(width * S))

    def dot(self, x, y, radius, color, edge=None, width=1):
        self.draw.ellipse(scaled(x - radius, y - radius, x + radius, y + radius),
                          color, edge, round(width * S))

    def line(self, points, color, width):
        self.draw.line([scaled(*pt) for pt in points], color, round(width * S), joint="curve")
        for x, y in (points[0], points[-1]):
            self.dot(x, y, width / 2, color)

    def arc(self, x, y, radius, start, end, color, width):
        r = radius + width / 2
        self.draw.arc(scaled(x - r, y - r, x + r, y + r), start, end, color, round(width * S))
        for angle in (start, end):
            self.dot(*polar(x, y, radius, angle), width / 2, color)


def mark(a, x, y, size):
    """Două unde opuse. Fiecare transmite spre un nod de pe orbita exterioară."""
    k = size / 512
    a.dot(x, y, 44 * k, IVORY)
    for turn, color in ((0, CORAL), (180, AQUA)):
        a.arc(x, y, 197 * k, 168 + turn, 274 + turn, color, 46 * k)
        a.arc(x, y, 113 * k, 153 + turn, 289 + turn, color, 46 * k)
        a.dot(*polar(x, y, 197 * k, 306 + turn), 36 * k, color)


def heading(a):
    phone = a.size == PHONE
    margin, base = (40, 72) if phone else (64, 81)
    right = a.size[0] - margin
    mark(a, margin + 27, base, 62 if phone else 76)
    a.label(margin + (68 if phone else 82), base + (10 if phone else 13),
            "Voost Rescue Mesh", 28 if phone else 37, align="l")
    w, h = (162, 25) if phone else (206, 31)
    a.box(right - w, base - h, right, base + h, h, "#202244", "#52587c", 2)
    a.label(right - w / 2, base + (7 if phone else 9),
            "EXERCIȚIU", 23 if phone else 29, "#d5d7ff")
    a.line([(margin, base + 64), (right, base + 64)], RULE, 2)


def case_label(a, left, y, case):
    phone = a.size == PHONE
    half = 47 if phone else 56
    x = left + half
    a.box(left, y - half, x + half, y + half, 25, IVORY if case == "A" else LAVENDER)
    a.label(x, y + (22 if phone else 27), case, 66 if phone else 80, INK)
    text_x = x + half + (25 if phone else 31)
    a.label(text_x, y - 16, "ALERTA TA" if phone else "ALERTĂ",
            24 if phone else 27, MUTED, align="l")
    a.label(text_x, y + (37 if phone else 43), "Arcul de Safir",
            46 if phone else 54, align="l")


def arrow(a, x, y):
    a.line([(x - 23, y), (x + 21, y)], INK, 7)
    a.line([(x + 3, y - 20), (x + 23, y), (x + 3, y + 20)], INK, 7)


def button(a, center, text, color):
    x, y = center
    a.box(x - 256, y - 70, x + 256, y + 70, 38, color)
    a.label(x - 44, y + 19, text, 55, INK)
    arrow(a, x + 190, y)


def check(a, x, y, r, color):
    a.line([(x - r, y), (x - 0.27 * r, y + 0.7 * r), (x + r, y - 0.7 * r)],
           color, r * 0.34)


def inbox(a, x, y, unit, color):
    a.line([(x, y - 1.04 * unit), (x, y + 0.14 * unit)], color, 0.21 * unit)
    a.line([(x - 0.5 * unit, y - 0.27 * unit), (x, y + 0.23 * unit),
            (x + 0.5 * unit, y - 0.27 * unit)], color, 0.21 * unit)
    a.line([(x - unit, y + 0.27 * unit), (x - unit, y + 0.83 * unit),
            (x + unit, y + 0.83 * unit), (x + unit, y + 0.27 * unit)], color, 0.21 * unit)


def operator(a, x, y, unit, color):
    a.dot(x - 0.25 * unit, y - 0.53 * unit, 0.52 * unit, None, color, 0.19 * unit)
    a.arc(x - 0.25 * unit, y + 0.93 * unit, 0.77 * unit, 180, 277, color, 0.19 * unit)
    check(a, x + 0.71 * unit, y + 0.49 * unit, 0.54 * unit, color)


def echoes(a, y, color):
    x = 300
    a.glow(x, y, 416, 254, color, 0.31)
    for index, r in enumerate((145, 172, 199)):
        edge = tint(INK, color, (0.50, 0.28, 0.13)[index])
        for angle in (0, 180):
            a.arc(x, y, r, 163 + angle, 286 + angle, edge, 3)
            a.dot(*polar(x, y, r, 300 + angle), 8 - index, edge)


def progress(a, state):
    reached = state in ("received", "taken")
    claimed = state == "taken"
    y = 997
    a.line([(192, y), (408, y)], MINT if claimed else "#49516e", 4)
    for x, name, on, color in ((155, "Primire", reached, AQUA),
                               (445, "Preluare", claimed, MINT)):
        if on:
            a.dot(x, y, 26, color)
            check(a, x, y, 13, INK)
        else:
            a.dot(x, y, 24, None, "#8d97b9", 5)
        a.label(x, 1081, name, 39)
        a.label(x, 1128, "Confirmată" if on else "Neconfirmată", 34,
                color if on else MUTED, bold=on)


def participant(case):
    a = Art(PHONE)
    heading(a)
    case_label(a, 44, 226, case)
    return a


def status(case, state):
    a = participant(case)
    color, title, subtitle = {
        "wait": (GOLD, "În așteptare", "Niciun releu disponibil"),
        "received": (AQUA, "Primită", "la dispecerat"),
        "taken": (MINT, "Preluată", "de operator"),
    }[state]
    x, y = 300, 513
    echoes(a, y, color)
    a.dot(x, y, 117, color)
    if state == "wait":
        a.dot(x, y, 64, None, INK, 12)
        a.line([(x, y - 34), (x, y), (x + 27, y + 16)], INK, 12)
    elif state == "received":
        inbox(a, x, y + 5, 65, INK)
    else:
        operator(a, x - 5, y + 3, 63, INK)
    pending = state == "wait"
    a.label(x, 810, title, 82 if pending else 97, color)
    a.label(x, 885, subtitle, 42 if pending else 52, bold=False)
    progress(a, state)
    return a.finish()


def sapphire_arch(a):
    # Reper fictiv, cu trei bolți pe aceeași linie de orizont.
    a.glow(300, 482, 382, 233, "#716aff", 0.62)
    for x, y, r in ((94, 420, 3), (153, 345, 4), (392, 327, 3),
                    (461, 418, 3), (502, 382, 4), (122, 458, 3)):
        a.dot(x, y, r, LAVENDER)
    for side in (-1, 1):
        for i, h in enumerate((31, 51, 20, 33, 14, 23, 8, 15, 5)):
            x = 300 + side * (147 + i * 19)
            a.line([(x, 537 - h), (x, 547)], "#5a62bf", 6)
    for radius, color in ((121, "#7377ee"), (94, LAVENDER), (67, "#989bff")):
        a.arc(300, 469, radius, 180, 360, color, 12)
        for x in (300 - radius, 300 + radius):
            a.line([(x, 469), (x, 548)], color, 12)
    a.line([(70, 548), (530, 548)], "#8186ef", 5)
    a.glow(300, 546, 183, 59, "#a9aeff", 0.71)
    a.line([(220, 548), (380, 548)], IVORY, 5)
    a.dot(300, 476, 16, IVORY)
    for y, half in ((565, 53), (582, 30)):
        a.line([(300 - half, y), (300 + half, y)], LAVENDER, 4)


def no_signal(a):
    for i in range(4):
        x = 58 + i * 13
        a.box(x, 664 - (i + 1) * 11, x + 7, 664, 3, CORAL)
    slash = [(54, 613), (109, 669)]
    a.line(slash, INK, 15)
    a.line(slash, CORAL, 6)


def start():
    a = participant("A")
    sapphire_arch(a)
    no_signal(a)
    a.label(131, 659, "Fără semnal mobil", 48, align="l")
    a.glow(*SEND, 456, 207, CORAL, 0.24)
    button(a, SEND, "Trimite alerta", CORAL)
    a.label(300, 992, "Prin releu Bluetooth", 42, LAVENDER)
    a.label(300, 1052, "Un telefon din apropiere", 37, MUTED, bold=False)
    a.label(300, 1099, "poate transmite alerta.", 37, MUTED, bold=False)
    return a.finish()


def relay():
    a = Art(PHONE)
    heading(a)
    a.glow(205, 369, 335, 330, CORAL, 0.20)
    a.glow(395, 541, 335, 330, AQUA, 0.20)
    for turn, color in ((0, CORAL), (180, AQUA)):
        for i, radius in enumerate((184, 231, 278)):
            edge = tint(INK, color, (0.50, 0.32, 0.16)[i])
            a.arc(300, 455, radius, 168 + turn, 274 + turn, edge, 3)
            a.dot(*polar(300, 455, radius, 285 + turn), 8 - i, edge)
    mark(a, 300, 455, 315)
    a.label(300, 813, "Releu activ", 87)
    a.label(300, 902, "Transmite prin Bluetooth", 44, LAVENDER)
    a.line([(114, 986), (486, 986)], RULE, 2)
    a.label(300, 1084, "Fără asociere", 46, MUTED, bold=False)
    return a.finish()


def alert_panel(a, center, case, claimed):
    x, y = center
    edge = MINT if claimed else "#414967"
    a.box(x - 316, 323, x + 316, 834, 47, "#102e32" if claimed else "#181e3b", edge, 3)
    case_label(a, x - 254, 438, case)
    inbox(a, x - 221, 582, 25, AQUA)
    a.label(x - 154, 599, "Primită", 52, AQUA, align="l")
    if claimed:
        a.line([(x - 253, 644), (x + 253, 644)], "#2b5b54", 2)
        operator(a, x - 216, y, 34, MINT)
        a.label(x - 154, y + 23, "Preluată", 66, MINT, align="l")
    else:
        button(a, center, f"Preia {case}", IVORY)


def desk(claimed):
    a = Art(DESK)
    heading(a)
    a.label(64, 259, "Dispecerat", 84, align="l")
    a.dot(833, 230, 10, AQUA)
    a.label(859, 244, "2 primite", 41, AQUA, align="l")
    a.dot(1097, 230, 10, MINT if claimed else None, MINT if claimed else MUTED, 3)
    a.label(1123, 244, "1 preluată" if claimed else "0 preluate",
            41, MINT if claimed else MUTED, align="l")
    alert_panel(a, TAKE_A, "A", claimed)
    alert_panel(a, TAKE_B, "B", False)
    return a.finish()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("director", type=Path)
    output = parser.parse_args().director
    output.mkdir(parents=True, exist_ok=True)
    start().save(output / "start.png")
    relay().save(output / "relay.png")
    for state in ("wait", "received", "taken"):
        status("A", state).save(output / f"{state}.png")
    status("B", "received").save(output / "second.png")
    desk(False).save(output / "desk.png")
    desk(True).save(output / "assigned.png")
    symbol = Art((512, 512), transparent=True)
    mark(symbol, 256, 256, 512)
    symbol.finish().save(output / "mark.png")


if __name__ == "__main__":
    main()
