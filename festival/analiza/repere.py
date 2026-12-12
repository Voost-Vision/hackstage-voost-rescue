"""Exercițiu · Reconstrucție 3D. Măsurători în grila studioului, în metri estimați."""
from extindere import params, rt, matrices, f, triangulate, axes, offset, json, np, BUILD, Path

# Indice cadru -> pixeli din pătratul 1080. Ultimul cadru marcat separat
# este exclus din intersecția razelor. Coordonate carteziene X spre estul
# grilei, Z spre sudul grilei. Cele 3 zecimale nu indică precizie.
DATA = {
 'butuc':({240:(658,30),276:(724,36),300:(801,40),336:(971,64)},
          {144:(356,23),198:(508,28),372:(1035,76)}),
 'acoperis_albastru':({276:(471,115),336:(594,156),420:(628,199),444:(625,215)},{372:(616,172)}),
 'acoperis_rosu':({336:(528,376),420:(224,543)},{372:(434,438)}),
 'acoperis_negru':({336:(904,286),420:(839,416)},{444:(787,475)}),
 'umbrar_vest':({336:(724,506),420:(322,799),276:(854,285)},{300:(848,333)}),
 'umbrar_centru':({276:(354,720),240:(535,605),228:(576,575)},{198:(753,424)}),
 'umbrar_est':({240:(82,969),228:(183,905),198:(630,622)},{144:(808,454)}),
 'front_peluza':({336:(393,220),420:(360,270)},{444:(338,289)}),
 'turcoaz':({336:(477,271),420:(347,357)},{444:(280,386)}),
 'glob_ocru':({336:(230,165),420:(287,193),444:(298,201)},{372:(264,174)}),
}
def projections():
    base=json.loads(Path(__file__).with_name('extindere.json').read_text())
    source=base['cameras']+params['cameras']
    transform=np.block([[axes,-axes@offset[:,None]],[np.zeros((1,3)),np.ones((1,1))]])
    return {c['frame']:matrices([rt(c['shot'])],f)[0]@transform for c in source}

def estimate(poses,name,points,control):
    xy=np.array(list(points.values()))[:,None,:]
    mat=np.stack([poses[n] for n in points])
    q=triangulate(mat,xy)[0]
    def errors(pos):
        p=np.stack([poses[n] for n in pos])@np.r_[q,1.]
        return np.linalg.norm(p[:,:2]/p[:,2:]-np.array(list(pos.values())),axis=1).round(2).tolist()
    print(name,q.round(2),errors(points),errors(control))
    return dict(xyz=q.round(3).tolist(),fit_px=errors(points),check_px=errors(control))

if __name__=='__main__':
    P=projections()
    measures={name:estimate(P,name,*pts) for name,pts in DATA.items()}
    BUILD.mkdir(parents=True,exist_ok=True)
    (BUILD/'repere.json').write_text(json.dumps(measures,indent=2)+'\n')
