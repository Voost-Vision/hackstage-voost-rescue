"""Rectifică planul pavajului din fotografia E6 folosind orizontul și un cerc."""

from math import cos, sin

import numpy as np

# Intersecții cu axa benzii exterioare, în imaginea E6 de 800 × 1000.
RIM = [
    (478, 575),
    (519, 590),
    (542.5, 605),
    (556.5, 620),
    (565, 635),
    (569, 650),
    (568.5, 665),
    (563.5, 680),
    (555, 695),
    (542.5, 710),
    (526.5, 725),
    (506.5, 740),
    (480, 755),
    (397, 785),
    (334, 797.5),
    (158, 785),
    (123.5, 770),
    (102.5, 755),
    (89.5, 740),
    (82.5, 725),
    (80, 710),
    (81.5, 695),
    (87.5, 680),
    (97.5, 665),
    (110.5, 650),
    (129, 635),
    (152, 620),
    (180.5, 605),
    (334, 566),
]
RATIOS = (1, 0.934, 0.868, 0.803, 0.738, 0.669, 0.601, 0.534)


def estimate(horizon=166, roll=0.008, length=33, ends=((329, 509), (741, 598))):
    def flatten(points):
        u, v = np.asarray(points).T
        w = v - horizon - roll * (u - 400)
        return np.stack(((u - 400) / w, 500 / w), axis=1)

    pts = flatten(RIM)
    mean = pts.mean(axis=0)
    x, y = (pts - mean).T
    design = np.column_stack((x * x, 2 * x * y, y * y, x, y))
    a, b, c, d, e = np.linalg.lstsq(design, np.ones(len(x)), rcond=None)[0]
    metric = np.array([[a, b], [b, c]])
    origin = -np.linalg.solve(metric, [d, e]) / 2
    unit = np.linalg.cholesky(metric / (1 + origin @ metric @ origin))
    left, right = (flatten(ends) - mean - origin) @ unit
    span = np.linalg.norm(right - left)
    axis = (right - left) / span
    chord = length * sin(0.145) / 0.145
    r = chord / span
    u = -((right + left) / 2) @ axis
    v = abs(left @ np.array([-axis[1], axis[0]]))
    errors = np.abs(np.linalg.norm((pts - mean - origin) @ unit, axis=1) - 1) * r
    disk = (flatten([(334, 620), (334, 697)]) - mean - origin) @ unit
    values = {
        "R_m": r,
        "center_right_m": u * r,
        "from_chord_m": v * r,
        "disk_R_m": np.linalg.norm(disk[0] - disk[1]) * r / 2,
        "fit_median_m": np.median(errors),
        "fit_max_m": np.max(errors),
    }
    return {k: float(v) for k, v in values.items()}


def pavement(s):
    survey = estimate()
    r = survey["R_m"]
    x = 120 + (33 / 0.29) * (1 - cos(0.145)) + survey["from_chord_m"]
    z = 11 - survey["center_right_m"]
    g = s.group(
        "com-inele",
        "Space Theater · opt inele de pavaj",
        "both",
        "photo",
        "Elis Pavaje E6 · rază estimată 12,39 m la ipoteza de ecran de 33 m. Desen convențional pe pavaj.",
    )
    for ratio in RATIOS:
        g.ring(x, z, 0.025, r * ratio + 0.185, r * ratio - 0.185, 0.002, "#564f54")
    g.cylinder(x, z, 0.025, survey["disk_R_m"], 0.002, "#736b66")


if __name__ == "__main__":
    print(estimate())
    for y in [145, 166, 185]:
        for slope in [-0.002, 0.008, 0.018]:
            print(y, slope, [round(float(x), 3) for x in estimate(y, slope).values()])
