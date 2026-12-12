"""Efectul erorilor de citire ale reperelor, fără schimbarea camerelor."""
from itertools import product
from repere import DATA, projections
from fronturi import MARKS, FRAMES
from survol import triangulate
from filmari import BUILD
from pathlib import Path
import numpy as np
import json

ROOT = Path(__file__).parent
def sensitivity(matrices, observations, step):
    points = np.array(observations, dtype=float)
    signs = np.array(list(product([-1, 1], repeat=points.size))).reshape(-1, *points.shape)
    rays = points[None] + signs * step
    origin = triangulate(matrices, points[:, None])[0]
    solutions = triangulate(matrices, rays.transpose(1, 0, 2))
    assert np.isfinite(solutions).all()
    # Trebuie să rămână în fața fiecărei camere.
    assert ((matrices @ np.c_[solutions, np.ones(len(solutions))].T)[:, 2, :] > 0).all()
    delta = solutions - origin
    return dict(n=len(solutions), step_px=round(step, 4), xyz=origin.round(3).tolist(),
                max_xyz_m=np.max(abs(delta),axis=0).round(3).tolist(),
                max_distance_m=round(float(np.linalg.norm(delta,axis=1).max()), 3))

def run():
    poses = projections()
    report = {}
    for key, (fit, _) in DATA.items():
        report[key] = sensitivity(np.stack([poses[n] for n in fit]), list(fit.values()), 1.)
    for key, values in MARKS.items():
        obs = [(k, xy) for k, xy in zip(FRAMES, values) if xy is not None]
        if len(obs) > 2:
            obs = obs[:-1]
        report[key] = sensitivity(np.stack([poses[k] for k, _ in obs]),
                                  np.array([xy for _, xy in obs]) * 1080/905, 1080/905)
    for name in ['repere','fronturi']:
        for k,r in json.loads((ROOT / (name+'.json')).read_text()).items():
            assert np.allclose(report[k]['xyz'], r['xyz'], atol=.002), (k, report[k], r)
    assert len(report) == len(DATA)+len(MARKS)
    BUILD.mkdir(parents=True,exist_ok=True)
    (BUILD/'sensibilitate.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
    print(len(report), 'repere,', sum(r['n'] for r in report.values()), 'perturbări')
    for k in ('butuc', 'acoperis_albastru', 'umbrar_est', 'galben_vest'):
        print(k, report[k])

if __name__ == '__main__':
    run()
