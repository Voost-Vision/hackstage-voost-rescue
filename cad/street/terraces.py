"""Mobilier și vegetație selectate la pozițiile din curțile studioului."""

from math import cos, tau

from .geometry import BONE, LEVEL, STEEL, Frame, group, polar


def _shade(scene, x):
    g = group(scene, f"umbrar-{x}", f"Umbrar hexagonal · X {x} m",
              "street/garden.js · MASURATORI D, P, V", "photo")
    f = Frame(g, x, -19.54)
    f.column(0, 0, 0, .44, 3.98, "#f5f4ed")
    f.column(0, 0, 3.98, .88, .074, "#c4d1d6")
    for i in range(6):
        a = i * tau / 6
        f.beam((*polar(.87, a), 4.05), (*polar(3.9, a), 6.25), .0395, "#c4d1d6")
        # Tivul se retrage între vârfuri. Proiecția rămâne în hexagon.
        ca, sa = polar(1, a + tau / 12)
        ribbon = [(.79 * ca, .79 * sa)]
        for t in (-1, -.5, 0, .5, 1):
            u, v = 3.75 * cos(tau / 12) - .17 * (1 - t * t), t * 1.875
            ribbon.append((u * ca - v * sa, u * sa + v * ca))
        cloth = [(*ribbon[0], 4.075), (*ribbon[1], 6.1), (*ribbon[-1], 6.1)]
        f.fabric([cloth], ribbon, 6.04, .06, "#ffcb82")


def _trees(g, centers, base=0):
    for i, (x, z) in enumerate(centers):
        # Coroana stilizată are o amprentă mai mică pe frontul vitrinelor.
        young = z == -39.55
        height = (4.8 if young else 5.9) + .22 * (i % 4)
        width = 1.32 if young else 1.89
        g.cylinder(x, z, LEVEL + base, .11 if young else .19, height * .58 - base, "#694e37")
        points = []
        for j in range(16):
            radius = width * (.72 if j % 2 else 1)
            u, v = polar(radius, j * tau / 16 + i)
            points.append((x + u, z + v))
        g.prism(points, LEVEL + height * .58, height * .42, ("#55854f", "#79a64f", "#336d54")[i % 3])


def _table(g, x, z, parasol=False):
    g.cylinder(x, z, LEVEL, .064, .76, STEEL)
    g.cylinder(x, z, LEVEL + .76, .645, .084, BONE)
    if parasol:
        g.cylinder(x, z, LEVEL + .844, .036, 1.476, STEEL)
        g.cylinder(x, z, LEVEL + 2.32, 1.58, .13, "#307576")


def promenade(scene):
    for x in (82, 110, 161, 196):
        _shade(scene, x)

    g = group(scene, "lampi", "Promenadă · felinare", "street/garden.js · terraces")
    for x in (7, 33, 54, 74, 98, 121, 145, 171, 192, 218, 238):
        for z, side in [(-35.74, 1), (-22.23, -1)]:
            g.box(x, z, LEVEL, .105, .105, 5.49, STEEL)
            g.box(x + side * .85, z, LEVEL + 5.49, 1.8, .14, .084, BONE)

    g = group(scene, "terase", "Terasele de vest și de est", "street/garden.js · terraces")
    for x in (10, 27, 57, 78, 88, 105, 122, 131, 152, 177, 200, 210, 231):
        g.box(x, -36.23, LEVEL, 2.54, .522, .499, "#f5f3ed")
    for x in (7, 13, 22, 61, 68, 76, 90.68, 101, 118, 146, 170, 182, 214, 224):
        g.box(x, -36.57, LEVEL, 1.46 if x == 76 else 2.54, .88, .75, "#819749")
    for x in (6, 18, 26, 58, 64, 70, 88, 95, 101, 119, 127, 144, 151, 179, 187, 209, 217, 222, 239):
        _table(g, x, -20.43)
    _trees(g, [(x, -39.55) for x in (29, 72.1, 95.3, 114.3, 141, 163.7, 189, 220, 241)])
    _trees(g, [(x, -18.63) for x in (9, 32, 76.5, 104.7, 135, 167, 201.7, 234)])


def _canopy(g, x, z):
    f = Frame(g, x, z)
    # Pe bulevard, platforma estică din nord lasă loc jardinierei de la X=148.
    if (x, z) == (140, -119):
        f.slab([(-7.45, -5.41), (7.45, -5.41), (7.45, .55), (7, .55), (7, 2.05),
                (7.45, 2.05), (7.45, 5.41), (-7.45, 5.41)], 0, .0665, "#af805c")
    else:
        f.box(0, 0, 0, 14.9, 10.82, .0665, "#af805c")
    # Colțurile opuse sunt la aceeași cotă. Pânza coboară la mijloc.
    corners = [(-6.85, -4.84, 7.02), (6.85, -4.84, 3.74),
               (6.85, 4.84, 7.02), (-6.85, 4.84, 3.74)]
    triangles = []
    rim = []
    for side, (x0, z0, h) in enumerate(corners):
        top = h if hasattr(g, "panel") else 5.38
        f.column(x0, z0, .0665, .099, top - .0665, STEEL)
        triangles.append([corners[side - 1], corners[side], (0, 0, 4.36)])
        for j in range(8):
            t = j / 4 - 1
            u, v = [(t, -1), (1, t), (-t, 1), (-1, -t)][side]
            rim.append((u * (5.43 + 1.42 * v * v), v * (3.8 + 1.04 * u * u)))
    f.fabric(triangles, rim, 5.38, .055, "#f2dda7")


def courts(scene):
    g = group(scene, "nord", "Curțile de nord · terase", "street/courts.js · northCourt")
    for x, z in [(-63, -143), (-13, -143), (82, -143), (135, -143), (-61, -168), (140, -119)]:
        _canopy(g, x, z)
    _trees(g, [(x, -155) for x in (-77, 11, 100)])
    _trees(g, [(x, -133.6) for x in (-37, 55, 150)])
    for x in (-72, 58, 113):
        _table(g, x, -151, True)

    g = group(scene, "alee", "Aleea modei · terasă", "street/courts.js · textileCourt")
    _canopy(g, 17, -59)
    _trees(g, [(x, -68) for x in (33, 54, 108, 163)])
    for x in (88, 151):
        _table(g, x, -69, True)

    g = group(scene, "arc", "Terasele de pe arc", "street/courts.js · eastCourt")
    _canopy(g, 218, 20)
    _trees(g, [(195, -57), (231, 30)])
    for x in (202, 234):
        _table(g, x, 20, True)

    g = group(scene, "gradini", "Grădinile laterale · rond și peluze", "street/courts.js · gardens")
    _canopy(g, 17, 5)
    f = Frame(g, 89, 16)
    for triangle in [[(57, -1), (83, 15), (57, 36)], [(66, -2), (108, -2), (89, 12)],
                     [(66, 40), (89, 20), (114, 40)], [(119, 36), (95, 16), (119, -1)]]:
        g.prism(triangle, LEVEL, .009, "#819749")
    f.column(0, 0, 0, 3.61, .14, BONE)
    f.column(0, 0, .14, 3.24, .04, "#538957")
    _trees(g, [(89, 16)], base=.18)
    _trees(g, [(6, 36), (33, 18), (128, 42), (177, 21)])
