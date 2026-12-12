"""Verifică local fundalul semnalului de exercițiu într-un PNG anonim."""
import argparse
import json
from pathlib import Path
import struct
import zlib


SIGNATURE = b"\x89PNG\r\n\x1a\n"
MAX_FILE = 64 * 1024 * 1024
COLORS = {"green": (0x52, 0xff, 0x58), "blue": (0x42, 0xaf, 0xff)}
TOLERANCE = 16
MIN_COVERAGE = .75
MIN_EDGE = .85
BLUE_SPLIT = (COLORS["green"][2] + COLORS["blue"][2]) // 2


def decode(data):
    """Subset PNG pentru capturi Android. Verifică și finalul fluxului zlib."""
    if not data.startswith(SIGNATURE) or len(data) > MAX_FILE:
        raise ValueError("Fișier prea mare sau semnătură PNG absentă.")
    pos = len(SIGNATURE)
    stream = None
    ended = False
    pixels = bytearray()
    while pos + 12 <= len(data):
        size, kind = struct.unpack_from(">I4s", data, pos)
        end = pos + 8 + size
        if end + 4 > len(data):
            raise ValueError("Bloc PNG trunchiat.")
        crc, = struct.unpack_from(">I", data, end)
        if zlib.crc32(memoryview(data)[pos + 4:end]) != crc:
            raise ValueError("CRC PNG incorect.")
        chunk = memoryview(data)[pos + 8:end]
        if pos == len(SIGNATURE):
            if kind != b"IHDR" or size != 13:
                raise ValueError("Antet PNG invalid.")
            w, h, depth, mode, compression, filtering, interlace = struct.unpack(">IIBBBBB", chunk)
            if min(w, h) < 64 or max(w, h) > 8192 or w * h > 16_000_000:
                raise ValueError("Dimensiuni în afara limitelor pentru o captură.")
            if depth != 8 or mode not in (2, 6) or compression or filtering or interlace:
                raise ValueError("Este necesar un PNG RGB sau RGBA de 8 biți, neîntrețesut.")
            channels = 3 if mode == 2 else 4
            expected = h * (1 + w * channels)
        elif kind == b"IDAT":
            if ended:
                raise ValueError("Blocuri IDAT neconsecutive.")
            if stream is None:
                stream = zlib.decompressobj()
            try:
                pixels.extend(stream.decompress(chunk, expected + 1 - len(pixels)))
            except zlib.error as exc:
                raise ValueError("Flux PNG deteriorat.") from exc
            if len(pixels) > expected or stream.unused_data:
                raise ValueError("Date PNG în exces.")
        elif kind == b"IEND":
            if size or end + 4 != len(data):
                raise ValueError("Final PNG invalid.")
            if stream is None or not stream.eof or len(pixels) != expected:
                raise ValueError("Date PNG incomplete.")
            return w, h, channels, pixels
        elif kind in (b"tRNS", b"acTL", b"fcTL", b"fdAT") or not kind[:1].islower():
            raise ValueError("Bloc PNG neacceptat.")
        elif stream is not None:
            ended = True
        pos = end + 4
    raise ValueError("Lipsește finalul PNG.")


def paeth(a, b, c):
    da, db, dc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
    if da <= db and da <= dc:
        return a
    return b if db <= dc else c


def rows(width, channels, pixels):
    length = width * channels
    previous = bytes(length)
    for start in range(0, len(pixels), length + 1):
        method = pixels[start]
        row = pixels[start + 1:start + 1 + length]
        if method > 4:
            raise ValueError("Filtru PNG invalid.")
        if method:
            for i, value in enumerate(row):
                left = row[i - channels] if i >= channels else 0
                above = previous[i]
                if method == 1:
                    delta = left
                elif method == 2:
                    delta = above
                elif method == 3:
                    delta = (left + above) // 2
                else:
                    delta = paeth(left, above, previous[i - channels] if i >= channels else 0)
                row[i] = (value + delta) & 255
        yield row
        previous = row


def margin(length):
    return max(1, round(length * .03))


def edge_counts(lines, length):
    """Măsoară separat linia exterioară și fâșia marginală de 3%."""
    span = margin(len(lines))
    outer = lines[0] / length
    band = sum(lines[:span]) / (span * length)
    gap = next((i for i, count in enumerate(lines) if count * 2 >= length), len(lines))
    return outer, band, gap


def inspect(data, expected_size=None, expect=None):
    w, h, channels, pixels = decode(data)
    counts = {name: ([0] * h, [0] * w) for name in COLORS}
    dx, dy = margin(w), margin(h)
    corners = {name: [0] * 4 for name in COLORS}
    for y, row in enumerate(rows(w, channels, pixels)):
        if channels == 4 and row[3::4].count(255) != w:
            raise ValueError("Captura are pixeli transparenți.")
        near_end = y < dy or y >= h - dy
        samples = zip(row[0::channels], row[1::channels], row[2::channels])
        for x, (r, g, b) in enumerate(samples):
            # Intervalele de albastru ale celor două culori sunt disjuncte.
            name = "green" if b < BLUE_SPLIT else "blue"
            red, green, blue = COLORS[name]
            if (abs(r - red) <= TOLERANCE and abs(g - green) <= TOLERANCE
                    and abs(b - blue) <= TOLERANCE):
                horizontal, vertical = counts[name]
                horizontal[y] += 1
                vertical[x] += 1
                if near_end and (x < dx or x >= w - dx):
                    corners[name][(0 if y < dy else 2) + (0 if x < dx else 1)] += 1

    fractions = {name: sum(lines) / (w * h) for name, (lines, _) in counts.items()}
    dominant = max(fractions, key=fractions.get)
    ambiguous = min(fractions.values()) >= .01
    candidate = None if ambiguous or not fractions[dominant] else dominant
    reasons = []
    if expected_size is not None and (w, h) != expected_size:
        reasons.append("size")
    if ambiguous:
        reasons.append("ambiguous")
    if fractions[dominant] < MIN_COVERAGE:
        reasons.append("coverage")
    if expect and candidate != expect:
        reasons.append("unexpected_color")

    edges = {}
    bars = {}
    corner_pct = {}
    if candidate:
        for side, count in zip(("top_left", "top_right", "bottom_left", "bottom_right"),
                               corners[candidate]):
            fraction = count / (dx * dy)
            corner_pct[side] = round(100 * fraction, 2)
            if fraction < MIN_EDGE:
                reasons.append(side)
        horizontal, vertical = counts[candidate]
        for side, lines, length in (("top", horizontal, w), ("bottom", horizontal[::-1], w),
                                    ("left", vertical, h), ("right", vertical[::-1], h)):
            outer, band, gap = edge_counts(lines, length)
            edges[side] = {"outer_pct": round(100 * outer, 2), "band_pct": round(100 * band, 2)}
            if min(outer, band) < MIN_EDGE:
                reasons.append(side)
            # O bandă compactă nu permite estimarea barelor de sistem.
            if fractions[candidate] > .50:
                bars[side] = gap
    return {
        "ok": not reasons, "width": w, "height": h, "candidate": candidate,
        "coverage_pct": {name: round(100 * value, 2) for name, value in fractions.items()},
        "edges": edges, "corners_pct": corner_pct,
        "possible_system_bars_px": bars or None, "reasons": reasons,
    }


def dimensions(text):
    try:
        w, h = map(int, text.lower().split("x"))
        if w > 0 and h > 0:
            return w, h
    except ValueError:
        pass
    raise argparse.ArgumentTypeError("Folosește LĂȚIMExÎNĂLȚIME, de exemplu 720x1440.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("png", type=Path, help="captură locală de exercițiu")
    parser.add_argument("--size", type=dimensions, help="rezoluția integrală așteptată, de exemplu 720x1440")
    parser.add_argument("--expect", choices=COLORS, help="culoarea așteptată")
    args = parser.parse_args()
    try:
        with args.png.open("rb") as source:
            report = inspect(source.read(MAX_FILE + 1), args.size, args.expect)
    except (OSError, ValueError) as error:
        message = "Fișier inaccesibil." if isinstance(error, OSError) else str(error)
        print(json.dumps({"ok": False, "error": message}, ensure_ascii=False))
        return 2
    print(json.dumps(report, ensure_ascii=False))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
