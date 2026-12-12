from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import struct
def write(name,im):
    Path(f'build/{name}.rgba').write_bytes(struct.pack('<II',*im.size)+im.convert('RGBA').tobytes())
def font(px,style='Bold'):
    return ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-'+style+'.ttf',px)
badge=Image.new('RGBA',(1920,1080))
d=ImageDraw.Draw(badge)
d.rounded_rectangle((62,49,454,103),26,fill=(9,11,30,220),outline=(155,162,183,120),width=1)
d.ellipse((85,70,97,82),fill='#ff795d')
d.text((113,76),'EXERCIȚIU · SIMULARE 3D',font=font(25),fill='#fff9f3',anchor='lm')
write('badge',badge)

def canvas():
    return Image.new('RGBA',(1920,1080))

def gradient(im,side=False):
    draw=ImageDraw.Draw(im)
    if side:
        for i in range(1200):
            a=1-min(1,max(0,(i-360)/840))
            draw.line((i,0,i,1080),fill=(5,6,23,int(219*a*a*(3-2*a))))
    else:
        for i in range(420,1080):
            a=min(1,(i-420)/595)
            draw.line((0,i,1920,i),fill=(6,6,24,int(241*a*a*(3-2*a))))
    return draw

def title(end):
    layer=canvas()
    d=gradient(layer)
    mark=Image.open('build/screens/mark.png').resize((133,133),Image.Resampling.LANCZOS)
    layer.alpha_composite(mark,(316,741))
    d.text((1032,806),'Voost Rescue Mesh',font=font(119),anchor='mm',fill='#fff8e9',stroke_width=1)
    d.text((960,941),'Primirea și preluarea se confirmă separat.' if end else 'A ajuns alerta mea?',
           font=font(52,'Regular'),anchor='mm',fill='#fff5de')
    write('outro' if end else 'intro',layer)

def copy(name,label,lines,color='#ffb879',size=98):
    layer=canvas()
    d=gradient(layer,True)
    right=name=='receipt'
    shift=937 if right else 0
    if right:
        layer=layer.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        d=ImageDraw.Draw(layer)
    y=540-(len(lines)-1)*54
    d.rounded_rectangle((131+shift,y-114,194+shift,y-106),4,fill=color)
    d.text((218+shift,y-110),label,font=font(31),fill=color,anchor='lm')
    for s in lines:
        d.text((126+shift,y),s,font=font(size),fill='#fff8ee',anchor='lm',stroke_width=1)
        y+=108
    write(name,layer)

for end in (False,True):title(end)
copy('offline','ARCUL DE SAFIR',['Fără semnal','mobil.'])
copy('send','CAZUL A',['Trimit','o alertă.'])
copy('pending','ÎN AȘTEPTARE',['A ajuns','alerta mea?'])
copy('stranger','ÎN MULȚIME',['Un om pe care','nu-l cunosc.'],'#60f5e1',88)
copy('near','BLUETOOTH',['Telefonul lui','e un releu.'],'#60f5e1',92)
copy('receipt','01    PRIMIRE',['Alerta a ajuns','la dispecerat.'],'#60f5e1',91)
for p in Path('build/screens').glob('*.png'):
    write(p.stem,Image.open(p))
copy('operator','DISPECERAT',['Două alerte.','Același reper.'],'#60f5e1',88)
layer=canvas()
d=ImageDraw.Draw(layer)
for x in range(500,1420):
    a=min(1,(460-abs(960-x))/221)
    d.line((x,0,x,1080),fill=(6,6,23,int(213*a*a*(3-2*a))))
d.text((960,417),'02    PRELUARE',font=font(35),fill='#9df7b3',anchor='mm')
for j,line in enumerate(['Operatorul','a preluat','doar cazul A.']):
    d.text((960,513+j*76),line,font=font(64),fill='#fff8e9',anchor='mm')
write('both',layer)

# Distinct composition for the alternative night cut.
layer=canvas()
d=gradient(layer,True)
layer.alpha_composite(Image.open('build/screens/mark.png').resize((92,92),Image.Resampling.LANCZOS),(119,309))
d.text((233,356),'Voost Rescue Mesh',font=font(54),fill='#baffef',anchor='lm')
for j,line in enumerate(['A ajuns', 'alerta mea?']):
    d.text((126,510+j*144),line,font=font(133),fill='#fff8e9',anchor='lm',stroke_width=1)
write('question',layer)
