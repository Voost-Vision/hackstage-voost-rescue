"""Conturul GRIDPOLIS din memoriul DTAC. Geometria proiectată și macheta rămân straturi distincte."""

import csv
from collections import Counter
from decimal import Decimal
from itertools import pairwise
from math import dist, hypot
from pathlib import Path
from shutil import copyfile

from shapely import Polygon, box

from ..geo import parcel
from ..model import dump
from .constants import KEYS, PDF, SHA

ROOT = Path(__file__).parent
DJM = "https://djmct.anmap.gov.ro/wp-content/uploads/sites/27/2026/"
SOURCES = {
    "memoriu": PDF,
    "bpmap": "https://beachpleaseapp.b-cdn.net/site/camping/festival-map-2026.webp",
    "nbmap": "https://nibiru.net/harta/harta-oficiala-2026-v2.webp",
    "pavaj_osm": "https://www.openstreetmap.org/relation/21157604",
    "pavaj": "https://www.proidea.ro/referinte-7/elis-pavaje-a-livrat-materialele-de-pavare-pentru-complexul-nibiru-din-costinesti-25922.shtml",
    "propunere": "https://primariacostinesti.ro/storage/2026/02/ANUNT-1.pdf#page=3",
    "festival": "https://primariacostinesti.ro/storage/formidable/77/HCL-47-1.pdf#page=2",
    "fantana": "https://www.bluconcept.ro/articol-lansare-nibiru-fantana-arteziana-bluconcept/",
    "arena": "https://www.kran.ro/lucrari/montaj-arena-nibiru-costinesti",
    "decizie": DJM + "02/220-NIBIRU-REAL-ESTATE-SRL-20.07.2026.pdf",
    "urbanism": DJM + "01/NIBIRU-REAL-ESTATE.pdf",
    "magazin": DJM + "03/NIBIRU-REAL-ESTATE-SRL-LIDL-memoriu.pdf",
    "decizie_magazin": DJM + "02/116-NIBIRU-REAL-ESTATE-SRL-20.04.2026.pdf",
}


def csv_rows(name):
    with (ROOT / name).open(encoding="utf-8", newline="") as fp:
        return list(csv.DictReader(fp))


def basis():
    p = parcel()["stereo"]
    a, b = p[8], p[31]
    de, dn = a[0] - b[0], a[1] - b[1]
    length = hypot(de, dn)
    return (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dn / length, de / length


def local(e, n, frame):
    e0, n0, c, s = frame
    return [260 + (e - e0) * c - (n - n0) * s, (e - e0) * s + (n - n0) * c]


def stereo(x, y, frame):
    e0, n0, c, s = frame
    return [e0 + (x - 260) * c + y * s, n0 - (x - 260) * s + y * c]


def project():
    frame = basis()
    pts = csv_rows("contur.csv")
    if [int(q["nr"]) for q in pts] != list(range(1, 125)):
        raise ValueError("Ordine inventar")
    # Prima coloană numerică de după număr este estul. Control prin imobilul 114172.
    en = [[Decimal(r[k]) for k in ("E_m", "N_m")] for r in pts]
    if len(set(map(tuple, en))) != 124:
        raise ValueError("Vârf repetat")
    en.append(en[0])
    area = sum(x * b - y * a for (x, y), (a, b) in pairwise(en)) / 2
    en = [[float(e), float(n)] for e, n in en]
    xy = [local(e, n, frame) for e, n in en]
    poly = Polygon(xy)
    if not poly.is_valid or abs(poly.area - float(area)) > 1e-6:
        raise ValueError("Contur invalid")
    residual = max(dist(stereo(*p, frame), q) for p, q in zip(xy, en, strict=True))
    ref = parcel()
    ends = [dist(en[i - 1], ref["stereo"][j - 1]) for i, j in [(65, 32), (86, 9), (93, 1)]]
    if residual > 1e-8 or max(ends) > 0.09:
        raise ValueError("Control Stereo 70")
    sums = {r["categorie"]: Decimal(r["arie_m2"]) for r in csv_rows("bilant.csv")}
    if tuple(sums) != KEYS:
        raise ValueError("Bilanț incomplet")
    for total, inputs in [(0, [1, 2]), (2, [3, 7]), (3, [4, 5, 6]), (7, [8, 9, 10, 11, 12, 13])]:
        if sums[KEYS[total]] != sum(sums[KEYS[i]] for i in inputs):
            raise ValueError(KEYS[total])
    rows = csv_rows("corpuri.csv")
    total = sum(Decimal(r["AC_m2"]) for r in rows)
    program = Counter(r["functiune"] for r in rows)
    if [r["corp"] for r in rows] != [f"C{i}" for i in range(1, 68)]:
        raise ValueError("Inventar incomplet")
    studio = box(-260, -200, 260, 200)
    return {
        "stereo": en,
        "local": xy,
        "frame": frame,
        "area_m2": float(area),
        "perimeter_m": poly.length,
        "area_delta_m2": float(area - sums["amplasament"]),
        "module_sum_m2": float(total),
        "modules_delta_m2": float(total - sums["modulare"]),
        "counts": program,
        "buildings": rows,
        "totals": {k: float(v) for k, v in sums.items()},
        "sources": SOURCES,
        "sha256": SHA,
        "intersection_studio_m2": studio.intersection(poly).area,
        "studio_outside_m2": studio.difference(poly).area,
        "project_outside_m2": poly.difference(studio).area,
        "round_trip_m": residual,
        "control_deltas_m": ends,
    }


def write_files(directory, info):
    d = directory / "Proiect"
    d.mkdir(exist_ok=True)
    for f in ["contur.csv", "corpuri.csv", "bilant.csv", "README.md"]:
        copyfile(ROOT / f, d / f)
    dump(d / "control.json", info)
    with (d / "verificare-module.csv").open("w", encoding="utf-8", newline="") as fp:
        rows = list(commercial_rows(info))
        writer = csv.DictWriter(fp, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    for key, prefix in [("stereo", "Stereo70"), ("local", "local")]:
        (d / (prefix + ".wkt")).write_text(
            "POLYGON ((" + ", ".join(f"{e:.9f} {n:.9f}" for e, n in info[key]) + "))\n"
        )
    with (d / "axe.csv").open("w", encoding="utf-8", newline="") as fp:
        w = csv.writer(fp)
        w.writerow(
            ["nr", "Est_Stereo70_m", "Nord_Stereo70_m", "x_CAD_m", "y_CAD_m", "X_studio_m", "Z_studio_m"]
        )
        for i, ((e, n), (x, y)) in enumerate(zip(info["stereo"][:-1], info["local"][:-1], strict=True), 1):
            w.writerow([i, f"{e:.4f}", f"{n:.4f}", f"{x:.7f}", f"{y:.7f}", f"{x:.7f}", f"{-y:.7f}"])


def commercial_rows(info):
    for row in info["buildings"]:
        if row["functiune"] != "Comerț/Servicii":
            continue
        area = Decimal(row["AC_m2"])
        n, remainder = divmod(area, Decimal(18))
        yield {
            "corp": row["corp"],
            "pagina": row["pagina"],
            "AC_m2": row["AC_m2"],
            "Hmax_m": row["Hmax_m"],
            "multiplu_exact_de_18_m2": "da" if remainder == 0 else "nu",
            "echivalent_aritmetic_3x6_m": int(n) if remainder == 0 else "",
        }
