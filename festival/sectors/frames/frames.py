"""Index local pentru verificarea decorului. Folosește numai filmări autorizate."""

import argparse
import csv
import hashlib
import shutil
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path

BUILD = Path(__file__).resolve().parents[2] / "build"
MARK = "Exercițiu · Reconstrucție 3D"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SECTORS = ("terrain", "main", "arena", "street", "rides", "edge")
DEMUX = {".mov": "mov", ".mp4": "mov", ".m4v": "mov", ".mkv": "matroska", ".webm": "matroska"}
WIDTH, HEIGHT = 96, 54
MAX_PICKS = 36
PER_PAGE = 9


def local_video(path):
    if not path.absolute().is_relative_to(BUILD) or ".." in path.parts or BUILD.is_symlink():
        raise ValueError("Indică o cale directă în festival/build.")
    video = path.resolve(strict=True)
    if not video.is_relative_to(BUILD) or not video.is_file() or path.is_symlink():
        raise ValueError("Indică un fișier video obișnuit din festival/build.")
    if video.suffix.lower() not in DEMUX:
        raise ValueError("Formate acceptate: MP4, MOV, M4V, MKV, WebM.")
    return video


def decoder(video):
    # Forțăm containerul, fără autodetecție de liste sau protocoale de rețea.
    return [
        "ffmpeg", "-nostdin", "-loglevel", "error", "-xerror", "-cpucount", "1",
        "-filter_threads", "1", "-threads", "1", "-copyts", "-reinit_filter", "0",
        "-protocol_whitelist", "file", "-f", DEMUX[video.suffix.lower()], "-i", str(video),
        "-map", "0:V:0", "-an", "-sn", "-dn", "-map_metadata", "-1",
        "-fps_mode", "passthrough", "-threads", "1",
    ]


def measure(gray):
    """Energie medie a Laplacianului și luminanța medie pe 16 × 9 blocuri."""
    w = WIDTH
    energy = 0
    for y in range(w, len(gray) - w, w):
        for i in range(y + 1, y + w - 1):
            lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w]
            energy += lap * lap
    signature = bytes(
        sum(sum(gray[p:p + 6]) for p in range(i, i + 6 * w, w)) // 36
        for row in range(0, len(gray), 6 * w) for i in range(row, row + w, 6)
    )
    return energy / ((w - 2) * (HEIGHT - 2)), signature


def scan(video, times):
    cmd = decoder(video) + [
        "-vf", f"scale={WIDTH}:{HEIGHT}:flags=area,format=gray",
        "-enc_time_base", "demux", "-stats_enc_pre", str(times),
        "-stats_enc_pre_fmt", "{n} {pts} {tb}", "-c:v", "rawvideo", "-f", "rawvideo", "pipe:1",
    ]
    scores = []
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        while gray := proc.stdout.read(WIDTH * HEIGHT):
            if len(gray) != WIDTH * HEIGHT:
                raise ValueError("Cadru incomplet.")
            scores.append(measure(gray))
        if proc.wait():
            raise ValueError("FFmpeg nu a putut decoda filmarea.")
    if not scores:
        raise ValueError("Filmarea nu conține cadre video.")
    return scores


def choose(scores, manual, limit):
    if len(manual) > limit or any(i < 0 or i >= len(scores) for i in manual):
        raise ValueError("Verifică numerele de cadru și limita planșelor.")
    selected = set(manual)
    for i in sorted(range(len(scores)), key=lambda n: scores[n][0], reverse=True):
        energy, signature = scores[i]
        if len(selected) == limit or energy < 4:
            break
        if all(sum(abs(a - b) for a, b in zip(signature, scores[j][1])) >= 12 * len(signature)
               for j in selected):
            selected.add(i)
    return sorted(selected)


def clock(seconds):
    minutes, millis = divmod(round(seconds * 1000), 60000)
    return f"{minutes:02d}:{millis // 1000:02d}.{millis % 1000:03d}"


def write_index(folder, times, scores, selected, manual):
    pages = {n: (pos // PER_PAGE + 1, pos % PER_PAGE + 1) for pos, n in enumerate(selected)}
    labels = {}
    with times.open() as stamps, (folder / "index.csv").open("w", newline="", encoding="utf-8") as out:
        rows = csv.writer(out)
        rows.writerow(["cadru", "pts", "baza_timp_s", "timp_relativ", "claritate",
                       "selectie", "plansa", "pozitie", "marcaj"])
        for n, ((score, _), line) in enumerate(zip(scores, stamps, strict=True)):
            number, pts, base = line.split()
            time = int(pts) * Fraction(base)
            if n == 0:
                start = previous = time
            if int(number) != n or time < previous:
                raise ValueError("Ordinea cadrelor sau a timpilor este inconsistentă.")
            previous = time
            elapsed = clock(time - start)
            kind = ""
            if n in pages:
                kind = "manual" if n in manual else "automat"
                labels[n] = elapsed
            rows.writerow([n, pts, base, elapsed, f"{score:.4f}", kind, *pages.get(n, ("", "")), MARK])
    times.unlink()
    return labels


def render(video, folder, labels, digest):
    if not labels:
        return
    if not Path(FONT).is_file():
        raise ValueError("Lipsește fontul DejaVu Sans.")
    selection = "+".join(f"eq(n,{n})" for n in labels)
    filters = [
        f"select='{selection}'", "settb=1/25", "setpts=N",
        "scale=w='min(480,270*dar)':h='min(270,480/dar)'", "setsar=1", "format=rgb24",
        "pad=480:310:(ow-iw)/2:(270-ih)/2:color=0x102336",
    ]
    for pos, (n, stamp) in enumerate(labels.items()):
        escaped = stamp.replace(":", r"\:")
        filters.append(
            f"drawtext=fontfile={FONT}:text='{escaped}   ·   Cadru {n}':x=12:y=280:"
            f"fontsize=20:fontcolor=white:enable='eq(n,{pos})'"
        )
    filters.extend([
        "tile=3x3:margin=16:padding=12:color=0x06121F",
        "pad=iw:ih+64:0:64:color=0x06121F",
        f"drawtext=fontfile={FONT}:text='{MARK}':x=16:y=22:fontsize=28:fontcolor=0xFFBD74",
        f"drawtext=fontfile={FONT}:text='Sursa {digest[:12]}   ·   Planșa %{{n}}':"
        "start_number=1:x=w-tw-16:y=26:fontsize=20:fontcolor=0x8DE2E2",
    ])
    subprocess.run(decoder(video) + [
        "-vf", ",".join(filters), "-c:v", "png", "plansa-%02d.png",
    ], cwd=folder, check=True)
    pages = (len(labels) + PER_PAGE - 1) // PER_PAGE
    if len(list(folder.glob("plansa-*.png"))) != pages:
        raise ValueError("Număr de planșe inconsistent.")


def write_notes(folder, labels, digest, edition):
    with (folder / "fisa.md").open("w", encoding="utf-8") as out:
        out.write(f"""# {MARK}

Sursă autorizată declarată · SHA-256 `{digest}`

Ediție declarată · {edition}

[Toate cadrele](index.csv) · numerotare de la 0, timp de la primul cadru.

## Repere pentru verificare

""")
        if not labels:
            out.write("Niciun cadru suficient de clar pentru selecția automată.\n")
        for pos, (n, stamp) in enumerate(labels.items()):
            page = pos // PER_PAGE + 1
            out.write(f"- [{stamp} · cadru {n}](plansa-{page:02d}.png) · loc {pos % PER_PAGE + 1}\n")
        out.write("""
## Observații geometrice

Completează doar pentru decor. Pentru fiecare observație citează cadrul, timpul și
un al doilea unghi dacă există. Separă proporțiile vizibile de estimările în metri.
Notează ce reper justifică scara, ce ascunde perspectiva și ce rămâne necunoscut.
Fără persoane, date de localizare sau indicații de orientare.

Coordonate locale în metri · Y sus, −Z la azimutul estimat de 22,81°. Y = 0 pe platou.
""")
        for sector in SECTORS:
            out.write(f"""
### {sector}

| Cadru și timp | Reper și raport vizibil | Ipoteză X/Y/Z sau dimensiuni (m) | Baza scării | Al doilea cadru | Incertitudine | Diferență față de decor și verificare |
|---|---|---|---|---|---|---|
| | | | | | | |
""")


def digest_of(video):
    with video.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def analyze(path, edition, manual, limit):
    video = local_video(path)
    digest = digest_of(video)
    folder = Path(tempfile.mkdtemp(prefix=f"cadre-{digest[:12]}-", dir=BUILD))
    try:
        times = folder / "timpi.txt"
        scores = scan(video, times)
        selected = choose(scores, manual, limit)
        labels = write_index(folder, times, scores, selected, manual)
        render(video, folder, labels, digest)
        if digest_of(video) != digest:
            raise ValueError("Filmarea s-a schimbat în timpul analizei.")
        write_notes(folder, labels, digest, edition)
    except BaseException:
        shutil.rmtree(folder)
        raise
    print(f"{MARK}\n{len(scores)} cadre indexate · {len(labels)} selectate\n{folder}")


def main():
    parser = argparse.ArgumentParser(description=MARK)
    parser.add_argument("video", type=Path, help="O singură filmare locală din festival/build/")
    parser.add_argument("--autorizat", required=True, action="store_true",
                        help="Confirm că filmarea îmi aparține sau am acord pentru analiză.")
    parser.add_argument("--editie", choices=("festival", "park", "necunoscută"), default="necunoscută")
    parser.add_argument("--limita", type=int, default=MAX_PICKS, help=f"1–{MAX_PICKS} cadre pe planșe în total")
    parser.add_argument("--cadru", type=int, action="append", default=[],
                        help="Include obligatoriu acest cadru (de la 0). Se poate repeta.")
    args = parser.parse_args()
    if not 1 <= args.limita <= MAX_PICKS:
        parser.error(f"Limita trebuie să fie între 1 și {MAX_PICKS}.")
    try:
        analyze(args.video, args.editie, set(args.cadru), args.limita)
    except subprocess.CalledProcessError:
        parser.error("FFmpeg nu a putut genera planșele.")
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
