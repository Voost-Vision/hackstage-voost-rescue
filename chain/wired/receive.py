#!/usr/bin/env python3
"""Validare locală a două capturi din fluxul autorizat. Niciun acces shell pe sursă."""
import hashlib
import io
import re
import sys
import tempfile
from pathlib import Path

CHAIN = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CHAIN / "collect"))
import collect
from trace_v1 import MAX_EXPORT, Problem, diagnostic, report, snapshot

ROOT = CHAIN.parent / "build" / "chain" / "wired"
HEADER = re.compile(rb"VLOG1 ([23]) ([1-9][0-9]{0,7}) ([0-9a-f]{64})\n")


def validate(raw, node):
    clean = snapshot(raw)
    if clean.nodes != {node}:
        raise Problem("Rolul din jurnal nu corespunde poziției cerute.")
    return clean.data


def receive(stream):
    logs = {}
    for node in (2, 3):
        m = HEADER.fullmatch(stream.readline(96))
        if not m or int(m[1]) != node or int(m[2]) > MAX_EXPORT:
            raise Problem(f"T{node} · antet absent sau invalid.")
        size = int(m[2])
        data = stream.read(size)
        if len(data) != size or hashlib.sha256(data).hexdigest().encode("ascii") != m[3]:
            raise Problem(f"T{node} · transfer incomplet sau alterat.")
        logs[node] = validate(data, node)
    if stream.read(1):
        raise Problem("Date suplimentare după a doua captură.")
    return logs


def save(stream, t1, root, simulation):
    logs = receive(stream)
    if t1 is not None:
        with t1.open("rb") as source:
            logs[1] = validate(source.read(MAX_EXPORT + 1), 1)
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="serie-", dir=str(root)))
    sources = []
    for node in sorted(logs):
        dest = folder / f"t{node}.jsonl"
        collect.publish(dest, logs[node])
        sources.append(collect.Source(dest, 0))
    log = diagnostic.read_logs(sources)
    if 1 not in logs:
        log.warnings.append("Lipsește jurnalul de pe prima tabletă. Sunt disponibile T2 și T3.")
    collect.publish(folder / "raport.html", report.render(log, simulation=simulation).encode("utf-8"))
    print(f"{folder.name}/raport.html · {len(logs)} tablete · {len(log.warnings)} avertismente")
    return folder


def main(args=None):
    parser = collect.Parser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--t1", type=Path, help="captura USB separată de pe T1")
    parser.add_argument("--simulare", action="store_true", help="marchează raportul drept simulare")
    opts = parser.parse_args(args)
    try:
        if sys.stdin.isatty():
            raise Problem("Lipsește fluxul binar autorizat de la laptop.")
        save(sys.stdin.buffer, opts.t1, ROOT, opts.simulare)
        return 0
    except Problem as error:
        print(error, file=sys.stderr)
    except (OSError, ValueError, io.UnsupportedOperation):
        print("Citire sau scriere incompletă. Verifică sursele și spațiul local.", file=sys.stderr)
    except KeyboardInterrupt:
        print("Citire întreruptă.", file=sys.stderr)
        return 130
    return 1


if __name__ == "__main__":
    sys.exit(main())
