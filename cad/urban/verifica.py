"""Reproduce alinierea celor două scanări PUZ fără să salveze planșele."""

import argparse
import csv
import hashlib
import math
import subprocess
from pathlib import Path
from urllib.request import urlopen


HERE = Path(__file__).resolve().parent
REV = "7c54c3126c7986aa78048b78f4f41e90ea2eef1d"
LOT_SHA = "dce39e701e075ab73b0eaaba6b896a3edebdfc8077b0265aec7c5327d06f7d43"
PIXEL_SHA = "56d8c170929c0fce180670c07bc038326efd7d8bd6070a76355fd1f973a2a022"
ZONE_SHA = "d128fc9d40aaac9a5721cf6f88ba351a4159e341dbb56c68fccd1d8524275cf5"


def rows(data, digest):
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"CSV diferit de versiunea verificată cu SHA-256 {digest}")
    return list(csv.DictReader(data.decode().splitlines()))


def parcel():
    path = HERE.parent / "geo" / "114172.csv"
    data = path.read_bytes() if path.exists() else subprocess.check_output(
        ["git", "show", f"{REV}:cad/geo/114172.csv"], cwd=HERE
    )
    return {
        r["nr"]: complex(float(r["Y_E_m"]), float(r["X_N_m"]))
        for r in rows(data, LOT_SHA)
    }


def align(name, observations, ground):
    # În imagine v crește în jos. În planul complex partea imaginară crește spre nord.
    pixels = {
        r["reper"]: complex(int(r[name + "_u"]), -int(r[name + "_v"]))
        for r in observations
    }
    keys = [r["reper"] for r in observations if r["rol"] == "aliniere"]
    checks = [r["reper"] for r in observations if r["rol"] == "control"]
    p = sum(pixels[k] for k in keys) / len(keys)
    g = sum(ground[k] for k in keys) / len(keys)
    # Similitudine prin cele mai mici pătrate, cu o singură scară pe ambele axe.
    a = sum((pixels[k] - p).conjugate() * (ground[k] - g) for k in keys)
    a /= sum(abs(pixels[k] - p) ** 2 for k in keys)
    b = g - a * p
    mapped = {k: a * z + b for k, z in pixels.items()}
    errors = {k: abs(mapped[k] - ground[k]) for k in checks}
    rms = math.sqrt(sum(e * e for e in errors.values()) / len(errors))
    worst = max(errors, key=errors.get)
    print(f"{name}   a = {a:.10f}   b = {b:.6f}   {abs(a):.6f} m/px")
    print(f"{len(keys)} repere de aliniere, {len(checks)} de control. "
          f"RMS {rms:.3f} m, max {errors[worst]:.3f} m la {worst}.")
    return mapped


def check_sources():
    with (HERE / "surse.csv").open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream):
            sha = hashlib.sha256()
            with urlopen(row["url"], timeout=60) as response:
                while block := response.read(256 * 1024):
                    sha.update(block)
            if sha.hexdigest() != row["sha256"]:
                raise ValueError(f"{row['id']} diferă de PDF-ul consultat. SHA-256 {sha.hexdigest()}")
            print(f"OK {row['id']}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--surse", action="store_true", help="compară și amprentele PDF online")
    args = parser.parse_args()
    zones = rows((HERE / "zone.csv").read_bytes(), ZONE_SHA)
    total = sum(int(r["teren_m2"]) for r in zones)
    if total != 201_413:
        raise ValueError("Suma zonelor diferă de totalul de la paginile 5 și 61.")
    print(f"Propunere PUZ, {len(zones)} zone, {total} m².")
    ground = parcel()
    observations = rows((HERE / "repere.csv").read_bytes(), PIXEL_SHA)
    first = align("intentie", observations, ground)
    second = align("propunere", observations, ground)
    for r in observations:
        if r["rol"] == "comparatie":
            k = r["reper"]
            print(f"{k:4} {abs(first[k] - second[k]):.3f} m între scanări")
    for image in (first, second):
        print(f"NV–SV {abs(image['NV'] - image['SV']):.1f} m în scanarea calibrată")
    if args.surse:
        check_sources()


if __name__ == "__main__":
    main()
