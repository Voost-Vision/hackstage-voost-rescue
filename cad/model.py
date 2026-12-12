"""Geometrie comună. În surse păstrăm ordinea X, Z, înălțime din studio, în metri."""

from __future__ import annotations

import itertools
import json
import math
import re
from dataclasses import asdict, dataclass, field
from importlib import import_module
from pathlib import Path

from shapely import Polygon

ROOT = Path(__file__).resolve().parent
SURVEY = ROOT.parent / "festival" / "analiza"
SOURCES = ("coast", "edge", "main", "arena", "street", "rides", "commons", "sports")
SECTORS = dict(
    zip(
        SOURCES,
        (
            "Litoral",
            "Acces și camping",
            "Scena principală",
            "Arena și Centrala",
            "Promenadă",
            "Atracții",
            "Spații comune",
            "Sport și peluză",
        ),
        strict=True,
    )
)
EDITIONS = {"festival": "Beach, Please!", "park": "NIBIRU"}
COLORS = re.compile("#[a-fA-F0-9]{6}")
SLUG = re.compile("[a-z][a-z0-9-]*")


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def dump(path, data):
    Path(path).write_text(
        json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )


def numbers(*items):
    for value in items:
        if isinstance(value, (list, tuple)):
            yield from numbers(*value)
        elif type(value) in (float, int) and math.isfinite(value) and abs(value) < 1e6:
            yield value
        else:
            raise ValueError(f"Valoare geometrică invalidă {value!r}")


def positive(*sizes):
    if min(numbers(*sizes)) < 1e-5:
        raise ValueError(f"Dimensiune prea mică {sizes}")


def box_corners(x, z, w, d, yaw):
    a = math.radians(yaw)
    c, s = math.cos(a), math.sin(a)
    return [
        (x + u * c - v * s, z + u * s + v * c)
        for u, v in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))
    ]


@dataclass
class Part:
    kind: str
    args: tuple
    color: str

    def outline(self):
        # Contururi în plan. Pentru bare oblice și inele folosim anvelopa proiectată.
        if self.kind == "box":
            x, z, h, w, d, height, yaw = self.args
            return box_corners(x, z, w, d, yaw), h, h + height
        if self.kind == "panel":
            pts, thickness = self.args
            return [q[:2] for q in pts], min(q[2] for q in pts), max(q[2] for q in pts) + thickness
        if self.kind == "perforated":
            outer, _, base, height = self.args
            return outer, base, base + height
        if self.kind == "prism":
            points, h, height = self.args
            return points, h, h + height
        if self.kind == "ring":
            x, z, h, r, _inner, thickness = self.args
            return (x, z, r), h, h + thickness
        if self.kind == "cylinder":
            x, z, h, r, height = self.args
            return (x, z, r), h, h + height
        if self.kind == "sphere":
            x, z, h, r, low, high = self.args
            return (x, z, r), h + r * low, h + r * high
        if self.kind == "beam":
            a, b, r = self.args
            x, z, h = a
            u, v, k = b
            length = math.hypot(u - x, v - z)
            if length < 1e-8:
                return (x, z, r), min(h, k), max(h, k)
            angle = math.degrees(math.atan2(v - z, u - x))
            rd = r * abs(h - k) / math.dist(a, b)
            rh = r * length / math.dist(a, b)
            pts = box_corners((x + u) / 2, (z + v) / 2, length + 2 * rd, 2 * r, angle)
            return pts, min(h, k) - rh, max(h, k) + rh
        (x, z, h), r, t, normal = self.args
        nx, nz, ny = (n / math.hypot(*normal) for n in normal)
        if abs(ny) > 0.999999:
            return (x, z, r + t), h - t, h + t
        w = 2 * (r + t)
        a = math.degrees(math.atan2(nx, -nz))
        dh = r * math.hypot(nx, nz) + t
        return box_corners(x, z, w, 2 * (r * abs(ny) + t), a), h - dh, h + dh

    def bounds(self):
        # Suportul exact al cilindrilor înclinați și al torurilor.
        # Conturul dreptunghiular folosit la schițare poate fi mai mare.
        if self.kind == "beam":
            a, b, r = self.args
            n = math.dist(a, b)
            dr = [r * math.sqrt(max(0, 1 - ((u - v) / n) ** 2)) for u, v in zip(a, b, strict=True)]
            return [
                fn(u, v) + sign * d
                for fn, sign in ((min, -1), (max, 1))
                for u, v, d in zip(a, b, dr, strict=True)
            ]
        if self.kind == "hoop":
            c, r, t, normal = self.args
            n = math.hypot(*normal)
            dr = [r * math.sqrt(max(0, 1 - (u / n) ** 2)) + t for u in normal]
            return [x + sign * d for sign in (-1, 1) for x, d in zip(c, dr, strict=True)]
        profile, lo, hi = self.outline()
        if isinstance(profile, tuple):
            x, z, r = profile
            return [x - r, z - r, lo, x + r, z + r, hi]
        xx, zz = zip(*profile)
        return [min(xx), min(zz), lo, max(xx), max(zz), hi]


@dataclass
class Group:
    id: str
    name: str
    edition: str
    confidence: str
    source: str
    sector: str
    parts: list[Part] = field(default_factory=list)

    def put(self, kind, color, *args):
        if not COLORS.fullmatch(color):
            raise ValueError((self.id, color))
        tuple(numbers(*args))
        self.parts.append(Part(kind, args, color.lower()))

    def box(self, x, z, h, w, d, height, color, yaw=0):
        positive(w, d, height)
        self.put("box", color, x, z, h, w, d, height, yaw)

    def cylinder(self, x, z, h, r, height, color):
        positive(r, height)
        self.put("cylinder", color, x, z, h, r, height)

    def prism(self, points, h, height, color):
        pts = [list(p) for p in points]
        positive(height)
        if len(pts) < 3 or any(len(p) != 2 for p in pts) or pts[0] == pts[-1]:
            raise ValueError((self.id, pts))
        poly = Polygon(pts)
        if (
            not poly.is_valid
            or poly.area < 1e-8
            or any(math.dist(a, b) < 1e-6 for a, b in itertools.pairwise(pts))
        ):
            raise ValueError(f"Poligon invalid {self.id} {pts[:4]}")
        self.put("prism", color, pts, h, height)

    def perforated(self, outer, holes, base, depth, color):
        from shapely import orient_polygons

        positive(depth)
        poly = orient_polygons(Polygon(outer, holes), exterior_cw=True)
        if not poly.is_valid or poly.minimum_clearance < 1e-6 or not poly.interiors:
            raise ValueError(f"Placă perforată invalidă {self.id}")
        # Inversarea Z la trecerea în CAD face conturul exterior trigonometric.
        self.put(
            "perforated",
            color,
            list(poly.exterior.coords)[:-1],
            [list(h.coords)[:-1] for h in poly.interiors],
            base,
            depth,
        )

    def panel(self, pts, thickness, color):
        positive(thickness)
        if len(pts) != 3 or any(len(q) != 3 for q in pts) or Polygon([q[:2] for q in pts]).area < 1e-8:
            raise ValueError(pts)
        self.put("panel", color, pts, thickness)

    def beam(self, a, b, radius, color):
        if len(a) != 3 or len(b) != 3:
            raise ValueError((a, b))
        positive(math.dist(a, b), radius)
        self.put("beam", color, tuple(a), tuple(b), radius)

    def ring(self, x, z, h, outer, inner, thickness, color):
        positive(outer - inner, inner, thickness)
        self.put("ring", color, x, z, h, outer, inner, thickness)

    def hoop(self, center, radius, tube, normal, color):
        if len(center) != 3 or len(normal) != 3:
            raise ValueError((center, normal))
        positive(math.hypot(*normal), tube, radius - tube)
        self.put("hoop", color, tuple(center), radius, tube, tuple(normal))

    def sphere(self, x, z, h, r, color, low=-1, high=1):
        positive(r)
        if not -1 <= low <= 0 <= high <= 1 or low >= high:
            raise ValueError((low, high))
        self.put("sphere", color, x, z, h, r, low, high)

    def bounds(self):
        return [
            f(col)
            for f, col in zip([min] * 3 + [max] * 3, zip(*(p.bounds() for p in self.parts)), strict=True)
        ]

    def describe(self):
        return dict(**asdict(self), bounds=self.bounds())


class Scene:
    def __init__(self):
        self.groups = {}
        self.sector = ""

    def group(self, id, name, edition, confidence, source):
        if id in self.groups or not SLUG.fullmatch(id) or not name.strip() or not source.strip():
            raise ValueError(f"Identitate de grup invalidă sau repetată {id}")
        if edition not in (*EDITIONS, "both") or confidence not in ("estimate", "photo"):
            raise ValueError((edition, confidence))
        g = Group(id, name, edition, confidence, source, self.sector or id.split("-")[0])
        self.groups[id] = g
        return g

    def visible(self, edition):
        if edition not in EDITIONS:
            raise ValueError(edition)
        return [g for g in self.groups.values() if g.edition in ("both", edition)]

    def describe(self):
        return [g.describe() for g in self.groups.values()]


def assemble(sectors=SOURCES):
    scene = Scene()
    for sector in sectors:
        scene.sector = sector
        import_module(f".{sector}", __package__).build(scene)
    # Două sectoare autonome pot reda același turn. La integrare păstrăm
    # varianta cu diagonalele catargului, spătare înclinate și trepte.
    if "edge" in sectors and "rides" in sectors:
        del scene.groups["rides-carusel"], scene.groups["rides-leagane"]
        for key in ["edge-turn", "edge-leagane"]:
            scene.groups[key].sector = "rides"
    for g in scene.groups.values():
        if not g.parts:
            raise ValueError(f"Grup gol {g.id}")
    return scene
