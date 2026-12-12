"""Fereastră în grila originală UTM 35N, 10 m/pixel. Fără interpolarea culorilor."""

import hashlib
import struct
import zlib
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image
from pyproj import Transformer

from ..model import dump
from . import project, stereo
from .geodesy import operation

ROOT = Path(__file__).parent
IMAGE = ROOT / "sentinel.png"
ID = "S2B_T35TPJ_20260710T090701_L2A"
URL = (
    "https://e84-earth-search-sentinel-data.s3.us-west-2.amazonaws.com/sentinel-2-c1-l2a/35/T/PJ/2026/7/"
    + ID
    + "/TCI.tif"
)
CATALOG = "https://earth-search.aws.element84.com/v1/collections/sentinel-2-c1-l2a/items/" + ID
FIRST_X = 3105
FIRST_Y = 2999
SIZE = 160
COPYRIGHT = "Contains modified Copernicus Sentinel data (2026)"


def fetch():
    hashes = []

    def block(start, length):
        span = f"bytes={start}-{start + length - 1}"
        with urlopen(Request(URL, headers={"Range": span}), timeout=40) as fd:
            if fd.status != 206 or not fd.headers.get("Content-Range", "").startswith(
                span.replace("=", " ") + "/"
            ):
                raise ValueError("Interval TIFF indisponibil")
            data = fd.read()
        if len(data) != length:
            raise ValueError("Răspuns incomplet")
        hashes.append([span, hashlib.sha256(data).hexdigest()])
        return data

    data = block(0, 16384)
    if data[:4] != bytes([73, 73, 42, 0]):
        raise ValueError("TIFF necunoscut")
    offset = struct.unpack_from("<I", data, 4)[0]
    count = struct.unpack_from("<H", data, offset)[0]
    items = struct.iter_unpack("<HHII", data[offset + 2 : offset + 2 + count * 12])
    tags = {k: value for k, _, _, value in items}
    if [tags[k] for k in (259, 277, 317, 322, 323)] != [8, 3, 2, 1024, 1024]:
        raise ValueError("Codare neașteptată")

    def tile(index):
        first, size = [struct.unpack_from("<I", data, tags[k] + index * 4)[0] for k in (324, 325)]
        samples = np.frombuffer(zlib.decompress(block(first, size)), np.uint8).reshape((1024, 1024, 3))
        return np.cumsum(samples, axis=1, dtype=np.uint8)

    tiles = np.concatenate([tile(25), tile(36)])
    x, y = FIRST_X - 3072, FIRST_Y - 2048
    img = Image.fromarray(tiles[y : y + SIZE, x : x + SIZE])
    img.save(IMAGE)
    dump(
        ROOT / "sentinel.json",
        {
            "scene": ID,
            "url": URL,
            "catalog": CATALOG,
            "credit": COPYRIGHT,
            "time_utc": "2026-07-10T09:08:11.429000Z",
            "resolution_m": 10,
            "crs": "EPSG:32635",
            "blocks": hashes,
            "window": [FIRST_X, FIRST_Y, SIZE, SIZE],
            "sha256_rgb": hashlib.sha256(img.tobytes()).hexdigest(),
        },
    )


def pixel(x, y):
    info = project()
    tr = operation()
    utm = Transformer.from_crs(4326, 32635, always_xy=True)
    e, n = utm.transform(*tr.transform(*stereo(x, y, info["frame"])))
    return (np.asarray(e) - 600000) / 10 - FIRST_X, (4900020 - np.asarray(n)) / 10 - FIRST_Y


def view(size=900, radius=500):
    idx = np.arange(size)
    xy = ((idx + 0.5) / size - 0.5) * (2 * radius)
    xx, yy = np.meshgrid(xy, -xy)
    u, v = pixel(xx, yy)
    if min(u.min(), v.min()) < 0 or max(u.max(), v.max()) >= SIZE:
        raise ValueError("Ieșire din fereastră")
    rgb = np.asarray(Image.open(IMAGE))
    return Image.fromarray(rgb[np.floor(v).astype(int), np.floor(u).astype(int)])


def corners():
    # Matrice afină locală pentru afișare în vizor. Verificarea se face în grila originală.
    c = np.array(pixel(0, 0))
    inverse = np.array([(np.array(pixel(x, y)) - c) / 500 for x, y in [(500, 0), (0, 500)]])
    uv = np.array([[0, 0], [SIZE, 0], [0, SIZE], [SIZE, SIZE], [SIZE / 2, SIZE / 2]])
    xy = (uv - c) @ np.linalg.inv(inverse)
    residual = np.linalg.norm(np.array(pixel(*xy.T)).T - uv, axis=1).max()
    if residual > 0.01:
        raise ValueError(f"Abatere de afișare {residual} px")
    return {"local": xy.tolist(), "resolution": 10, "residual_px": residual, "catalog": CATALOG}


if __name__ == "__main__":
    fetch()
