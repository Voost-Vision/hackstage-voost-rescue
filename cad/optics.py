"""Verificare internă a reperelor CAD față de observații în pixeli, fără ajustare."""

from math import cos, radians, sin
from statistics import median

import numpy as np

from .sports import DIMS


def landmarks(scene):
    # Laturile au aceeași orientare ca marcajele din terenuri.js.
    e = scene.groups["sport-padel-e"].parts
    w = scene.groups["sport-padel-v"].parts
    a, b = e[0].bounds(), w[0].bounds()
    c1 = scene.groups["sport-perete-e"].parts[0].bounds()
    c2 = scene.groups["sport-perete-v"].parts[0].bounds()
    top = max(
        p.bounds()[5] for p in e if p.kind == "box" and abs(p.args[1] - a[1]) < 0.001 and p.args[3] >= 10
    )

    def service(parts):
        x, z, h, *_ = parts[1].args
        return [x, h, z]

    return [
        [a[0], a[5], a[4]],
        [b[3], b[5], b[4]],
        [b[0], b[5], b[4]],
        [a[3], a[5], a[1]],
        [a[0], c1[5], a[4]],
        [b[0], c2[5], b[4]],
        [a[3], top, a[1]],
        service(e),
        service(w),
    ]


def project(points, shot):
    eye = np.array(shot[:3])
    forward = np.array(shot[3:6]) - eye
    forward /= np.linalg.norm(forward)
    side = np.cross(forward, [0, 1, 0])
    side /= np.linalg.norm(side)
    up = np.cross(side, forward)
    angle = radians(shot[7])
    rotation = np.array([cos(angle) * side + sin(angle) * up, sin(angle) * side - cos(angle) * up, forward])
    local = (np.array(points) - eye) @ rotation.T
    if np.min(local[:, 2]) <= 0:
        raise ValueError("Reper în spatele camerei")
    return 540 + DIMS["focus_px"] * local[:, :2] / local[:, 2:]


def audit(scene):
    points = landmarks(scene)
    shots = {c["frame"]: c["shot"] for c in DIMS["cameras"]}
    frames = []
    for entry in DIMS["service"]:
        frame = entry["frame"]
        selected = frame == DIMS["control_frame"]
        targets = (list(DIMS["corners"].values()) if selected else []) + entry["obs"]
        xyz = points if selected else points[-2:]
        projected = project(xyz, shots[frame])
        errors = np.linalg.norm(projected - targets, axis=1).tolist()
        frames.append(
            {
                "frame": frame,
                "observed": targets,
                "model": projected.round(4).tolist(),
                "errors_px": errors,
                "median_px": median(errors),
                "max_px": max(errors),
            }
        )
    return {
        "pixels": [1080, 1080],
        "xyz_studio": points,
        "frames": frames,
        "limit": "Proiecție internă a reperelor din aceeași filmare. Scara și poziția în teren sunt neconfirmate.",
    }
