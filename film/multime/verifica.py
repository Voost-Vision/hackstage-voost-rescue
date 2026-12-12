"""Verifică toate cadrele decodate și pregătește planșa pentru inspecția finală."""
from pathlib import Path
import cv2,numpy as np,json,sys,subprocess
cv2.setNumThreads(1)
f=Path(sys.argv[1])
cap=cv2.VideoCapture(str(f))
assert cap.isOpened()
images=[];last=None;same=[];dark=[];stats=[]
samples=[2,5.6,8.48,12.41,18,22,25.79,31,33.08,35.6,38.52,40.86,43.72,44.51,46.6,50.4,53,55.6,58.4,61.73,66,69,75.2,81]
indices={round(s*24) for s in samples}
for i in range(2016):
    ok,img=cap.read()
    assert ok and img.shape==(1080,1920,3),i
    small=cv2.resize(img,(384,216),interpolation=cv2.INTER_AREA)
    gray=cv2.cvtColor(small,cv2.COLOR_BGR2GRAY)
    avg=gray.mean()
    if avg<4 and 16<i<1998:dark.append(i)
    delta=0 if last is None else cv2.absdiff(gray,last).mean()
    if delta<.03 and 16<i<1998:same.append(i)
    stats.append([i,round(avg,3),round(delta,4)])
    if i in indices:images.append(small)
    last=gray
assert not cap.read()[0]
cap.release()
cv2.imwrite('build/control.jpg',np.vstack([np.hstack(images[i:i+4]) for i in range(0,len(images),4)]))
print('Cadre',len(stats),'negre în interior',dark,'aproape identice',same[:30],len(same))
print('Schimbări',[(i,round(v,1)) for i,m,v in sorted(stats,key=lambda k:-k[2])[:21]])
Path('build/cadre.json').write_text(json.dumps(stats))
assert not dark and not same
subs=subprocess.check_output(['ffmpeg','-loglevel','error','-i',f,'-map','0:s:0','-f','srt','-']).decode().replace('\r\n','\n')
assert subs.strip()==f.with_suffix('.ro.srt').read_text().strip()
print('Subtitrări identice',len(subs.strip().split('\n\n')))
