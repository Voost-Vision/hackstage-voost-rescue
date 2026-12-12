"""Extrage faptele numerice din paginile 8–11 şi 26–27, păstrând precizia tipărită."""

import argparse
import csv
import hashlib
import io
import re
import subprocess
from pathlib import Path

from .constants import KEYS, ROOT, SHA


def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise ValueError("Fișier diferit de memoriul verificat. Verifică întâi revizia publică.")
    pages = subprocess.check_output(
        ["pdftotext", "-layout", "-enc", "UTF-8", str(path), "-"], encoding="utf-8"
    ).split("\f")
    coords = {}
    repeated = []
    for page in [26, 27]:
        for nr, e, n in re.findall(r"\b(\d+)\s+(79\d{4}\.\d{4})\s+(28\d{4}\.\d{4})\b", pages[page - 1]):
            i = int(nr)
            if i in coords:
                if coords[i][1:3] != [e, n]:
                    raise ValueError(i)
                repeated.append(i)
                coords[i][-1] = "26+27"
            else:
                coords[i] = [i, e, n, page]
    if repeated != [62, 63] or set(coords) != set(range(1, 125)):
        raise ValueError("Inventar incomplet")
    buildings = []
    for page in (9, 10, 11):
        for line in pages[page - 1].splitlines():
            if not re.match(r"\s*\d+\s+C\d+", line):
                continue
            nr, code, a, b, levels, h, kind = line.split()
            if int(nr) != len(buildings) + 1 or code != "C" + nr or a != b or levels != "P":
                raise ValueError(line)
            buildings.append(
                [code, kind, a.replace(",", "."), b.replace(",", "."), levels, h.replace(",", "."), page]
            )
    if len(buildings) != 67:
        raise ValueError("Tabel incomplet")
    areas = re.findall(r"([\d.]+,\d{2})\s*$", pages[7].split("Bilanțul teritorial")[-1], re.MULTILINE)
    return {
        "contur.csv": [["nr", "E_m", "N_m", "pagina"], *[coords[i] for i in sorted(coords)]],
        "corpuri.csv": [["corp", "functiune", "AC_m2", "ACD_m2", "regim", "Hmax_m", "pagina"], *buildings],
        "bilant.csv": [
            ["categorie", "arie_m2", "pagina"],
            *[[k, v.replace(".", "").replace(",", "."), 8] for k, v in zip(KEYS, areas, strict=True)],
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument(
        "--out", type=Path, help="Scrie într-un director nou. Implicit verifică CSV-urile existente."
    )
    args = parser.parse_args()
    tables = extract(args.pdf)
    if args.out:
        args.out.mkdir(parents=True, exist_ok=False)
    for name, rows in tables.items():
        out = io.StringIO()
        csv.writer(out, lineterminator="\n").writerows(rows)
        expected = out.getvalue().encode()
        if args.out:
            (args.out / name).write_bytes(expected)
        elif (ROOT / name).read_bytes() != expected:
            raise ValueError(name)
        print(name, len(rows) - 1, hashlib.sha256(expected).hexdigest())


if __name__ == "__main__":
    main()
