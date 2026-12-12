"""Imobilul 114172 înainte de alipire. Coordonate Stereo 70 și CAD în metri."""

import csv
from collections.abc import Iterable
from decimal import Decimal
from itertools import pairwise
from math import hypot
from pathlib import Path


def _mm(value: str) -> int:
    mm = Decimal(value) * 1000
    if not mm.is_finite() or mm != int(mm):
        raise ValueError(f"Coordonată invalidă la rezoluția inventarului: {value}")
    return int(mm)


def _read_mm(lines: Iterable[str]) -> list[tuple[int, int]]:
    rows = csv.reader(lines)
    if next(rows, None) != ["nr", "X_N_m", "Y_E_m"]:
        raise ValueError("Se așteaptă număr, X nord, Y est")
    points = []
    for expected, (number, north, east) in enumerate(rows, 1):
        if number != str(expected):
            raise ValueError(f"Lipsește punctul {expected} în ordinea inventarului")
        points.append((_mm(east), _mm(north)))
    if len(points) != 67 or points[-1] != points[0] or len(set(points)) != 66:
        raise ValueError("Sunt necesare 66 de vârfuri distincte și închiderea 67 = 1")
    return points


def parcel() -> dict:
    """Returnează contururile închise [E, N] și [X, −Z] și aria plană în m²."""
    with Path(__file__).with_name("114172.csv").open(encoding="ascii", newline="") as file:
        points = _read_mm(file)

    # Arie orientată dublă în mm². Ordinea orară din inventar se păstrează.
    area2 = sum(e * n1 - n * e1 for (e, n), (e1, n1) in pairwise(points))
    if round(-area2 / 2_000_000) != 53_719:
        raise ValueError("Verifică axele, sensul și aria imobilului 114172")

    # +y CAD urmează 32 → 9. Mijlocul coardei este la X=260, Z=0 în studio.
    e9, n9 = points[8]
    e32, n32 = points[31]
    de, dn = e9 - e32, n9 - n32
    length = hypot(de, dn)
    local = []
    for east, north in points:
        e = east - (e9 + e32) / 2
        n = north - (n9 + n32) / 2
        x = 260 + (e * dn - n * de) / length / 1000
        y = (e * de + n * dn) / length / 1000
        local.append([x, y])

    return {
        "stereo": [[e / 1000, n / 1000] for e, n in points],
        "local": local,
        "area_m2": -area2 / 2_000_000,
    }
