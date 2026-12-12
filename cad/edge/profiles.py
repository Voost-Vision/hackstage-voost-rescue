"""Profile folosite la pereți, marcaje și acoperișuri."""


def ribs(count, pitch, thickness, web, width):
    """Contur în plan al unei benzi pe axa Z cu nervuri transversale simetrice.

    Cele count intervale au count + 1 nervuri. O singură muchie de
    întoarcere la fiecare extremitate ține conturul simplu, fără goluri.
    """
    a, b = thickness / 2, web / 2
    half = width / 2
    start = -count * pitch / 2
    right = [(half, start - a)]
    for i in range(count):
        hi = start + i * pitch + a
        lo = start + (i + 1) * pitch - a
        right.extend([(half, hi), (b, hi), (b, lo), (half, lo)])
    right.append((half, -start + a))
    return right + [(-x, z) for x, z in reversed(right)]


def slopes(g, x, z, width, depth, eave, ridge, color, thickness):
    """Două panouri triunghiulare pe fiecare apă, cu grosime verticală."""
    for left, right, low, high in ((x - width / 2, x, eave, ridge),
                                   (x, x + width / 2, ridge, eave)):
        a = (left, z - depth / 2, low)
        b = (right, z - depth / 2, high)
        c = (right, z + depth / 2, high)
        d = (left, z + depth / 2, low)
        g.panel([a, b, c], thickness, color)
        g.panel([a, c, d], thickness, color)


def gable(g, x, z, width, depth, eave, ridge, color, layers):
    """Acoperiș în două ape, discretizat când motorul oferă doar extrudări drepte."""
    if hasattr(g, "panel"):
        thickness = .06
        slopes(g, x, z, width, depth, eave - thickness, ridge - thickness, color, thickness)
        for side in (-1, 1):
            end = z + side * depth / 2
            # Vârful frontonului este retras pentru o proiecție cu arie pozitivă.
            g.panel([(x + side * width / 2, end, eave - thickness),
                     (x - side * width / 2, end, eave - thickness),
                     (x, end - side * .06, ridge - thickness)], thickness, color)
    else:
        step = (ridge - eave) / layers
        for i in range(layers):
            g.box(x, z, eave + step * i, width * (1 - i / layers), depth, step, color)
    for end in (z - depth / 2, z + depth / 2):
        for side in (-1, 1):
            g.beam((x + side * width / 2, end, eave), (x, end, ridge), .055, "#69757a")
