"""Convenții comune pentru sectorul de atracții. Toate punctele sunt (X, Z, H)."""

from math import cos, sin, tau

FLOOR = 0.025
SIDES = (-1, 1)
UP = (0, 0, 1)

INK = "#112534"
STEEL = "#889da1"
TEAL = "#126574"
CREAM = "#f5f2e9"
CORAL = "#e84d4e"
ICE = "#19dcff"
AMBER = "#ff9430"
VIOLET = "#81479e"


def part(scene, key, name, source, confidence="estimate"):
    return scene.group("rides-" + key, name, "both", confidence, source)


def radial(x, z, angle, radius, offset=0):
    """Unghi în radiani de la +Z spre +X. Decalajul urmează tangenta."""
    return (x + radius * sin(angle) + offset * cos(angle),
            z + radius * cos(angle) - offset * sin(angle))


def polygon(x, z, radius, sides):
    return [(x + radius * cos(tau * i / sides), z + radius * sin(tau * i / sides))
            for i in range(sides)]
