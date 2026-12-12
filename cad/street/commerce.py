"""Amprentele comerciale din e55873a. Pivotul este mijlocul pragului."""

from .geometry import BONE, GLASS, STEEL, WOOD, Frame, group

# Număr în legendă, denumire de lucru, X, Z, lățime, tip de acoperiș, tencuială, profil.
FRONT = (
    (49, "Nisip fin", 17, -73, 16, 2, "#e4b77b", "#275754"),
    (55, "Val de seară", 14, -40, 20, 1, "#386577", "#f49365"),
    (18, "Jar și sare", 62, -39, 15, 3, "#d04b23", "#ec6a27"),
    (19, "Caisă", 83, -38.8, 18, 0, "#f09b15", "#fab121"),
    (20, "Marea mică", 105, -40, 12, 2, "#b9162b", "#d62935"),
    (51, "Ora albastră", 125, -39, 16, 1, "#243650", "#69979c"),
    (21, "Frunză", 152, -38.6, 16, 0, "#ffb797", "#2d726b"),
    (41, "Coajă", 175, -39, 19, 3, "#ba381f", "#ec6e2d"),
    (42, "Sâmbure", 205, -40, 20, 2, "#e99879", "#743c41"),
    (43, "Lună plină", 231, -39, 13, 1, "#344c61", "#e6a28d"),
    (48, "Foc domol", 19, 16, 21, 3, "#d58459", "#622e35"),
    (52, "Rouă", 21, -17.8, 15, 0, "#569990", "#fea052"),
    (44, "Felie de soare", 65, -17.2, 19, 1, "#275365", "#ff865a"),
    (45, "Viorea", 94, -17, 18, 2, "#e6976e", "#3f4358"),
    (46, "Zori de zi", 123, -18, 17, 0, "#ffcd88", "#bb5142"),
    (47, "Cimbru", 147, -17, 16, 3, "#885149", "#3e5557"),
    (40, "Strop", 184, -17.5, 18, 1, "#525676", "#eba268"),
    (53, "Spumă de mare", 215, -17, 22, 2, "#f4dfa9", "#458578"),
)


def _shell(f, width, depth, opening, recess, height, wall, bevel=False):
    """Un singur perete în U lasă nișa de servire deschisă."""
    a, b = width / 2, opening / 2
    corner = [(-a, -depth + 1.8), (-a + 1.1, -depth)] if bevel else [(-a, -depth)]
    f.slab(corner + [(a, -depth), (a, 0), (b, 0),
            (b, -recess), (-b, -recess), (-b, 0), (-a, 0)], 0, height, wall)


def _pergola(f, span, top, color, bevel):
    # Traversele și grinda din spate sunt solidare. Golurile rămân deschise.
    side = span / 2
    for u in (-side + .1, side - .1):
        for v in (-8, .03):
            inset = .75 if bevel and u < 0 and v < 0 else 0
            f.box(u + inset, v, 3.425, .2, .2, top - .12 - 3.425, color)
    comb = [(-side, -8.1), (side, -8.1), (side, -.07), (side - .2, -.07),
            (side - .2, -7.9)]
    for i in range(7, -8, -1):
        x = i * span / 16
        comb.extend([(x + .059, -7.9), (x + .059, -.07), (x - .059, -.07), (x - .059, -7.9)])
    comb.extend([(-side + .2, -7.9), (-side + .2, -.07), (-side, -.07)])
    f.slab(comb, top - .12, .24, color)
    f.box(0, .03, top - .12, span, .2, .24, color)
    f.box(0, -.07, 3.425, span - .4, .18, .73, color)


def shops(scene):
    for number, name, x, z, width, style, wall, trim in FRONT:
        key = "cafea" if number > 48 else "mancare"
        source = "street/shops.js" + (" + MASURATORI R" if style == 3 else "")
        g = group(scene, f"{key}-{number}", f"Stand {number} · {name}", source)
        f = Frame(g, x, z, 180 if z > -29 else 0)
        gap = min(8.5, width * .55) if style == 1 else width * .69
        # La Nisip fin colțul de nord-vest ocolește nervurile cupolei vecine.
        bevel = number == 49
        _shell(f, width, 8.54, gap, 2.51, 3.035, wall, bevel)
        f.box(0, -.3, 0, gap, .85, 1.09, WOOD if style != 1 else trim)
        if bevel:
            a = width / 2 + .16
            f.slab([(-a, -6.45), (-a + 1.31, -8.605), (a, -8.605), (a, .405), (-a, .405)],
                   3.035, .39, trim)
        else:
            f.box(0, -4.1, 3.035, width + .32, 9.01, .39, trim)
        if style == 0:
            f.box(0, -4.13, 3.425, width - .36, 8.45, 1.11, wall)
        if style == 1:
            f.box(0, -5.7, 3.425, width - .93, 5.25, 2.995, GLASS)
            f.box(0, -5.19, 6.42, width - .22, 6.68, .285, trim)
            f.box(0, -.21, 3.425, width - .64, .1, 1.2, wall)
            f.box(0, 1.0725, 2.99, width + .72, 1.335, .44, STEEL)
        if style in (0, 2):
            f.box(0, .9375, 2.815, width + .11 if style == 0 else width - .2,
                  1.875, .13, trim if style == 0 else STEEL)
        if style >= 2:
            _pergola(f, width - .36, 6.48 if style == 2 else 5.82, STEEL if style == 2 else trim, bevel)
        if style == 3:
            f.box(.01 * gap, .244, 0, .18, .238, 3, "#596168")
            for ratio in (.14, .46, .56, .96):
                f.box((ratio - .5) * gap, .1, 1.09, gap * .073, .12, 1.84, STEEL)
            f.box(-gap / 4, .49, 3.02, gap / 2, .17, 1.92, trim)
        sign_width = .39 * gap if style == 3 else min(6.76, width * .47)
        sign_z = (.322, 1.842, .582, .622)[style]
        sign_h = (3.96, 3.77, 3.72, 4)[style]
        sign_d = (.227, .102, .177, .047)[style]
        height = min(sign_width * .19, 1.07) if style == 0 else sign_width * .19
        f.box(-gap / 4 if style == 3 else 0, sign_z - sign_d / 2, sign_h - height / 2,
              sign_width, sign_d, height, BONE)


def _inventory():
    # Număr, X, Z, rotație CAD, lățime, adâncime. Numerele de modă au prefix M.
    for i, x in enumerate((-72, -53, -34)):
        yield i + 1, x, -129.2, 180, 13, 8.4
    for i, x in enumerate((-33, -17, -1, 15, 60, 78, 96, 114, 132, 148)):
        yield i + 4, x, -165 + i % 3 * .8, 0, 14 + i % 3 * .45, 11
    for i, x in enumerate((-6, 14, 66, 85)):
        yield i + 14, x, -129.2, 180, 15, 8.4
    yield 54, 106, -128.4, 180, 16, 8.5
    yield "M1", 25, -129, 180, 6, 7
    yield "M2", 122, -129, 180, 10, 7

    for i in range(14):
        yield f"M{i + 6}", 58 + i * 9.25, -57.2, 180, 8.65, 6.6
    for i in range(8):
        yield f"M{27 - i}", 82 + i * 10.15, -80.4 + .12 * (i - 3) ** 2, 0, 9.5, 8
    yield 56, 63, -79, 0, 14, 10
    yield "M3", 169, -80, 5, 12, 8

    for i, (x, z, angle) in enumerate([(185, -78, 8), (200, -74, 19),
                                       (213, -69, 28), (225, -62, 36), (236, -54, 46)]):
        yield 22 + i, x, z, angle, 10.8, 9
    yield 27, 246, -29, 90, 12, 5
    yield 28, 246, -13, 90, 12, 5
    yield 50, 207, 4, 0, 14, 8
    yield "M4", 225, 4, 0, 12, 8
    yield "M5", 243, 1, 90, 10, 7
    for i in range(4):
        yield 29 + i, 243, 12 + 9.3 * i, 90, 8.7, 7
        yield 33 + i, 230 - i * 9.65, 37.5, 180, 9.1, 8
    for i in range(3):
        yield 37 + i, 194, 8 + 11.6 * i, -90, 10.8, 8


def stalls(scene):
    palettes = {
        "mancare": [("#963c32", "#fa9955"), ("#f5c686", "#275557"), ("#e77354", "#722f41"),
                    ("#215460", "#57b8ae"), ("#e4ab66", "#a84137")],
        "moda": [("#d6bddf", "#724b8a"), ("#244662", "#63c7c9"), ("#f6d8b8", "#d66f83"),
                 ("#45858d", "#c0ebe1"), ("#30345a", "#b889c3")],
        "cafea": [("#76504a", "#cf9259"), ("#124b50", "#e29b52")],
    }
    for code, x, z, yaw, width, depth in _inventory():
        textile = isinstance(code, str)
        n = int(code[1:]) if textile else code
        if textile:
            key, label = "moda", "Modă"
        elif n > 48:
            key, label = "cafea", "Cafenea sau bar"
        else:
            key, label = "mancare", "Mâncare"
        g = group(scene, f"{key}-{n}", f"{label} · {n}", "street/market.js + stalls.js")
        f = Frame(g, x, z, yaw)
        colors = palettes[key]
        wall, trim = colors[(n * 3 + n // 4) % len(colors)]
        height = 3.77 + n % 4 * .26 if textile else 4.29 + n % 3 * .38
        _shell(f, width, depth, width - .468, 1.4, 3, wall)
        if textile:
            f.box(0, -.77, 0, width - .5, 1.26, 3, GLASS)
        else:
            f.box(0, -.2, 0, width - .59, .87, 1.095, trim)
        # Aticul încorporează conturul firmei și streașina din plan.
        a, b = width / 2 + .14, min(width * .82, 6.1) / 2
        f.slab([(-a, -depth - .18), (a, -depth - .18), (a, .18), (b, .18),
                (b, .352), (-b, .352), (-b, .18), (-a, .18)],
               3, height + .085 - 3, trim)
        if n == 17 and not textile:
            f.box(0, .17, 1.095, 3.54, .79, .525, STEEL)
            for s in (-1, 1):
                f.column(s * .91, .16, 1.62, .31, .06, BONE)
                f.box(s * 2.47, .19, 1.095, .81, .72, 1.515, STEEL)
