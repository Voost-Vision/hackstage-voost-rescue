"""Exercițiu · Reconstrucție 3D · statistică pe regiuni fixe, fără date radio."""

import argparse
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import sys
from urllib.parse import urlsplit

from PIL import Image

AICI = Path(__file__).resolve().parent
CADRE = json.loads((AICI / "zone.json").read_text(encoding="utf-8"))
PERECHI = {
    # Referință, martor din studio și doar regiunile comparabile vizual.
    "nebula": ("studio-arena", "cer aripa_s aripa_d banda_jos rama disc"),
    "retro": ("studio-arena", "cer aripa_s aripa_d banda_jos rama"),
    "rock": ("studio-arena", "cer aripa_s aripa_d banda_jos rama bec"),
    "scena-noapte": ("studio-scena", "cer ecran"),
    "amurg": ("studio-roata", "cer mijloc orizont"),
    "fantana": ("studio-fantana", "cer pavaj roz auriu inscriptie"),
    "cinema": ("studio-cinema", "cer antet ecran fond lateral"),
    "berarie07": ("studio-berarie", "cer fatada antet ecran banda"),
    "berarie01": ("studio-berarie", "fatada banda antet bec"),
    "berarie-oblic": ("studio-berarie", "fatada bec"),
}


def liniar(cod):
    c = cod / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


SRGB = tuple(map(liniar, range(256)))


def intrare_curba(cod, exponent):
    """Intrarea echivalentă în curba finală din festival/light.js, fără zgomot."""
    if cod <= 5 or cod >= 250:
        return ""
    q = (cod / 255) ** (1 / exponent)
    a, b = 2.51 - 2.43 * q, 0.03 - 0.59 * q
    return round((math.sqrt(b * b + 0.56 * a * q) - b) / (2 * a), 6)


def cuantila(ordonat, p):
    i, rest = divmod((len(ordonat) - 1) * p, 100)
    a = ordonat[i]
    return a + (ordonat[i + 1] - a) * rest / 100 if rest else float(a)


def statistici(imagine, zona):
    x, y, u, v = zona
    if not (all(type(c) is int for c in zona) and
            0 <= x < u <= imagine.width and 0 <= y < v <= imagine.height):
        raise ValueError(f"Zonă în afara imaginii sau coordonate neîntregi {zona}")
    portiune = imagine.crop(zona)
    if portiune.mode == "RGBA" and portiune.getextrema()[3][0] != 255:
        raise ValueError("Zona include pixeli transparenți.")
    pixeli = list(portiune.convert("RGB").getdata())
    n = len(pixeli)
    valori = {"n": n}
    for i, canal in enumerate("rgb"):
        sortate = sorted(pixel[i] for pixel in pixeli)
        for p in (10, 50, 90):
            valori[f"{canal}{p}"] = round(cuantila(sortate, p), 2)
    ys = [0.2126 * SRGB[r] + 0.7152 * SRGB[g] + 0.0722 * SRGB[b]
          for r, g, b in pixeli]
    w, h = portiune.size
    valori["y50_miez"] = ""
    if min(w, h) > 2:
        miez = sorted(ys[j * w + i] for j in range(1, h - 1) for i in range(1, w - 1))
        valori["y50_miez"] = round(cuantila(miez, 50), 8)
    ys.sort()
    for p in (10, 50, 90, 99):
        valori[f"y{p}"] = round(cuantila(ys, p), 8)
    valori["max250_pct"] = round(100 * sum(max(c) >= 250 for c in pixeli) / n, 3)
    valori["min250_pct"] = round(100 * sum(min(c) >= 250 for c in pixeli) / n, 3)
    valori["max5_pct"] = round(100 * sum(max(c) <= 5 for c in pixeli) / n, 3)
    for canal, exponent in zip("rgb", (0.47, 0.46, 0.455)):
        valori[f"curba_{canal}"] = intrare_curba(valori[f"{canal}50"], exponent)
    return valori


def public(url):
    import requests

    adresa = urlsplit(url)
    if adresa.scheme != "https" or adresa.netloc not in {
        "www.ct100.ro", "cdn.nibiru.net", "nibiru.net"
    }:
        raise ValueError("Sursa nu apare între domeniile de documentare.")
    with requests.get(url, timeout=20, stream=True, allow_redirects=False) as raspuns:
        if raspuns.status_code != 200:
            raise OSError(f"{url} HTTP {raspuns.status_code}")
        date = raspuns.raw.read(8_000_001, decode_content=True)
        if len(date) > 8_000_000:
            raise ValueError("Imaginea depășește 8 MB.")
        return date


def masoara(date, zone, dimensiuni=None, sha256=None):
    amprenta = hashlib.sha256(date).hexdigest()
    if sha256 is not None and amprenta != sha256:
        raise ValueError(f"SHA-256 diferit, am primit {amprenta}")
    with Image.open(io.BytesIO(date), formats=("JPEG", "WEBP", "PNG")) as imagine:
        if dimensiuni and list(imagine.size) != dimensiuni:
            raise ValueError(f"Rezoluție neașteptată {imagine.size}. Redefinește zonele.")
        if imagine.mode not in ("RGB", "RGBA") or getattr(imagine, "n_frames", 1) != 1:
            raise ValueError("Este necesară o imagine RGB sau RGBA statică.")
        return {nume: statistici(imagine, zona) for nume, zona in zone.items()}


def recalculeaza(optiuni):
    for nume, cadru in CADRE.items():
        if optiuni.cadru and optiuni.cadru != nume:
            continue
        if "url" in cadru and optiuni.consulta_public:
            date = public(cadru["url"])
        elif "fisier" in cadru and optiuni.studio:
            date = (optiuni.studio / cadru["fisier"]).read_bytes()
        else:
            continue
        rezultate = masoara(date, cadru["zone"], cadru["dimensiuni"], cadru["sha256"])
        for zona, rand in rezultate.items():
            yield {"cadru": nume, "zona": zona, **rand}


def trepte(studio, foto):
    # La limita de negru câteva coduri pot domina raportul.
    if min(studio, foto) <= SRGB[5]:
        return ""
    return round(math.log2(studio / foto), 3)


def compara(optiuni):
    arhiva = {}
    with (AICI / "masuratori.csv").open(encoding="utf-8") as intrare:
        for rand in csv.DictReader(intrare):
            arhiva.setdefault(rand["cadru"], {})[rand["zona"]] = rand
    perechi = PERECHI
    if optiuni.cadru and optiuni.zone is not None:
        perechi = {optiuni.cadru: (None, " ".join(CADRE[optiuni.cadru]["zone"]))}
    for foto, (studio, selectate) in perechi.items():
        if optiuni.cadru and optiuni.cadru != foto:
            continue
        if optiuni.captura:
            date = optiuni.captura.read_bytes()
            studio_nou = hashlib.sha256(date).hexdigest()
            if optiuni.zone is not None:
                zone = optiuni.zone
                if not isinstance(zone, dict) or not zone or not zone.keys() <= set(selectate.split()):
                    raise ValueError(f"Alege unul sau mai multe repere dintre {selectate}")
                model = masoara(date, zone)
            else:
                cadru = CADRE[studio]
                if studio_nou != cadru["sha256"]:
                    print("Captură nouă. Verifică dacă zonele martorului mai corespund.", file=sys.stderr)
                model = masoara(date, cadru["zone"], cadru["dimensiuni"])
            studio = studio_nou
        else:
            model = arhiva[studio]
        for zona in selectate.split():
            if zona not in model:
                continue
            a, b = arhiva[foto][zona], model[zona]
            rand = {"foto": foto, "studio": studio, "zona": zona}
            for p in ("y50", "y90"):
                x, y = float(a[p]), float(b[p])
                rand.update({f"{p}_foto": x, f"{p}_studio": y, f"trepte_{p}": trepte(y, x)})
            for k in ("r50", "g50", "b50"):
                rand[f"delta_{k}"] = float(b[k]) - float(a[k])
            yield rand


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actiuni = parser.add_subparsers(required=True)
    masura = actiuni.add_parser("masoara", help="Verifică sursele selectate și emite CSV.")
    masura.add_argument("--consulta-public", action="store_true", help="Citește fotografiile în RAM.")
    masura.add_argument("--studio", type=Path, help="Directorul festival cu subdirectorul build.")
    masura.add_argument("--cadru", choices=CADRE)
    masura.set_defaults(operatie=recalculeaza)
    proba = actiuni.add_parser("compara", help="Compară local folosind masuratori.csv.")
    proba.add_argument("--cadru", choices=[k for k, v in CADRE.items() if "url" in v])
    proba.add_argument("--captura", type=Path, help="Captură proprie pentru un singur cadru.")
    proba.add_argument("--zone", type=json.loads, help="Obiect JSON cu noile dreptunghiuri.")
    proba.set_defaults(operatie=compara)
    args = parser.parse_args()
    if args.operatie is compara:
        if args.captura and not args.cadru:
            parser.error("--captura necesită --cadru.")
        if args.zone is not None and not args.captura:
            parser.error("--zone necesită --captura.")
        if args.cadru and args.cadru not in PERECHI and args.zone is None:
            parser.error("Pentru acest reper fără martor local indică --captura și --zone.")
    try:
        randuri = list(args.operatie(args))
    except (OSError, ValueError, TypeError) as eroare:
        parser.error(str(eroare))
    if not randuri:
        parser.error("Alege --consulta-public sau --studio pentru cadrele dorite.")
    iesire = csv.DictWriter(sys.stdout, fieldnames=randuri[0], lineterminator="\n")
    iesire.writeheader()
    iesire.writerows(randuri)


if __name__ == "__main__":
    main()
