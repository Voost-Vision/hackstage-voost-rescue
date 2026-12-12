"""Typeset the original display textures and the film's transparent titles."""
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

NAVY = "#102044"
BLUE = "#2349ef"
ORANGE = "#fa6027"
PAPER = "#f8fafd"
MINT = "#008469"
MUTED = "#536786"
WHITE = "#ffffff"
BUILD = Path("build")


@lru_cache(None)
def font(size, bold=True):
    variant = "-Bold" if bold else ""
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{variant}.ttf", size)


def lettering(d, xy, message, size, color=NAVY, align="mm", bold=True):
    d.text(xy, message, font=font(size, bold), fill=color, anchor=align)


def circle(d, x, y, r, color):
    d.ellipse((x-r, y-r, x+r, y+r), color)


def check(d, x, y, k, color):
    d.line([(x-.5*k, y), (x-.14*k, y+.32*k), (x+.5*k, y-.37*k)],
           color, int(k*.15), joint="curve")


def signal(d,x,y,k,color):
    circle(d,x,y,.105*k,color)
    for r in (.33,.57,.81):
        box=(x-r*k,y-r*k,x+r*k,y+r*k)
        for a in (-47,133):
            d.arc(box,a,a+94,fill=color,width=int(k*.087))


def texture(image, index):
    with open(BUILD / f"{index}.rgb", "wb") as file:
        file.write(f"{image.width} {image.height}\n".encode())
        file.write(image.convert("RGB").tobytes())


def phone(letter, status):
    accent = BLUE if letter == "A" else "#e95016"
    im=Image.new("RGB",(520,1060),PAPER)
    d=ImageDraw.Draw(im)
    d.rectangle((0,0,520,512),accent)
    for r in (170,205,252,304):
        d.ellipse((260-r,260-r,260+r,260+r),outline="#4c6bf6" if letter=="A" else "#f57438",width=3)
    lettering(d,(260,262),letter,232,WHITE)
    lettering(d,(260,445),"ALERTĂ",32,WHITE)
    d.rounded_rectangle((0,506,520,1100),radius=46,fill=PAPER)
    lettering(d,(260,580),"Scena Licurici",42)
    if status<2:
        color = NAVY if not status else "#975300"
        lettering(d,(260,709),("Pregătită","Se trimite")[status],62,color)
        if status:
            lettering(d,(260,794),"Fără confirmare",39,MUTED,bold=False)
        d.rounded_rectangle((100,881,420,889),radius=4,fill="#dce4ef")
        d.rounded_rectangle((100,881,196,889),radius=4,fill=accent)
    else:
        for index,label in enumerate(("Primită","Preluată")):
            ok=status>=index+2
            y=715+index*132
            color=BLUE if not index else MINT
            if ok:
                circle(d,94,y,40,color)
                check(d,94,y,46,WHITE)
            else:
                continue
            lettering(d,(166,y),label,59,color if ok else "#74839b","lm",ok)
    lettering(d,(260,970),"EXERCIȚIU",26,MUTED)
    texture(im,(2 if letter=="A" else 6)+status)


def relay(active):
    bg=BLUE if active else "#e1e7f1"
    fg=WHITE if active else "#61708c"
    im=Image.new("RGB",(520,1060),bg)
    d=ImageDraw.Draw(im)
    lettering(d,(260,158),"RELEU",55,fg)
    signal(d,260,418,237,fg)
    if not active:
        d.line((116,251,421,580),bg,49)
        d.line((109,255,414,584),fg,24)
    lettering(d,(260,681),"Activ" if active else "Oprit",86,fg)
    d.rounded_rectangle((140,783,380,902),radius=60,fill=WHITE if active else "#a7b5ca")
    circle(d,315 if active else 205,842,48,BLUE if active else PAPER)
    lettering(d,(260,976),"EXERCIȚIU",26,fg)
    texture(im,11 if active else 10)


def desktop(step):
    im=Image.new("RGB",(1440,810),"#eaf0f9")
    d=ImageDraw.Draw(im)
    d.rectangle((0,0,1440,188),NAVY)
    signal(d,115,96,72,WHITE)
    lettering(d,(215,94),"Dispecerat",74,WHITE,"lm")
    lettering(d,(1354,97),"EXERCIȚIU",36,"#cadcff","rm")
    for i,letter in enumerate("AB"):
        y=356+i*261
        if step<=i:
            d.rounded_rectangle((62,y-108,1378,y+108),32,outline="#cdd8ea",width=5)
            continue
        received=step==3 and i==0
        color=BLUE if i==0 else "#e95118"
        d.rounded_rectangle((62,y-110,1378,y+110),32,fill=WHITE)
        circle(d,182,y,76,color)
        lettering(d,(182,y),letter,91,WHITE)
        lettering(d,(322,y-33),"Scena Licurici",55,NAVY,"lm")
        lettering(d,(322,y+44),"Prin BLE" if not i else "Prin IP",44,MUTED,"lm",False)
        d.rounded_rectangle((893,y-65,1323,y+65),25,fill=MINT if received else (BLUE if not i else "#e2eafa"))
        lettering(d,(1108,y),"Preluată" if received else f"Preiau {letter}",58,
                  WHITE if not i else NAVY)
    texture(im,12+step)


def create():
    BUILD.mkdir(exist_ok=True)
    for i in range(4):
        for letter in "AB":
            phone(letter,i)
        desktop(i)
    for status in (False,True):
        relay(status)
    for i,txt in enumerate(["BLE","IP","SCENA  LICURICI"]):
        im=Image.new("RGB",(420 if i<2 else 1170,160),[BLUE,"#e65014",NAVY][i])
        lettering(ImageDraw.Draw(im),(im.width//2,80),txt,110 if i<2 else 94,WHITE)
        texture(im,16+i)


if __name__=="__main__":
    create()
