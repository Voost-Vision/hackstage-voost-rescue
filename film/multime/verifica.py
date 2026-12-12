"""Verifică toate cadrele decodate și pregătește planșa pentru inspecția finală."""
from pathlib import Path
import cv2,numpy as np,json,sys,subprocess
from editie import mesh,original,jury,duration,folder as cache
count=round(24*duration)
cv2.setNumThreads(1)
f=Path(sys.argv[1])
cap=cv2.VideoCapture(str(f))
assert cap.isOpened()
images=[];last=None;same=[];dark=[];stats=[]
samples=[2,5.6,8.48,12.41,18,22,25.79,31,33.08,35.6,38.52,40.86,43.72,44.51,46.6,50.4,53,55.6,58.4,61.73,66,69,75.2,81]
if jury:samples=[1.6,4.7,8.35,10.64,12.85,17.73,19.5,21.24,23.53,25.39,26.83,27.67,28.96,31.2,33.4,35.88,38.3,41.67,43.72,45.78,47.87,50,54.47,58.4]
if original:samples=[s-(19.5 if s>49 else 0) for s in samples if s<49 or s>=68.5]+[49.1,50.34,52.3,54.55,56.9,59.86]
if mesh:samples=[1.6,4.7,8.35,10.64,12.85,15.92,19.5,21.24,23.53,25.39,26.83,28.28,30.05,31.2,33.4,35.88,36.98,38.52,40.5,42.85,46.6,50,54.47,58.4]
indices={round(s*24) for s in samples}
for i in range(count):
    ok,img=cap.read()
    assert ok and img.shape==(1080,1920,3),i
    small=cv2.resize(img,(384,216),interpolation=cv2.INTER_AREA)
    gray=cv2.cvtColor(small,cv2.COLOR_BGR2GRAY)
    avg=gray.mean()
    if avg<4 and 16<i<count-18:dark.append(i)
    delta=0 if last is None else cv2.absdiff(gray,last).mean()
    if delta<.03 and 16<i<count-18:same.append(i)
    stats.append([i,round(avg,3),round(delta,4)])
    if i in indices:images.append(small)
    last=gray
assert not cap.read()[0]
cap.release()
assert len(images)==24
cv2.imwrite(str(cache/'control.jpg'),np.vstack([np.hstack(images[i:i+4]) for i in range(0,len(images),4)]))
print('Cadre',len(stats),'negre în interior',dark,'aproape identice',same[:30],len(same))
print('Schimbări',[(i,round(v,1)) for i,m,v in sorted(stats,key=lambda k:-k[2])[:21]])
(cache/'cadre.json').write_text(json.dumps(stats))
assert not dark and not same
subs=subprocess.check_output(['ffmpeg','-loglevel','error','-i',f,'-map','0:s:0','-f','srt','-']).decode().replace('\r\n','\n')
assert subs.strip()==f.with_suffix('.ro.srt').read_text().strip()
print('Subtitrări identice',len(subs.strip().split('\n\n')))

if mesh or original:
    import re
    meta=subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',f]).decode()
    assert not re.search(r'voost[ _-]*x|fără telefon|dron[ăa]|semn(?:ul)? x|brațele în x',subs+meta,re.I)
    assert 'Voost Rescue Mesh' in subs and 'Voost Rescue Mesh' in meta
    print('Titlu și replici verificate pentru filmul Rescue Mesh')
