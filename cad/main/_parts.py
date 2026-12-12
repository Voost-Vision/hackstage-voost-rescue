"""Repere și componente comune. Coordonate absolute (X, Z, înălțime)."""

AXIS = -140
FRONT = 142
FLOOR = 0.025
DECK = 2.18  # deasupra podelei

INK = "#151e29"
COAL = "#2c3b4a"
STEEL = "#526b7e"
ZINC = "#a9b9bd"
LIME = "#92bb50"
ICE = "#65e4ee"
AMBER = "#ffb453"
VIOLET = "#a792ff"


def stairs(g, x, z, base, width, run, rise, count):
    """Trepte dinspre public spre +Z. Ultima treaptă este la cota palierului."""
    tread = run / count
    for i in range(count):
        height = rise * (i + 1) / count
        g.box(x, z + (i + 0.5) * tread, base, width, tread, height, ZINC if i % 2 else STEEL)


def speakers(g, x, z, top, length):
    """Patru secțiuni suspendate, ultimele două retrase spre spate."""
    for i, retreat in enumerate((0, 0, 0.14, 0.54)):
        g.box(x, z + retreat, top - (i + 1) * length / 4,
              2.16, 1.17, length / 4, INK if i % 2 else "#222936")
