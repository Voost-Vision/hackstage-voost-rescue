"""Proiecție cu operație explicită EPSG. Nu aproximăm datumurile printr-un offset GPS."""

from math import dist

from pyproj import Geod
from pyproj.transformer import TransformerGroup

from ..geo import parcel
from ..model import dump
from . import project, stereo


def operation():
    for tr in TransformerGroup(3844, 4326, always_xy=True).transformers:
        if any(s.get("id") == {"authority": "EPSG", "code": 15995} for s in tr.to_json_dict()["steps"]):
            if "convention=coordinate_frame" not in tr.definition:
                raise ValueError("Verifică semnele rotațiilor")
            return tr
    raise ValueError("Operația EPSG 15995 lipsește")


def geographic(info=None):
    info = info or project()
    tr = operation()
    q = parcel()
    geod = Geod(ellps="WGS84")
    ref = [tr.transform(*q["stereo"][i]) for i in [8, 31]]
    old = [(28.6472065953, 43.9653407216), (28.645624 - 32.6700116 / 80270, 43.9618116 + 12.3130364 / 111110)]
    deltas = [geod.inv(*a, *b)[2] for a, b in zip(ref, old, strict=True)]
    center = tr.transform(*stereo(0, 0, info["frame"]))
    north = tr.transform(*stereo(0, 10, info["frame"]))
    az = geod.inv(*center, *north)[0]
    features = []
    err = 0
    for name, p, source, page in [("DTAC", info, "GRIDPOLIS", 26), ("114172", q, "Arhi-Tem", 14)]:
        coords = [tr.transform(*pair) for pair in p["stereo"]]
        for pair, ll in zip(p["stereo"], coords, strict=True):
            err = max(err, dist(pair, tr.transform(*ll, direction="INVERSE")))
        # GeoJSON exterior CCW
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "id": name,
                    "source": source,
                    "page": page,
                    "area_stereo70_m2": p["area_m2"],
                    "operation": "EPSG:15995",
                    "status": "Documentație, fără confirmare în teren",
                },
                "geometry": {"type": "Polygon", "coordinates": [coords if name == "DTAC" else coords[::-1]]},
            }
        )
    if err > 0.01 or not 22 < az < 24:
        raise ValueError((err, az))
    return {"type": "FeatureCollection", "features": features}, {
        "operation": "EPSG:15995",
        "definition": tr.definition,
        "accuracy_metadata_m": tr.accuracy,
        "bearing_deg": az,
        "parcel_P9_P32_lonlat": ref,
        "change_from_studio_m": deltas,
        "roundtrip_max_m": err,
    }


def write_geographic(d, info):
    gj, report = geographic(info)
    dump(d / "amplasament.geojson", gj)
    dump(d / "conversie.json", report)
