#!/usr/bin/env python3
"""Cere simultan jurnalele tabletelor prin Motorola pe USB și scrie un raport offline."""

import hashlib
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from itertools import count
from pathlib import Path

sys.dont_write_bytecode = True
CHAIN = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(CHAIN / "collect"))
import collect
import usb
from trace_v1 import MAX_EXPORT, Problem, diagnostic, report, snapshot

DEFAULT = CHAIN.parent / "build" / "chain" / "wireless"
URI = "content://ro.voost.hub.logs/events"
MODEL = b"model:motorola_edge_50_ultra"
POSITIONS = ("1", "2", "3")
MAX_REPLY = MAX_EXPORT + len(f"VLOG1 3 {MAX_EXPORT} ") + 64 + 1


def motorola(listing):
    lines = listing.splitlines()
    if not lines or lines[0].strip() != b"List of devices attached" or not listing.endswith(b"\n"):
        raise Problem("Lista ADB este incompletă. Repetă citirea.")
    devices = [line.split() for line in lines[1:] if line.strip()]
    matches = []
    for fields in devices:
        if len(fields) < 3 or fields[1] != b"device":
            continue
        models = [f for f in fields[2:] if f.startswith(b"model:")]
        ports = [f for f in fields[2:] if f.startswith(b"usb:")]
        if models == [MODEL] and len(ports) == 1 and len(ports[0]) > 4:
            matches.append(fields[0])
    if len(matches) != 1:
        raise Problem("Conectează prin USB un singur Motorola Edge 50 Ultra autorizat.")
    serial = matches[0]
    if (not re.fullmatch(rb"[A-Za-z0-9][A-Za-z0-9._-]{0,127}", serial)
            or serial.startswith(b"emulator-") or serial.endswith(b"._tcp")
            or sum(fields[0] == serial for fields in devices) != 1):
        raise Problem("Identificator USB invalid sau ambiguu. Verifică dispozitivele conectate.")
    return serial.decode("ascii")


def unpack(reply, node):
    header, _, raw = reply.partition(b"\n")
    if not 0 < len(raw) <= MAX_EXPORT:
        raise Problem("Export gol, incomplet sau prea mare.")
    # Reconstruim antetul canonic din octeții primiți, înainte de normalizarea JSONL.
    expected = f"VLOG1 {node} {len(raw)} {hashlib.sha256(raw).hexdigest()}"
    if header != expected.encode("ascii"):
        raise Problem("Antet VLOG1, poziție, lungime sau SHA-256 incorect.")
    clean = snapshot(raw).data
    # O tabletă poate avea sesiuni mai vechi în altă poziție. Ordinea este cea din fișier.
    last = clean[clean.rfind(b"\n", 0, -1) + 1:]
    if json.loads(last)["node"] != node:
        raise Problem("Ultimul rând din jurnal indică altă poziție.")
    return clean


def capture(serial, node):
    args = ["-s", serial, "exec-out", "content", "read", "--uri", f"{URI}/{node}"]
    return unpack(usb.adb(args, MAX_REPLY), node)


def new_series(root):
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    for number in count(1):
        folder = root / f"s{number}"
        try:
            folder.mkdir(mode=0o700)
            return folder
        except FileExistsError:
            continue


def collect_logs(root, positions):
    serial = motorola(usb.adb(["devices", "-l"], 128 * 1024))
    folder = None
    saved = {}
    with ThreadPoolExecutor(max_workers=len(positions)) as pool:
        jobs = {pool.submit(capture, serial, n): n for n in positions}
        for job in as_completed(jobs):
            node = jobs[job]
            try:
                data = job.result()
            except Problem as exc:
                print(f"T{node} · eșec · {exc}", file=sys.stderr)
                continue
            except Exception:
                # Izolăm și erorile neașteptate ale unei citiri. Pot conține date ADB.
                print(f"T{node} · eșec la citirea capturii.", file=sys.stderr)
                continue
            try:
                if folder is None:
                    folder = new_series(root)
                path = folder / f"t{node}.jsonl"
                collect.publish(path, data)
            except OSError:
                print(f"T{node} · eșec la scrierea locală.", file=sys.stderr)
            else:
                saved[node] = path
                print(f"T{node} · salvat în {folder.name}/{path.name}")

    if not saved:
        raise Problem("Nicio captură salvată. Nu s-a generat raportul.")
    return folder, saved


def run(root, positions, simulation):
    folder, saved = collect_logs(root, positions)
    missing = sorted(set(positions) - saved.keys())
    sources = [collect.Source(saved[n], 0) for n in sorted(saved)]
    log = diagnostic.read_logs(sources)
    if missing:
        warning = "Serie parțială. Lipsesc capturile noi pentru " + ", ".join(f"T{n}" for n in missing)
        print(warning, file=sys.stderr)
        log.warnings.append(warning)
    if not log.sessions:
        raise Problem("Nicio sesiune lizibilă pentru raport. Capturile salvate rămân pe disc.")
    page = report.render(log, simulation=simulation)
    collect.publish(folder / "raport.html", page.encode("utf-8"))
    location = folder.relative_to(CHAIN.parent) if root == DEFAULT else folder.name
    print(f"{location}/raport.html · capturi {len(saved)}/{len(positions)} · "
          f"avertismente {len(log.warnings)}")
    return 1 if missing else 0


def main(argv=None):
    parser = collect.Parser(description=__doc__, allow_abbrev=False)
    parser.add_argument("positions", nargs="*", metavar="N",
                        help="poziții distincte din 1, 2, 3 (implicit toate trei)")
    parser.add_argument("--dir", type=Path, default=DEFAULT,
                        help="director local (implicit build/chain/wireless)")
    parser.add_argument("--simulare", action="store_true",
                        help="marchează raportul ca simulare, tot prin ADB")
    args = parser.parse_args(argv)
    selected = args.positions or POSITIONS
    if len(set(selected)) != len(selected) or not set(selected).issubset(POSITIONS):
        parser.error("")
    try:
        return run(args.dir, list(map(int, selected)), args.simulare)
    except Problem as exc:
        print(exc, file=sys.stderr)
    except OSError:
        print("Eroare de fișier. Verifică accesul și spațiul local.", file=sys.stderr)
    except KeyboardInterrupt:
        print("Citire întreruptă.", file=sys.stderr)
        return 130
    return 1


if __name__ == "__main__":
    sys.exit(main())
