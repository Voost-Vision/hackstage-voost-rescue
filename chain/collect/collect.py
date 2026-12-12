#!/usr/bin/env python3
"""Voost · Capturi USB succesive și diagnostic HTML local pentru Sunmi V2."""

import argparse
import io
import os
import re
import sys
import tempfile
import time
from pathlib import Path

sys.dont_write_bytecode = True
import usb
from trace_v1 import MAX_EXPORT, Problem, diagnostic, report, snapshot

DEFAULT = Path(__file__).resolve().parents[2] / "build" / "chain" / "collect"
NUMBER = r"[1-9][0-9]{0,5}"


def publish(dest, data):
    """Un fișier complet apare dintr-o dată. link refuză inclusiv o destinație concurentă."""
    with tempfile.NamedTemporaryFile(dir=dest.parent) as tmp:
        tmp.write(data)
        tmp.flush()
        os.fsync(tmp.fileno())
        os.link(tmp.name, dest)


def numbers_in(folder, prefix, extension):
    pattern = re.compile(rf"{prefix}({NUMBER})\.{extension}")
    return [int(m[1]) for path in folder.iterdir() if (m := pattern.fullmatch(path.name))]


def numbered(folder, prefix, extension, data):
    number = max(numbers_in(folder, prefix, extension), default=0) + 1
    while number <= 999999:
        path = folder / f"{prefix}{number}.{extension}"
        try:
            publish(path, data)
            return number
        except FileExistsError:
            number += 1
    raise Problem("Director plin. Alege alt director local.")


def new_series(folder, since):
    folder.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    try:
        folder.mkdir(mode=0o700)
    except FileExistsError:
        raise Problem("Seria există deja. Alege un număr nou pentru următoarea probă.") from None
    publish(folder / "start.ms", f"{since}\n".encode())


def marker(folder):
    path = folder / "start.ms"
    if folder.is_symlink() or path.is_symlink() or not path.is_file():
        raise Problem("Seria lipsește sau este incompletă. Folosește start cu un număr nou.")
    with path.open("rb") as stream:
        raw = stream.read(24)
    if not re.fullmatch(rb"(?:0|[1-9][0-9]{0,18})\n", raw):
        raise Problem("Marcaj local invalid. Verifică seria.")
    return int(raw)


def capture(folder):
    new = not (folder.exists() or folder.is_symlink())
    since = 0 if new else marker(folder)
    log = snapshot(usb.export())
    if new:
        new_series(folder, since)
    n = numbered(folder, "c", "jsonl", log.data)
    positions = ", ".join(f"T{x}" for x in sorted(log.nodes))
    count = log.data.count(b"\n")
    print(f"{folder.name}/c{n}.jsonl · rânduri {count} · poziții în istoric {positions}")
    if not since:
        print("Serie fără marcaj de început. Raportul va include tot istoricul capturat.")
    elif log.newest < since:
        print("Toate evenimentele preced marcajul. Verifică ceasul sau folosește report --full.")


def select(root, choices):
    selected = {}
    missing = []
    for series, index in dict.fromkeys(choices):
        folder = root / f"s{series}"
        since = marker(folder)
        if index:
            numbers = [int(index)]
        else:
            numbers = numbers_in(folder, "c", "jsonl")
            if numbers and len(numbers) != max(numbers):
                missing.append(f"Seria {series} · lipsesc capturi din numerotarea locală.")
        if not numbers:
            raise Problem(f"Seria {series} nu are capturi. Folosește read după conectarea prin USB.")
        for n in numbers:
            path = folder / f"c{n}.jsonl"
            if path.is_symlink() or not path.is_file():
                raise Problem(f"Captura {series}.{n} lipsește sau nu este un fișier local.")
            selected[int(series), n] = (path, since)
    return selected, missing


class Source:
    """Fișier virtual pentru diagnostic.read_logs. Numele provine doar din numerele locale."""

    def __init__(self, path, since):
        self.name = f"{path.parent.name}/{path.name}"
        self.path = path
        self.since = since
        self.skipped = 0

    def open(self, mode):
        try:
            with self.path.open(mode) as stream:
                raw = stream.read(MAX_EXPORT + 1)
            capture = snapshot(raw, self.since)
        except OSError:
            raise Problem(f"Citire locală eșuată pentru {self.name}.") from None
        except Problem as exc:
            raise Problem(f"{self.name} · {exc}") from None
        self.skipped = capture.skipped
        return io.BytesIO(capture.data)


def aggregate(root, choices, full, simulation):
    selected, missing = select(root, choices)
    sources = [Source(path, 0 if full else since) for _, (path, since) in sorted(selected.items())]
    log = diagnostic.read_logs(sources)
    log.warnings.extend(missing)
    if len({s for s, _ in selected}) > 1:
        log.warnings.append("Serii reunite explicit. O referință reutilizată poate grupa probe distincte.")
    if full or any(not s.since for s in sources):
        log.warnings.append("Istoric complet pentru capturi fără marcaj sau selectate cu --full.")
    if any(s.since for s in sources):
        excluded = sum(s.skipped for s in sources)
        log.warnings.append(f"Filtru după începutul local · rânduri excluse {excluded}. "
                            "Verifică ceasurile tabletelor sau repetă cu --full.")
    if not log.sessions:
        raise Problem("Nicio sesiune rămasă. Verifică fișierele, ceasurile și opțiunea --full.")
    page = report.render(log, simulation=simulation)
    number = numbered(root, "raport", "html", page.encode("utf-8"))
    count = sum(map(len, log.sessions))
    print(f"raport{number}.html · capturi {len(sources)} · evenimente {count} · "
          f"copii ignorate {log.duplicates} · avertismente {len(log.warnings)}")
    for warning in log.warnings[:5]:
        print(warning)
    if len(log.warnings) > 5:
        print("Lista completă este în raport, la Surse.")


class Parser(argparse.ArgumentParser):
    def error(self, message):
        # Nu reflectăm argumente arbitrare în terminal.
        self.print_usage(sys.stderr)
        self.exit(2, "Argumente invalide. Folosește --help.\n")


def main(argv=None):
    parser = Parser(description=__doc__, allow_abbrev=False)
    parser.add_argument("action", choices=("start", "read", "report"),
                        help="marcaj local, citire de pe o V2 sau raport offline")
    parser.add_argument("ids", nargs="+", metavar="N",
                        help="seria numerică, la report și selecții precum 1.2 1.3 2")
    parser.add_argument("--dir", type=Path, default=DEFAULT, help="director local (implicit build/chain/collect)")
    parser.add_argument("--full", action="store_true", help="report cu tot istoricul capturat")
    parser.add_argument("--simulare", action="store_true", help="report cu date fictive")
    args = parser.parse_args(argv)
    choices = []
    for value in args.ids:
        match = re.fullmatch(rf"({NUMBER})(?:\.({NUMBER}))?", value)
        if not match:
            parser.error("")
        choices.append(match.groups())
    if args.action != "report" and (len(choices) != 1 or choices[0][1] or args.full or args.simulare):
        parser.error("")
    folder = args.dir / f"s{choices[0][0]}"
    try:
        if args.action == "start":
            new_series(folder, time.time_ns() // 1_000_000)
            print(f"Început local salvat în {folder.name}/start.ms. Verifică ceasurile tabletelor.")
        elif args.action == "read":
            capture(folder)
        else:
            aggregate(args.dir, choices, args.full, args.simulare)
    except Problem as exc:
        print(exc, file=sys.stderr)
        return 1
    except OSError:
        print("Eroare de fișier. Verifică directorul local, permisiunile și spațiul.", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("Operație întreruptă.", file=sys.stderr)
        return 130
    return 0


if __name__ == "__main__":
    sys.exit(main())
