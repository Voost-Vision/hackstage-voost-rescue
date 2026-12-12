"""Verificare locală a dovezilor și a exportului. Fără acces la dispozitive."""
import hashlib
import io
import json
import re
import subprocess as sp
import sys
import unicodedata

import numpy as np
from PIL import Image, ImageChops, ImageStat

from cadre import BUILD, CUTS, FPS, HERE, PLATES, PNG, SECONDS, SIZE

MOVIE = BUILD/'voost-proba.mp4'
DIGEST = {
    'first-A': '5362cf79a2265b13037933d41ba5472c04b92a4afc5d3ae7cd157c8fac31f0a7',
    'relay-B': '084693322bd5fefa1a559d4e2ee0c3091381f8343c54dc140872088e4cd77067',
    'paused-A': '04556cac9f5673d114ddfc3b224c5bb229f1579aa93676be7be08e9794e8fa77',
    'paused-B': '3f21fff1ab560f7a50bcd3bfd57510a883eeceaa28400b9407469a840e10677b',
    'after-A': 'acfe8ac10bcd171ca03e16418161c3950b45d905ae345ad47666352a8eb1a27d',
    'final-B': '7d878c05773315bc6275b89f98757e991ac40b85040c21f9b3d29c566b6a1343',
    'station': '661ce85c2855a56c8e9c094563c249ed6d611027ab7a6a1da01c59f481d3cc76',
}
EXPECTED = {
    'first-A': ['Telefon A', 'Livrare neconfirmată'],
    'relay-B': ['Ajută prin Bluetooth', 'Releu activ'],
    'paused-A': ['Primire confirmată', '10 m est', 'Încă nu ai confirmarea preluării'],
    'paused-B': ['Primire confirmată', '8 m vest', 'Încă nu ai confirmarea preluării'],
    'after-A': ['Preluare confirmată', 'Sosirea ajutorului nu este confirmată', '12:30:39'],
    'final-B': ['Primire confirmată', 'Preluare de către operator', 'Fără confirmare'],
    'station': ['2 cazuri', '1 preluat', 'Preluat la 12:30:16', 'Preiau cazul B'],
}


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def sources():
    for name, signature in DIGEST.items():
        require(digest(PNG/(name+'.png')) == signature, 'S-a schimbat captura '+name)
    doc = (PNG.parent/'PROBE.md').read_text(encoding='utf-8')
    part = doc.split('## Două alerte de pe două aparate')[1].split('\n## ')[0]
    require(hashlib.sha256(part.encode()).hexdigest() ==
            '4a94c7bcad8aeb8fb991c970457dc5ad7def8adb19dc6a15c3bb9ba9871078b9',
            'S-a schimbat descrierea probei fizice. Verifică montajul.')
    print('7 capturi și secțiunea fe19b40 conforme cu proba din d748209.')


def normalized(text):
    return ' '.join(unicodedata.normalize('NFKD', text.lower())
                    .encode('ascii', 'ignore').decode().split())


def ocr(im, name, phrases):
    buf = io.BytesIO()
    im.save(buf, format='PNG')
    msg = sp.check_output(['tesseract', 'stdin', 'stdout', '-l', 'ron', '--psm', '6'],
                          input=buf.getvalue()).decode()
    for phrase in phrases:
        require(normalized(phrase) in normalized(msg), f'{name} lipsește «{phrase}» în {msg}')
    if name in ('paused-A', 'paused-B', 'final-B'):
        require('preluare confirmata' not in normalized(msg), name+' arată alt rezultat')
    print(name, ' / '.join(phrases))


def check_streams():
    data = json.loads(sp.check_output(['ffprobe', '-v', 'error', '-show_streams',
                                      '-of', 'json', MOVIE]))
    v, a = data['streams']
    require((v['width'], v['height']) == (1920, 1080) == SIZE, 'Rezoluție')
    require(v['codec_name'] == 'h264' and v['pix_fmt'] == 'yuv420p', 'Codec video')
    require(v['color_space'] == 'bt709' and v['r_frame_rate'] == '24/1', 'Culoare sau fps')
    require(a['codec_name'] == 'aac' and a['sample_rate'] == '48000'
            and a['channels'] == 2, 'Codec audio')
    require(float(v['duration']) == float(a['duration']) == SECONDS == 38, 'Durate')
    print('H.264 / 1080p24 / BT.709 / AAC stereo 48 kHz / 38 s')


def error(a, b):
    return ImageStat.Stat(ImageChops.difference(a, b)).mean[0]


def check_frames():
    # Comparația folosește un decupaj independent din PNG, după scalare.
    # Excludem strict colțurile și marginile de compresie. Nu impunem
    # egalitate binară între un original RGB și o copie AVC în 4:2:0.
    expected = {}
    for scene in PLATES:
        for name, rect, width, x, y in scene:
            with Image.open(PNG/(name+'.png')) as original:
                crop = original.convert('RGB').crop(rect)
            h = round(width*crop.height/crop.width)
            ref = crop.resize((width, h), Image.Resampling.LANCZOS).convert('L')
            left, top = round(x-width/2), round(y-h/2)
            bounds = (left+7, top+7, left+width-7, top+h-7)
            expected[name] = bounds, ref.crop((7, 7, width-7, h-7))
    require(set(expected) == set(DIGEST), 'Surse film')
    label = 1575, 56, 1820, 109
    footer = 86, 980, 925, 1042
    count, samples = 0, 0
    worst, mark, note = 0., 0., 0.
    checked = set()
    sheet = Image.new('RGB', (3*640, 3*360))
    gallery = [2, 6, 10, 15, 19, 23, 27.5, 31, 37]
    cmd = ['ffmpeg', '-xerror', '-v', 'error', '-threads', '2', '-filter_threads', '1',
           '-i', MOVIE, '-an', '-pix_fmt', 'gray', '-threads', '1', '-f', 'rawvideo', '-']
    with sp.Popen(cmd, stdout=sp.PIPE) as pipe:
        while pixels := pipe.stdout.read(SIZE[0]*SIZE[1]):
            im = Image.frombytes('L', SIZE, pixels)
            if count == 0:
                flag, legend = im.crop(label), im.crop(footer)
                ocr(flag, 'Marcaj', ['EXERCIȚIU'])
                ocr(legend, 'Sursă', ['Capturi din proba fizică', 'Montaj cu timp comprimat'])
            mark = max(mark, error(flag, im.crop(label)))
            note = max(note, error(legend, im.crop(footer)))
            t = count / FPS
            if t == 2:
                with Image.open(HERE/'poster.jpg') as poster:
                    require(poster.size == SIZE and error(poster.convert('L'), im) < 4,
                            'Posterul diferă de cadru')
            index = max(i for i, start in enumerate(CUTS) if t >= start)
            if CUTS[index]+.625 <= t < CUTS[index+1]-.375:
                for name, *_ in PLATES[index]:
                    box, ref = expected[name]
                    decoded = im.crop(box)
                    worst = max(worst, error(decoded, ref))
                    samples += 1
                    if t == gallery[index]:
                        ocr(decoded, name, EXPECTED[name])
                        checked.add(name)
            count += 1
        require(pipe.wait() == 0, 'Decodare video')
    require(count == FPS*SECONDS and mark < 5 and note < 7, (count, mark, note))
    require(checked == set(DIGEST) and worst < 4, (checked, worst))
    print(f'{count} cadre. Eroare medie maximă / 255 la marcaj {mark:.2f}, '
          f'la legendă {note:.2f}, la cele {samples} decupaje stabile {worst:.2f}.')
    # Nouă cadre color din filmul rezultat, inclusiv ambele perechi A/B.
    for i, t in enumerate(gallery):
        frame = sp.check_output(['ffmpeg', '-v', 'error', '-ss', str(t), '-threads', '1',
                                 '-filter_threads', '1', '-i', MOVIE, '-an', '-frames:v', '1',
                                 '-vf', 'scale=640:360:flags=lanczos', '-threads', '1',
                                 '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
        sheet.paste(Image.frombytes('RGB', (640, 360), frame), (640*(i%3), 360*(i//3)))
    sheet.save(BUILD/'cadre.jpg', quality=94, subsampling=0)


def check_sound():
    cmd = ['ffmpeg', '-xerror', '-nostdin', '-threads', '1', '-filter_threads', '1',
           '-i', MOVIE, '-vn', '-af', 'ebur128=peak=true', '-f', 'f32le', '-']
    result = sp.run(cmd, check=True, capture_output=True)
    stats = result.stderr.decode().split('Summary:')[-1]
    level = float(re.search(r'I:\s+(-?[0-9.]+) LUFS', stats).group(1))
    peak = float(re.search(r'Peak:\s+(-?[0-9.]+) dBFS', stats).group(1))
    decoded = np.frombuffer(result.stdout, dtype='<f4').reshape(-1, 2)
    require(0 <= len(decoded)-SECONDS*48000 < 1024, 'Durată audio decodată')
    seconds = decoded[:SECONDS*48000].reshape(SECONDS, 48000, 2)
    rms = np.sqrt(np.mean(seconds**2, axis=1))
    require(np.min(rms) > .001 and np.max(np.abs(decoded)) < .95, 'Tăcere sau saturație')
    require(-17 <= level <= -12 and peak < -1, stats)
    print(f'Audio {level} LUFS, {peak} dBTP. Semnal pe fiecare canal în fiecare secundă.')


if __name__ == '__main__':
    sources()
    if sys.argv[1:] != ['surse']:
        check_streams()
        check_frames()
        check_sound()
        for path in (MOVIE, HERE/'poster.jpg'):
            print(digest(path), path.name)
