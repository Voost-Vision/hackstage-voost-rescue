"""Planșe vectoriale A3. Unitățile hârtiei sunt mm, coordonatele modelului sunt m."""

from math import ceil, hypot
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

from .geo import parcel
from .model import EDITIONS
from .optics import audit
from .project import project
from .project.geodesy import geographic
from .project.osm import reference
from .project.sentinel import view
from .project.studies import PALETTE, market_model

INK = "#142e34"
GREEN = "#007767"
RED = "#b03a4d"
GOLD = "#b26e26"
GREY = "#546d71"
GRID = "#cddcd8"
PAPER = "#f3f7f5"
WHITE = "#ffffff"
SEA = "#497fa1"
BASE = "#e5ece8"
NORTH = geographic()[1]["bearing_deg"]
PLOT = project()
MAP = reference(PLOT)
RECT = (-260, -200, 260, 200)
FONTS = Path("/usr/share/fonts/truetype/dejavu")


def ro(a, n=2):
    return f"{a:,.{n}f}".translate(str.maketrans(".,", ",."))


class Sheet:
    def __init__(self, c, n, kind, title, sub, scale=0, center=(0, 0), tick=0, north=True):
        self.c = c
        self.scale = scale
        self.center = center
        self.k = 1000 / (scale or 1)
        self.top = 252
        self.left = 14
        self.bottom = 30
        self.right = 308
        self.mx = 161
        self.my = 141
        self.n = n
        key = f"page{n}"
        c.bookmarkPage(key)
        c.addOutlineEntry(f"{n:02d}   {title}", key)
        c.scale(mm, mm)
        c.setLineJoin(1)
        c.setLineCap(1)
        self.rect(14, 278, 14, 9, INK)
        self.text(21, 280.8, f"{n:02d}", 10, WHITE, "B", "center")
        self.text(32, 281.2, "VOOST   /   ATLAS CAD    +    COSTINEȘTI   2026", 9, GREEN, "B")
        self.text(406, 281.2, kind.upper(), 9, GREY, "M", "right")
        self.text(14, 262, title, 25, INK, "B")
        self.text(406, 263.3, sub, 11, GREY, "R", "right")
        self.line([(14, 22), (406, 22)], 0.27, INK)
        self.text(14, 13, "EXERCIȚIU", 9, RED, "B")
        self.text(
            40,
            13,
            "Studiu de reconstrucție   /   Fără utilizare în teren, pentru execuție sau intervenții.",
            9,
            GREY,
        )
        self.text(406, 13, f"A3    /    100%    /    12 DEC 2026    /    {n:02d}", 9, INK, "M", "right")
        self.rect(14, 30, 294, 222, PAPER)
        self.line([(314, 30), (314, 252)], 0.22, GRID)
        if scale:
            self.text(320, 246, "SCARĂ LA TIPĂRIRE A3", 8, INK, "B")
            self.text(320, 234, "1 : " + ro(scale, 0), 19, INK, "B")
            if north:
                c.saveState()
                c.translate(397, 239)
                c.rotate(NORTH)
                self.line([(0, 7), (-2.8, -5), (0, -3.5), (2.8, -5), (0, 7)], 0.2, INK, WHITE)
                self.line([(0, 7), (-2.8, -5), (0, -3.5)], 0.15, INK, INK)
                self.text(0, 8.5, "N", 8, INK, "B", "center")
                c.restoreState()
            if tick:
                width = tick * self.k
                for i in range(4):
                    self.rect(320 + i * width / 4, 225, width / 4, 1.65, WHITE if i % 2 else INK, INK, 0.18)
                self.text(320, 220, "0", 7, INK, "M")
                self.text(320 + width, 220, str(tick) + " m", 7, INK, "M", "right")
        self.cursor = 212 if scale else 248
        c.saveState()
        p = c.beginPath()
        p.rect(14, 30, 294, 222)
        c.clipPath(p, stroke=0, fill=0)

    def xy(self, x, y):
        return self.mx + (x - self.center[0]) * self.k, self.my + (y - self.center[1]) * self.k

    def text(self, x, y, t, size=9, col=INK, font="R", align="left"):
        c = self.c
        c.setFillColor(HexColor(col))
        c.setFont(font, size / mm)
        {"center": c.drawCentredString, "right": c.drawRightString, "left": c.drawString}[align](x, y, str(t))

    def rect(self, x, y, w, h, fill=None, stroke=None, weight=0.16):
        if stroke:
            self.c.setStrokeColor(HexColor(stroke))
        if fill:
            self.c.setFillColor(HexColor(fill))
        self.c.setLineWidth(weight)
        self.c.rect(x, y, w, h, stroke=int(bool(stroke)), fill=int(bool(fill)))

    def line(self, pts, w=0.16, col=INK, fill=None, dash=()):
        c = self.c
        p = c.beginPath()
        p.moveTo(*pts[0])
        for a, b in pts[1:]:
            p.lineTo(a, b)
        if fill:
            p.close()
            c.setFillColor(HexColor(fill))
        if col:
            c.setStrokeColor(HexColor(col))
        c.setLineWidth(w)
        c.setDash(list(dash))
        c.drawPath(p, stroke=int(bool(col)), fill=int(bool(fill)))
        c.setDash()

    def circle(self, x, y, r, color=INK, edge=None, lw=0.12):
        c = self.c
        c.setFillColor(HexColor(color))
        if edge:
            c.setStrokeColor(HexColor(edge))
        c.setLineWidth(lw)
        c.circle(x, y, r, stroke=int(bool(edge)), fill=1)

    def path(self, pts, *args, **kwargs):
        self.line([self.xy(*pt) for pt in pts], *args, **kwargs)

    def grid(self, step):
        x0, y0 = self.center
        for direction in (0, 1):
            t = x0 if direction else y0
            d = (147 if direction else 111) / self.k
            for i in range(ceil((t - d) / step), ceil((t + d) / step)):
                a = i * step
                pt = self.xy(a, a)
                x, y = pt
                pts = [(x, 30), (x, 252)] if direction else [(14, y), (308, y)]
                self.line(pts, 0.16 if i == 0 else 0.09, "#8cb0a9" if i == 0 else GRID, dash=(1, 0.85))
                if direction:
                    self.text(x, 32, "X " + str(a), 6.4, GREY, "M", "center")
                elif y > 37:
                    self.text(15, y + 0.5, "Y " + str(a), 6.4, GREY, "M")

    def label(self, x, y, s, col=INK, size=8):
        x, y = self.xy(x, y)
        d = pdfmetrics.stringWidth(s, "B", size / mm) + 4
        self.rect(x - d / 2, y - 2.7, d, 5.4, WHITE, col, 0.17)
        self.text(x, y - 0.96, s, size, col, "B", "center")

    def dtac(self, points=False):
        self.path(PLOT["local"], 1.15, WHITE)
        self.path(PLOT["local"], 0.58, GREEN)
        if not points:
            return
        used = []
        for i, (a, b) in enumerate(PLOT["local"][:-1], 1):
            x, y = self.xy(a, b)
            self.circle(x, y, 0.62, GREEN, WHITE, 0.14)
            if 17 < x < 300 and 35 < y < 246 and not any(abs(x - u) < 9 and abs(y - v) < 5 for u, v in used):
                self.text(x + 0.9, y + 1.1, f"P{i}", 6.5, GREEN, "B")
                used.append((x, y))

    def drawing(self, groups):
        parts = []
        for g in groups:
            for p in g.parts:
                v, _, hi = p.outline()
                parts.append((hi, v, p.color, p.args[4] if p.kind == "ring" else None))
        for _, v, color, inner in sorted(parts, key=lambda part: part[0]):
            if isinstance(v, tuple):
                x, z, r = v
                if inner:
                    self.c.setStrokeColor(HexColor(color))
                    self.c.setLineWidth((r - inner) * self.k)
                    self.c.circle(*self.xy(x, -z), (r + inner) * self.k / 2, stroke=1, fill=0)
                    continue
                self.circle(*self.xy(x, -z), r * self.k, color, INK if r * self.k > 0.95 else None, 0.09)
            else:
                pts = [self.xy(x, -z) for x, z in v]
                a, b = zip(*pts)
                if min(a) > 308 or max(a) < 14 or min(b) > 252 or max(b) < 30:
                    continue
                edge = INK if min(max(a) - min(a), max(b) - min(b)) > 0.7 else None
                self.line(pts, 0.075, edge, color)

    def dim(self, start, end, distance, title):
        x, y = self.xy(*start)
        a, b = self.xy(*end)
        norm = hypot(a - x, b - y)
        u, v = (a - x) / norm, (b - y) / norm
        nx, ny = -v * distance, u * distance
        for r, s in [(x, y), (a, b)]:
            self.line([(r, s), (r + nx * 1.08, s + ny * 1.08)], 0.15, RED)
            self.line([(r + nx - 0.8, s + ny - 0.8), (r + nx + 0.8, s + ny + 0.8)], 0.32, RED)
        self.line([(x + nx, y + ny), (a + nx, b + ny)], 0.21, RED)
        w = pdfmetrics.stringWidth(title, "B", 8 / mm) + 3
        tx, ty = (x + a) / 2 + nx, (y + b) / 2 + ny
        self.rect(tx - w / 2, ty - 2.5, w, 5, WHITE)
        self.text(tx, ty - 1, title, 8, RED, "B", "center")

    def notes(self):
        self.c.restoreState()
        self.rect(14, 30, 294, 222, None, GRID, 0.18)

    def heading(self, title, color=GREEN):
        self.line([(320, self.cursor), (406, self.cursor)], 0.18, GRID)
        self.cursor -= 7
        self.text(320, self.cursor, title.upper(), 8.2, color, "B")
        self.cursor -= 7

    def pair(self, k, v, col=INK):
        self.text(320, self.cursor, k, 9.3, GREY)
        self.text(406, self.cursor, v, 9.4, col, "B", "right")
        self.cursor -= 6.9

    def key(self, title, col, number=None):
        if number:
            self.circle(323, self.cursor + 1, 2.7, col)
            self.text(323, self.cursor + 0.04, str(number), 7, WHITE, "B", "center")
        else:
            self.rect(320, self.cursor - 0.2, 5, 2.1, col)
        self.text(329, self.cursor, title, 9.2, INK)
        self.cursor -= 7.3

    def para(self, text, color=INK, sz=9.4):
        row = ""
        for t in text.split():
            if pdfmetrics.stringWidth((row + " " + t).strip(), "R", sz / mm) > 85:
                self.text(320, self.cursor, row, sz, color)
                row = ""
                self.cursor -= 4.75
            row = (row + " " + t).strip()
        self.text(320, self.cursor, row, sz, color)
        self.cursor -= 8.5

    def finish(self, source):
        if self.cursor < 37:
            raise ValueError((self.n, "Note prea lungi", self.cursor))
        self.text(320, 30, source, 7.3, GREY, "M")
        self.c.showPage()


def survey(c):
    s = Sheet(
        c,
        1,
        "01    /    Documentație publică",
        "Terenul proiectului",
        "NIBIRU Real Estate   /   GRIDPOLIS   /   iunie 2026",
        2500,
        (-23, -32),
        100,
    )
    s.path(PLOT["local"], 0.1, None, "#d4eee4")
    s.path(parcel()["local"], 0.1, None, "#f8e9dc")
    s.grid(100)
    s.path([(-260, -200), (260, -200), (260, 200), (-260, 200), (-260, -200)], 0.29, GREY, dash=(2, 2))
    s.dtac(True)
    s.path(parcel()["local"], 0.31, RED, dash=(1.5, 1.15))
    s.label(131, -62, "114172", RED, 9)
    s.label(-90, 88, "GRIDPOLIS   /   DTAC", GREEN, 10)
    s.dim((-293.34783555, 0), (213.42824277, 0), 0, "506,78 m")
    s.dim((-200, -177.2313924), (-200, 199.6004895), 0, "376,83 m")
    s.notes()
    s.heading("Limite în plan")
    s.key("Proiect de amenajări · 124 puncte", GREEN)
    s.key("Imobil 114172 înainte de alipire", RED)
    s.key("Dreptunghi de studio · 520 × 400 m", GREY)
    s.heading("Bilanțul amplasamentului")
    s.pair("Suprafață declarată", "200.499,00 m²")
    s.pair("Din coordonate", ro(PLOT["area_m2"]) + " m²")
    s.pair("Diferență", "+11,52 m²", RED)
    s.pair("Perimetru calculat", "3.689,11 m")
    s.pair("Intervenție declarată", "198.199,66 m²")
    s.pair("Parcela 114172", "53.719,46 m²")
    s.heading("Cum citim planul")
    s.para(
        "Cotele pe Y = 0 și X = −200 m unesc marginile exterioare ale conturului. Scanarea Primăriei indică aproximativ 506,14 m și 376,24 m."
    )
    s.para(
        "Planul local păstrează lungimile Stereo 70. Marcajele numerotate sunt o selecție. Toate punctele sunt în Proiect/axe.csv."
    )
    s.para(
        "Decizia 220 din 20 iulie este ulterioară festivalului. Conturul documentat nu stabilește poziția gardului la eveniment.",
        RED,
    )
    s.finish("GRIDPOLIS pp. 8, 26–27  /  Arhi-Tem pp. 14–15")


def comparison(c):
    s = Sheet(
        c,
        2,
        "02    /    Observație",
        "Imaginea din timpul festivalului",
        "Sentinel-2B   /   10 iulie 2026   /   09:08 UTC",
        3000,
        (-35, 0),
        100,
    )
    # Păstrăm originea fixă din grila locală, fără întindere pe vreuna dintre axe.
    x, y = s.xy(-500, -500)
    c.drawImage(ImageReader(view(1200, 500)), x, y, 1000 * s.k, 1000 * s.k)
    s.dtac()
    for w in MAP["ways"]:
        k = w["layer"]
        if k not in ["venue", "walk", "rail", "camp"]:
            continue
        color = {"venue": "#facb65", "walk": WHITE, "rail": "#81dbff", "camp": "#facb65"}[k]
        s.path(w["local"], 0.33 if k == "walk" else 0.48, color, dash=(1.4, 1.2) if k != "walk" else ())
    s.label(-150, -68, "PELUZĂ")
    s.label(-360, 84, "CF", SEA)
    s.notes()
    s.heading("Compararea contururilor")
    s.key("DTAC din iunie", GREEN)
    s.key("Incintă și camping cartografiate", GOLD)
    s.key("Axe pietonale în alb · OSM", GRID)
    s.key("Tronson feroviar · OSM", SEA)
    s.pair("Intersecție / reuniune", ro(MAP["control"]["overlap_fraction"] * 100) + " %")
    s.para(
        "Raportul compară poligonul NIBIRU din OpenStreetMap și amplasamentul DTAC. Datele comunitare pot descrie alt moment al sezonului."
    )
    s.heading("Poziționare")
    s.para(
        "Conversia de la Stereo 70 la WGS84 folosește operația EPSG 15995. Mediana diferențelor la zece colțuri față de OSM scade de la 37,94 m la 1,16 m."
    )
    s.para(
        "Imaginea are 10 m pe pixel. Compară petele de vegetație și suprafețele mari. Evită atribuirea standurilor sau măsurarea detaliilor.",
        RED,
    )
    s.para(
        "Contains modified Copernicus Sentinel data (2026). © OpenStreetMap contributors, ODbL 1.0.",
        GREY,
        8.5,
    )
    s.finish("S2B_T35TPJ_20260710T090701_L2A  /  TCI")


def edition(c, scene, ed, n):
    festival = ed == "festival"
    sub = (
        "8–12 iulie   /   Reconstituire de festival"
        if festival
        else "Sezon estival   /   Reconstituire de parc"
    )
    s = Sheet(c, n, "03    /    Machete de studiu", EDITIONS[ed], sub, 2000, (0, 0), 100)
    groups = scene.visible(ed)
    s.drawing(groups)
    s.dtac()
    names = [
        (-140, -158, "Scena principală") if festival else (-99, -43, "Muzeul Planetelor"),
        (54, -166, "Arena NIBIRU"),
        (225, 147, "Scena estică"),
        (-227, 138, "Berăria"),
        (-151, 48, "Roata panoramică"),
        (-21, 73, "Padel"),
        (92, 34, "Promenada comercială"),
        (121, -10, "Space Theater"),
        (155, -32, "The Fool"),
        (182, -116, "Hype Play"),
        (242, -172, "Fântâna"),
    ]
    for j, (x, y, _) in enumerate(names, 1):
        a, b = s.xy(x, y)
        s.circle(a, b, 3.8, INK, WHITE, 0.6)
        s.text(a, b - 1, str(j), 8.4, WHITE, "B", "center")
    s.notes()
    s.heading("Repere din machetă")
    for j, (_, _, label) in enumerate(names, 1):
        s.key(label, INK, j)
    s.key("Conturul documentat în iunie", GREEN)
    s.pair("Grupuri independente", str(len(groups)))
    s.pair("Solide în ansamblul STEP", ro(sum(len(g.parts) for g in groups), 0))
    s.heading("Limita poziționării")
    s.para(
        "Pozițiile provin din studio. Circa 68% din proiecția podiumului Arenei și 85% din cea a podiumului estic cad în afara conturului. Nu folosi planul pentru localizare.",
        RED,
    )
    s.finish("Studio 3D  /  Proiecții CAD  /  Poziții estimate")


def main_stage(c, scene):
    s = Sheet(
        c,
        5,
        "04    /    Detalii",
        "Zona de concert",
        "Beach, Please!   /   8–12 iulie 2026",
        1000,
        (-140, -76),
        50,
    )
    s.grid(20)
    s.drawing([g for g in scene.visible("festival") if g.sector == "main"])
    for x, y, title in [(-140, -152, "SCENĂ"), (-140, -51, "REGIE"), (-235, -82, "VEST"), (-65, -82, "EST")]:
        s.label(x, y, title)
    s.dim((-211, -159.6), (-69, -159.6), -15, "142,00 m")
    s.dim((-161, -141.9), (-119, -141.9), 19, "42,00 m")
    s.dim((-152, -44), (-128, -44), 7, "24,00 m")
    s.notes()
    s.heading("Dimensiuni interpretate")
    s.pair("Fațadă cu platforme", "142,00 m")
    s.pair("Scenă centrală", "42,00 m")
    s.pair("Înălțime maximă aripi", "30,60 m")
    s.pair("Panouri LED", "1.108 m²")
    s.pair("Regie", "24 × 14 m")
    s.heading("Ce acoperă modelul")
    s.para(
        "Fațada a fost împărțită în panouri după fotografii. Lățimea totală include platformele laterale. Suprafața LED este suma elementelor de afișaj din model."
    )
    s.para(
        "Planul păstrează poziția convențională a celor patru turnuri, podiumul avansat, barierele și cele două tribune laterale."
    )
    s.para(
        "Lipsesc planurile de montaj ale scenei, ancorajele și cotele confirmate în teren. Modelul nu permite verificări structurale.",
        RED,
    )
    s.finish("Sector main  /  Calibrare vizuală d233936")


def courts(c, scene):
    s = Sheet(
        c,
        6,
        "04    /    Detalii",
        "Padel și baschet",
        "NIBIRU   /   Control optic al scării locale",
        250,
        (-36, 73),
        10,
    )
    s.grid(5)
    s.drawing(
        [
            g
            for g in scene.visible("park")
            if g.id.startswith(("sport-padel", "sport-perete", "sport-baschet", "sport-baza"))
        ]
    )
    w, e = [scene.groups["sport-padel-" + a].parts[0].bounds() for a in ("v", "e")]
    s.dim((w[0], -w[1]), (w[3], -w[1]), 10, "10,00 m")
    s.dim((e[0], -e[1]), (e[3], -e[1]), 10, "10,00 m")
    s.dim((w[3], -w[4]), (e[0], -e[4]), -9, ro(e[0] - w[3], 3) + " m")
    s.dim((e[3], -e[4]), (e[3], -e[1]), -12, "20,00 m")
    s.label(-49, 70, "BASCHET")
    for t, b in [("VEST", w), ("EST", e)]:
        s.label(b[0] + 5, 70, t)
    s.notes()
    s.heading("Scară presupusă")
    s.pair("Dreptunghi de joc", "10 × 20 m")
    s.pair("Lățime cu proiectoare", "10,23 m")
    s.pair("Între suprafețele utile", ro(e[0] - w[3], 3) + " m")
    s.heading("Reproiecție în imagini")
    for frame in audit(scene)["frames"]:
        s.pair(
            f"Cadru {frame['frame']}  ·  {len(frame['errors_px'])} repere", ro(frame["max_px"]) + " px max."
        )
    s.para(
        "Comparăm pozițiile proiectate ale reperelor CAD cu observațiile pe cadrele de 1.080 × 1.080 pixeli. La cadrul 372 eroarea mediană este 1,28 px."
    )
    s.para(
        "Acordul în aceeași filmare măsoară coerența internă. Dimensiunile în metri depind de ipoteza scării terenului de joc.",
        RED,
    )
    s.finish("Survol 2026  /  control-optic.json")


def catalog(c):
    s = Sheet(
        c,
        7,
        "05    /    Fișe documentare",
        "Cele 67 de corpuri propuse",
        "GRIDPOLIS   /   paginile 9–11   /   Tabel de suprafețe",
    )
    for j in range(3):
        x = 17 + j * 97
        s.rect(x, 238, 93, 10, INK)
        for dx, t in [(3, "CORP"), (21, "FUNCȚIUNE"), (51, "AC   /   m²"), (74, "H max. / m")]:
            s.text(x + dx, 242, t, 7, WHITE, "B")
        for i, b in enumerate(PLOT["buildings"][23 * j : 23 * j + 23]):
            p = 236 - i * 8.75
            kind = b["functiune"]
            if not (i % 2):
                s.rect(x, p - 8.1, 93, 8.4, WHITE)
            s.rect(x, p - 8.1, 1.3, 8.4, PALETTE[kind])
            s.text(x + 3, p - 5.8, b["corp"], 9, INK, "B")
            s.text(x + 21, p - 5.8, kind.replace("/", " / "), 8.2, INK)
            s.text(x + 67, p - 5.8, ro(float(b["AC_m2"])), 8.7, INK, "M", "right")
            s.text(x + 89, p - 5.8, ro(float(b["Hmax_m"])), 8.7, INK, "M", "right")
    s.notes()
    s.heading("Program funcțional")
    for kind in PALETTE:
        s.key(str(PLOT["counts"][kind]) + "   /   " + kind, PALETTE[kind])
    s.pair("Regim", "Parter")
    s.heading("Verificarea suprafețelor")
    s.pair("Bilanț la pagina 8", "10.560,36 m²")
    s.pair("Suma pozițiilor", "10.558,10 m²")
    s.pair("Diferență", "−2,26 m²", RED)
    s.para(
        "AC reprezintă suprafața construită. H max. indică înălțimea maximă din tabel. Planșa A2.1 lipsește din exemplarul verificat."
    )
    s.heading("Cum folosim catalogul")
    s.para(
        "În STEP, fiecare corp este reprezentat printr-un pătrat de arie echivalentă extrudat până la H max. Pozițiile codifică ordinea din tabel. Forma și poziția reală rămân necunoscute.",
        RED,
    )
    s.para(
        "Proiectul descrie prefabricarea în afara amplasamentului și montajul mecanizat pe fundații. La alei sunt prevăzute straturi de agregate minerale, fără grosimi confirmate."
    )
    s.finish("GRIDPOLIS pp. 8–17  /  Proiect/corpuri.csv")


def market(c):
    s = Sheet(
        c,
        8,
        "05    /    Fișe documentare",
        "Hala comercială temporară",
        "Arhi-Tem   /   Studiu fără amplasare   /   martie 2026",
        400,
        (34, 0),
        20,
        False,
    )
    s.drawing(market_model().visible("festival"))
    depth = 1211.60 / 16
    s.dim((-8, -depth / 2), (-8, depth / 2), 10, "75,725 m")
    s.dim((-8, depth / 2), (8, depth / 2), 7, "16,00 m")
    s.label(0, 0, "HALĂ")
    s.label(13.25, -8.6, "ANEXE")
    s.text(145, 236, "Secțiune transversală", 15, INK, "B")
    s.text(145, 228, "Detaliu separat la 1 : 100   /   aceeași ipoteză de lățime", 8.7, GREY)
    m, y = 215, 96
    s.rect(m - 80, y - 2, 160, 2, "#b2c1bd", INK)
    for side in (-1, 1):
        x = m + side * 80
        s.rect(min(x, x - side * 0.5), y, 0.5, 65, GREEN)
        s.rect(min(x - side * 0.5, x - side * 2.5), y, 2, 63.5, GREY)
        s.line([(x - side * 1.5, y + 63.5), (m, y + 89)], 1.5, GREY)
        for dz in [0, 0.5]:
            s.line([(x, y + 65 + dz), (m, y + 91 + dz)], 0.24, GREEN)
    s.line([(m, y + 65), (m + 80, y + 65)], 0.22, RED, dash=(1, 1))
    s.line([(m, y + 65), (m, y + 91)], 0.22, RED)
    s.text(m + 3, y + 69, "2,60 m", 9, RED, "B")
    s.text(m - 3, y + 95, "+9,10 m", 9, INK, "M", "center")
    s.text(m - 77, y + 69, "+6,50 m", 9, INK, "M")
    s.text(m + 31, y + 84, "32,5 %", 10, GREEN, "B")
    s.text(m, y + 25, "16,00 m", 15, INK, "B", "center")
    s.text(m, 79, "Placă din beton armat   /   Cadru metalic   /   Membrană dublă", 9, INK, "R", "center")
    s.text(m, 71, "Grosimea plăcii și dimensiunile cadrului sunt convenționale.", 8.5, RED, "R", "center")
    s.notes()
    s.heading("Din documentație")
    s.pair("Amprentă hală", "1.211,60 m²")
    s.pair("Panouri perimetrale", "50 mm")
    s.pair("Pantă aproximativă", "32,5 %")
    s.pair("Anexe", "6 unități")
    s.pair("Dimensiuni anexă", "6 × 2,50 × 2,40 m")
    s.heading("Parametri de studiu")
    s.para(
        "La lățimea aleasă de 16 m, lungimea rezultă din împărțirea amprentei la lățime. Am ales streașina la 6,50 m. Panta ridică coama cu 2,60 m peste ea."
    )
    s.para(
        "Am dispus cinci module la sol și unul suprapus. Împreună ocupă 75 m² la sol și totalizează 90 m² desfășurați."
    )
    s.para(
        "Proporțiile, golurile, pasul cadrelor, dispunerea anexelor și poziția în teren necesită documente suplimentare. Exemplul din macheta de festival rămâne separat.",
        RED,
    )
    s.finish("Arhi-Tem pp. 2, 6  /  Decizia 116 p. 2")


def coast(c, scene):
    s = Sheet(
        c,
        9,
        "06    /    Context",
        "Costinești și litoralul",
        "Fereastră de 5,2 km   /   Model topografic convențional",
        25000,
        (470, -2100),
        1000,
    )
    s.grid(500)
    s.drawing([g for g in scene.visible("festival") if g.sector == "coast"])
    s.dtac()
    for x, y, title, side in [
        (0, 0, "NIBIRU", -1),
        (720, -166, "Epava Evangelia", 1),
        (185, -1080, "Promenada", 1),
        (343, -2010, "Obeliscul", 1),
        (191, -2120, "Lacul Costinești", -1),
        (-180, -1620, "Calea ferată", -1),
    ]:
        u, v = s.xy(x, y)
        r = 161 + side * 53
        s.line([(u, v), (r, v)], 0.24, INK)
        s.circle(u, v, 0.84, RED, WHITE)
        s.text(r + side * 2, v - 1, title, 9, INK, "B", "right" if side < 0 else "left")
    s.notes()
    s.heading("Conținut")
    s.pair("Lungime modelată", "5.200 m")
    s.pair("Lățime modelată", "2.020 m")
    s.pair("Nivel convențional", "0,00 m")
    s.para(
        "În grila locală, centrul studioului este (0, 0). Cota 0 reprezintă platforma convențională. Relieful discretizat în trepte și cota apei sunt ipoteze."
    )
    s.heading("Utilizare")
    s.para(
        "Pozițiile clădirilor, căii ferate, drumurilor și falezei țin de contextul 3D. La Y = 0, calea ferată se află la X ≈ −285 m în studio și la X ≈ −322,5 m în OpenStreetMap."
    )
    s.para(
        "Compară acest decor cu fișierul Context-local.dxf pentru contururi și trasee cartografiate. Nu folosi modelul la navigație.",
        RED,
    )
    s.finish("Sector coast  /  Profil de studio 2026")


def atlas(scene, path):
    for key, file in [("R", "DejaVuSans"), ("B", "DejaVuSans-Bold"), ("M", "DejaVuSansMono")]:
        pdfmetrics.registerFont(TTFont(key, str(FONTS / (file + ".ttf"))))
    c = Canvas(str(path), pagesize=(420 * mm, 297 * mm), pageCompression=1, invariant=1)
    c.setTitle("Costinești 2026  /  Beach, Please! și NIBIRU  /  Atlas CAD")
    c.setAuthor("Voost Rescue Mesh · Radu și OpenAI Codex")
    survey(c)
    comparison(c)
    for i, ed in enumerate(EDITIONS, 3):
        edition(c, scene, ed, i)
    main_stage(c, scene)
    courts(c, scene)
    catalog(c)
    market(c)
    coast(c, scene)
    land_use(c)
    plaza(c, scene)
    plaza_overview(c, scene)
    garden_plate(c)
    paving_plate(c)
    for k in ("bpmap", "nbmap"):
        placed_plate(c, scene, k)
    references(c)
    c.save()


def land_use(c):
    from .project.zoning import COLORS, zone_model, zones

    data = zones()
    s = Sheet(
        c,
        10,
        "07    /    Analiză între faze",
        "Zonificarea din februarie",
        "Agorapolis   /   planșa publicată la 25 februarie 2026   /   interpretare",
        2500,
        (-23, -32),
        100,
    )
    s.drawing(zone_model().visible("festival"))
    s.grid(100)
    s.dtac()
    for piece in data["parts"]:
        s.label(*piece["label"], piece["id"], INK, 7)
    for key, point in data["inferred"].items():
        x, y = s.xy(*point)
        s.circle(x, y, 1.6, RED, WHITE, 0.3)
        s.text(x - 5, y + 2, key, 9, RED, "B")
    s.notes()
    s.heading("Bilanțul propunerii")
    for key, label in [
        ("FTA", "Turism și agrement"),
        ("CI1_M", "Comerț și servicii turistice"),
        ("CI2_M", "Servicii turistice"),
    ]:
        s.key(key + "   /   " + label, COLORS[key])
        s.pair("Din document", ro(data["document_m2"][key], 0) + " m²")
        s.pair("Din interpretare", ro(data["calculated_m2"][key]) + " m²")
    s.key("DTAC din iunie", GREEN)
    s.key("W și E · colțuri deduse", RED)
    s.heading("Un control, două faze")
    s.para(
        "Pe frontul mijlociu dinspre Emil Costinescu, propunerea se prelungește spre sud. În această interpretare depășirea conturului din iunie este de circa 1.000 m²."
    )
    s.para(
        "Am folosit geometria din iunie și separațiile vizibile în scanarea din februarie. Totalul de 201.510,65 m² depășește cele 201.413 m² din PUZ cu 97,65 m². Fără valoare cadastrală.",
        RED,
    )
    s.finish("Agorapolis pp. 3, 61  /  GRIDPOLIS pp. 26–27")


def plaza(c, scene):
    from .project.plaza import estimate

    values = estimate()
    s = Sheet(
        c,
        11,
        "08    /    Detalii de pavaj",
        "Piațeta Space Theater",
        "Studiu de formă   /   raporturi măsurate în fotografia E6",
        200,
        (135, -11),
        10,
    )
    s.grid(5)
    groups = scene.groups
    if "com-cinema" not in groups:
        from .model import assemble

        groups = assemble(["commons"]).groups
    s.drawing([groups[k] for k in ("com-inele", "com-cinema")])
    x, z, _, outer, inner, _ = groups["com-inele"].parts[0].args
    r = (outer + inner) / 2
    s.dim((x, -z), (x + r, -z), 0, "R ≈ " + ro(r, 1) + " m")
    s.dim((121.194, 5.44), (x, 5.44), 1.85, "≈ " + ro(values["from_chord_m"], 1) + " m")
    s.dim((121.194, -27.44), (121.194, 5.44), 15, "≈ 32,9 m pe coardă")
    s.notes()
    s.heading("Ipoteza de scară")
    s.pair("Ecran pe arc", "33,00 m")
    s.pair("Unghi la centru", "0,29 rad")
    s.pair("Raza inelului exterior", "≈ 12,4 m")
    s.pair("Distanță față de coardă", "≈ 17,2 m")
    s.heading("Citirea fotografiei E6")
    s.para(
        "Am folosit linia orizontului și 29 de puncte de pe axa benzii exterioare pentru a rectifica perspectiva. Pasul mediu dintre benzi este aproximativ 0,0664 din rază."
    )
    s.para(
        "Dacă 33 m reprezintă diagonala, lățimea echivalentă devine circa 32,05 m și raza scade la circa 12,0 m."
    )
    s.para(
        "Poziția față de ecran este estimată. Grosimea desenată de 2 mm este grafică. Pavajul este izolat de pavilion și de gradene. Pupitrul ține de scenografia studioului.",
        RED,
    )
    s.finish("Elis Pavaje E6  /  Space Theater  /  3DLP")


def plaza_overview(c, scene):
    s = Sheet(
        c,
        12,
        "08    /    Detalii de pavaj",
        "Promenada și terasele",
        "NIBIRU   /   interpretare de ansamblu",
        1250,
        (85, 65),
        50,
    )
    s.grid(25)
    s.drawing([g for g in scene.visible("park") if g.sector in ["street", "commons", "sports", "arena"]])
    s.dtac()
    for x, y, title in [
        (110, 29, "PROMENADĂ"),
        (119, -9, "CINEMA"),
        (153, -34, "THE FOOL"),
        (110, 62, "ALEEA MODEI"),
        (-31, 71, "SPORT"),
        (226, 148, "SCENA ESTICĂ"),
    ]:
        s.label(x, y, title, INK, 7)
    s.notes()
    s.heading("Lectura fronturilor")
    s.pair("Puncte în legenda comercială", "83")
    s.pair("Corpuri de comerț în DTAC", "57")
    s.pair("Modul declarat", "3 × 6 m")
    s.pair("Arii multiplu de 18 m²", "20 din 57")
    s.para(
        "Numerele comerciale și codurile C1–C67 descriu inventare diferite. O arie care se împarte exact la 18 m² nu identifică poziția sau configurația modulului."
    )
    s.heading("Materiale și furnizori")
    s.para(
        "Elis Pavaje indică 74.564 m² de pavaj și 10.736 m de borduri livrate în două etape. Cantitățile acoperă mai multe zone."
    )
    s.para(
        "bluConcept precizează 12 unități spumante în jurul sferei. Am reprezentat schematic fiecare unitate printr-o coloană de apă. Numărul de duze rămâne necunoscut."
    )
    s.para("Limita esplanadei și forma fiecărei vitrine rămân de confirmat.", RED)
    s.finish("Promotor  /  Elis Pavaje  /  bluConcept")


def garden_plate(c):
    from .project.garden import controls, garden

    data = controls()
    s = Sheet(
        c,
        13,
        "09    /    Control în două imagini",
        "Grădina Arenei",
        "Elis Pavaje   /   E0 și E4   /   Machetă locală fără amplasare",
        1500,
        (12, 132),
        75,
        False,
    )
    s.grid(50)
    s.drawing(garden().visible("festival"))
    a, b = [data["views"][k]["local"] for k in ["E0", "E4"]]
    for k in a:
        x, y = s.xy(*a[k])
        u, v = s.xy(*b[k])
        s.line([(x, y), (u, v)], 0.32, RED)
        s.circle(x, y, 0.94, GREEN, WHITE)
        s.circle(u, v, 0.63, RED, WHITE)
    s.dim(a["rond-dreapta"], a["rond-stanga"], 14, "≈ 30 m")
    s.label(0, 0, "DISC")
    s.label(0, 61, "REGIE")
    s.label(15, 217, "BIFURCAȚIE")
    s.label(35, 251, "CUPOLĂ")
    s.text(34, 148, "Două vederi ale scenei", 10, INK, "B")
    s.text(34, 139, "Originea este sub discul Arenei.", 8, GREY)
    s.text(34, 134, "+Y trece prin centrul regiei.", 8, GREY)
    s.text(34, 129, "Pozițiile sunt relative.", 8, GREY)
    s.notes()
    s.heading("Control fotografic")
    s.key("E0 · geometrie de studiu", GREEN)
    s.key("E4 · a doua proiecție", RED)
    for i, k in enumerate(("E0", "E4")):
        s.pair(k + "   /   între ronduri", ro(data["lawn_spacing_m"][i], 1) + " m")
    s.heading("Diferența între citiri")
    for key, label in [
        ("regie", "Regie"),
        ("arbore", "Rondul arborelui"),
        ("cupola-dreapta", "Cupola din dreapta"),
    ]:
        s.pair(label, ro(data["deltas_m"][key], 1) + " m")
    s.para(
        "Sunt două vederi ale șantierului, cu aceeași ipoteză pentru diametrul de 18,60 m și centrul discului la 14,80 m. Orientarea fiecărei vederi folosește axa disc–regie."
    )
    s.para(
        "Contururile peluzelor sunt citite din E0. Triangulația cupolelor este ilustrativă. Scena provine din studiu. Forma platformei delimitează imaginea, fără a defini o parcelă.",
        RED,
    )
    s.finish("Elis Pavaje E0 + E4  /  control-gradina.json")


def paving_plate(c):
    s = Sheet(
        c,
        14,
        "10    /    Cartografiere comunitară",
        "Suprafața pietonală",
        "Costinești   /   28 iulie 2026   /   OSM 21157604",
        2500,
        (-12, -34),
        100,
    )
    s.path(PLOT["local"], 0, None, "#e3eee8")
    for w in MAP["ways"]:
        if w["layer"] == "paving":
            s.path(w["local"], 0.21, GOLD, "#fbd699")
    for w in MAP["ways"]:
        if w["id"] in MAP["paving"]["inner"]:
            s.path(w["local"], 0.14, GOLD, "#c0deca")
    s.grid(100)
    for w in MAP["ways"]:
        if w["layer"] == "walk":
            s.path(w["local"], 0.28, SEA)
    s.dtac()
    s.path([(-300, 0), (255, 0)], 0.32, RED, dash=(1, 1))
    for j, x in enumerate([-184.9, -99.4, -61.2, -24.5, 172.4], 1):
        a, b = s.xy(x, 0)
        s.circle(a, b, 2.4, RED, WHITE)
        s.text(a, b - 0.9, str(j), 7.2, WHITE, "B", "center")
    s.label(-241, 0, "Y = 0", RED)
    s.notes()
    s.heading("Lectura suprafețelor")
    s.key("Conturul proiectului din iunie", GREEN)
    s.key("Pavaj cu 18 insule interioare", GOLD)
    s.key("Trasee pietonale", SEA)
    s.pair("Pavaj cartografiat", ro(MAP["control"]["paved_m2"]) + " m²")
    s.pair("În interiorul DTAC", ro(MAP["control"]["paved_in_dtac_m2"]) + " m²")
    s.pair("Circulații pietonale DTAC", "58.056,31 m²")
    s.para(
        "Sunt definiții și date diferite. Cartografierea din iulie nu stabilește limita contractuală a esplanadei.",
        RED,
    )
    s.heading("Intersecții cu Y = 0")
    for i, w in enumerate((8.7915, 12.6453, 8.4591, 7.5346, 24.6214), 1):
        s.pair("Segmentul " + str(i), ro(w) + " m")
    s.para(
        "Lungimile sunt pe direcția X a grilei locale. Nu reprezintă lățimi utile. Secțiunile din 5 în 5 m sunt în sectiuni-pavaj.csv."
    )
    s.finish("© OpenStreetMap contributors  /  ODbL 1.0")


def placed_plate(c, scene, key):
    from .model import assemble
    from .project.layout import mapped

    if "arena-podium" not in scene.groups or len(scene.groups) < 220:
        scene = assemble()
    m, r = mapped(key, scene)
    title = "Beach, Please!" if key == "bpmap" else "NIBIRU"
    s = Sheet(
        c,
        15 if key == "bpmap" else 16,
        "11    /    Poziții aproximative",
        "Amplasare   /   " + title,
        "Cinci repere de aliniere   /   patru repere de verificare",
        2500,
        (-17, -34),
        100,
    )
    s.path(PLOT["local"], 0, None, "#e3eee8")
    for w in MAP["ways"]:
        if w["layer"] == "paving":
            s.path(w["local"], 0.12, GOLD, "#f5dab5")
    for w in MAP["ways"]:
        if w["layer"] == "green":
            s.path(w["local"], 0.10, None, "#bfdbca")
    s.grid(100)
    s.drawing([g for g in m.groups.values() if g.sector in (key, "fronturi", "activitati", "markers")])
    s.dtac()
    for pt in r["controls"]:
        p = s.xy(*pt["target"])
        q = s.xy(*pt["local"])
        s.line([p, q], 0.33, RED)
        s.circle(*p, 1.3, SEA if pt["used"] else RED, WHITE)
        s.circle(*q, 0.61, INK)
    for row in r["locations"]:
        if row["id"].startswith("cupola"):
            continue
        x, y = row["local"]
        label = {
            "arena": "ARENA",
            "main": "SCENA PRINCIPALĂ",
            "est": "SCENA ESTICĂ",
            "cinema": "SPACE THEATER",
            "sport": "PADEL",
            "fantana": "FÂNTÂNĂ",
            "magazin": "MAGAZIN",
            "berarie": "BERĂRIE",
            "roata": "ROATĂ",
            "fool": "THE FOOL",
        }.get(row["id"])
        if label:
            s.label(x, y - 19, label, INK, 7.4)
    s.notes()
    s.heading("Înregistrare prin similitudine")
    s.key("Control folosit la calcul", SEA)
    s.key("Control suplimentar", RED)
    s.pair("Scară locală a imaginii", ro(r["m_per_px"], 4) + " m/px")
    s.pair("Rotație aplicată solidelor", ro(r["rotation_deg"], 2) + "°")
    s.para(
        "Harta ilustrată stabilește poziția aproximativă. Volumele din studio păstrează scara și proporțiile. Imaginile pot fi deformate local."
    )
    s.heading("Abatere față de OSM")
    for q, label in zip(
        r["controls"][5:],
        ["Ramură vest", "Ramură est", "Traversare centrală", "Acces nord-vest"],
        strict=True,
    ):
        s.pair(label, ro(q["delta_m"], 1) + " m")
    s.pair("Mediană pe aceste repere", ro(r["independent_in_fit_only"]["median_m"], 1) + " m", RED)
    s.para(
        "Abaterile compară desenul cu OSM. Pozițiile clădirilor rămân neverificate. Pot exista suprapuneri și depășiri ale conturului.",
        RED,
    )
    if key == "nbmap":
        s.para(
            "Mov și roz indică alimentație, cafenele și modă. Două coduri sunt repetate. Numerele nu corespund codurilor C din DTAC."
        )
    s.finish("Harta 2026  /  © OpenStreetMap contributors")


def references(c):
    from urllib.parse import urlsplit

    from .project.sentinel import corners

    sources = PLOT["sources"] | {"sat": corners()["catalog"]}
    rows = [
        (
            "memoriu",
            "GRIDPOLIS · Memoriu DTAC",
            "Bilanț p. 8, corpuri pp. 9–11, construcție pp. 13–17, puncte pp. 26–27.",
        ),
        (
            "decizie",
            "DJM Constanța · Decizia 220",
            "Documentul din 20 iulie reia bilanțul proiectului. Este ulterior festivalului.",
        ),
        (
            "propunere",
            "Primăria Costinești · PUZ",
            "Planșa de la p. 3 și zonele însumate la p. 61. Propuneri din 25 februarie.",
        ),
        (
            "urbanism",
            "Agora Polis · Documentație",
            "Profile de străzi, cale ferată și inventar al parcelelor, pp. 12–14.",
        ),
        (
            "festival",
            "Primăria Costinești · HCL 47",
            "Organizarea festivalului și circulația. Anexa nu oferă cote de montaj.",
        ),
        (
            "magazin",
            "Arhi-Tem · Magazin",
            "Hala, structura, anvelopa și lotul 114172. Vezi pp. 2, 6 și 14–15.",
        ),
        (
            "decizie_magazin",
            "DJM Constanța · Decizia 116",
            "Anexele și înălțimea containerelor la p. 2. Document din 20 aprilie.",
        ),
        (
            "bpmap",
            "Beach, Please! · Hartă",
            "Sursa grafică pentru amplasarea de festival. Pozițiile sunt orientative.",
        ),
        ("nbmap", "NIBIRU · Hartă", "Sursa grafică pentru parc, numere comerciale și pozițiile estimative."),
        (
            "pavaj_osm",
            "OSM · Suprafață pietonală",
            "Relația 21157604 cu 18 insule. Cartografiere din 28 iulie, ODbL 1.0.",
        ),
        (
            "pavaj",
            "Elis Pavaje · Galerie",
            "Cadrele E0 și E4 pentru grădină, E6 pentru piațetă. Imagini de șantier.",
        ),
        (
            "fantana",
            "bluConcept · Fântână",
            "Douăsprezece unități spumante. Dimensiunile bazinului sunt estimate.",
        ),
        ("arena", "Kran · Arena", "Fotografii ale montajului. Secțiunile de rezistență rămân necunoscute."),
        (
            "sat",
            "Copernicus · Sentinel-2B",
            "10 iulie 2026, 09:08 UTC, 10 m/pixel. Identificator și metadate de scenă.",
        ),
    ]
    s = Sheet(
        c,
        17,
        "12    /    Registru de surse",
        "Documentele de referință",
        "Selectează un rând pentru a deschide sursa online",
    )
    for i, (k, name, desc) in enumerate(rows):
        y = 238 - i * 15.25
        if i % 2 == 0:
            s.rect(14, y - 4.1, 294, 15.25, WHITE)
        s.text(19, y + 1.6, str(i + 1).zfill(2), 9, GREEN, "M")
        s.text(30, y + 2.6, name, 10.5, INK, "B")
        s.text(30, y - 1.6, urlsplit(sources[k]).netloc, 7.8, GREEN, "M")
        s.text(118, y + 1.6, desc, 9.5, GREY)
        s.text(302, y + 1.6, "↗", 11, GREEN, "B", "right")
        c.linkURL(sources[k], (15, y - 4.1, 307, y + 11.1), relative=1, thickness=0)
    s.notes()
    s.heading("Cum folosești sursele")
    s.para(
        "Geometria amplasamentului este în DTAC-Stereo70.dxf. Deschide cu unitatea metru. Păstrează coordonatele E, N în EPSG 3844."
    )
    s.para(
        "Planul A2.1 este menționat în memoriu, dar lipsește din exemplarul public consultat. Nu avem coordonatele colțurilor fiecărui corp C1–C67.",
        RED,
    )
    s.heading("Patru niveluri de probă")
    s.para("1. Coordonate și bilanțuri publicate de proiectanți.")
    s.para("2. Hărți ilustrate ale organizatorilor cu distorsiuni locale.")
    s.para("3. Cartografie comunitară, imagini din satelit și fotografii ale furnizorilor.")
    s.para("4. Convenții de modelare, inclusiv înălțimi, fundații și orientări neverificate.")
    s.heading("Pentru o revizie în teren")
    s.para(
        "Planșa de situație, ridicarea topografică și releveele după montaj ar permite înlocuirea ipotezelor locale cu măsurători."
    )
    s.finish("Verificat la 12 decembrie 2026")
