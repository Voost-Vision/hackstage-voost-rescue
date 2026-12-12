"""Două secțiuni de control pentru decorul din Costinești. Toate lungimile sunt în metri."""

import argparse
import csv
import hashlib
import io
import math
import statistics
import sys
from pathlib import Path


# Nr. punct în 114172 (bd62bf2) → (E, N, nod OSM corespondent probabil).
# Asocierea folosește ordinea colțurilor și a retragerilor. Nu potrivim un decalaj pe ele.
CORNERS = {
    9: (792816.731, 280511.729, 14056681205),
    10: (792809.273, 280491.527, 14056681391),
    14: (792790.630, 280441.020, 14056681408),
    15: (792779.445, 280410.720, 12122829541),
    16: (792734.980, 280424.370, 11847463907),
    29: (792641.453, 280170.996, 12974138504),
    30: (792685.727, 280157.407, 12974138503),
    32: (792674.222, 280124.896, 12974138507),
    51: (792542.949, 280222.219, 14056681386),
    53: (792580.670, 280324.410, 14056681325),
}
P9, P32 = CORNERS[9][:2], CORNERS[32][:2]
MID = tuple((a + b) / 2 for a, b in zip(P9, P32))
SIN, COS = ((a - b) / math.dist(P9, P32) for a, b in zip(P9, P32))
PDF_SHA256 = "59ee6d845710b12b68b7fd09490b181742f075659861d2bb1a64aacbd80d4986"


def observations():
    with Path(__file__).with_name("osm.csv").open(encoding="ascii", newline="") as src:
        return {int(row["node"]): ((float(row["lon_deg"]), float(row["lat_deg"])),
                                   (float(row["E_m"]), float(row["N_m"])))
                for row in csv.DictReader(src)}


def local(east, north):
    """Stereo 70 → (X, −Z) în cadrul fixat de cad/geo."""
    e, n = east - MID[0], north - MID[1]
    return 260 + e * COS - n * SIN, e * SIN + n * COS


def cut(a, b, axis, value):
    """Coordonata liberă la intersecția cu x=value (axis=0) sau y=value (axis=1)."""
    da, db = a[axis] - value, b[axis] - value
    if da == db or da * db > 0:
        raise ValueError("Secțiunea nu intersectează segmentul într-un singur punct")
    return (da * b[1 - axis] - db * a[1 - axis]) / (da - db)


def sections(nodes):
    xy = {node: local(*en) for node, (_, en) in nodes.items()}
    return {
        "vest": cut(xy[14056681218], xy[14056681415], 1, 0),
        "est": cut(xy[11847463907], xy[12974138506], 1, 0),
        "sud": cut(xy[11847463890], xy[11847463892], 0, -200),
        "nord": cut(xy[14056681664], xy[12655969878], 0, -200),
        "CF": cut(xy[126002139], xy[14056681224], 1, 0),
    }


def verify_proj(nodes):
    """Reface conversia cu EPSG:15995 și compară convențiile pentru cele trei rotații."""
    from pyproj import Geod, Transformer
    from pyproj.enums import TransformDirection
    from pyproj.transformer import TransformerGroup

    group = TransformerGroup(3844, 4326, always_xy=True)
    tr = next(t for t in group.transformers
              if any(op.to_json_dict().get("id") == {"authority": "EPSG", "code": 15995}
                     for op in t.operations))
    for node, (ll, en) in nodes.items():
        computed = tr.transform(*ll, direction=TransformDirection.INVERSE, errcheck=True)
        if tuple(round(v, 3) for v in computed) != en:
            raise ValueError(f"Nodul {node} nu reproduce valorile Stereo 70")

    def legacy(angles):
        crs = ("+proj=sterea +lat_0=46 +lon_0=25 +k=0.99975 +x_0=500000 +y_0=500000 "
               f"+ellps=krass +towgs84=2.329,-147.042,-92.08,{angles},5.69 +units=m +type=crs")
        return Transformer.from_crs(crs, 4326, always_xy=True)

    old = legacy("0.309,-0.325,-0.497")
    fixed = legacy("-0.309,0.325,0.497")
    geod = Geod(ellps="WGS84")
    errors = []
    for number, (e, n, node) in CORNERS.items():
        ll, previous = tr.transform(e, n), old.transform(e, n)
        if math.dist(ll, fixed.transform(e, n)) > 1e-9:
            raise ValueError(f"Convențiile nu coincid la P{number}")
        observed = nodes[node][0]
        errors.append(tuple(geod.inv(*pt, *observed)[2] for pt in (previous, ll)))
    center = MID[0] - 260 * COS, MID[1] + 260 * SIN
    for label, point in (("P9", P9), ("P32", P32), ("centru", center)):
        ll = tr.transform(*point)
        delta = geod.inv(*old.transform(*point), *ll)[2]
        print(f"{label} lon {ll[0]:.10f} lat {ll[1]:.10f} deplasare {delta:.3f} m")
    for name, values in zip(("parametri bd62bf2", "EPSG 15995"), zip(*errors)):
        print(f"{name} față de OSM  mediană {statistics.median(values):.3f} m"
              f"  interval {min(values):.3f}–{max(values):.3f} m")
    return errors


def fit(pixels, start, stop, guess, half_width, match, swap=False):
    """Ajustează doar poziția medie și panta pe o fereastră a scanării municipale."""
    points = []
    for v in range(start, stop):
        center = round(guess(v))
        hits = [u for u in range(center - half_width, center + half_width + 1)
                if match(*pixels[(v, u) if swap else (u, v)])]
        if hits:
            points.append((v, statistics.mean(hits)))
    for _ in range(3):
        if len(points) < 30:
            raise ValueError("Prea puține observații pe marcaj")
        slope, intercept = statistics.linear_regression(*zip(*points))
        points = [(v, u) for v, u in points if abs(u - slope * v - intercept) < 2]
    return slope, intercept


def measure_scan(data):
    if hashlib.sha256(data).hexdigest() != PDF_SHA256:
        raise ValueError("PDF diferit de planșa 2061 verificată")
    from PIL import Image

    # Citim fluxul JPEG original al singurei pagini, fără redimensionare sau arhivare.
    with Image.open(io.BytesIO(data[data.index(b"\xff\xd8\xff"):])) as img:
        if img.size != (2480, 3504) or img.mode != "RGB":
            raise ValueError("Raster neașteptat")
        px = img.load()

        def red(r, g, b):
            return r > max(g, b) + 85

        far = fit(px, 960, 1270, lambda v: 272 - .40 * (v - 1200), 9,
                  lambda r, g, b: g < 160)
        near = fit(px, 960, 1270, lambda v: 459 - .396 * (v - 1200), 5,
                   lambda r, g, b: g < 137 and b > r - 8)
        west = fit(px, 970, 1695, lambda v: 553 - .40 * (v - 1200), 16, red)
        east = fit(px, 1510, 1810, lambda v: 1735 - .376 * (v - 1200), 16, red)
        north = fit(px, 854, 1026, lambda u: 929 + .31 * (u - 850), 10, red, True)
        south = fit(px, 510, 676, lambda u: 1683 + .31 * (u - 505), 10, red, True)

    return scan_sections(far, near, west, east, north, south, (1818, 1272), (1502, 2115))


def scan_sections(far, near, west, east, north, south, a, b):
    """Intersecțiile marcajelor cu axele secțiunilor. a și b sunt citirile P9 și P32."""
    # Ambele marcaje sunt la vest de calea ferată. Diferența cotelor este 80 m.
    gap = (near[0] - far[0]) * 1200 + near[1] - far[1]
    scale = gap / math.hypot(1, (near[0] + far[0]) / 2) / 80
    if scale <= 0 or a == b:
        raise ValueError("Scara sau direcția secțiunii este invalidă")
    u, v = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    length = math.dist(a, b)
    du, dv = (b[1] - a[1]) / length, (a[0] - b[0]) / length

    def x(slope, intercept):
        return 260 + (slope * v + intercept - u) / (du - slope * dv) / scale

    def y(slope, intercept):
        # A doua secțiune trece prin X = −200, la 460 m de coardă.
        u0, v0 = u - 460 * scale * du, v - 460 * scale * dv
        return (v0 - slope * u0 - intercept) / (du + slope * dv) / scale

    return {"vest": x(*west), "est": x(*east), "sud": y(*south), "nord": y(*north),
            "px/m": scale, "P9–P32": length / scale}


def report(label, result):
    print(label, " ".join(f"{k} {v:.3f}" for k, v in result.items()))
    print(f"Y = 0  {result['est'] - result['vest']:.3f} m"
          f"    X = −200  {result['nord'] - result['sud']:.3f} m")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proj", action="store_true", help="verifică și transformarea cu pyproj")
    parser.add_argument("--plan", action="store_true", help="citește PDF 2061 de la stdin cu Pillow")
    args = parser.parse_args()
    nodes = observations()
    report("OSM", sections(nodes))
    if args.proj:
        verify_proj(nodes)
    if args.plan:
        report("Primărie", measure_scan(sys.stdin.buffer.read()))
