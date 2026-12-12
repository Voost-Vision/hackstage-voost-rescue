"""Fotometrie relativă pe pardoseala terenului. Se păstrează exclusiv măsurători."""
import argparse
import json
from pathlib import Path
import cv2 as cv
import numpy as np
from scipy.optimize import least_squares
from filmari import BUILD, open_source

ROOT = Path(__file__).parent
SURVEY = json.loads((ROOT/'masuratori.json').read_text())
GAP = SURVEY['gap']
# Colțuri, plasa, linia de serviciu, intersecția de la jumătate, marginea
# de sus a fileului și a peretelui din fond. Din filmul public leisure.mp4.
MARKS = np.array([[0,0,0],[10,0,0],[0,0,10],[10,0,10],[0,0,3.05],
                  [5,0,3.05],[10,0,3.05],[5,0,10],[0,.92,10],
                  [10,.92,10],[0,SURVEY['wall'],0],[10,SURVEY['wall'],0]],float)
COORDS = {
    252:[[315,483],[671,461],[127,745],[1036,606],[287,517],[528,498],
         [724,482],[672,667],[99,656],[1047,542],[305,362],[678,355]],
    321:[[417,485],[707,458],[305,699],[858,662],[393,525],[563,509],
         [736,495],[574,678],[289,664],[870,620],[397,403],[710,371]]
}

def camera(frame):
    uv = np.array(COORDS[frame],float)
    def intr(f):
        return np.array([[f,0,540],[0,f,540],[0,0,1.]],float)
    ok, r, t = cv.solvePnP(MARKS,uv,intr(720),None)
    assert ok
    def cost(p):
        return (cv.projectPoints(MARKS,p[:3],p[3:6],intr(p[6]),None)[0][:,0]-uv).ravel()
    fit = least_squares(cost,np.r_[r[:,0],t[:,0],720.],loss='soft_l1',f_scale=3.)
    p = fit.x
    R = cv.Rodrigues(p[:3])[0]
    eye = -R.T@p[3:6] + [GAP,0,0]
    offset = np.array(SURVEY['offset'])
    axes = np.array([-1.,1.,-1.])
    fov = np.rad2deg(2*np.arctan(540/p[6]))
    roll = np.rad2deg(np.arctan2(R[0,1],-R[1,1]))
    shot = np.r_[offset+axes*eye,offset+axes*(eye+11*R[2]),fov,roll]
    H = cv.findHomography(MARKS[:8,::2],uv[:8],0)[0]
    err = np.linalg.norm(cost(p).reshape(-1,2),axis=1)
    return H,dict(shot=shot.round(6).tolist(), median_px=round(np.median(err),3),max_px=round(err.max(),3))

def samples(image,frame,H):
    # Centre la 50 cm, excludem banda fileului, fundul și marcajele albe.
    # Mediana fiecărei celule se evaluează pe 49 de probe în 30 x 30 cm.
    rows = []
    for z in np.r_[np.arange(3.75,7.6,.5),np.arange(11.75,12.5 if frame==252 else 15.5,.5)]:
        for x in np.arange(.75,9.5,.5):
            if abs(x-5)<.44:
                continue
            xy = np.mgrid[-3:4,-3:4].T*.05+[x,z]
            points = cv.perspectiveTransform(xy,H)
            if points.min()<5 or points.max()>1074:
                continue
            rgb = cv.remap(image,points.astype('float32'),None,cv.INTER_LINEAR).reshape(-1,3)[:,::-1].astype(float)
            r,g,b = rgb.T
            blue = (b>g*1.14)&(b>r*1.8)&(b>70)&(b<252)
            if blue.sum()<36:
                continue
            codes = np.median(rgb[blue],axis=0)/255
            lin = np.where(codes<=.04045,codes/12.92,((codes+.055)/1.055)**2.4)
            rows.append([x+GAP,z,lin@[.2126,.7152,.0722],*(codes*255)])
    return np.array(rows)

def light(cells,parameters):
    cross, along, beam, back, indirect = parameters
    x,z = cells[:,:2].T
    e = np.zeros_like(x)+indirect
    for cx in [-5,GAP+5]:
        for dx in [-1,1]:
            for dz in [-1,1]:
                h = 6.04
                u,v = x-cx-dx*5, z-10-dz*6
                r = np.sqrt(u*u+v*v+h*h)
                ca = (h*h-dx*cross*u-dz*along*v)/(r*np.sqrt(h*h+cross**2+along**2))
                e += (back if dz>0 else 1.)*np.maximum(0,ca)**beam*(h/r)**3
    return e

def compare(cells,p):
    y = cells[:,2]
    ref = y/np.median(y)
    calc = light(cells,p)
    calc /= np.median(calc)
    stats = lambda a:dict(mae=round(float(np.mean(abs(a))),5),
                          rms=round(float(np.sqrt(np.mean(a*a))),5),
                          p90=round(float(np.percentile(abs(a),90)),5))
    return dict(cells=len(y),uniform=stats(1-ref),model=stats(calc-ref),
                median_y=round(float(np.median(y)),6),
                median_rgb=np.median(cells[:,3:],axis=0).round(2).tolist())

def fit(cells):
    y = cells[:,2]
    def residual(p):
        e = light(cells,p)
        return e/np.median(e)-y/np.median(y)
    return least_squares(residual,[4.,3.,3.,.84,.18],bounds=([1,0,1,.45,.04],[8,7,12,1.55,1.2]),
                         loss='soft_l1',f_scale=.06,max_nfev=500).x

def main():
    cap,meta = open_source('sport')
    assert meta['sha256']==json.loads((ROOT/'inventar.json').read_text())['sport']['sha256']
    result = {'source':meta['sha256'],'fit_frame':252,'check_frame':321,'cameras':{}}
    for frame in [252,321]:
        cap.set(1,frame)
        ok,image = cap.read()
        assert ok and round(cap.get(1))==frame+1
        H,cam = camera(frame)
        cells = samples(image,frame,H)
        if frame==252:
            params = fit(cells)
            result.update(parameters=params.round(7).tolist(),normalization=round(float(np.median(light(cells,params))),7))
        cam.update(compare(cells,params))
        result['cameras'][frame] = cam
        np.savetxt(BUILD/f'celule-{frame}.csv',cells,fmt='%.7f',delimiter=',',header='u,v,Y,R,G,B')
    cap.release()
    result['probes'] = []
    for u,v in [[-5,10],[GAP+5,10],[GAP+.75,3.75],[GAP+8.75,12.25],[GAP,0]]:
        value = light(np.array([[u,v]],float),params)[0]/result['normalization']
        result['probes'].append([u,v,round(value,6)])
    text = json.dumps(result,indent=2,ensure_ascii=False)+'\n'
    (BUILD/'nocturna.json').write_text(text)
    print(text)

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public',action='store_true',required=True)
    parser.parse_args()
    BUILD.mkdir(exist_ok=True,parents=True)
    main()
