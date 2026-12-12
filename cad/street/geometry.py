"""Reper local pe pavaj. U urmărește frontul, V iese spre public."""

from math import cos, radians, sin, tau

LEVEL = 0.025
STEEL = "#203440"
BONE = "#ffebc8"
WOOD = "#b47448"
GLASS = "#316070"
SAND = "#e0cdb2"
SHELL = "#ffedd6"
BRONZE = "#c58b65"
PETROL = "#426370"


def group(scene, key, label, source, confidence="estimate"):
    return scene.group("street-" + key, label, "both", confidence, source)


def polar(radius, angle):
    return radius * cos(angle), radius * sin(angle)


def oval(a, b, count=32):
    return [(a * cos(tau * i / count), b * sin(tau * i / count)) for i in range(count)]


class Frame:
    def __init__(self, g, x, z, yaw=0):
        self.g, self.x, self.z, self.yaw = g, x, z, yaw
        self.c, self.s = polar(1, radians(yaw))

    def point(self, u, v):
        return self.x + u * self.c - v * self.s, self.z + u * self.s + v * self.c

    def world(self, u, v, h):
        return (*self.point(u, v), LEVEL + h)

    def box(self, u, v, h, width, depth, height, color, yaw=0):
        self.g.box(*self.point(u, v), LEVEL + h, width, depth, height, color, self.yaw + yaw)

    def column(self, u, v, h, r, height, color):
        self.g.cylinder(*self.point(u, v), LEVEL + h, r, height, color)

    def beam(self, start, end, r, color):
        self.g.beam(self.world(*start), self.world(*end), r, color)

    def fabric(self, triangles, outline, h, thickness, color):
        """Motorul 0bf2ab3 poate înclina pânza. Interfața minimă păstrează tivul în plan."""
        panel = getattr(self.g, "panel", None)
        if panel is None:
            self.slab(outline, h, thickness, color)
        else:
            for triangle in triangles:
                panel([self.world(*p) for p in triangle], thickness, color)

    def slab(self, points, h, height, color):
        # Contururi în sens trigonometric, cu ultimul segment implicit.
        area2 = sum(x * v - u * z for (x, z), (u, v) in zip(points, points[1:] + points[:1]))
        if area2 < 0:
            points = reversed(points)
        self.g.prism([self.point(*p) for p in points], LEVEL + h, height, color)
