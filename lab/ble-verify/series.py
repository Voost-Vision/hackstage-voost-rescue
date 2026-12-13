#!/usr/bin/env python3
"""Verifică offline runde A/B succesive pe două relee Android fixe, R1 → R2."""
import re
from dataclasses import dataclass, field
from pathlib import Path

import verify
from verify import Ambiguous, Incomplete


@dataclass
class Exchange:
    """Cadrele unui singur schimb, în ordinea primirii pe un releu."""
    platform = "android"
    frames: dict = field(default_factory=dict)
    refs: list = field(default_factory=list)
    changes: set = field(default_factory=set)


def exchanges(path, node):
    try:
        rows = verify.last_session(path, False)
    except Ambiguous:
        raise Ambiguous(f"R{node} · este necesară o singură sesiune neambiguă.") from None
    first = rows[0]
    if (first["node"], first["size"], first["mode"], first.get("platform", "android")) != (
            node, 2, "fixed", "android"):
        raise Ambiguous(f"R{node} · așteptam un releu Android fixed:{node}:2.")

    route = "path_12" if node == 1 else "path_2"
    steps = ("receive", "return", "notify")
    if node == 1:
        steps += ("send", "write", "reply")
    announced = False
    waiting = False
    seen = set()
    group = Exchange()
    counts = dict.fromkeys(steps, 0)
    for side, event, code, ref, slot, port in verify.session_events(rows):
        if not ref:
            if slot != -1 or port != -1 or event in verify.STEPS:
                raise Incomplete(f"R{node} · eveniment de cadru fără referință.")
            if event == "route":
                if side != "app" or code != route:
                    raise Incomplete(f"R{node} · traseu incompatibil cu ordinea fixă.")
                announced = True
            elif event in ("signal", "priority") or (event == "status" and code == "ready"):
                if side == "in" and event == "status":
                    if waiting:
                        group.changes.add("intrare din nou disponibilă")
                    waiting = False
                continue
            elif event in ("disconnect", "release", "status", "connect", "scan", "found",
                           "discover", "phy", "subscribe", "register", "error"):
                if side == "out":
                    announced = False
                elif side == "in":
                    if event == "connect" and code == "ok":
                        waiting = False
                    elif event in ("disconnect", "status", "release"):
                        waiting = True
                else:
                    raise Ambiguous(f"R{node} · legătură neidentificată.")
            else:
                raise Ambiguous(f"R{node} · eveniment necunoscut în sesiune.")
            if group.refs:
                raise Incomplete(f"R{node} · schimb întrerupt înainte de încheierea rundei.")
            if seen:
                if event == "connect" and code == "ok":
                    group.changes.add("reconectare la intrare" if side == "in" else "reconectare la ieșire")
                elif event == "route":
                    group.changes.add("traseu reanunțat")
                elif event in ("disconnect", "release"):
                    group.changes.add("legătură întreruptă")
            continue

        if not announced or waiting:
            raise Incomplete(f"R{node} · cadru fără traseu activ sau fără refacerea legăturii.")
        if event not in counts or slot not in (0, 1) or not re.fullmatch(r"[a-f0-9]{16}", ref):
            raise Incomplete(f"R{node} · eveniment suplimentar sau cadru imposibil de urmărit.")

        # Fiecare coadă păstrează ordinea. Apelurile write și reply sunt independente.
        pos = counts[event]
        if event == "receive":
            if ref in seen or pos >= 5:
                raise Incomplete(f"R{node} · referință reutilizată sau runde suprapuse.")
            # Răspunsurile cer returul SOS-ului respectiv. Ultimul cere ambele primiri.
            if pos >= 2 and counts["return"] < (1, 2, 4)[pos - 2]:
                raise Incomplete(f"R{node} · răspuns înainte de returul necesar.")
            seen.add(ref)
            group.refs.append(ref)
            group.frames[ref] = []
        if pos >= len(group.refs) or ref != group.refs[pos]:
            raise Incomplete(f"R{node} · pas lipsă, repetat sau în altă ordine.")
        group.frames[ref].append((side, event, code, port, slot))
        counts[event] += 1
        if all(n == 5 for n in counts.values()):
            yield group
            group = Exchange()
            counts = dict.fromkeys(steps, 0)
    if group.refs:
        raise Incomplete(f"R{node} · rundă neîncheiată la oprirea sesiunii.")


def report_exchange(first, second, pick):
    if first.refs != second.refs:
        raise Incomplete("Referințe diferite sau în altă ordine pe R1 și R2.")
    relays = {1: first, 2: second}
    for node, group in relays.items():
        if group.changes:
            print(f"  R{node} · între schimburi · " + ", ".join(sorted(group.changes)))
    expected = [("SOS A", 0, 0), ("SOS B", 1, 1), ("Răspuns A", 0, 2),
                ("Răspuns B", 1, 2), (f"Al doilea răspuns {pick}", "AB".index(pick), 2)]
    for ref, (name, slot, port) in zip(first.refs, expected):
        verify.check_frame(relays, (ref, "12", slot, port), name, False)
        print(f"  {name} · dus și retur verificate pe R1 și R2")
    print("Rundă completă · 5/5 cadre · R1 → R2 și retur.")


def report_series(r1, r2, pairs):
    logs = [list(exchanges(path, node)) for node, path in enumerate((r1, r2), 1)]
    rounds = set()
    complete = failed = 0
    for index, (pick, path) in enumerate(pairs, 1):
        row = verify.read_result(Path(path))
        number = int(row["round"])
        if number in rounds:
            raise Ambiguous("Număr de rundă repetat în rezultatele terminalului.")
        rounds.add(number)
        if row.get("warm") not in ("true", "false", "True", "False") or "discovery" in row:
            raise Ambiguous("Așteptam o rundă normală cu modul rece sau cald precizat.")
        mode = "la cald" if row["warm"].lower() == "true" else "la rece"
        print(f"Runda {index} · {mode} · preluare așteptată pe {pick}")
        try:
            verify.report_terminal_row(row, pick)
        except verify.NotSent:
            print("Eșec înainte de stabilirea legăturii · fără trimitere · 0 cadre alocate.")
            failed += 1
            continue
        if any(complete >= len(log) for log in logs):
            raise Incomplete("Lipsește schimbul complet pe unul sau pe ambele relee.")
        report_exchange(logs[0][complete], logs[1][complete], pick)
        complete += 1
    if any(len(log) != complete for log in logs):
        raise Incomplete("Trafic suplimentar pe relee, fără rezultat corespunzător.")
    print(f"Runde complete · {complete} din {len(rounds)} · eșecuri fără trimitere · {failed}")
    if failed:
        raise Incomplete("Seria include încercări eșuate.")
    print("Serie completă · confirmare selectivă și traseu verificate în fiecare rundă.")


def main(argv=None):
    parser = verify.Parser(prog="series.py", description=__doc__, allow_abbrev=False,
                           usage="%(prog)s r1.jsonl r2.jsonl A|B rezultat.txt [A|B rezultat.txt ...]")
    parser.add_argument("r1", type=Path, help="o sesiune fixed:1:2")
    parser.add_argument("r2", type=Path, help="o sesiune fixed:2:2")
    parser.add_argument("rounds", nargs="+", help="perechi alegere și fișier individual, în ordine")
    args = parser.parse_args(argv)
    picks = args.rounds[::2]
    if len(args.rounds) % 2 or any(pick not in ("A", "B") for pick in picks):
        parser.error("rounds")
    print("Exercițiu BLE · A, B și dispeceratul pe același terminal · R1 → R2")
    print("Operatorul răspunde de asocierea și ordinea fișierelor. Terminalul și releele nu au ID comun.")
    print("Starea ecranelor se verifică separat la aparate.")
    try:
        report_series(args.r1, args.r2, zip(picks, args.rounds[1::2]))
    except Incomplete as exc:
        print(f"Serie incompletă · {exc}")
        return 1
    except Ambiguous as exc:
        print(f"Serie ambiguă · {exc}")
        return 2
    except (OSError, ValueError, KeyError, TypeError, RecursionError):
        print("Export absent, incomplet sau invalid.")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
