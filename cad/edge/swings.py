"""Turn cu leagăne în poziția de la secunda zero din studio."""

from math import atan, cos, degrees, sin, tau


X, Z = -113, -129
WHITE = "#f5f2e9"
GREEN = "#16833d"
STEEL = "#889da1"


def _point(angle, r, h, lateral=0):
    """Unghi măsurat dinspre +Z, cu translație tangențială opțională."""
    return (X + r * sin(angle) + lateral * cos(angle),
            Z + r * cos(angle) - lateral * sin(angle), h)


def _mast(g):
    radius = 11.6
    g.cylinder(X, Z, .025, radius, .405, "#112534")
    g.cylinder(X, Z, .43, radius - .09, .08, STEEL)
    g.hoop((X, Z, .53), radius - 1.06, .08, (0, 0, 1), "#19dcff")
    for i in range(3):
        g.box(X, Z + radius + .88 - .36 * i, .025, 3.1, .38, .165 + .16 * i, WHITE)
    g.cylinder(X, Z, .51, 1.76, 1.64, WHITE)
    # Patru montanți pe cercul de 0,96 m, cu diagonale alternante.
    step = (32.4 - 2.15) / 4
    for i in range(4):
        a, b = i * tau / 4, (i + 1) * tau / 4
        top = _point(a, .96, 32.4)
        g.beam(_point(a, .96, 2.15), top, .127, WHITE)
        g.beam(top, (X, Z, 35), .053, WHITE)
        for j in range(4):
            low, high = (a, b) if j % 2 == 0 else (b, a)
            g.beam(_point(low, .96, 2.15 + j * step),
                   _point(high, .96, 2.15 + (j + 1) * step), .071, WHITE)
    g.cylinder(X, Z, 34.86, .2, .43, "#ffdc92")


def _crown(g):
    hub, speed, length, reach, rise = 18, .84, 7.3, 5.45, 3.1
    # Echilibru al unui pendul conic. Ținem seama și de raza brațului.
    tilt = 0
    for _ in range(32):
        tilt = atan(speed**2 * (reach + length * sin(tilt)) / 9.81)
    c, t = cos(tilt), sin(tilt)
    seat_r, seat_h = reach + length * t, hub + rise - length * c
    for h in (hub, hub + 1.98):
        g.cylinder(X, Z, h, 1.54, .16, GREEN)
    for i in range(10):
        angle = tau * i / 10
        tip = _point(angle, reach, hub + rise)
        for h in (hub + .07, hub + 2.10):
            g.beam(_point(angle, 1.41, h), tip, .095, GREEN)
        # Cele două șezuturi au centrele pe aceeași rază, la cote diferite.
        # Spătarul înclinat le leagă și primește cablurile.
        ends = []
        for side in (-1, 1):
            seat = _point(angle, seat_r + side * .46 * c, seat_h + side * .46 * t)
            x, z, h = seat
            g.box(x, z, h - .075, .74, .83 * c, .15, GREEN, -degrees(angle))
            back = _point(angle, seat_r + side * .80 * c, seat_h + side * .80 * t + .23, -.32)
            g.beam(tip, back, .028, STEEL)
            ends.append(back)
        g.beam(*ends, .21, "#125930")


def swings(s):
    _mast(s.group("edge-turn", "Turnul cu leagăne · platformă și catarg", "both", "estimate",
                  "rides/machines.js · swings, catarg de 35 m"))
    _crown(s.group("edge-leagane", "Coroană cu zece brațe și leagăne duble", "both", "photo",
                    "rides/COMPARATIE.md · B, E și H"))
