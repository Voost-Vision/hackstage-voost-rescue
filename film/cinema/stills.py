import sys, subprocess
from PIL import Image
w=int(sys.argv[1])
for arg in sys.argv[2:]:
    raw=subprocess.check_output(['build/movie',str(w),str(round(float(arg)*24)),'1'])
    Image.frombytes('RGBA',(w,w*9//16),raw).convert('RGB').save('build/f'+arg+'.jpg',quality=96)
