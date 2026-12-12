"""Machete comparative. Nu alocăm un C din tabel unui stand fără o adresă verificată."""

from math import sqrt

from ..edge.profiles import slopes
from ..model import Scene
from . import project

PALETTE = {
    "Comerț/Servicii": "#387f80",
    "WC": "#507dbb",
    "Administrativ": "#bd783f",
    "Divertisment": "#975b8d",
}


def schedule_model():
    s = Scene()
    s.sector = "catalog"
    for i, r in enumerate(project()["buildings"]):
        area, h = float(r["AC_m2"]), float(r["Hmax_m"])
        kind = r["functiune"]
        # Pătratul echivalent are exact aria din rând. Poziția codifică numărul de ordine.
        a = sqrt(area)
        g = s.group(
            "echivalent-" + r["corp"].lower(),
            r["corp"] + " · " + kind,
            "both",
            "estimate",
            f"GRIDPOLIS p. {r['pagina']} · AC {area:.2f} m² · Hmax {h:.2f} m · pătrat echivalent, fără amplasare",
        )
        g.box((i % 10 - 4.5) * 38, (i // 10 - 3) * 38, 0, a, a, h, PALETTE[kind])
    return s


def site_model():
    s = Scene()
    s.sector = "project"
    g = s.group(
        "dtac-contur",
        "Amplasamentul proiectului · suport convențional de 10 mm",
        "both",
        "estimate",
        "GRIDPOLIS pp. 26–27 · 124 de puncte · Z convențional",
    )
    g.prism([(x, -y) for x, y in project()["local"][:-1]], -0.01, 0.01, "#92b9a2")
    return s


def market_model():
    # O dimensiune liberă. Suprafața și panta vin din document, proporția din studiu.
    width = 16
    depth = 1211.60 / width
    half = width / 2
    eave = 6.50
    ridge = eave + half * 0.325
    wall = 0.05
    s = Scene()
    s.sector = "retail"

    def group(key, name, source):
        return s.group("retail-" + key, name, "both", "estimate", source)

    g = group("placa", "Placă din beton armat", "Arhi-Tem p. 6 · grosime de studiu 0,20 m")
    g.box(0, 0, -0.2, width, depth, 0.2, "#bab5ae")
    g.box(half + 5.25, 0, -0.2, 6, 12.5, 0.2, "#bab5ae")
    g = group("pereti", "Închideri perimetrale", "Arhi-Tem p. 6 · panou de 50 mm · goluri ipotetice")
    for sign in (-1, 1):
        g.box(sign * (half - wall / 2), 0, 0, wall, depth, eave, "#d9dece")
        for side in (-1, 1):
            end = sign * (depth - wall) / 2
            g.box(side * (half - wall + 2) / 2, end, 0, half - wall - 2, wall, eave, "#ece4d9")
        g.box(0, end, 3, 4, wall, eave - 3, "#446675")
    g = group("cadre", "Cadre metalice", "Pas și secțiune de reprezentare · număr convențional")
    for i in range(16):
        z = (i / 15 - 0.5) * (depth - 0.36)
        for side in (-1, 1):
            x = side * (half - wall - 0.10)
            g.box(x, z, 0, 0.2, 0.16, eave - 0.15, "#496d73")
            g.beam((x, z, eave - 0.15), (0, z, ridge - 0.20), 0.078, "#496d73")
    g = group("pvc", "Membrană dublă · două ape", "Arhi-Tem p. 6 · pantă 32,5 % · separare schematică")
    for lift in (0, 0.05):
        slopes(g, 0, 0, width, depth, eave + lift, ridge + lift, "#66a39b" if lift else "#e2d3bb", 0.004)
    for i in range(6):
        g = group(
            f"anexa-{i + 1}",
            "Container " + str(i + 1),
            "Decizia 116 p. 2 · 6 × 2,50 × 2,40 m · dispunere de studiu",
        )
        g.box(half + 5.25, (i % 5 - 2) * 2.5, 2.4 * (i // 5), 6, 2.5, 2.4, "#bf8563" if i == 5 else "#4b6c82")
    return s


def studies():
    return {
        "Teren-124-local": site_model(),
        "Catalog-67-fara-amplasare": schedule_model(),
        "Magazin-studiu": market_model(),
    }
