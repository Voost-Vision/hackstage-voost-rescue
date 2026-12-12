"""Direcția umbrei în grila locală, reper cromatic pentru lumină și umbră la apus."""
from extindere import axes,offset,f,matrices,rt,open_source,cv,np,json,argparse,BUILD,Path
ROOT = Path(__file__).parent

def projection(n):
    shots = json.loads((ROOT/'extindere.json').read_text())['cameras']
    shot = next(c['shot'] for c in shots if c['frame']==n)
    m = matrices([rt(shot)],f)[0]
    return m@np.block([[axes,-axes@offset[:,None]],[np.zeros((1,3)),np.ones((1,1))]])

def transects(im,frame):
    # Suportul pânzelor din est, suprafața pavată. Evităm capetele acoperite.
    xs = np.arange(122.,143.01,.1)
    zs = np.arange(-114.,-106.,.025)
    u,v = np.meshgrid(xs,zs)
    xyz = np.stack([u,np.full_like(u,.031),v,np.ones_like(u)],axis=-1)
    q = xyz@projection(frame).T
    uv = q[:,:,:2]/q[:,:,2:]
    assert uv.min()>0 and uv.max()<1079
    return cv.remap(im,uv.astype(np.float32),None,cv.INTER_LINEAR)[:,:,::-1].astype(float)/255, xs,zs

def evaluate(im,frame):
    rgb,x,z = transects(im,frame)
    linear = np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
    grey = linear@[.2126,.7152,.0722]
    # Contraste pe benzi de 1,5 m, în jurul axului întunecat.
    positions=[]
    for start in range(0,len(x)-14,15):
        section=slice(start,start+15)
        strip=np.median(grey[:,section],axis=1)
        costs=[]
        for t in np.arange(-111.86,-109.01,.02):
            dx=abs(z-t)
            mid=dx<.52
            edge=(dx>.88)&(dx<1.42)
            costs.append([np.mean(strip[mid])-np.mean(strip[edge]),t])
        diff,center=min(costs)
        if diff<-.04 and -111.83<center<-109.04:
            positions.append([np.mean(x[section]),center])
    if len(positions)<4:
        return {'valid':len(positions)}
    xx,zz=np.array(positions).T
    slopes = [(zz[i]-zz[j])/(xx[i]-xx[j]) for i in range(len(xx)) for j in range(i) if xx[i]-xx[j]>=5]
    if not slopes:
        return {'valid':len(positions)}
    a=np.median(slopes)
    off=np.median(zz-a*xx)
    dist=np.abs(z[:,None]-a*x[None,:]-off)
    sel=(x[None,:]>=xx.min())&(x[None,:]<=xx.max())
    shade=sel&(dist<.46)
    sun=sel&(dist>1.17)&(dist<1.63)
    info=lambda mask:dict(rgb=np.median(255*rgb[mask],axis=0).round(1).tolist(),
                          y=round(float(np.median(grey[mask])),4))
    return dict(valid=len(positions),angle=round(float(np.rad2deg(np.arctan(a))),2),
                spread=round(float(np.median(abs(zz-a*xx-off))),3),
                z_at_pole=round(float(off+a*117.822),3),
                shade=info(shade),sun=info(sun))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public',action='store_true',required=True)
    parser.parse_args()
    cap,meta=open_source('survol')
    assert meta['sha256']==json.loads((ROOT/'inventar.json').read_text())['survol']['sha256']
    stats={}
    for frame in [144,156,168,180,192,198]:
        cap.set(1,frame)
        ok,im=cap.read()
        assert ok
        stats[frame]=evaluate(im,frame)
    cap.release()
    result=json.dumps(stats,indent=2,ensure_ascii=False)+'\n'
    BUILD.mkdir(parents=True,exist_ok=True)
    (BUILD/'apus.json').write_text(result)
    print(result)
