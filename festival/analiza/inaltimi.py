"""Cote de acoperiș din paralaxă. Folosim numai statistici ale suprafețelor statice."""
from apus import projection, ROOT, BUILD, cv, np, json, argparse, open_source

# Geometrii de căutare în planul metric al decorului. Pasul de eșantionare
# este mai mic decât precizia poziției absolute, care nu este cunoscută.
FIT = [0,24,48,72,87,108,132,156,180]
CHECK = [12,36,60,78,96,120,144,168,192]
BOXES = {
    'turcoaz_vest': (55,-62,73,-57),
    'turcoaz_est': (73,-62,97,-57),
    'turcoaz_sud': (69,-50,89,-45),
    'turcoaz_sud_vest': (51,-49,66,-43),
    'pergola': (73,-78,96,-71),
    'galben': (104,-85,123,-78),
    'antracit': (125,-78,137,-72),
    'roz': (137,-62,149,-54),
    'verde': (141,-54,155,-49),
    'visiniu': (149,-45,162,-37),
    'terasa_nord': (105,-135,128,-126),
    'lamela': (99,-49,112,-45),
}
X,Z=45,-145
RES=5
W,H=132*RES,145*RES
def sweep(images,frames):
    # Similaritate între vederi pentru mai multe plane orizontale.
    g=np.array([[RES,0,-RES*X],[0,RES,-RES*Z],[0,0,1.]])
    proj={k:projection(k) for k in frames}
    avg=lambda v:cv.boxFilter(v,-1,(11,11))
    stack=[]
    for y in np.arange(2.5,10.01,.25):
        rows=[]
        for k in frames:
            M=proj[k][:,[0,2,3]].copy()
            M[:,2]+=proj[k][:,1]*y
            pic=cv.warpPerspective(images[k],g@np.linalg.inv(M),(W,H)).astype('float32')
            valid=cv.erode((pic>0).astype('uint8'),np.ones((13,13),'uint8'))>0
            mu=avg(pic)
            sigma=np.sqrt(np.maximum(0,avg(pic*pic)-mu*mu)+36.)
            rows.append((pic,mu,sigma,valid))
        totals=np.zeros((H,W),np.float32)
        count=np.zeros_like(totals)
        for k,(a,b,c,ok) in enumerate(rows):
            for d,e,f,v in rows[k+1:k+5]:
                val=ok&v
                totals+=(avg(a*d)-b*e)/(c*f)*val
                count+=val
        stack.append((totals/np.maximum(count,1))*(count>=6))
    return np.stack(stack)

def measure(stack,box):
    x,z,x1,z1=box
    roi=stack[:,(z-Z)*RES:(z1-Z)*RES,(x-X)*RES:(x1-X)*RES]
    usable=roi.max(axis=0)>.57
    depths=2.5+.25*roi.argmax(axis=0)[usable]
    if not len(depths):
        return dict(n=0)
    q=np.quantile(depths,[.25,.5,.75])
    return dict(n=len(depths),q_m=q.round(3).tolist(),
                ncc=round(float(np.median(roi.max(axis=0)[usable])),4))

def run():
    assert not set(FIT).intersection(CHECK)
    cap,meta=open_source('survol')
    assert meta['sha256']==json.loads((ROOT/'inventar.json').read_text())['survol']['sha256']
    images={}
    for k in sorted(FIT+CHECK):
        cap.set(1,k)
        ok,pic=cap.read()
        assert ok
        images[k]=cv.cvtColor(pic,cv.COLOR_BGR2GRAY)
    cap.release()
    result={name:dict(box=box) for name,box in BOXES.items()}
    for group,frames in [('fit',FIT),('check',CHECK)]:
        stack=sweep(images,frames)
        for name,box in BOXES.items():
            result[name][group]=measure(stack,box)
        del stack
    for name,row in result.items():
        fit,check=row['fit'],row['check']
        def ok(r):
            return r['n']>=80 and r['q_m'][2]-r['q_m'][0]<=1
        row['retained']=bool(ok(fit) and ok(check) and abs(fit['q_m'][1]-check['q_m'][1])<=.5)
        print(name, fit, check, row['retained'])
    BUILD.mkdir(parents=True,exist_ok=True)
    (BUILD/'inaltimi.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public',action='store_true',required=True)
    parser.parse_args()
    run()
