"""Exercițiu · Reconstrucție 3D. Triangulare locală pe elemente de decor."""
import argparse
import json
import numpy as np
import cv2 as cv
from filmari import open_source, BUILD
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

# Poligoane în cadrul de referință, în pixeli, exclusiv în jurul decorului.
REGIONS = [
    [(245,321),(470,253),(518,260),(521,288),(285,365)],
    [(282,369),(485,314),(480,344),(309,397)],
    [(525,385),(630,337),(713,356),(703,414),(536,447)],
    [(708,322),(881,276),(881,321),(725,378)],
    [(322,505),(470,451),(499,458),(498,511),(342,566)],
    [(209,458),(273,414),(386,449),(302,514)],
    [(15,612),(201,533),(238,545),(244,601),(45,675)],
    [(579,779),(741,663),(873,692),(703,841)],
    [(689,886),(870,739),(918,777),(899,825),(763,957)],
    [(703,183),(786,180),(785,219),(708,216)],
    [(570,160),(618,154),(613,220),(571,218)],
    [(393,219),(550,205),(565,229),(423,258)],
    [(669,451),(786,448),(739,505),(712,508)],
    [(121,218),(204,158),(273,130),(407,107),(396,166),(249,210),(152,252)],
    [(412,71),(820,93),(800,111),(435,88)],
    [(10,14),(230,5),(241,87),(17,106)],
    [(235,940),(392,868),(478,916),(308,1012)],
    [(903,263),(986,239),(981,298),(901,319)],
]
REF = 336
KEYS = [REF, 276, 300, 318, 354, 372, 396, 420, 444]
def frames():
    cap,meta = open_source('survol')
    assert meta['sha256']=='53b8dea43722f53cec38d9cca7e666b09adfd9020efbafd07c1e598aac39284d'
    imgs={}
    cap.set(1,min(KEYS))
    try:
        for i in range(min(KEYS),max(KEYS)+1):
            ok,fr=cap.read()
            if ok and (i-REF)%3==0:
                imgs[i]=cv.cvtColor(fr,cv.COLOR_BGR2GRAY)
    finally:
        cap.release()
    return imgs

def track(imgs):
    mask=np.zeros_like(imgs[REF])
    for zone in REGIONS:
        cv.fillPoly(mask,[np.int32(zone)],255)
    pts=cv.goodFeaturesToTrack(imgs[REF],1200,.002,6,blockSize=5,mask=mask).reshape(-1,2)
    result={REF:pts}
    for direction,stop in [(-3,min(imgs)),(3,max(imgs))]:
        valid=np.ones(len(pts),bool)
        now=pts
        for n in range(REF+direction,stop+direction,direction):
            old,cur=imgs[n-direction],imgs[n]
            nxt,ok,err=cv.calcOpticalFlowPyrLK(old,cur,now,None,winSize=(19,19),maxLevel=3)
            ret,back,_=cv.calcOpticalFlowPyrLK(cur,old,nxt,None,winSize=(19,19),maxLevel=3)
            valid &= (ok[:,0]>0)&(back[:,0]>0)&(np.linalg.norm(ret-now,axis=1)<.9)&(err[:,0]<19)
            valid &= (nxt.min(1)>10)&(nxt.max(1)<1070)
            if n in KEYS: result[n]=np.where(valid[:,None],nxt,np.nan)
            now=nxt
    return np.array([result[k] for k in KEYS],float)

def camera(f):
    return np.array([[f,0.,540.],[0.,f,540.],[0.,0.,1.]])

def triangulate(mats,xy):
    # Intersecție liniară a razelor din camere diferite.
    rows=xy[...,None]*mats[:,None,2:3,:]-mats[:,None,:2,:]
    rows=np.nan_to_num(rows.transpose(1,0,2,3).reshape(len(xy[0]),-1,4))
    h=np.linalg.svd(rows,full_matrices=False)[2][:,-1]
    # Nu există intersecție finită dacă vectorul omogen are w nul.
    return np.divide(h[:,:3],h[:,3:4],out=np.full_like(h[:,:3],np.nan),where=np.abs(h[:,3:4])>1e-12)

def matrices(extr,f):
    return np.array([camera(f)@np.column_stack([cv.Rodrigues(rt[:3])[0],rt[3:]]) for rt in extr])

def initial(tracks,base,f):
    K=camera(f)
    available=np.isfinite(tracks[base,:,0])
    pts=tracks[:,available]
    E,mask=cv.findEssentialMat(pts[0],pts[base],K,cv.RANSAC,.999,1.35,maxIters=10000)
    _,R,T,inside=cv.recoverPose(E,pts[0],pts[base],K,mask=mask)
    pts=pts[:,inside[:,0]>0]
    pair=np.array([np.zeros(6),np.r_[cv.Rodrigues(R)[0][:,0],T[:,0]]])
    xyz=triangulate(matrices(pair,f),pts[[0,base]])
    extr=np.zeros((len(tracks),6))
    extr[base]=pair[1]
    for j in range(len(tracks)):
        if j in [0,base]:continue
        valid=np.isfinite(pts[j,:,0])
        ok,r,t,m=cv.solvePnPRansac(xyz[valid],pts[j,valid],K,None,iterationsCount=500,
                                    reprojectionError=5.,flags=cv.SOLVEPNP_EPNP)
        if not ok: raise ValueError(f'Înregistrare eșuată {j}')
        extr[j]=np.r_[r[:,0],t[:,0]]
    return extr,xyz,pts

def project(extr,xyz,f):
    proj=matrices(extr,f)@np.c_[xyz,np.ones(len(xyz))].T
    uv=np.divide(proj[:,:2],proj[:,2:],out=np.full_like(proj[:,:2],np.nan),where=np.abs(proj[:,2:])>1e-12)
    return uv.transpose(0,2,1)

def refine(extr,xyz,pts,f,base,limit):
    from scipy.sparse import coo_matrix
    # Prima cameră definește originea. Fixăm scala pe componenta dominantă a bazei.
    cut=6*base+3+np.argmax(np.abs(extr[base,3:]))
    active=np.delete(np.arange(6,extr.size),cut-6)
    pose=extr.ravel().copy()
    a,b=np.where(np.isfinite(pts[...,0]))
    def unpack(x):
        pose[active]=x[1:len(active)+1]
        return pose.reshape(-1,6),x[len(active)+1:].reshape(-1,3),x[0]
    def residual(x):
        p,q,r=unpack(x)
        return (project(p,q,r)[a,b]-pts[a,b]).ravel()
    def jac(x):
        p,q,r=unpack(x)
        chunks=[]
        for i,rt in enumerate(p):
            valid=b[a==i]
            _,d=cv.projectPoints(q[valid],rt[:3],rt[3:],camera(r),None)
            chunks.append(np.c_[d[:,6]+d[:,7],d[:,:6],d[:,3:6]@cv.Rodrigues(rt[:3])[0]])
        data=np.vstack(chunks)
        cols=np.vstack([np.zeros(len(a),int),a*6+np.arange(1,7)[:,None],
                        1+extr.size+3*b+np.arange(3)[:,None]]).T.repeat(2,axis=0)
        rows=np.arange(len(cols)).repeat(10)
        D=coo_matrix((data.flatten(),(rows,cols.flatten())),(len(cols),1+extr.size+xyz.size)).tocsr()
        return D[:,np.r_[0,active+1,np.arange(1+extr.size,D.shape[1])]]
    sol=least_squares(residual,np.r_[f,pose[active],xyz.ravel()],jac=jac,x_scale='jac',
                      loss='soft_l1',f_scale=limit,ftol=1e-7,max_nfev=75,
                      tr_options=dict(atol=1e-9,btol=1e-9,maxiter=300))
    return unpack(sol.x)

def bundle(tracks,f=1500.,base=7):
    cv.setRNGSeed(6)
    extr,xyz,pts=initial(tracks,base,f)
    for bound in (12.,3.,1.8):
        err=np.linalg.norm(project(extr,xyz,f)-pts,axis=2)
        pts[err>bound]=np.nan
        keep=(np.isfinite(pts[:,:,0]).sum(0)>=5)&np.isfinite(pts[0,:,0])&np.isfinite(pts[base,:,0])
        xyz,pts=xyz[keep],pts[:,keep]
        extr,xyz,f=refine(extr,xyz,pts,f,base,min(1.7,bound*.45))
    return extr,xyz,pts,f

# Repere independente de urmărirea automată. Citiri manuale. Blocul B se află
# la dreapta blocului A văzut dinspre promenadă. "Sus" exclude friza albă.
OBS={
 'A':{318:[402,357],336:[371,380],354:[343,401],372:[307,423],396:[249,456],420:[174,493],444:[84,535]},
 'B':{318:[425,348],336:[399,371],354:[372,392],372:[338,412],396:[281,445],420:[209,481],444:[127,523]},
 'C':{276:[506,244],300:[514,269],318:[493,326],336:[475,346],354:[456,366],372:[433,387],396:[392,418],420:[336,451],444:[266,490]},
 'D':{318:[497,417],336:[455,450],354:[413,480],372:[362,513],396:[279,563],420:[169,619],444:[33,680]},
 'A_sus':{318:[400,329],336:[371,350],354:[340,370],372:[304,389],396:[245,421],420:[171,454],444:[78,494]},
 'C_sus':{318:[491,300],336:[475,318],354:[455,336],372:[431,356],396:[389,383],420:[332,415],444:[263,451]},
 'D_sus':{318:[493,375],336:[452,399],354:[409,427],372:[358,459],396:[273,504],420:[160,555],444:[24,611]},
}
HOLD=372
def observations(name):
    return np.array([OBS[name].get(i,[np.nan,np.nan]) for i in KEYS])
def align(extr,f):
    """Potrivire de similitudine, fără deformare anizotropă."""
    pts=np.array([observations(k) for k in OBS]).transpose(1,0,2)
    pts[KEYS.index(HOLD)]=np.nan
    P=matrices(extr,f)
    tri=triangulate(P,pts)
    a,b,c,d=tri[:4]
    x=(c-a)/np.linalg.norm(c-a)
    y=np.cross(d-a,x); y/=np.linalg.norm(y)
    R0=np.column_stack([x,y,np.cross(x,y)])
    init=np.r_[a,Rotation.from_matrix(R0).as_rotvec(),.024,2.5,3.,4.]
    def geom(p):
        t=p[:3]; R=Rotation.from_rotvec(p[3:6]).as_matrix()
        scale,gap,h,h2=p[6:]
        lands=np.array([[0,0,0],[gap,0,0],[gap+10,0,0],[-10,0,20],
                        [0,h,0],[gap+10,h,0],[-10,h2,20]])
        return lands@(R*scale).T+t
    def error(p):
        val=project(extr,geom(p),f)-pts
        return val[np.isfinite(val)]
    fit=least_squares(error,init,loss='soft_l1',f_scale=1.)
    p=fit.x
    R=Rotation.from_rotvec(p[3:6]).as_matrix()
    def local(q): return (q-p[:3])@R/p[6]
    print('potrivire [scară relativă, interval, perete, front]',p[6:])
    print('punctele libere în reperul metric ipotetic',local(tri).round(2))
    print('reziduuri (coloanele sunt reperele, liniile sunt camerele)',
          np.linalg.norm(project(extr,geom(p),f)-np.array([observations(k) for k in OBS]).transpose(1,0,2),axis=2).round(1))
    return p

def solve(tracks):
    # Nu folosim cadrul HOLD la ajustarea fasciculelor. Identificăm martorii
    # după coordonatele nemodificate din primul cadru.
    j=KEYS.index(HOLD)
    train=tracks.copy()
    train[j]=np.nan
    valid=[i for i in range(len(KEYS)) if i!=j]
    extr,xyz,pts,f=bundle(train[valid],base=valid.index(KEYS.index(420)))
    ids={tuple(pt):i for i,pt in enumerate(tracks[0])}
    check=tracks[j,[ids[tuple(pt)] for pt in pts[0]]]
    good=np.isfinite(check[:,0])
    pose=good&(np.arange(len(good))%2==0)
    ok,r,t,_=cv.solvePnPRansac(xyz[pose],check[pose],camera(f),None,reprojectionError=2.,iterationsCount=500)
    assert ok
    err=np.linalg.norm(project(np.r_[r[:,0],t[:,0]][None,:],xyz,f)[0]-check,axis=1)
    errors=np.linalg.norm(project(extr,xyz,f)-pts,axis=2)
    print('focale',f,'puncte',len(xyz),'observații',np.isfinite(errors).sum(),'reziduuri',np.nanpercentile(errors,[50,90,100]))
    print('înregistrare',pose.sum(),'control',sum(good&~pose),np.percentile(err[good&~pose],[50,90,100]))
    stats=dict(points=int(len(xyz)),observations=int(np.isfinite(errors).sum()),
               fit_px=np.round(np.nanpercentile(errors,[50,90,100]),4).tolist(),
               orientation=int(pose.sum()),checks=int(sum(good&~pose)),
               control_px=np.round(np.percentile(err[good&~pose],[50,90,100]),4).tolist())
    return np.insert(extr,j,np.r_[r[:,0],t[:,0]],axis=0),f,stats

# Centrele și razele aparente ale globurilor, fără textele și imaginile de pe coajă.
# Cadrele sunt 276, 336, 420, 444 și martorul 372. Marginile parțial ascunse
# de alte globuri sunt citiri aproximative, mai ales la obiectul cu inel.
BALLS = {
 'roz':[(105,186,20),(146,222,23),(122,257,27),(104,268,28),(143,236,25)],
 'inel':[(88,172,14),(161,205,17),(166,233,17),(159,242,19),(171,217,17)],
 'cyan':[(103,158,19),(210,181,20),(242,205,23),(245,214,24),(230,190,22)],
 'pastel':[(110,138,20),(258,154,21),(324,173,24),(337,180,25),(292,163,23)],
 'rosu':[(206,170,13),(280,207,14),(278,243,17),(267,255,18),(286,221,16)],
 'indigo':[(197,159,18),(294,190,21),(315,222,24),(313,232,25),(310,202,23)],
 'albastru':[(215,142,17),(347,167,20),(395,197,22),(404,206,23),(373,179,21)],
 'portocaliu':[(209,120,24),(378,136,27),(458,157,30),(478,164,31),(417,144,28)],
 'sfera_alba':[(307,191,16),(330,246,20),(275,300,23),(243,318,24),(317,267,21)],
}
# Centre citite separat la joncțiunea dintre linia mediană și cea de serviciu.
SERVICE = {372:[[276,445],[410,407]],420:[[125,523],[297,477]],444:[[20,567],[216,518]]}

def report(extr,f,p,stats):
    M=matrices(extr,f)
    R=Rotation.from_rotvec(p[3:6]).as_matrix()
    def local(q):return (q-p[:3])@R/p[6]
    def obj(points):
        views=[KEYS.index(i) for i in points if i!=HOLD]
        xy=np.array([points[KEYS[j]][:2] for j in views])
        q=triangulate(M[views],xy[:,None,:])[0]
        proj=project(extr,q[None,:],f)[:,0]
        err=np.linalg.norm(proj[views]-xy,axis=1)
        record=dict(xyz=local(q).round(3).tolist(),fit_px=round(np.median(err),3))
        if HOLD in points:
            record['control_px']=round(np.linalg.norm(proj[KEYS.index(HOLD)]-points[HOLD][:2]),3)
        if len(points[KEYS[views[0]]])==3:
            radius=[points[KEYS[j]][2]*(M[j]@np.r_[q,1.])[2]/(p[6]*f) for j in views]
            record['radius']=round(np.median(radius),3)
        return record
    balls={name:obj(dict(zip([276,336,420,444,HOLD],row))) for name,row in BALLS.items()}
    objects={'pavilion':obj({276:[471,115],336:[594,156],420:[628,199],444:[625,215],372:[616,172]}),
             'acoperis_turcoaz':obj({336:[278,326],372:[196,364],396:[125,393],420:[27,427]}),
             'acoperis_rosu':obj({336:[529,376],354:[484,406],372:[434,438]})}
    cameras=[]
    offset=np.array([-18.7,.08,-63.2])
    s=np.array([-1,1,-1])
    for n,rt in zip(KEYS,extr):
        mat=cv.Rodrigues(rt[:3])[0]
        eye=local(-mat.T@rt[3:])
        forward=mat@R
        fov=np.rad2deg(2*np.arctan(540/f))
        roll=np.rad2deg(np.arctan2(forward[0,1],-forward[1,1]))
        shot=np.r_[offset+s*eye,offset+s*(eye+100*forward[2]),fov,roll]
        cameras.append(dict(frame=n,shot=shot.round(6).tolist()))
    controls=[]
    for n,xy in SERVICE.items():
        scene=np.array([[-5,0,3.05],[p[7]+5,0,3.05]])
        phot=project(extr,scene@(R*p[6]).T+p[:3],f)[KEYS.index(n)]
        controls.append(dict(frame=n,obs=xy,predicted=phot.round(2).tolist(),
                    errors_px=np.round(np.linalg.norm(phot-xy,axis=1),3).tolist()))
    return dict(focus_px=round(f,5),**stats,offset=offset.tolist(),gap=round(p[7],4),
                wall=round(p[8],4),fence=round(p[9],4),cameras=cameras,
                control_frame=HOLD,corners={k:v[HOLD] for k,v in OBS.items()},
                service=controls,globes=balls,other=objects)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public',action='store_true',required=True)
    parser.parse_args()
    extr,f,stats=solve(track(frames()))
    p=align(extr,f)
    info=report(extr,f,p,stats)
    BUILD.mkdir(parents=True,exist_ok=True)
    (BUILD/'masuratori.json').write_text(json.dumps(info,indent=2,ensure_ascii=False)+'\n')
