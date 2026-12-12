"""Exercițiu · Reconstrucție 3D. Extinde perspectiva folosind doar acoperișuri și decor."""
from pathlib import Path
import math
from survol import camera,matrices,triangulate,project,open_source,cv,np,json,argparse,BUILD,least_squares,Rotation
from scipy.sparse import coo_matrix

# Ferestre de acoperișuri, fațade și alte repere statice, la 540 x 540.
# Triangulăm numai corespondențe coerente cu o scenă rigidă. Nu exportăm
# norul de puncte sau indicii de imagine, ci numai parametrii de cameră.
WINDOWS={
 336:[(152,74,193,96),(76,87,146,109),(193,106,275,116),(261,183,333,210),
      (326,165,402,181),(142,141,197,158),(60,282,113,313),(308,371,375,409),
      (207,130,259,148),(183,234,217,264),(420,293,464,308),(290,77,310,101),
      (170,19,213,36),(38,5,106,38),(344,96,391,111)],
 276:[(184,107,223,129),(249,143,297,159),(211,88,254,96),(108,26,300,42),
      (195,79,235,88),(227,54,245,73),(288,169,333,182),(314,145,342,165),
      (329,115,372,132),(18,215,95,241),(265,183,303,206),(365,96,411,108),
      (451,210,503,227),(386,250,425,300),(319,425,374,480),(412,47,434,61)],
 240:[(81,188,140,210),(52,181,125,194),(5,218,49,250),(92,170,135,184),
      (281,163,316,189),(256,126,294,146),(193,90,232,111),(160,76,216,87),
      (260,279,287,299),(344,89,387,109),(457,146,513,171),(454,193,504,225),
      (457,238,478,286),(433,312,459,365),(387,414,504,439),(209,57,222,70),
      (277,24,306,42),(357,20,416,46),(335,115,350,137)],
 198:[(40,293,85,315),(59,263,112,278),(97,172,148,195),(163,140,192,161),
      (109,139,159,153),(44,183,67,211),(24,147,55,159),(71,245,134,272),
      (120,241,150,260),(308,116,331,146),(266,100,297,113),(244,287,262,303),
      (156,81,197,94),(325,438,386,473),(491,142,527,159),(512,206,535,244),
      (409,14,482,40),(414,60,444,75),(320,76,343,94),(207,22,244,34)],
 150:[(33,259,74,291),(90,259,140,281),(13,304,68,322),(152,213,186,238),
      (120,170,189,208),(123,136,188,170),(74,188,102,205),(111,114,169,128),
      (174,203,212,224),(143,79,166,89),(246,91,271,102),(304,99,315,118),
      (390,214,411,227),(487,286,533,306),(448,106,490,124),(357,16,422,34),
      (403,60,443,78),(505,151,534,171),(5,114,40,130),(189,127,204,165)],
 108:[(9,280,62,307),(65,274,107,302),(97,259,149,283),(158,232,192,257),
      (199,191,235,208),(142,156,202,183),(135,117,185,152),(100,130,124,187),
      (395,96,461,110),(493,238,530,253),(445,120,489,135),(501,158,536,177),
      (210,68,237,85),(285,28,315,52),(160,82,190,103),(392,187,425,196)],
 66:[(20,300,82,325),(123,252,174,278),(113,223,150,237),(70,217,109,245),
     (189,180,254,201),(212,132,260,150),(154,108,197,137),(82,116,131,129),
     (278,78,311,89),(349,94,384,107),(412,111,450,122),(463,135,501,146),
     (302,436,354,460),(221,454,281,479),(491,288,534,315),(16,130,53,149)],
 21:[(8,314,63,338),(109,275,163,298),(178,235,217,258),(133,219,168,240),
     (196,176,262,192),(226,133,248,151),(150,102,184,121),(61,115,107,130),
     (250,76,279,86),(320,85,359,97),(386,102,430,114),(443,123,476,140),
     (371,390,409,417),(277,459,302,489),(29,254,67,281),(90,165,122,176)]
}
# 372 rămâne separat și în această ajustare.
fixed=[276,300,318,336,354,396,420,444]
allkeys=fixed+sorted(set(range(264,-1,-12))|{78,81,87,90,198,201,207,210,213},reverse=True)+[288,303,306,309,312,315,453]
params=json.loads(Path(__file__).with_name('masuratori.json').read_text())
f=params['focus_px']
offset=np.array(params['offset'])
axes=np.diag([-1.,1.,-1.])
def rt(shot):
    a=np.array(shot)
    z=a[3:6]-a[:3]; z/=np.linalg.norm(z)
    x=np.cross(z,[0,1,0]); x/=np.linalg.norm(x)
    y=np.cross(z,x)
    theta=np.deg2rad(a[7])
    rows=np.vstack([math.cos(theta)*x-math.sin(theta)*y,math.sin(theta)*x+math.cos(theta)*y,z])@axes
    return np.r_[cv.Rodrigues(rows)[0][:,0],-rows@axes@(a[:3]-offset)]

def shot(p):
    mat=cv.Rodrigues(p[:3])[0]
    eye=-mat.T@p[3:]
    return np.r_[offset+axes@eye,offset+axes@(eye+100*mat[2]),
                 np.rad2deg(2*np.arctan(540/f)),np.rad2deg(np.arctan2(mat[0,1],-mat[1,1]))]

def gather():
    images={}
    cap,meta=open_source('survol')
    assert meta['sha256']=='53b8dea43722f53cec38d9cca7e666b09adfd9020efbafd07c1e598aac39284d'
    try:
        # În zona rapidă a survolului urmărim la fiecare cadru.
        for n in range(454):
            ok,frame=cap.read()
            if ok and (n%3==0 or 60<n<222):
                images[n]=cv.cvtColor(frame,cv.COLOR_BGR2GRAY)
    finally:
        cap.release()
    groups=[]
    for n,rects in WINDOWS.items():
        mask=np.zeros((1080,1080),np.uint8)
        for x,y,a,b in rects:mask[2*y:2*b,2*x:2*a]=255
        first=cv.goodFeaturesToTrack(images[n],440,.005,7,blockSize=5,mask=mask).reshape(-1,2)
        pts=np.full((len(allkeys),len(first),2),np.nan)
        if n in allkeys:pts[allkeys.index(n)]=first
        for direction in [1,-1]:
            prev,now,idx=n,first,np.arange(len(first))
            for j in sorted((j for j in images if 0<(j-n)*direction<=174),reverse=direction<0):
                opts=dict(winSize=(21,21),maxLevel=3)
                after,ok,err=cv.calcOpticalFlowPyrLK(images[prev],images[j],now,None,**opts)
                before,back,_=cv.calcOpticalFlowPyrLK(images[j],images[prev],after,None,**opts)
                valid=(ok[:,0]>0)&(back[:,0]>0)&(np.linalg.norm(before-now,axis=1)<.85)&(err[:,0]<19)
                valid &= (after.min(1)>11)&(after.max(1)<1069)
                now,idx,prev=after[valid],idx[valid],j
                if len(idx)==0:break
                if j in allkeys:pts[allkeys.index(j),idx]=now
        groups.append(pts)
        print(n,len(first),np.sum(np.isfinite(pts[:,:,0]),axis=1),flush=True)
    return np.concatenate(groups,axis=1)

def robust(tracks,poses,bound=3.0):
    # Eliminare succesivă a celui mai slab punct dintr-o pistă.
    pts=tracks[:len(poses)].copy()
    mat=matrices(poses,f)
    for _ in range(4):
        world=triangulate(mat,pts)
        err=np.linalg.norm(project(poses,world,f)-pts,axis=2)
        diff=np.nan_to_num(err,nan=0.)
        worst=np.argmax(diff,axis=0)
        bad=np.flatnonzero(diff.max(axis=0)>bound)
        pts[worst[bad],bad]=np.nan
    length=np.isfinite(pts[:,:,0]).sum(0)
    good=(length>=3)&(diff.max(axis=0)<=bound)&(world[:,1]>-8)&(world[:,1]<60)&(np.linalg.norm(world,axis=1)<530)
    return world,good,pts

def optimize(poses,world,pts,limit):
    # Ajustare comună cu toate cele opt camere inițiale fixate.
    k=len(fixed); a,b=np.where(np.isfinite(pts[...,0]))
    def split(vec):
        return np.vstack([poses[:k],vec[:6*(len(poses)-k)].reshape(-1,6)]),vec[6*(len(poses)-k):].reshape(-1,3)
    def residual(vec):
        p,q=split(vec)
        return (project(p,q,f)[a,b]-pts[a,b]).ravel()
    def jac(vec):
        p,q=split(vec)
        chunks=[]
        for i,v in enumerate(p):
            valid=b[a==i]
            _,d=cv.projectPoints(q[valid],v[:3],v[3:],camera(f),None)
            chunks.append(np.c_[d[:,:6],d[:,3:6]@cv.Rodrigues(v[:3])[0]])
        data=np.vstack(chunks)
        cols=np.vstack([a*6+np.arange(6)[:,None],poses.size+3*b+np.arange(3)[:,None]]).T.repeat(2,axis=0)
        rows=np.arange(len(cols)).repeat(9)
        D=coo_matrix((data.flatten(),(rows,cols.flatten())),(len(cols),poses.size+world.size)).tocsr()
        return D[:,6*k:]
    sol=least_squares(residual,np.r_[poses[k:].ravel(),world.ravel()],jac=jac,x_scale='jac',
                      loss='soft_l1',f_scale=limit,ftol=1e-6,max_nfev=36,
                      tr_options=dict(atol=1e-8,btol=1e-8,maxiter=180))
    return split(sol.x)

def extend(tracks):
    cams={c['frame']:c['shot'] for c in params['cameras']}
    poses=np.array([rt(cams[n]) for n in fixed])
    assert np.allclose([shot(c) for c in poses],[cams[n] for n in fixed],atol=.00002)
    cv.setRNGSeed(14)
    for j in range(len(poses),len(allkeys)):
        world,valid,_=robust(tracks,poses)
        used=valid&np.isfinite(tracks[j,:,0])&(np.arange(len(valid))%5!=0)
        ok,r,t,idx=cv.solvePnPRansac(world[used],tracks[j,used],camera(f),None,
                                     iterationsCount=800,reprojectionError=3.5,flags=cv.SOLVEPNP_EPNP)
        assert ok and len(idx)>=20, (allkeys[j],used.sum())
        r,t=cv.solvePnPRefineLM(world[used][idx[:,0]],tracks[j,used][idx[:,0]],camera(f),None,r,t)
        poses=np.vstack([poses,np.r_[r[:,0],t[:,0]]])
        print(allkeys[j],len(idx),shot(poses[-1])[:3].round(1),flush=True)
    for bound in (3.,1.9):
        world,valid,pts=robust(tracks,poses,bound)
        # Păstrăm un reper din cinci pentru verificarea la cameră fixă.
        select=valid&(np.arange(len(valid))%5!=0)
        poses,q=optimize(poses,world[select],pts[:,select],bound/2.)
        err=np.linalg.norm(project(poses,q,f)-pts[:,select],axis=2)
        print('ajustare',q.shape,np.nanpercentile(err,[50,90,100]),flush=True)
    results=[]
    for j,n in enumerate(allkeys):
        # Excludem imaginea și estimăm reperele omise din celelalte vederi.
        probe=tracks[:,::5].copy()
        probe[j]=np.nan
        test,good,_=robust(probe,poses)
        idx=good&np.isfinite(tracks[j,::5,0])
        dev=np.linalg.norm(project(poses[j:j+1],test[idx],f)[0]-tracks[j,::5][idx],axis=1)
        results.append(dict(frame=n,shot=shot(poses[j]).round(6).tolist(),
                            checks=len(dev),predict_px=np.percentile(dev,[50,90]).round(3).tolist()))
        print(n,shot(poses[j])[:3].round(2),len(dev),results[-1]['predict_px'])
    return dict(points=len(q),observations=int(np.isfinite(err).sum()),fit_px=np.nanpercentile(err,[50,90]).round(3).tolist(),
                cameras=sorted(results,key=lambda x:x['frame']))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public',action='store_true',required=True)
    parser.parse_args()
    BUILD.mkdir(parents=True,exist_ok=True)
    result=extend(gather())
    (BUILD/'extindere.json').write_text(json.dumps(result,indent=2)+'\n')
