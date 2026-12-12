"""Reproiecție opțională a axului CAD pe camerele dintr-o revizie locală a studioului."""

import json
import math
import subprocess
import sys
from pathlib import Path

from . import build
from .test_rides import Scene


def git(*args):
    return subprocess.check_output(["git", *args], cwd=Path(__file__).parent, text=True)


def project(xyz, shot, focal):
    eye = shot[:3]
    vector = [v - e for v, e in zip(xyz, eye)]
    direction = [v - e for v, e in zip(shot[3:6], eye)]
    dx, dy, dz = forward = [v / math.hypot(*direction) for v in direction]
    horizontal = math.hypot(dx, dz)
    depth = math.sumprod(vector, forward)
    if depth <= 0:
        raise ValueError("Butuc în spatele camerei")
    right = (-dz * vector[0] + dx * vector[2]) / horizontal
    down = (dy * depth - vector[1]) / horizontal
    rotation = math.radians(shot[7])
    c, s = math.cos(rotation), math.sin(rotation)
    return 540 + focal * (c * right - s * down) / depth, 540 + focal * (s * right + c * down) / depth


def compare(revision):
    commit = git("rev-parse", "--verify", "--end-of-options", revision + "^{commit}").strip()

    def survey(name):
        return json.loads(git("show", f"{commit}:festival/analiza/{name}.json"))

    reference = survey("repere")["butuc"]
    model = survey("masuratori")
    cameras = {c["frame"]: c["shot"] for c in survey("extindere")["cameras"] + model["cameras"]}
    scene = Scene()
    build(scene)
    a, b, _ = scene["rides-peron"].beams[0]
    x, z, h = [(m + n) / 2 for m, n in zip(a, b)]
    radius = max(r for _, r, _, _ in scene["rides-roata"].hoops)
    if math.dist((x, h, z), reference["xyz"]) > 1e-8 or abs(radius - 17.85 * h / 21.7) > 1e-8:
        raise ValueError("Poziția sau raza diferă de reperul din studio")
    print(commit, f"· centru XYZ {(x, h, z)} m · diametru {2 * radius:.6f} m")
    # Citiri proprii proiectului din festival/analiza/repere.py, separate de ajustare.
    checks = [(144, (356, 23)), (198, (508, 28)), (372, (1035, 76))]
    for (frame, observed), expected in zip(checks, reference["check_px"], strict=True):
        uv = project((x, h, z), cameras[frame], model["focus_px"])
        error = math.dist(uv, observed)
        print(f"Cadru {frame} · ({uv[0]:.2f}, {uv[1]:.2f}) · abatere {error:.3f} px")
        if abs(error - expected) > 0.02:
            raise ValueError("Abatere diferită de cea din repere.json")


if __name__ == "__main__":
    compare(sys.argv[1] if len(sys.argv) > 1 else "creative/nibiru")
