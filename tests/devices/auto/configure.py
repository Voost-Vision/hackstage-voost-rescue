"""Verificare și selecții locale pe ecranul Lanț. Vezi README.md."""

import argparse
import sys
from dataclasses import replace

from screen import (DESTINATION, INVALID, LABEL, MODE, NUMBER, PARTIAL, ROLE, STATES,
                    TOPOLOGY, Group, State, read_page)
from sunmi_usb import Refused, connect, require

SCROLL_ERROR = "Derulare nesigură sau fără progres. Verifică manual pagina."
WRONG_CHANGE = "Selecția nu s-a confirmat. Verifică manual tableta."
MAX_SWIPES = 8


def scroll(device, page, down):
    left, top, right, bottom = page.area
    require(not page.running and page.scrollable and page.gutter >= (right - left) // 60,
            SCROLL_ERROR)
    # Marginea interioară liberă, inclusiv în dreptul butonului de jurnal.
    x = left + page.gutter // 2
    a = top + (bottom - top) * 3 // 10
    b = bottom - (bottom - top) * 3 // 10
    device.gesture(x, b if down else a, a if down else b)
    after = read_page(device.view())
    require(not after.running and after.area == page.area and after != page, SCROLL_ERROR)
    return after


def advance(device, page, positions, down):
    after = scroll(device, page, down)
    remaining = {}
    for state, start in positions.items():
        new = after.offset(state)
        if new is None:
            continue
        if down and start <= new < start + len(page.rows):
            remaining[state] = new
        if not down and new <= start < new + len(after.rows):
            remaining[state] = new
    require(remaining, SCROLL_ERROR)
    return after, remaining


def inspect(device, allow_scroll):
    page = read_page(device.view())
    if page.running:
        return page.active_state(), page

    positions = {s: i for s in STATES if (i := page.offset(s)) is not None}
    require(positions, INVALID)
    # Ajungem la titlu și citim până la ultimul grup. Paginile vecine
    # trebuie să se suprapună și să descrie aceeași configurație.
    for down in (False, True):
        for step in range(MAX_SWIPES + 1):
            if not down and all(i == 0 for i in positions.values()):
                break
            if down and all(i + len(page.rows) == len(s.rows) for s, i in positions.items()):
                break
            require(allow_scroll, "Releu oprit. " + PARTIAL)
            require(step < MAX_SWIPES, SCROLL_ERROR)
            page, positions = advance(device, page, positions, down)
    require(len(positions) == 1, INVALID)
    return next(iter(positions)), page


def choose(device, page, state, names, selection):
    groups = [(i, row) for i, row in enumerate(state.rows)
              if isinstance(row, Group) and row.names == names]
    require(len(groups) == 1 and not page.running, INVALID)
    index, group = groups[0]
    require(selection in names and selection != group.selected and not group.disabled, INVALID)
    for step in range(MAX_SWIPES + 1):
        offset = page.offset(state)
        require(offset is not None, INVALID)
        local = index - offset
        if 0 <= local < len(page.rows):
            box = page.boxes[local][names.index(selection)]
            width = page.area.right - page.area.left
            has_context = names != NUMBER or (local > 0 and page.rows[local - 1] == LABEL)
            if has_context and page.area.top < box.top and box.bottom < page.area.bottom:
                require(box.right - box.left >= width // 8 and box.bottom - box.top >= width // 18,
                        INVALID)
                device.gesture((box.left + box.right) // 2, (box.top + box.bottom) // 2)
                changed, visible = inspect(device, True)
                require(not visible.running, WRONG_CHANGE)
                return changed, visible
            down = has_context and box.top > page.area.top
        else:
            down = local >= len(page.rows)
        require(step < MAX_SWIPES, SCROLL_ERROR)
        page, _ = advance(device, page, {state: offset}, down)


def configure(device, desired, apply):
    state, page = inspect(device, apply)
    if desired and state != desired and apply:
        require(not page.running, "Releul rulează cu altă configurație. Oprește-l manual.")
        if state.total:
            before = state
            state, page = choose(device, page, state, TOPOLOGY, "Automat")
            require(not state.total and state.number == before.number, WRONG_CHANGE)
        if state.role != desired.role:
            before = state
            state, page = choose(device, page, state, ROLE, desired.role)
            require(state.role == desired.role and state.number == before.number, WRONG_CHANGE)
        if state.target != desired.target:
            before = state
            row = MODE if state.role == "Capăt" else DESTINATION
            state, page = choose(device, page, state, row, desired.target)
            require(state == replace(before, target=desired.target), WRONG_CHANGE)
        if state.number != desired.number:
            state, page = choose(device, page, state, NUMBER, str(desired.number))
    require(desired is None or state == desired, f"Configurație diferită. Văd {state.describe()}.")
    status = ("serviciu pornit · " + " / ".join(page.live_links)
              if page.running else "oprit · selecție pe ecran")
    return f"OK · {state.describe()} · {status}"


class Parser(argparse.ArgumentParser):
    def error(self, message):
        # Nu repetăm argumentele greșite, nici măcar în erorile de sintaxă.
        super().error("Folosește --role cu --label. Pentru modificări adaugă --apply.")


def main(argv=None):
    cli = Parser(description="Verifică o Sunmi V2 în Lanț 0.5. Implicit nu trimite gesturi.",
                 allow_abbrev=False)
    cli.add_argument("--role", choices=("capat", "releu"), action="append",
                     help="Capăt de măsurare sau Releu spre returul de probă")
    cli.add_argument("--label", choices=NUMBER, action="append", help="Eticheta jurnalului")
    cli.add_argument("--apply", action="count", default=0,
                     help="Selectează pe ecran cu releul oprit. Pornirea rămâne manuală.")
    args = cli.parse_args(argv)
    desired = None
    if args.role or args.label or args.apply:
        if len(args.role or []) != 1 or len(args.label or []) != 1 or args.apply > 1:
            cli.error("")
        role, target = ("Capăt", "Măsoară") if args.role == ["capat"] else ("Releu", "Retur de probă")
        desired = State(role, int(args.label[0]), target)
    try:
        with connect() as device:
            result = configure(device, desired, args.apply)
        print(result)
        return 0
    except Refused as problem:
        print(f"Oprit · {problem}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("Întrerupt. Verifică selecția rămasă pe ecran.", file=sys.stderr)
        return 130


if __name__ == "__main__":
    sys.exit(main())
