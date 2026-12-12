"""Montaj la 24 fps. Pozițiile textului indică linia de bază, în pixeli."""
from ctypes import CDLL, c_double, create_string_buffer
from functools import lru_cache
from math import cos, sin, pi
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
BUILD = HERE / 'build'
PNG = HERE.parents[1] / 'docs/probe-ble'
W, H, FPS, SECONDS = 1920, 1080, 24, 38
SIZE = W, H
MINT, LILAC, GOLD = '#78f5d2', '#c4afff', '#ffcf65'
WHITE, SUB, SOFT = '#f6f7fb', '#d2deed', '#afc3d9'
BOLD, REG = 'FreeSansBold.ttf', 'FreeSans.ttf'
BASE = Path('/usr/share/fonts/truetype/freefont')
CUTS = [0, 4, 8, 12, 17, 21, 25.5, 28.5, 34, SECONDS]

# Un singur decupaj dreptunghiular din fiecare PNG. Nicio compunere a
# mesajelor din porțiuni diferite, niciun strat de text peste decupaj.
# Nume, (stânga, sus, dreapta, jos), lățime în film, centru x și y.
PLATES = [
    [],
    [('first-A', (6, 185, 399, 479), 900, 1361, 537)],
    [('relay-B', (10, 342, 440, 648), 922, 1351, 537)],
    [],
    [('paused-A', (21, 267, 384, 480), 813, 531, 666),
     ('paused-B', (32, 416, 418, 694), 666, 1389, 666)],
    [('station', (161, 168, 811, 703), 904, 1360, 541)],
    [],
    [('after-A', (22, 367, 383, 651), 780, 531, 626),
     ('final-B', (31, 225, 419, 603), 640, 1389, 626)],
    [],
]


def smooth(t, start, end):
    u = min(1., max(0., (t - start) / (end - start)))
    return u*u*u*(10 + u*(-15 + 6*u))


def mix(a, b, u):
    return tuple(x + (y-x)*u for x, y in zip(a, b))


def optics(t):
    # Centre projetate, rază, trei rotații, deformare, intensitate.
    # Aceeași pereche de forme se desface în schemă și se strânge la final.
    A = [
        (0, (1235, 407, 254, .82, .22, .30, 1.15, 1.02)),
        (3.45, (1260, 408, 275, .47, -.16, .64, .98, 1.1)),
        (4.38, (1540, 526, 556, .13, .27, .7, .87, .43)),
        (7.5, (1490, 495, 540, -.14, .20, 1.18, .89, .46)),
        (8.35, (1980, 892, 293, .35, .3, 1.27, .96, .08)),
        (11.57, (1850, 933, 278, .21, .22, 1.88, 1, .07)),
        (12.52, (244, 532, 125, .17, .19, .3, .76, .9)),
        (16.62, (244, 532, 122, .06, -.1, .04, .72, .93)),
        (17.43, (447, 744, 502, .15, .81, .10, 1, .32)),
        (20.63, (408, 743, 490, .24, .93, -.20, .87, .34)),
        (21.34, (1511, 532, 568, .21, .14, .65, .87, .43)),
        (25.1, (1540, 512, 557, .13, .29, 1.23, .9, .51)),
        (26.0, (244, 532, 125, .17, .19, .3, .76, .97)),
        (28.14, (244, 532, 122, .06, -.1, .04, .72, 1.3)),
        (28.9, (419, 659, 482, .14, .56, .26, .77, .31)),
        (33.52, (433, 632, 526, .22, .70, .44, .99, .33)),
        (34.55, (1253, 405, 268, .67, .10, .45, .91, 1.22)),
        (38, (1272, 437, 264, .33, .28, .71, .98, 1.02)),
    ]
    B = [
        (0, (1508, 663, 238, -.56, .39, .51, .89, .93)),
        (3.45, (1477, 629, 254, -.59, .54, .31, .96, 1.17)),
        (4.38, (1980, 845, 308, .15, .3, -.10, 1.02, .09)),
        (7.5, (1934, 897, 316, .19, .29, -.4, .94, .08)),
        (8.35, (1490, 515, 543, -.18, .23, .62, 1.04, .66)),
        (11.57, (1550, 507, 564, .18, .15, 1.24, .91, .68)),
        (12.52, (960, 532, 125, .19, .29, .6, .81, 1.1)),
        (16.62, (960, 532, 122, -.1, .24, .25, .79, 1)),
        (17.43, (1491, 736, 489, .36, .86, -.17, 1, .44)),
        (20.63, (1491, 763, 508, .04, .94, .12, 1.12, .43)),
        (21.34, (1896, 887, 291, .23, .19, .42, .83, .16)),
        (25.1, (2009, 842, 323, .18, .23, .92, .91, .15)),
        (26.0, (960, 532, 125, .19, .29, .6, .81, 1.03)),
        (28.14, (960, 532, 122, -.1, .24, .25, .79, 1.04)),
        (28.9, (1490, 654, 475, .12, .47, -.27, 1.04, .38)),
        (33.52, (1484, 687, 504, .15, .67, -.41, 1, .43)),
        (34.55, (1502, 663, 254, -.65, .58, .54, 1.04, .99)),
        (38, (1490, 643, 237, -.49, .43, .25, 1, .96)),
    ]
    def track(points):
        for (start, a), (end, b) in zip(points, points[1:]):
            if t <= end:
                return mix(a, b, smooth(t, start, end))
        return points[-1][1]

    def window(a, b, c, d):
        return smooth(t, a, b)*(1-smooth(t, c, d))

    z = window(12, 12.57, 16.68, 17.12) + window(25.57, 26.02, 28.18, 28.57)
    q = [track(A)+(.5, 0), track(B)+(1.8, 1)]
    if z:
        q += [(1680, 532, 125, .1, .23, 1, .6, z*.81, 3, 0),
              (1680, 532, 125, .1, .23, 1, .6, z*.57, 2, 1)]
    left = window(12.54, 12.92, 16.62, 16.95) + window(26.87, 27.1, 28.18, 28.4)
    right = window(13.45, 13.85, 16.62, 16.95) + window(26.04, 26.28, 28.18, 28.4)
    return q, left, right


@lru_cache(None)
def film():
    return CDLL(str(BUILD/'fibre.so')), create_string_buffer(W*H*3)


def background(t):
    library, buf = film()
    props, left, right = optics(t)
    data = (c_double * (len(props)*10))(*sum(props, ()))
    library.draw(buf, c_double(t), data, len(props), c_double(left), c_double(right))
    return Image.frombytes('RGB', SIZE, buf.raw)


@lru_cache(140)
def glyphs(text, size, face, tracking):
    # Spațiere controlată și rasterizare la 2× pentru accente și diagonale.
    f = ImageFont.truetype(str(BASE/face), size*2)
    spaces = [f.getlength(text[:i+1])-f.getlength(ch) + 2*i*tracking
              for i, ch in enumerate(text)]
    width = round(f.getlength(text)/2 + tracking*(len(text)-1))
    mask = Image.new('L', (2*width+80, size*4))
    draw = ImageDraw.Draw(mask)
    baseline = round(size*1.25)
    for x, ch in zip(spaces, text):
        draw.text((40+x, 2*baseline), ch, font=f, anchor='ls', fill=255)
    return mask.resize((width+40, size*2), Image.Resampling.LANCZOS), width, baseline


def write(im, text, x, y, size, color=WHITE, face=BOLD, track=None,
          align='l', alpha=1, reveal=1):
    if alpha <= 0 or reveal <= 0:
        return
    if track is None:
        track = -.037*size if size > 60 else -.012*size
    mask, width, baseline = glyphs(text, size, face, track)
    x -= {'l': 0, 'c': width/2, 'r': width}[align]
    if reveal < 1:
        mask = mask.crop((0, 0, mask.width, round(baseline+size*(reveal-.63))))
    if alpha < .999:
        mask = mask.point(lambda v: round(v*alpha))
    im.paste(color, (round(x)-20, round(y)-baseline,
                     round(x)-20+mask.width, round(y)-baseline+mask.height), mask)


@lru_cache(None)
def badge():
    # Două bucle continue desenate pentru generic.
    icon = Image.new('RGBA', (292, 192))
    draw = ImageDraw.Draw(icon)
    for i, color in enumerate((MINT, LILAC)):
        line = []
        for j in range(181):
            u = (j/180-.5+i)*pi
            line.append((146-128*cos(u), 96+64*sin(2*u)))
        draw.line(line, color, 24, joint='curve')
    return icon.resize((73, 48), Image.Resampling.LANCZOS)


def imprint(im, scene):
    # Cartonul de exercițiu rămâne deasupra tuturor tranzițiilor.
    mark = badge()
    im.paste(mark, (91, 58), mark)
    write(im, 'Voost', 180, 98, 48, track=-1.9)
    write(im, 'Rescue Mesh', 309, 98, 47, SUB, REG, -1.65)
    draw = ImageDraw.Draw(im)
    draw.rounded_rectangle((1569, 53, 1825, 113), 10, GOLD)
    write(im, 'EXERCIȚIU', 1697, 94, 33, '#0b1521', track=2.2, align='c')
    draw.line((94, 964, 1825, 964), '#405061', 2)
    write(im, 'Capturi din proba fizică', 94, 1024, 34, SUB, track=-.45)
    draw.ellipse((476, 1008, 485, 1017), MINT)
    write(im, 'Montaj cu timp comprimat', 510, 1024, 34, SUB, REG)
    label = ['GRAFICĂ ILUSTRATIVĂ', 'DETALIU DIN CAPTURĂ', 'DETALIU DIN CAPTURĂ',
             'SCHEMĂ ILUSTRATIVĂ', 'DETALII DIN CAPTURI', 'CAPTURĂ FINALĂ DE LA STAȚIE',
             'SCHEMĂ ILUSTRATIVĂ', 'DETALII DIN CAPTURI', 'GRAFICĂ ILUSTRATIVĂ'][scene]
    write(im, label, 1825, 1022, 26, SUB, track=2, align='r')


@lru_cache(None)
def excerpt(name, rect, width):
    with Image.open(PNG/(name+'.png')) as src:
        plate = src.convert('RGB').crop(rect)
    return plate.resize((width, round(width*plate.height/plate.width)),
                        Image.Resampling.LANCZOS)


def present(im, scene, elapsed, remain):
    for i, (name, rect, width, x, y) in enumerate(PLATES[scene]):
        src = excerpt(name, rect, width)
        # Tranziție de montaj în afara zonei utile. În repaus, imaginea
        # rămâne fixă și se poate compara direct cu documentul original.
        enter = smooth(elapsed, .04+.07*i, .53+.07*i)
        leave = smooth(remain, 0, .35)
        p = enter * leave
        if p <= 0:
            continue
        if p < 1:
            scale = .94+.06*p
            src = src.resize((round(width*scale), round(src.height*scale)), Image.Resampling.BICUBIC)
        w, h = src.size
        pos = (round(x-w/2), round(y-h/2+(1-enter)*54-(1-leave)*30))
        m = Image.new('L', src.size)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, w-1, h-1), 18, fill=round(255*p))
        im.paste(src, pos, m)


@lru_cache(None)
def station_icon():
    plate = Image.new('RGBA', (480, 360))
    d = ImageDraw.Draw(plate)
    d.rounded_rectangle((60, 39, 420, 272), 27, outline=WHITE, width=22)
    d.line((15, 306, 465, 306), WHITE, 24)
    return plate.resize((120, 90), Image.Resampling.LANCZOS)


def render(number):
    t = number / FPS
    scene = max(i for i, start in enumerate(CUTS) if t >= start)
    dt, remain = t - CUTS[scene], CUTS[scene+1] - t
    im = background(t)
    present(im, scene, dt, remain)

    def title(s, x, y, size, color=WHITE, delay=.05, align='l', **options):
        u = smooth(dt, delay, delay+.44)
        v = smooth(remain, .01, .31) if scene != 8 else 1
        write(im, s, x, y + (1-u)*40 - (1-v)*17, size, color, align=align,
              alpha=u*v, reveal=u, **options)

    def description(s, x, y, delay=.48, align='l', size=48):
        title(s, x, y, size, SUB, delay, align, face=REG, track=-.45)

    def label(s, x, y, color, delay=0, align='l'):
        title(s, x, y, 35, color, delay, align, track=2)

    if scene == 0:
        title('Două alerte.', 100, 430, 149, delay=-.55)
        title('O singură', 100, 589, 149, delay=.51)
        title('preluare.', 100, 747, 149, MINT, 1.03)
    elif scene == 1:
        label('A    /    MOTOROLA', 103, 310, MINT)
        title('A trimite', 98, 483, 143)
        title('o alertă.', 98, 627, 143, MINT, .15)
        description('Telefonul caută un releu', 103, 745)
        description('Bluetooth.', 103, 804, .58)
    elif scene == 2:
        label('B    /    SUNMI V2', 103, 310, LILAC)
        title('B pornește', 98, 483, 143)
        title('releul.', 98, 627, 143, LILAC, .15)
        description('Apoi trimite și propria alertă.', 103, 745)
    elif scene in (3, 6):
        reverse = scene == 6
        if reverse:
            title('După 22,43 s, legătura USB revine.', 960, 266, 91, align='c')
        else:
            title('B transmite ambele alerte.', 960, 266, 98, align='c')
        title('A', 244, 571, 111, MINT, .36, 'c')
        title('B', 960, 571, 111, LILAC, .36, 'c')
        a = smooth(dt, .36, .7)*smooth(remain, 0, .35)
        if a:
            icon = station_icon()
            im.paste(icon, (1620, 487), icon.getchannel('A').point(lambda p: round(p*a)))
        for x, name in [(244, 'Motorola'), (960, 'Sunmi V2'), (1680, 'MacBook')]:
            title(name, x, 794, 53, WHITE, .31, 'c')
        if reverse:
            title('Confirmarea preluării ajunge la A.', 960, 884, 53, MINT, .79, 'c')
        else:
            description('Dispecerat', 1680, 853, .45, 'c', 42)
            description('Participant și releu', 960, 853, .45, 'c', 42)
            description('Participant', 244, 853, .45, 'c', 42)
        for x, way, detail, start in [(600, 'BLE', 'fără asociere', .53),
                                       (1320, 'HTTP', 'prin USB', 1.4)]:
            if reverse:
                start = .25
            title(way, x, 457, 54, WHITE, start, 'c')
            description(detail, x, 637, start+.08, 'c', 43)
    elif scene == 4:
        title('Legătura USB se întrerupe.', 960, 239, 89, align='c')
        description('BLE rămâne conectat. Ambele telefoane arată doar primirea.', 960, 305, .17, 'c')
        label('A    /    MOTOROLA', 531, 379, MINT, .04, 'c')
        label('B    /    SUNMI V2', 1389, 379, LILAC, .04, 'c')
    elif scene == 5:
        label('MACBOOK    /    DISPECERAT', 103, 255, MINT)
        title('În pauză,', 98, 422, 124)
        title('operatorul', 98, 552, 124, WHITE, .14)
        title('preia doar A.', 98, 682, 124, MINT, .23)
        description('La stație rămân două', 103, 790)
        description('cazuri distincte.', 103, 849, .57)
    elif scene == 7:
        label('A    /    MOTOROLA', 531, 183, MINT, 0, 'c')
        label('B    /    SUNMI V2', 1389, 183, LILAC, .1, 'c')
        title('Preluare confirmată', 531, 269, 77, WHITE, .11, 'c')
        title('Doar primire', 1389, 269, 77, WHITE, .23, 'c')
    elif scene == 8:
        title('Preluarea', 100, 385, 135, MINT)
        title('nu confirmă', 100, 519, 135, WHITE, .11)
        title('sosirea', 100, 653, 135, WHITE, .22)
        title('ajutorului.', 100, 787, 135, WHITE, .33)
    imprint(im, scene)
    return im


if __name__ == '__main__':
    import sys
    for instant in map(float, sys.argv[1:]):
        render(round(instant*FPS)).save(BUILD/f'{instant:.2f}.png')
