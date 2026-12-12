"""Profilele rampelor. Nodurile sunt perechi (Z, înălțime) în metri."""

from .common import CREAM, FLOOR, INK, SIDES, STEEL, UP, part

SOURCE = "playground.js · hype/NOTES.md A, 04, 06 și 09"
RED = "#da133a"
BLUE = "#0674cf"
TURQUOISE = "#15dac0"


def ribbon(g, left, right, nodes, color, thickness=0.1):
    """Primitiva opțională panel din motor acoperă intervalul dintre cele două margini."""
    for (z0, h0), (z1, h1) in zip(nodes, nodes[1:]):
        if hasattr(g, "panel"):
            a, b = (left, z0, h0 - thickness), (right, z0, h0 - thickness)
            c, d = (right, z1, h1 - thickness), (left, z1, h1 - thickness)
            g.panel([a, b, c], thickness, color)
            g.panel([a, c, d], thickness, color)
        else:
            for x in (left, right):
                g.beam((x, z0, h0), (x, z1, h1), thickness, color)


def rib(g, x, nodes, radius, color):
    for (z, h), (end, top) in zip(nodes, nodes[1:]):
        g.beam((x, z, h + radius), (x, end, top + radius), radius, color)


def flumes(scene):
    g = part(scene, "rampe", "Hype Play · rampe și canale cu saltele", SOURCE)
    profiles = (
        (146.10, 154.84, "#ffd321", ((69, 11.9), (77, 9.42), (88, 6.49), (93, 6.27), (98, 6.98))),
        (155.75, 159.88, RED, ((69, 12.3), (71, 11.53), (83, 2.5), (87, 3.65),
                               (92, 0.64), (98, 3.47))),
        (180.17, 186.21, CREAM, ((69, 13.8), (71, 12.95), (80, 1.83), (84, 0.45), (89, 4.05))),
    )
    for left, right, color, nodes in profiles:
        ribbon(g, left, right, nodes, color)
        for z, h in (nodes[2], nodes[-1]):
            g.cylinder((left + right) / 2, z, FLOOR, 0.14, h - FLOOR, INK)

    for x, height, color, offset in ((171, 14.4, RED, 1.4), (175.05, 13.43, BLUE, 0)):
        nodes = [(69, height), (70, height - 0.43), (76 + offset, 3.54),
                 (79.7 + offset, 1.1), (81.3 + offset, 1.62)]
        ribbon(g, x - 1.11, x + 1.11, nodes, color)
        g.hoop((x, 69, height + 0.88), 1.025, 0.09, (0, 1, 0), color)
        g.box(x, 87.7 + offset, FLOOR, 3.04, 12.94, 1.325 - FLOOR, color)
        g.cylinder(x, 76 + offset, FLOOR, 0.10, 3.54 - FLOOR, INK)

    waves = part(scene, "piste", "Hype Play · patru piste cu două paliere", SOURCE, "photo")
    nodes = ((69, 9.95), (76, 7.25), (77, 7.18), (84, 4.12), (85.2, 4.03), (94, 0.23), (98, 0.23))
    ribbon(waves, 160.63, 167.37, nodes, "#e3b7b9")
    for x in (162.4, 164, 165.6):
        rib(waves, x, nodes, 0.2075, "#522637")
    for z, h in (nodes[1], nodes[3]):
        waves.box(164, z, FLOOR, 6.45, 0.13, h - FLOOR, INK)
    waves.box(164, 100.1, FLOOR, 6.76, 4.2, 0.214 - FLOOR, INK)

    bowl = part(scene, "cupa", "Hype Play · canal cu cupă", SOURCE)
    x, z = 191.35, 85
    ribbon(bowl, x - 1.30, x + 1.30, [(69, 12.2), (71, 11.63), (78, 5.25), (81.06, 3.87)], TURQUOISE)
    levels = ((0.68, 2.1), (2.5, 2.69), (4.2, 3.98), (4.53, 4.69))
    for r, h in levels:
        bowl.hoop((x, z, h), r, 0.12, UP, TURQUOISE)
    for side in SIDES:
        bowl.cylinder(x + side * 2.5, z, FLOOR, 0.14, 2.69 - FLOOR, INK)
        for (r, h), (end, top) in zip(levels, levels[1:]):
            bowl.beam((x + side * r, z, h), (x + side * end, z, top), 0.14, TURQUOISE)

    deck = part(scene, "platforma", "Hype Play · cele șapte plecări și terasa laterală", SOURCE)
    edges = (145.5, 155.35, 160.55, 167.5, 172.6, 177, 186.64, 193.12)
    for a, b, h in zip(edges, edges[1:], (11.9, 12.3, 9.95, 14.4, 13.43, 13.8, 12.2)):
        deck.box((a + b) / 2, 66.59, h - 0.43, b - a, 4.8, 0.42, INK)
        deck.box(a, 64.3, FLOOR, 0.2, 0.2, h + 1.5 - FLOOR, INK)
    deck.box(193.12, 64.3, FLOOR, 0.2, 0.2, 13.6 - FLOOR, INK)
    for x in (132, 141.55, 145):
        for z in (69.2, 91.7):
            deck.box(x, z, FLOOR, 0.19, 0.19, 8.96 - FLOOR, STEEL)
    deck.box(138.5, 80, 3.87, 13.6, 24.5, 0.32, INK)
    for z, d in ((73.57, 9), (85.57, 12.4)):
        deck.box(136.72, z, 8.775, 9.75, d, 0.29, CREAM)
    deck.box(143.63, 80, 8.545, 3.77, 24.5, 0.27, CREAM)


def pink_slides(scene, x=211, z=69):
    g = part(scene, "tobogane", "Hype Play · patru tobogane roz lângă cupola VR",
             "details.js · pavilions, ansamblul cupolei albe")
    g.box(x, z - 1.5, FLOOR, 11, 3, 9.17 - FLOOR, INK)
    g.box(x, z - 1.5, 9.17, 11.38, 3.2, 0.26, "#ffd39b")
    left = x - 5.3
    nodes = [(z + dz, h) for dz, h in ((0, 9.28), (9, 3.68), (15, 1.86),
                                       (19.2, 0.78733), (24, 0.48))]
    ribbon(g, left, left + 10.4, nodes, "#f1adbc")
    for i in (1, 2, 3):
        rib(g, left + i * 2.6, nodes, 0.206, CREAM)
    for pz, h in nodes[2:]:
        g.box(x - 0.10, pz, FLOOR, 10.4, 0.2, h - FLOOR, INK)
