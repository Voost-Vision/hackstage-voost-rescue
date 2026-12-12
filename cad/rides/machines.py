"""Instalațiile din nord, în poziția de la începutul secvenței de studio."""

from math import atan, atan2, cos, degrees, sin, tau

from .common import (
    AMBER, CORAL, CREAM, FLOOR, ICE, INK, SIDES, STEEL, TEAL, UP, VIOLET,
    part, polygon, radial,
)

STEEL_RED = "#c0182c"
GREEN = "#16833d"


def platform(g, x, z, radius, trim):
    g.cylinder(x, z, FLOOR, radius, 0.51 - FLOOR, INK)
    g.hoop((x, z, 0.52), radius - 1.06, 0.08, UP, trim)


def pendulum(scene, x=-166, z=-137, pivot=19, length=15.5):
    g = part(scene, "pendul", "Pendul · portal și braț",
             "rides/COMPARATIE.md C, E, G · machines.js", "photo")
    platform(g, x, z, 14.2, CORAL)
    joint = pivot - 0.59 * length
    level = pivot - length
    for side in SIDES:
        for sign in SIDES:
            px, pz = x + sign * 4.9, z + side * 11.6
            shoulder = (px, pz, 3.9)
            g.box(px, pz, 0.51, 2.45, 2.45, 0.9, INK)
            g.cylinder(px, pz, 1.41, 0.57, 2.49, CREAM)
            g.beam(shoulder, (x, z + side * 1.53, pivot), 0.52, CREAM)
            g.beam((px + sign * 0.49, pz, 3.9),
                   (x + sign * 0.42, z + side * 1.56, pivot), 0.14, "#34fa87")
        g.box(x, z + side * 1.24, pivot, 0.2, 0.19, 1.5, STEEL)
    g.box(x, z, pivot + 1.335, 0.29, 4.76, 2.17, AMBER)
    g.beam((x, z - 2.14, pivot), (x, z + 2.14, pivot), 1, STEEL_RED)
    g.cylinder(x, z, joint, 0.57, pivot - joint, STEEL_RED)
    g.cylinder(x, z, joint - 0.605, 0.86, 1.21, INK)

    seats = part(scene, "banci", "Pendul · patru bănci cu centrul liber",
                 "rides/COMPARATIE.md C, E, F · machines.js", "photo")
    for i in range(4):
        angle = tau * i / 4
        yaw = -degrees(angle)
        apex = (*radial(x, z, angle, 3.84), level + 1.36)
        adjacent = (*radial(x, z, angle + tau / 4, 3.84), level + 1.36)
        seats.beam((*radial(x, z, angle, 0.32), joint), apex, 0.30, STEEL_RED)
        seats.beam(apex, adjacent, 0.075, STEEL_RED)
        seats.beam(apex, (*apex[:2], level - 0.63), 0.155, INK)
        seats.box(*radial(x, z, angle, 3.48), level - 0.69, 3.94, 0.99, 0.425, INK, yaw)
        seats.box(*radial(x, z, angle, 3.85), level + 0.355, 3.94, 0.22, 0.17, INK, yaw)
        for j in range(4):
            offset = (j - 1.5) * 0.97
            seats.box(*radial(x, z, angle, 3.70, offset), level - 0.465,
                      0.84, 0.30, 1.13, STEEL_RED, yaw)


def carousel(scene, x=-113, z=-129, crown=18, radius=5.45, rise=3.1, length=7.3):
    g = part(scene, "carusel", "Carusel cu leagăne · catarg și coroană",
             "rides/COMPARATIE.md B, E, H · machines.js", "photo")
    platform(g, x, z, 11.6, ICE)
    g.cylinder(x, z, 0.51, 1.76, 1.64, CREAM)
    for i in range(4):
        px, pz = radial(x, z, i * tau / 4, 0.96)
        g.cylinder(px, pz, 2.15, 0.127, 32.4 - 2.15, CREAM)
        g.beam((px, pz, 32.4), (x, z, 35), 0.075, CREAM)
    for height in (crown, crown + 1.98):
        g.cylinder(x, z, height, 1.54, 0.16, GREEN)

    pairs = part(scene, "leagane", "Carusel · zece leagăne duble",
                 "rides/machines.js · suspensii la 0,84 rad/s")
    # Poziția medie a perechii la t=0, presupunând rotație uniformă.
    angle = 0
    for _ in range(24):
        angle = atan(0.84**2 * (radius + length * sin(angle)) / 9.81)
    reach = radius + length * sin(angle)
    tip_h = crown + rise
    seat_h = tip_h - length * cos(angle)
    for i in range(10):
        az = tau * i / 10
        yaw = -degrees(az)
        tip = (*radial(x, z, az, radius), tip_h)
        for side in SIDES:
            g.beam((*radial(x, z, az, 1.41), crown + 1.07 + 0.99 * side),
                   tip, 0.095, GREEN)
            # Centrele șezuturilor urmăresc înclinarea. Plăcile sunt orizontale.
            r = reach + 0.46 * side * cos(angle)
            h = seat_h + 0.46 * side * sin(angle)
            px, pz = radial(x, z, az, r)
            pairs.beam(tip, (px, pz, h), 0.038, STEEL)
            pairs.box(px, pz, h - 0.075, 0.74, 0.83, 0.15, GREEN, yaw)
        pairs.box(*radial(x, z, az, reach, -0.32), seat_h - 0.32,
                  0.16, 1.61, 1.4, GREEN, yaw)


def bumper_cars(scene, x=-119, z=-171.3):
    track = part(scene, "pista", "Mașinuțe electrice · pistă și copertină",
                 "rides/machines.js · pista de 33 × 21 m")
    track.box(x, z, FLOOR, 33, 21, 0.51 - FLOOR, "#496978")
    for side in SIDES:
        track.box(x + 16.23 * side, z, 0.51, 0.52, 20.25, 0.5, CORAL)
        track.box(x, z + 10.15 * side, 0.51, 33, 0.52, 0.5, CORAL)
        for i in range(-2, 3):
            track.cylinder(x + 8 * i, z + 10.15 * side, 1.01, 0.13, 4.30, CREAM)
        track.box(x, z + 11 * side, 5.185, 35.04, 0.23, 0.81, TEAL)
    for i, color in enumerate((CORAL, CREAM, TEAL)):
        track.box(x, z, 5.31 + i * 0.67, 35.04, 22 * (3 - i) / 3, 0.67, color)

    cars = part(scene, "masinute", "Mașinuțe electrice · două șiruri eliptice",
                "rides/NOTES.md · 12 vehicule ilustrative la t=0")
    for count, rx, rz, direction in ((8, 13, 7, 1), (4, 7, 3, -1)):
        for i in range(count):
            angle = tau * i / count
            px, pz = x + rx * sin(angle), z + rz * cos(angle)
            heading = atan2(direction * rx * cos(angle), -direction * rz * sin(angle))
            yaw = -degrees(heading)
            cars.box(px, pz, 0.51, 1.52, 2.21, 0.39, INK, yaw)
            cars.box(px, pz, 0.90, 1.38, 2.06, 0.32, (ICE, CORAL, AMBER, VIOLET)[i % 4], yaw)
            cars.box(*radial(px, pz, heading, -0.56), 1.22, 1.12, 0.24, 0.545, INK, yaw)


def plazas(scene):
    g = part(scene, "terase", "Terasele roții · umbrele și jardiniere",
             "rides/index.js și plazas.js · mobilier estimat")
    for center in (-182, -93):
        for side in SIDES:
            g.cylinder(center + side * 12, -72, FLOOR, 1.49, 1, TEAL)
            for sign in SIDES:
                x, z = center + side * 6, -72 + sign * 7
                g.cylinder(x, z, FLOOR, 0.077, 3.91, STEEL)
                g.cylinder(x, z, 0.845, 1.23, 0.13, CREAM)
                g.prism(polygon(x, z, 2.94, 12), 2.77, 0.24, CORAL if side == sign else TEAL)

    north = part(scene, "standuri", "Jocurile din nord · cinci standuri",
                 "rides/index.js și plazas.js · standuri ilustrative")
    z = -178
    for i, color in enumerate((CORAL, TEAL, VIOLET, AMBER, CORAL)):
        x = -171 + (i - 2) * 7.64
        walls = [(-3.63, -2.61), (3.63, -2.61), (3.63, 2.61), (3.46, 2.61),
                 (3.46, -2.38), (-3.46, -2.38), (-3.46, 2.61), (-3.63, 2.61)]
        north.prism([(x + u, z + v) for u, v in walls], FLOOR, 3.96 - FLOOR, INK)
        north.box(x, z + 2.45, FLOOR, 7.28, 0.57, 1.21, color)
        north.box(x, z, 3.96, 7.48, 6.32, 0.8, color)
        north.box(x, z, 4.76, 7.48, 3.16, 0.83, CREAM)
    for side in SIDES:
        north.cylinder(-171 + 22 * side, z + 5, FLOOR, 1.49, 1, TEAL)
