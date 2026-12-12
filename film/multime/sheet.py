from PIL import Image,ImageDraw
from pathlib import Path
import sys
files=sorted(Path('build/'+sys.argv[1]).glob('*.jpg'))
w=400;h=225;n=3
im=Image.new('RGB',(w*n,h*((len(files)+n-1)//n)))
for i,p in enumerate(files):
 a=Image.open(p).resize((w,h),Image.Resampling.LANCZOS)
 ImageDraw.Draw(a).text((7,6),str(round(int(p.stem)/24,2)),stroke_width=2,stroke_fill='black')
 im.paste(a,(i%n*w,i//n*h))
im.save('build/'+sys.argv[1]+'.jpg',quality=91)
