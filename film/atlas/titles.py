"""Optical titles and permanent exercise mark, composed after lens blur."""
from functools import lru_cache
from PIL import Image, ImageDraw
from printwork import NAVY, BLUE, ORANGE, MINT, WHITE, MUTED, circle, font, lettering

# Editorial time in seconds. No measurements or claims of delivery duration.
CAPTIONS = (
    (3.27, 6.87, ORANGE, "A nu are semnal mobil."),
    (6.97, 9.94, BLUE, "Doar telefonul cu releul activ retransmite."),
    (10.02, 13.06, BLUE, "Alerta A trece prin releul Bluetooth (BLE)."),
    (13.11, 16.06, ORANGE, "B ajunge prin IP la același dispecerat."),
    (16.15, 19.46, MINT, "Dispeceratul confirmă primirea ambelor alerte."),
    (19.52, 23.45, BLUE, "Operatorul preia doar cazul A."),
    (24.15, 27.42, MINT, "Pe A se confirmă preluarea. Pe B, doar primirea."),
)


def ease(x):
    v=max(0,min(1,x))
    return v*v*(3-2*v)


def spaced(im, xy, text, size, spacing, color, weight=True):
    """Set type on a baseline, applying optical tracking before downsizing."""
    x,y=xy
    f=font(size,weight)
    d=ImageDraw.Draw(im)
    for i,letter in enumerate(text):
        d.text((round(x),y), letter, font=f, fill=color, anchor="ls")
        x+=f.getlength(letter)+spacing
        if i<len(text)-1:
            pair=letter+text[i+1]
            x+=f.getlength(pair)-f.getlength(text[i+1])-f.getlength(letter)
    return x


def mark(d,x,y,unit):
    # A bent path with an inset endpoint.
    r=unit
    d.line([(x,y),(x+r,y+r*1.35),(x+r*2.35,y-r*.68)],BLUE,round(.7*r),joint="curve")
    for a,b,col in ((0,0,BLUE),(1,1.35,BLUE),(2.35,-.68,ORANGE)):
        circle(d,x+a*r,y+b*r,r*.43,col)


def resize(image,width):
    ratio=width/2880
    return image.resize((round(image.width*ratio),round(image.height*ratio)),Image.Resampling.LANCZOS)


@lru_cache(None)
def label(width):
    img=Image.new("RGBA",(695,82))
    d=ImageDraw.Draw(img)
    d.rounded_rectangle((0,0,694,81),41,fill=NAVY)
    circle(d,46,41,12,"#ff935b")
    spaced(img,(81,54),"EXERCIȚIU · SIMULARE 3D",36,2,WHITE)
    return resize(img,width)


@lru_cache(None)
def wordmark(width):
    img=Image.new("RGBA",(559,82))
    d=ImageDraw.Draw(img)
    d.rounded_rectangle((0,0,558,81),41,fill=(255,255,255,239))
    mark(d,43,35,18)
    spaced(img,(111,54),"Voost Rescue Mesh",40,-1.2,NAVY)
    return resize(img,width)


@lru_cache(None)
def intro(width,closing):
    img=Image.new("RGBA",(1350,1620))
    d=ImageDraw.Draw(img)
    for x in range(img.width):
        opacity=round(254*ease((1330-x)/321))
        d.line((x,0,x,1620), (242,247,254,opacity))
    mark(d,136,424,56)
    spaced(img,(340,469),"ALERTE LA FESTIVAL",34,5,BLUE)
    spaced(img,(101,727),"Voost",199,-10,NAVY)
    spaced(img,(111,905),"Rescue Mesh",133,-6,NAVY)
    d.rounded_rectangle((119,985,235,997),6,fill=ORANGE)
    lines=("Primire și preluare.","Confirmări separate.") if closing else (
        "Cum ajunge o alertă","fără semnal mobil?")
    for i,line in enumerate(lines):
        spaced(img,(116,1116+81*i),line,63,-2.4,NAVY,False)
    return resize(img,width)


@lru_cache(None)
def footer(width,index):
    color,line=CAPTIONS[index][2:]
    img=Image.new("RGBA",(2880,355))
    d=ImageDraw.Draw(img)
    for y in range(img.height):
        d.line((0,y,2880,y), (249,251,255,round(250*ease((y-1)/185))))
    # Disk and radial stroke repeat the marker on the route.
    d.ellipse((100,162,183,245),fill=WHITE,outline=color,width=8)
    circle(d,141,203,19,color)
    end=spaced(img,(233,231),line,82,-3,NAVY)
    assert end<2800
    return resize(img,width)


def paste(im,overlay,xy,alpha=1.):
    if alpha<=0:
        return
    mask=overlay.getchannel("A")
    if alpha<1:
        mask=mask.point(lambda p:p*alpha)
    im.paste(overlay,xy,mask)


def title(im,t):
    w,h=im.size
    opening=1-ease((t-2.67)/.61)
    closing=ease((t-27.46)/.6)
    if opening or closing:
        intensity=opening+closing
        paste(im,intro(w,closing>0),(-round(w*.06*(1-intensity)),0),intensity)
    for i,(start,end,*_) in enumerate(CAPTIONS):
        if start<=t<=end:
            alpha=ease((t-start)/.24)*ease((end-t)/.21)
            overlay=footer(w,i)
            paste(im,overlay,(0,h-overlay.height+round((1-alpha)*h*.034)),alpha)
    # This layer is never faded and is not part of any camera transition.
    pad=round(w*.0354)
    top=round(w*.022)
    paste(im,label(w),(pad,top))
    if not (opening or closing):
        paste(im,wordmark(w),(w-pad-wordmark(w).width,top))
    return im
