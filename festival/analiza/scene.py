"""Luminanțe relative în ferestre fixe, numai din geometria desenată în studio."""
import json
from pathlib import Path
from statistics import median
from PIL import Image

ROOT = Path(__file__).parent.parent / 'build' / 'optica'
ARENA = dict(aripa_s=(185,295,280,311), aripa_d=(680,295,775,311),
             rama=(468,198,492,204), disc=(443,230,517,305),
             cer=(201,60,296,125))

def measure(file, size, zones):
    def linear(c):
        return c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    with Image.open(file) as im:
        assert im.size == size and im.mode == 'RGB'
        result={}
        for name,box in zones.items():
            rgb=list(im.crop(box).getdata())
            y=[sum(k*linear(c/255) for k,c in zip([.2126,.7152,.0722],pixel)) for pixel in rgb]
            result[name]=round(median(y),6)
    return result

if __name__ == '__main__':
    data={}
    for t in (0,3,7,16):
        row=measure(ROOT/f'arena-{t}.jpg',(960,540),ARENA)
        row['stanga_pe_dreapta']=round(row['aripa_s']/row['aripa_d'],3)
        data[t]=row
        print(t,row)
    (ROOT/'scene.json').write_text(json.dumps(data,indent=2)+'\n')
