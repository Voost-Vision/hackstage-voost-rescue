"""Aceleași centre pe pardoseală, inclusiv unde randarea nu mai e suficient de albastră."""
import numpy as np
from nocturna import BUILD, camera, cv, json


def read(frame, level, ref):
    im = cv.imread(str(BUILD/f'studio-{frame}-{level}.jpg'))
    if im is None or im.shape[:2]!=(1080,1080):
        raise ValueError('Lipsește randarea la 1.080 px')
    H = camera(frame)[0]
    from nocturna import GAP
    xy = ref[:,:2]-[GAP,0.]
    pts = np.mgrid[-3:4,-3:4].T.reshape(1,49,2)*.05+xy[:,None]
    p = cv.perspectiveTransform(pts,H)
    rgb = cv.remap(im,p.astype('float32'),None,cv.INTER_LINEAR)[:,:,::-1].astype(float)
    codes = np.median(rgb,axis=1)/255.
    lin = np.where(codes<=.04045,codes/12.92,((codes+.055)/1.055)**2.4)
    y = lin@[.2126,.7152,.0722]
    error = y/np.median(y)-ref[:,2]/np.median(ref[:,2])
    return dict(cells=len(ref),rgb=np.median(codes*255,axis=0).round(2).tolist(),
                y=round(float(np.median(y)),6),
                mae=round(float(abs(error).mean()),5),
                rms=round(float(np.mean(error**2)**.5),5),
                deviation_y=round(float(abs(y-ref[:,2]).mean()),5))

if __name__=='__main__':
    data = {}
    for frame in [252,321]:
        ref = np.loadtxt(BUILD/f'celule-{frame}.csv',delimiter=',')
        data[frame] = [read(frame,i,ref) for i in [0,1]]
    from apus import evaluate
    for frame in [180,198]:
        data[frame] = evaluate(cv.imread(str(BUILD/f'studio-{frame}-1.jpg')),frame)
    output = json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    (BUILD/'proba.json').write_text(output)
    print(output)
