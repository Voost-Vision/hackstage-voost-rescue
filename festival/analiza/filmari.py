"""Exercițiu · Reconstrucție 3D. Indici optici, fără a scrie cadre pe disc."""
import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import cv2 as cv
import numpy as np
import requests

CLIPS = {
    'survol': 'media/nibiru/events/homepage/site_clip_3_web_1',
    'arena': 'media/nibiru/events/homepage/NIBIRU_ARENAf_compressed',
    'sport': 'assets/about/leisure',
    'pavilioane': 'assets/about/business',
    'spectacol': 'assets/about/divertisment',
    'jocuri': 'assets/locations/hype-play/clip',
    'berarie': 'assets/locations/beer-garden/clip',
}
BUILD = Path(__file__).resolve().parents[1] / 'build' / 'optica'
cv.setNumThreads(1)


def open_source(name):
    """Numai cele șapte secvențe publicate de organizator. Niciun URL de intrare."""
    url = 'https://cdn.nibiru.net/' + CLIPS[name] + '.mp4'
    digest = hashlib.sha256()
    fd = os.memfd_create('referinta')
    try:
        with requests.get(url, stream=True, timeout=30, allow_redirects=False) as response:
            if response.status_code != 200:
                raise ValueError(f'{name} HTTP {response.status_code}')
            for block in response.iter_content(262144):
                if os.lseek(fd, 0, os.SEEK_CUR)+len(block) > 96 * 1024**2:
                    raise ValueError('Secvență prea mare pentru analiza în memorie')
                digest.update(block)
                os.write(fd, block)
        os.lseek(fd, 0, os.SEEK_SET)
        cap = cv.VideoCapture('/proc/self/fd/'+str(fd), cv.CAP_FFMPEG, [cv.CAP_PROP_N_THREADS, 1])
        if not cap.isOpened():
            raise ValueError('Format video necunoscut')
        return cap, {'url':url, 'sha256':digest.hexdigest(), 'width':int(cap.get(3)),
                     'height':int(cap.get(4)), 'fps':cap.get(5), 'declared':round(cap.get(7))}
    finally:
        os.close(fd)


def measure(cap, writer):
    prev = None
    samples, transitions = [], []
    while True:
        ok, image = cap.read()
        if not ok:
            break
        thumb = cv.resize(image, (128,128), interpolation=cv.INTER_AREA)
        grey = cv.cvtColor(thumb,cv.COLOR_BGR2GRAY)
        clarity = cv.Laplacian(grey,cv.CV_32F).var()
        delta = cv.absdiff(thumb,prev).mean() if prev is not None else 0
        q = np.percentile(grey,[5,50,95])
        if delta > 28:
            transitions.append(len(samples))
        writer.writerow([len(samples), round(cap.get(cv.CAP_PROP_POS_MSEC),3),
                         round(float(clarity),2),round(delta,3),*q])
        samples.append([clarity,delta,*q])
        prev = thumb
    values = np.asarray(samples)
    return dict(frames=len(samples), transitions=transitions,
                duplicates=int((values[1:,1] == 0).sum()),
                median_codes=np.round(np.median(values[:,2:],axis=0),1).tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--consulta-public', action='store_true', required=True)
    opt = parser.parse_args()
    BUILD.mkdir(parents=True,exist_ok=True)
    summary = {}
    for key in CLIPS:
        cap, record = open_source(key)
        try:
            with (BUILD / (key+'.csv')).open('w',newline='') as f:
                out = csv.writer(f)
                out.writerow(['cadru','t_ms','claritate','schimbare','Y05','Y50','Y95'])
                record.update(measure(cap,out))
            print(key,record,flush=True)
            summary[key] = record
        finally:
            cap.release()
    (BUILD/'secvente.json').write_text(json.dumps(summary,indent=2)+'\n')
    for record in summary.values():
        record['transitions']=len(record['transitions'])
    (BUILD/'inventar.json').write_text(json.dumps(summary,indent=2)+'\n')
