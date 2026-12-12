"""Planșă portabilă pe baza randărilor proprii și a abaterilor agregate."""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
import json
from PIL import Image
import numpy as np
from nocturna import BUILD, GAP, camera, cv

ROOT = Path(__file__).resolve().parent

def compressed(path):
    with Image.open(path) as source:
        assert source.size==(1080,1080)
        data = BytesIO()
        source.resize((668,668),Image.Resampling.LANCZOS).save(data,'JPEG',quality=84,optimize=True)
        return 'data:image/jpeg;base64,'+b64encode(data.getvalue()).decode()

def rows(frame, numbers):
    # Proiectăm doar centrele de eșantionare, fără culori sau imagini din film.
    domains=np.loadtxt(BUILD/f'celule-{frame}.csv',delimiter=',')[:,:2]
    h,_=camera(frame)
    pts=cv.perspectiveTransform((domains-[GAP,0.])[:,None,:],h)[:,0]
    assert len(pts)==numbers[0]['cells'] and pts.min()>=0 and pts.max()<1080
    return dict(pics=[compressed(BUILD/f'studio-{frame}-{k}.jpg') for k in range(2)],
                points=pts.round(1).tolist(),values=numbers)

def make():
    scores=json.loads((ROOT/'proba.json').read_text())
    for key in ['252','321']:
        assert scores[key]==json.loads((BUILD/'proba.json').read_text())[key]
    info={str(f):rows(f,scores[str(f)]) for f in [321,252]}
    text=(ROOT/'plansa.html').read_text().replace('/* SERII */',json.dumps(info,separators=(',',':')))
    out=BUILD.parent/'lumina.html'
    out.write_text(text)
    print(out.name,out.stat().st_size)

if __name__=='__main__':
    make()
