"""Verifică exclusiv cele două survoluri și copiile mici ale studioului."""
from fractions import Fraction
from hashlib import sha256
from pathlib import Path
import csv
import json
import subprocess

from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).resolve().parent
OUT = BASE / 'build'
MARK = 'Exercițiu · Reconstrucție 3D'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'


def verify(name):
    video = OUT / (name + '.mp4')
    digest = sha256(video.read_bytes()).hexdigest()
    stats = subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=codec_name,width,height,r_frame_rate,duration,nb_frames,pix_fmt',
        '-of', 'json', str(video)
    ])
    stream = json.loads(stats)['streams'][0]
    resolution=(768,432) if name.endswith('-mic') else (1920,1080)
    assert (stream['width'], stream['height']) == resolution
    assert stream['codec_name'] == 'h264' and stream['pix_fmt'] == 'yuv420p'
    assert int(stream['nb_frames']) == 384 and float(stream['duration']) == 16
    assert Fraction(stream['r_frame_rate']) == 24
    files = sorted(OUT.glob('cadre-' + digest[:12] + '-*/index.csv'), key=lambda p: p.stat().st_mtime)
    if not files:
        raise ValueError(f'Indexează mai întâi {video.name} cu instrumentul frames.py.')
    index = files[-1]
    with index.open(encoding='utf-8-sig', newline='') as source:
        rows = list(csv.DictReader(source))
    assert len(rows) == 384
    for i, row in enumerate(rows):
        assert int(row['cadru']) == i and row['marcaj'] == MARK
        assert int(row['pts']) * Fraction(row['baza_timp_s']) == Fraction(i, 24)
        assert float(row['claritate']) > 0
    subprocess.run([
        'ffmpeg', '-v', 'error', '-xerror', '-threads', '1', '-filter_threads', '1',
        '-i', str(video), '-an', '-vf', r'select=eq(n\,0)+eq(n\,127)+eq(n\,256)+eq(n\,383),scale=576:-2,tile=2x2',
        '-frames:v', '1', '-y', '-threads', '1', '-q:v', '2', str(OUT / ('proba-' + name + '.jpg'))
    ], check=True)
    return {**stream, 'sha256': digest, 'index': str(index.relative_to(BASE)),
            'claritate_min': min(float(row['claritate']) for row in rows)}


def album():
    folder = OUT / 'extins'
    locations = subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {places} from './paths.js';console.log(JSON.stringify(places.flatMap(a=>a[1])))"
    ], cwd=BASE)
    shots = json.loads(locations)
    font = ImageFont.truetype(FONT, 14)
    width, height, cols = 336, 219, 4
    sheet = Image.new('RGB', (width * cols, 50 + height * ((len(shots) + cols - 1) // cols)), '#0a1520')
    draw = ImageDraw.Draw(sheet)
    draw.text((10, 11), 'Voost Rescue Mesh  ·  ' + MARK + '  ·  Fără date radio', font=ImageFont.truetype(FONT, 19))
    for i, (key, title, *_) in enumerate(shots):
        x, y = width * (i % cols), 50 + height * (i // cols)
        with Image.open(folder / (key + '.jpg')) as frame:
            assert frame.size == (768, 432)
            sheet.paste(frame.resize((328, 185), Image.Resampling.LANCZOS), (x + 4, y))
        label = f'{i+1:02}  {title}'
        assert draw.textlength(label, font=font) < width-6, label
        draw.text((x+5, y+189), label, fill='#d9e8e4', font=font)
    sheet.save(OUT / 'extins-sheet.jpg', quality=91)
    return len(shots)


if __name__ == '__main__':
    report = {name: verify(name) for name in ('survol','parc','survol-mic','parc-mic')}
    (OUT / 'probe.json').write_text(json.dumps(report, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')
    print(MARK, '·', album(), 'cadre WebGL · 1.536 de timpi video verificați')
