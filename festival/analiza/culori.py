"""Comparație agregată a tonurilor pe suprafețe fixe ale decorului."""
from apus import projection, ROOT, BUILD, cv, np, json, argparse, open_source
from scipy.optimize import least_squares

# Centrul XYZ, lățime în X, adâncime în Z. Păstrăm doar mediane, fără texturi.
ZONES={
    'camp_vest':(-115,0,-290,42,71), 'camp_est':(-46,0,-286,47,83),
    'acoperis_1':(64,8,-59,3.8,3.1),'acoperis_2':(74,8,-59.2,3.2,1.8),
    'acoperis_3':(89.3,8,-59.9,3.1,1.8),'acoperis_4':(86,8.5,-45.5,8,2),
    'terasa':(109,3.75,-125,7.8,3.8),
    'gradina_1':(119,1.6,-95.1,5,1.35),'gradina_2':(188,1.6,-61,4,4),
    'pavaj_est':(130,.04,-108.8,12,1),'pavaj_central':(96,.04,-107.5,10,2),
    'pavaj_vest':(54,.04,-108.2,8,1.8),'pavaj_alee':(15,.04,-112.2,10,2.1),
    'pavaj_teren':(-7,.04,-109,6,2.4),'pavaj_roata':(-49,.04,-111,6,2.4),
    'iarba_1':(-157,.06,84,24,16),'iarba_2':(-194,.06,61,23,12),
    'iarba_3':(-125,.06,112,19,21),'iarba_4':(-109,.06,47,13,12),
    'teren_1':(-36,.1,-76,5,3.1),'teren_2':(-23,.1,-76,4.7,3.1),
    'teren_3':(-36,.1,-69.1,4,2.1),'teren_4':(-24,.1,-68,4,3.1)
}
CAMS=json.loads((ROOT/'extindere.json').read_text())['cameras']
def raster(image,xy):
    p=cv.remap(image,xy.astype('float32'),None,cv.INTER_LINEAR).reshape(-1,3)
    return np.median(p[:,::-1],axis=0).astype(int).tolist()

def read(baseline=False):
    if baseline:
        cap,meta=open_source('survol')
        assert meta['sha256']==json.loads((ROOT/'inventar.json').read_text())['survol']['sha256']
        result=[]
    else:
        result=json.loads((BUILD/'referinte_tonuri.json').read_text())
        target={(r['frame'],r['zone']):r for r in result}
    for i,c in enumerate(CAMS):
        k=c['frame']
        if baseline:
            cap.set(1,k)
            ok,pic=cap.read()
            assert ok
        im=cv.imread(str(BUILD/('baza' if baseline else 'reglat')/f'{k}.jpg'))
        assert im is not None and im.shape==(1080,1080,3)
        P=projection(k)
        for tag,(x,y,z,w,d) in ZONES.items():
            a,b=np.mgrid[-.5:.5:13j,-.5:.5:13j]
            pts=np.stack([x+w*a,y+0*a,z+d*b,1.+0*a],axis=-1)@P.T
            uv=pts[:,:,:2]/pts[:,:,2:]
            # Lăsăm liberă în jos banda cu marcajul de exercițiu.
            if pts[:,:,2].min()<2 or uv.min()<4 or uv[:,:,0].max()>1075 or uv[:,:,1].max()>1008: continue
            if np.ptp(uv[:,:,0])<6 or np.ptp(uv[:,:,1])<4:continue
            if baseline:
                diff=np.array([x,y,z])-c['shot'][:3]
                az,elev=np.radians([270.495,8.7])
                sun=np.array([np.sin(az)*np.cos(elev),np.sin(elev),-np.cos(az)*np.cos(elev)])
                cosine=max(0.,float(diff@sun/np.linalg.norm(diff)))
                result.append(dict(frame=k,zone=tag,fit=i%2==0,sun=round(cosine,6),
                                   source=raster(pic,uv),base=raster(im,uv)))
            else:
                target[(k,tag)]['studio']=raster(im,uv)
    if baseline:cap.release()
    return result

def fit(data):
    train=[r for r in data if r['fit']]
    q=np.array([r['sun'] for r in train])
    rgb=np.array([r['base'] for r in train])/255.
    goal=np.array([r['source'] for r in train])/255.
    # Două scări unghiulare pentru lumina dispersată spre obiectiv.
    def residual(x):
        y=correct(rgb,q,x)
        return np.r_[(y-goal).ravel(),x*np.repeat([1.3,2.1,1.3,.61],[3,3,1,1])]
    p=least_squares(residual,np.array([0.]*6+[.04,.08]),loss='soft_l1',f_scale=.046,
                    bounds=([-.155]*3+[-.058]*3+[0.,0.],[.13]*3+[.058]*3+[.12,.32]))
    return p.x.round(5).tolist()

def correct(rgb,q,x):
    light=np.outer(q**10*x[6]+q**46*x[7],[1.,.88,.70])
    scale=np.clip(rgb@np.array([.2126,.7152,.0722])*5.,0.,1.)
    return np.clip(rgb+((rgb-.45)*x[:3]+x[3:6]+light)*scale[:,None],0.,1.)

def report(data):
    transform=fit(data)
    summary={}
    for train in [True,False]:
        subset=[r for r in data if r['fit']==train]
        ref=np.array([r['source'] for r in subset],float)
        row={'count':len(subset),'frames':len({r['frame'] for r in subset})}
        base=np.array([r['base'] for r in subset],float)
        q=np.array([r['sun'] for r in subset])
        pred=255*correct(base/255.,q,transform)
        for mode,colors in [('base',base),('prediction',pred.clip(0,255)),('studio',np.array([r.get('studio',[]) for r in subset]))]:
            if not colors.size:continue
            def lab(val):
                return cv.cvtColor((val[:,None]/255.).astype('float32'),cv.COLOR_RGB2LAB)[:,0].astype(float)
            diff=np.linalg.norm(lab(ref)-lab(colors),axis=1)
            row[mode]=dict(mae_rgb=round(float(np.mean(abs(ref-colors))),3),
                           median_de76=round(float(np.median(diff)),3),p90_de76=round(float(np.percentile(diff,90)),3))
        summary['ajustare' if train else 'control']=row
    print(transform,summary)
    return dict(params=transform,summary=summary)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public',action='store_true')
    args=parser.parse_args()
    data=read(args.consulta_public)
    stats=report(data)
    if args.consulta_public:
        (BUILD/'referinte_tonuri.json').write_text(json.dumps(data,ensure_ascii=False)+'\n')
    (BUILD/'culori.json').write_text(json.dumps(stats,indent=2,ensure_ascii=False)+'\n')
