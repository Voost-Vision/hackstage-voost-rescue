"""Verifică randările efective în toate perspectivele rezervate, pe familii de materiale."""
from culori import BUILD, ROOT, json, np, cv, raster, projection
from culori import ZONES, read
from collections import defaultdict

def measurements():
    samples=read(False)
    groups=defaultdict(list)
    for k in sorted({s['frame'] for s in samples}):
        base=cv.imread(str(BUILD/'baza'/f'{k}.jpg'))
        assert base.shape == (1080,1080,3)
        for s in (item for item in samples if item['frame']==k and not item['fit']):
            x,y,z,w,d=ZONES[s['zone']]
            a,b=np.mgrid[-.5:.5:13j,-.5:.5:13j]
            pts=np.stack([x+w*a,y+0*a,z+d*b,1.+0*a],axis=-1)@projection(k).T
            s['current_base']=raster(base,pts[:,:,:2]/pts[:,:,2:])
            groups[s['zone'].split('_')[0]].append(s)
            groups['total'].append(s)
    return groups

def summarize(samples):
    def colors(tag):
        rgb=np.array([s[tag] for s in samples],dtype=np.float32)
        lab=cv.cvtColor(rgb[:,None]/255.,cv.COLOR_RGB2LAB)[:,0].astype(float)
        return rgb,lab
    ref,target=colors('source')
    def score(tag):
        rgb,lab=colors(tag)
        dist=np.linalg.norm(lab-target,axis=-1)
        return dict(mae_rgb=round(float(np.mean(abs(rgb-ref))),3),
                    median_de76=round(float(np.median(dist)),3),
                    p90_de76=round(float(np.percentile(dist,90)),3))
    return dict(pairs=len(samples),views=len(set(s['frame'] for s in samples)),
                base=score('current_base'),studio=score('studio'))

if __name__=='__main__':
    report={k:summarize(v) for k,v in sorted(measurements().items())}
    original=json.loads((ROOT/'culori.json').read_text())['summary']['control']
    assert report['total']['pairs']==original['count']
    assert report['total']['views']==original['frames']
    print(json.dumps(report,indent=2))
    (BUILD/'control_culori.json').write_text(json.dumps(report,indent=2)+'\n')
