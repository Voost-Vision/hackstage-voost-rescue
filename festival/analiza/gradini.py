"""Profilul transversal al vegetației din curba promenadei, în survol."""
from apus import projection, ROOT, BUILD, cv, np, json, argparse, open_source

# Linii de căutare citite în planul orizontal. Lăsăm libere deschiderile.
LINES = [
    [(99,-97.5),(106,-97),(115,-96),(122,-94.5),(128,-92.1)],
    [(133,-89.7),(137,-88),(141,-85.7)],
    [(146.5,-81.4),(149,-79),(153,-75.5)],
    [(157,-71.1),(161,-66.8),(165,-61.1),(169.6,-53.8)],
    [(187,-65),(187,-59),(187,-53),(187,-46.8)],
    [(187,-41),(187.5,-36),(188,-30),(188,-24)]
]
TRAIN = [0,12,24,36,48,60,72,78,87,96,120,144,168,180]
CHECK = [81,84,90,108,132,156,192]


def profiles():
    for line in LINES:
        xy=np.array(line)
        theta=np.arctan2(*np.gradient(xy,axis=0).T[::-1])
        tangent=np.stack((np.cos(theta),np.sin(theta)),axis=-1)
        normal=np.stack((-np.sin(theta),np.cos(theta)),axis=-1)
        yield xy,tangent,normal


def read(im,frame):
    results=[]
    for xy,tangent,normal in profiles():
        step=np.arange(-4.,4.01,.125)
        uv=xy[:,None,None]+step[None,:,None,None]*normal[:,None,None]+np.arange(-.8,.81,.2)[None,None,:,None]*tangent[:,None,None]
        x,z=uv.transpose(3,0,1,2)
        pts=np.stack((x,np.full_like(x,1.6),z,np.ones_like(x)),axis=-1)
        rays=pts@projection(frame).T
        grid=(rays[...,:2]/rays[...,2:]).reshape(-1,9,2)
        b,g,r=cv.remap(im,grid.astype(np.float32),None,cv.INTER_LINEAR).reshape(*x.shape,3).astype(float).transpose(3,0,1,2)
        green=(1.65*g-.85*r-.8*b)/(b+g+r+8)
        valid=(r+g+b>60)&(r+g+b<693)
        found=valid&(green>.085)
        results.append(np.stack((found.sum(axis=-1),valid.sum(axis=-1))))
    return results


def fit(rows):
    step=np.arange(-4.,4.01,.125)
    pts=[]
    for i,(xy,tangent,normal) in enumerate(profiles()):
        def counts(keys):
            return sum(rows[k][i] for k in keys)
        plant,total=counts(TRAIN)
        weight=np.where(total>=18,plant/np.maximum(total,1),0)
        weight*=np.exp(-.5*(step/2.5)**2)
        offset=weight@step/np.maximum(1e-8,weight.sum(axis=1))
        offset=np.clip(offset,-1.2,1.2)
        adjusted=xy+normal*offset[:,None]
        # Leagă măsurarea din cadrele rămase de același sistem de camere.
        p,n=counts(CHECK)
        d=np.abs(step[None,:]-offset[:,None])
        def check(mask):
            a=n[mask].sum()
            return dict(samples=int(a),fraction=round(float(p[mask].sum()/max(1,a)),4))
        pts.append(dict(line=adjusted.round(2).tolist(),check_inside=check(d<1.4),check_edges=check(d>3)))
    return pts


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public',action='store_true',required=True)
    parser.parse_args()
    cap,meta=open_source('survol')
    assert meta['sha256']==json.loads((ROOT/'inventar.json').read_text())['survol']['sha256']
    assert not set(TRAIN)&set(CHECK)
    data={}
    for frame in sorted(TRAIN+CHECK):
        cap.set(1,frame)
        ok,im=cap.read()
        assert ok
        data[frame]=read(im,frame)
    cap.release()
    result=fit(data)
    for row in result:print(row)
    BUILD.mkdir(parents=True,exist_ok=True)
    (BUILD/'gradini.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
