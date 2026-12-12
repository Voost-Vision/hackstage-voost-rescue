"""Control vizual în grila studioului, exclusiv pentru documentare.

S2B_T35TPJ_20260710T090701_L2A. Contains modified Copernicus Sentinel data (2026).
Citește numai metadatele și cele două blocuri necesare din TCI.tif al scenei.
Reeșantionarea la 1 m servește suprapunerii contururilor. Rezoluția rămâne 10 m.
"""
from pathlib import Path
import struct
import zlib

import numpy as np
from PIL import Image, ImageDraw, ImageFont
import requests

URL = ('https://e84-earth-search-sentinel-data.s3.us-west-2.amazonaws.com/'
       'sentinel-2-c1-l2a/35/T/PJ/2026/7/S2B_T35TPJ_20260710T090701_L2A/TCI.tif')
OUT = Path(__file__).parent / 'build' / 'comparatie.png'


def read(session, first, length):
    window = f'bytes={first}-{first+length-1}'
    with session.get(URL, headers={'Range': window}, stream=True, timeout=25) as response:
        if response.status_code != 206 or not response.headers.get('Content-Range', '').startswith(
                f'bytes {first}-{first+length-1}/'):
            raise RuntimeError('Interval TIFF indisponibil')
        return response.content


def cutout():
    with requests.Session() as session:
        data = read(session, 0, 16384)
        if data[:4] != b'II*\x00':
            raise ValueError('Alt format TIFF')
        offset = struct.unpack_from('<I', data, 4)[0]
        count = struct.unpack_from('<H', data, offset)[0]
        tags = {}
        for j in range(count):
            tag, _, _, value = struct.unpack_from('<HHII', data, offset + 2 + 12*j)
            tags[tag] = value
        if [tags[k] for k in (259, 277, 317, 322, 323)] != [8, 3, 2, 1024, 1024]:
            raise ValueError('Structura blocurilor TIFF s-a schimbat')

        def tile(x, y):
            index = x + 11*y
            start, size = (struct.unpack_from('<I', data, tags[k]+4*index)[0] for k in (324, 325))
            raw = zlib.decompress(read(session, start, size))
            rgb = np.frombuffer(raw, 'uint8').reshape((1024, 1024, 3))
            return np.cumsum(rgb, axis=1, dtype='uint8')

        source = np.concatenate((tile(3, 2), tile(3, 3)))

    # WGS84 → UTM 35N, aproximare afină la centrul grilei locale din geo.js.
    z, x = np.mgrid[-600:600, -600:600]
    east = 631823.31 + .929053*x - .369093*z
    north = 4869246.71 - .369060*x - .929182*z
    col = np.floor((east-600000)/10).astype(int) - 3072
    row = np.floor((4900020-north)/10).astype(int) - 2048
    if row.min() < 0 or col.min() < 0 or row.max() >= source.shape[0] or col.max() >= source.shape[1]:
        raise ValueError('Decupaj în afara celor două blocuri')
    return Image.fromarray(source[row, col])


def annotate(im):
    draw = ImageDraw.Draw(im)
    title = ImageFont.truetype('DejaVuSans-Bold.ttf', 23)
    detail = ImageFont.truetype('DejaVuSans.ttf', 18)
    for x in range(100, 1200, 100):
        for z in range(100, 1200, 100):
            draw.ellipse([x-2, z-2, x+2, z+2], fill='#fffcb9')
    draw.rectangle((340, 400, 860, 800), outline='#ffdf41', width=3)
    for rect in [(135, 350, 267, 780), (383, 231, 793, 373), (135, 243, 267, 347)]:
        draw.rectangle(rect, outline='#ff77da', width=2)
    draw.rectangle((0, 0, 1200, 86), fill='#111f32')
    draw.text((23, 12), 'Voost Rescue Mesh   /   Exercițiu · Reconstrucție 3D   /   Fără date radio', font=title)
    draw.text((23, 51), 'Sentinel-2B   ·   10 iulie 2026   ·   10 m/pixel la sursă   ·   axa de sus la 22,81° de nord', font=detail)
    draw.rectangle((0, 1104, 1200, 1200), fill='#111f32')
    draw.text((23, 1114), 'Ipoteze de decor', font=detail)
    draw.text((201, 1114), 'Incinta 520 × 400 m', fill='#ffdf41', font=detail)
    draw.text((429, 1114), 'Parcare, autocare, camping', fill='#ff77da', font=detail)
    draw.text((752, 1114), 'Grilă la 100 m', font=detail)
    draw.line((987, 1128, 1087, 1128), fill='white', width=5)
    draw.text((1100, 1114), '100 m', font=detail)
    draw.text((23, 1152), 'Contains modified Copernicus Sentinel data (2026)   ·   Contururi estimate, improprii orientării.', font=detail)
    OUT.parent.mkdir(exist_ok=True)
    im.save(OUT)


if __name__ == '__main__':
    annotate(cutout())
    print(OUT)
