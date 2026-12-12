"""Plan de referință, fără corpuri comerciale plasate speculativ."""

from shapely import LineString, Polygon, box, constrained_delaunay_triangles, get_parts

from ..model import Scene
from .osm import pavement, reference
from .studies import site_model


def lay(g, shape, h, depth, color):
    for pg in get_parts(shape):
        if pg.geom_type != "Polygon" or pg.area < 0.00001:
            continue
        if pg.interiors:
            lay(g, constrained_delaunay_triangles(pg), h, depth, color)
            continue
        coords = list(pg.exterior.coords)[:-1]
        g.prism([(x, -y) for x, y in coords], h, depth, color)


def promenade(data=None):
    data = data or reference()
    s = Scene()
    s.sector = "mapping"
    shape = pavement(data)
    group = s.group(
        "osm-pavaj",
        "Pavaj pietonal · 18 insule",
        "both",
        "estimate",
        f"OpenStreetMap · relation 21157604 v1 · 28 iulie 2026 · {shape.area:,.2f} m²".replace(
            ",", " "
        ).replace(".", ",")
        + " · grosime grafică de 10 mm",
    )

    def flip(ring):
        return [(x, -y) for x, y in ring.coords]

    group.perforated(flip(shape.exterior), [flip(r) for r in shape.interiors], 0.001, 0.010, "#e6b476")
    return s


def context():
    # Pe verticală sunt foi distanțate grafic, nu un profil de teren măsurat.
    s = Scene()
    s.sector = "mapping"
    base = site_model().groups["dtac-contur"]
    base.parts[0].color = "#e8e1cd"
    s.groups[base.id] = base
    groups = {}
    viewport = box(-410, -360, 360, 485)
    data = reference()
    s.groups.update(promenade(data).groups)
    for way in data["ways"]:
        layer = way["layer"]
        if layer in ("venue", "paving"):
            continue
        coords = way["local"]
        i = way["id"]
        source = f"OpenStreetMap · way {i} v{way['version']} · {way['date']}"
        if layer == "street":
            name = "Henri Coandă" if i == 223104038 else "Emil Costinescu"
            g = s.group(
                "cale-" + str(i),
                name,
                "both",
                "estimate",
                source + " · PUZ p. 12 · două benzi de cca 3 m, trotuare de 0,50 m",
            )
            axis = LineString(coords).intersection(viewport)
            lane = axis.buffer(3, cap_style="flat", join_style="mitre")
            curb = axis.buffer(3.5, cap_style="flat", join_style="mitre").difference(
                axis.buffer(3, cap_style="square", join_style="mitre")
            )
            lay(g, lane, 0.001, 0.012, "#7f9094")
            lay(g, curb, 0.001, 0.028, "#aab5b7")
        elif layer in ("rail", "track"):
            axis = LineString(coords).intersection(viewport)
            track = layer == "track"
            name = "Drum de exploatare · profil de 7,5 m" if track else "Ax feroviar · vest"
            src = source + (
                " · PUZ pp. 12–13 · identificare de lucru De312" if track else " · bandă grafică de 2 m"
            )
            g = s.group("osm-" + layer, name, "both", "estimate", src)
            lay(
                g,
                axis.buffer(3.75 if track else 1, cap_style="flat", join_style="mitre"),
                0.002,
                0.013,
                "#b2a593" if track else "#243e50",
            )
        elif layer == "camp":
            g = s.group("osm-camping", "Camping cartografiat", "both", "estimate", source)
            lay(g, Polygon(coords), 0, 0.014, "#b5cda9")
        else:
            if layer not in groups:
                name, src = (
                    ("Spații verzi · OSM", "28 de poligoane")
                    if layer == "green"
                    else ("Axe pietonale · OSM", "19 trasee · trasare grafică de 2 m, lățimi necunoscute")
                )
                groups[layer] = s.group("osm-" + layer, name, "both", "estimate", "OpenStreetMap · " + src)
            if layer == "green":
                lay(groups[layer], Polygon(coords), 0, 0.018, "#7eaf89")
            else:
                axis = LineString(coords).intersection(viewport)
                lay(
                    groups[layer],
                    axis.buffer(1, cap_style="flat", join_style="mitre"),
                    0.03,
                    0.012,
                    "#437579",
                )
    return s
