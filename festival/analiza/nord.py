"""Verificare cromatică pentru fondul nordic și lățimea insulei de vegetație."""
from apus import projection, ROOT, BUILD, cv, np, json, argparse, open_source

# Foarte departe de reperul metric. Luăm mostre rare de suprafață.
# Nu interpolăm o limită cadastrală și nu deducem utilizarea terenului.
FRAMES=[0,12,24,36,48,60,72,78,81,84,87,90]
def sample(pic,k,coords):
    q=np.column_stack((coords,np.ones(len(coords))))@projection(k).T
    xy=q[:,:2]/q[:,2:]
    allow=(q[:,2]>0)&(xy.min(axis=1)>1)&(xy.max(axis=1)<1078)
    rgb=cv.remap(pic,xy[:,None].astype('float32'),None,cv.INTER_LINEAR)[:,0,::-1].astype(float)
    return rgb,allow

def regions(pic,k):
    ranges=[]
    for lo,hi in [(-145,-93),(-93,-38),(-38,25)]:
        x,z=np.mgrid[lo:hi:3,-346:-242:3]
        p,mask=sample(pic,k,np.stack((x,x*0,z),axis=-1).reshape(-1,3))
        if mask.sum()<50:continue
        p=p[mask]
        r,g,b=p.T
        ranges.append(dict(x0=lo,n=len(p),median=np.median(p,axis=0).round().astype(int).tolist(),
                     yellow_green=round(float(np.mean((b<.73*g)&(r<1.38*g))),4),
                     light_grey=round(float(np.mean((b>.75*r)&(b>115)&(g>145))),4)))
    return ranges

def patch(pic,k):
    x,z=np.mgrid[171:206:.25,-70:-20:.25]
    p,mask=sample(pic,k,np.stack((x,x*0+1.6,z),axis=-1).reshape(-1,3))
    r,g,b=p.T
    valid=mask&(r+g+b>60)&(r+g+b<693)
    green=(1.65*g-.85*r-.8*b)/(r+g+b+8)
    return np.stack((valid&(green>.085),valid)).reshape((2,*x.shape))

def spans(rows,frames):
    p,n=sum(rows[k] for k in frames)
    out=[]
    for i in range(10):
        w=slice(i*20,i*20+20)
        counts=n[:,w].sum(axis=1)
        frac=p[:,w].sum(axis=1)/np.maximum(1,counts)
        on=(frac>.42)&(counts>=40)
        stops=np.flatnonzero(np.diff(np.r_[False,on,False])).reshape(-1,2)
        options=[(a,b) for a,b in stops if b-a>4 and a<=80 and b>=48]
        if options:
            a,b=max(options,key=lambda ab:ab[1]-ab[0])
            out.append([i*5-67.5,171+a*.25,171+b*.25,int(counts[a:b].min())])
    return out

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public',action='store_true',required=True)
    parser.parse_args()
    cap,meta=open_source('survol')
    assert meta['sha256']==json.loads((ROOT/'inventar.json').read_text())['survol']['sha256']
    fields,rows={},{}
    for k in FRAMES:
        cap.set(1,k)
        ok,pic=cap.read()
        assert ok
        fields[k]=regions(pic,k)
        rows[k]=patch(pic,k)
    cap.release()
    result=dict(fields=fields,even=spans(rows,FRAMES[::2]),odd=spans(rows,FRAMES[1::2]))
    print(fields[0],result['even'],result['odd'])
    BUILD.mkdir(parents=True,exist_ok=True)
    (BUILD/'nord.json').write_text(json.dumps(result,indent=2)+'\n')
