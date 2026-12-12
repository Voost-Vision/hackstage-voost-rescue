"""Intersecția razelor pe detalii imobile, cu încă o perspectivă pentru verificare."""
from apus import projection, ROOT, np, json, BUILD
from survol import triangulate

# Citiri manuale în previzualizări de 905 × 905 ale survolului oficial.
# Coloane în ordine temporală. La reperul absent nu atribuim o observație.
MARKS = {
    'argint_acoperis_est':[(457,300),(346,372),(37,523),None],
    'argint_acoperis_vest':[(505,267),(430,328),(196,457),(110,494)],
    'argint_cornisa_est':[(478,341),(363,422),(26,599),None],
    'argint_cornisa_vest':[(535,296),(463,365),(231,510),(148,552)],
    'dungi_cornisa_est':[(555,250),(497,308),(311,430),(237,467)],
    'dungi_cornisa_vest':[(590,228),(552,275),(418,387),(362,417)],
    'dungi_spate_est':[(535,248),(474,305),(278,424),(201,460)],
    'dungi_spate_vest':[(566,225),(528,272),(389,381),(335,411)],
    'antracit_est':[(488,240),(425,292),(242,398),(177,429)],
    'portocaliu_vest':[(899,279),(887,369),(727,590),(648,673)],
    'portocaliu_est':[(813,308),(755,405),(484,657),(354,750)],
    'portocaliu_spate_est':[(882,315),(836,418),(587,694),(467,796)],
    'galben_est':[(740,357),(631,478),(190,797),None],
    'galben_vest':[(832,345),(756,463),(427,785),None],
    'negru_acoperis_est':[(659,545),(358,795),None,None],
    'negru_acoperis_vest':[(715,465),(504,653),None,None],
    'rosu_terasa':[(744,411),(579,598),None,None],
    'alb_terasa':[(692,138),(751,160),(822,212),(832,228)],
}
FRAMES=[276,303,336,354]
def estimate(observations):
    idx=[i for i,pt in enumerate(observations) if pt]
    m=np.stack([projection(FRAMES[i]) for i in idx])
    xy=np.array([observations[i] for i in idx])*1080/905.
    n=2 if len(idx)==2 else len(idx)-1
    xyz=triangulate(m[:n],xy[:n,None])[0]
    h=m@np.r_[xyz,1.]
    err=np.linalg.norm(h[:,:2]/h[:,2:]-xy,axis=1)
    return dict(xyz=xyz.round(3).tolist(),fit_px=err[:n].round(2).tolist(),
                check_px=round(err[-1],2) if n<len(idx) else None)
if __name__=='__main__':
    data={name:estimate(row) for name,row in MARKS.items()}
    for key,v in data.items():print(key,*v.values())
    BUILD.mkdir(parents=True,exist_ok=True)
    (BUILD/'fronturi.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
