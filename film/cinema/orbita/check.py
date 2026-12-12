"""Verifică MP4-ul decodat, imaginile ecranelor și corespondența cu mixul."""
import hashlib
import json
import os
from pathlib import Path
import subprocess as sp
import wave

os.environ["OPENBLAS_NUM_THREADS"] = "1"
import numpy as np
from PIL import Image

base = Path("build")
work = base / "orbita"
movie = base / "voost-beach-please.mp4"
ff = ["ffmpeg", "-v", "error", "-xerror", "-threads", "2", "-filter_threads", "1"]
probe = json.loads(sp.check_output(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", movie]))
video, audio = probe["streams"]
for key, value in dict(codec_name="h264", profile="High", width=1920, height=1080, pix_fmt="yuv420p",
                       color_space="bt709", avg_frame_rate="24/1", r_frame_rate="24/1", nb_frames="1056").items():
    assert video[key] == value, (key, video[key])
assert audio["codec_name"] == "aac" and audio["sample_rate"] == "48000" and audio["channels"] == 2
for stream in (video, audio):
    assert float(stream["start_time"]) == 0 and abs(float(stream["duration"]) - 44) < .001, stream["duration"]
with movie.open("rb") as src:
    header = src.read(2048)
    assert b"moov" in header and b"mdat" not in header
    src.seek(0)
    digest = hashlib.file_digest(src, "sha256").hexdigest()
print(movie, digest, movie.stat().st_size, "octeți")
mix = np.frombuffer(sp.check_output(ff + ["-i", movie, "-vn", "-f", "f32le", "-"]), dtype="<f4").reshape(-1, 2)
with wave.open(str(base / "score.wav")) as source:
    assert source.getnframes() == 44 * 48000
    original = np.frombuffer(source.readframes(source.getnframes()), dtype="<i2").reshape(-1, 2) / 32768
assert len(original) <= len(mix) < len(original) + 1024
mix = mix[:len(original)]
assert np.isfinite(mix).all() and np.abs(mix).max() < 1
sync = [np.corrcoef(mix[:, i], original[:, i])[0, 1] for i in [0, 1]]
assert min(sync) > .99, sync
levels = []
for sec in [28, 36]:
    start = sec * 48000
    left, right = np.mean(mix[start:start + 14400] ** 2, axis=0)
    levels.append(float(10 * np.log10(left / right)))
assert min(levels) > 6, levels
print("Audio", sync, levels)

# Pe imaginile decodate sunt vizibile stările înregistrate de produs.
def status(rgb, x):
    region = rgb[105:184, x - 30:x + 30].astype(float)
    r, g, b = region.transpose(2, 0, 1)
    if np.sum((r - b > 55) & (r > 105)) > 95:
        return "waiting"
    if np.sum((g - r > 50) & (g > 103) & (g > b)) > 55:
        return "taken"
    if np.sum((b - r > 50) & (b > 105)) > 180:
        return "received"
    return "absent"


def normalize(pixels):
    centered = pixels - pixels.mean()
    return centered / max(.001, np.linalg.norm(centered))


regions = [np.s_[18:28, 34:142], np.s_[18:28, 508:612]]
with Image.open(work / "frames/48.jpg") as frame:
    small = np.asarray(frame.resize((640, 360), Image.Resampling.LANCZOS).convert("L"), dtype=float)
reference = [normalize(small[region]) for region in regions]
scores, changes, checked = [], [], 0
events = json.loads((work / "events.json").read_text())["report"]
assert [(e["t"], [s[0] for s in e["states"]]) for e in events[-3:]] == [
    (34, ["received"] * 2), (35.9, ["received"] * 2), (36, ["taken", "received"])]
selected = [48, 116, 211, 311, 402, 516, 581, 654, 701, 828, 854, 921]
sheet = Image.new("RGB", (1920, 1440))
last = None
with sp.Popen(ff + ["-i", movie, "-an", "-vf", "scale=640:360:flags=lanczos", "-pix_fmt", "rgb24",
                    "-f", "rawvideo", "-"], stdout=sp.PIPE) as stream:
    for i in range(1056):
        data = stream.stdout.read(640 * 360 * 3)
        assert len(data) == 640 * 360 * 3, i
        thumb = Image.frombytes("RGB", (640, 360), data)
        if i in selected:
            k = selected.index(i)
            sheet.paste(thumb, (k % 3 * 640, k // 3 * 360))
        t = i / 24
        if 12 <= t < 14 or 28 <= t < 32 or 36 <= t < 40:
            expected = [s[0] for s in next(e for e in reversed(events) if e["t"] <= t)["states"]]
            observed = [status(np.asarray(thumb), x) for x in (110, 529)]
            assert observed == expected, (i, observed, expected)
            checked += 1
        pixels = np.asarray(thumb.convert("L"), dtype=np.float32)
        scores.append([float(np.sum(normalize(pixels[reg]) * ref)) for reg, ref in zip(regions, reference)])
        if last is not None:
            changes.append(float(np.abs(last[34:] - pixels[34:]).mean()))
        last = pixels
    assert not stream.stdout.read(1) and stream.wait() == 0
assert min(changes) > .02, (np.argmin(changes), min(changes))
badges = np.min(scores, axis=0).tolist()
assert min(badges) > .90, badges
assert checked == 240
print("Marcaje", badges, "variația minimă", min(changes), "perechi de telefoane", checked)
sheet.save(base / "voost-beach-please-cadre.jpg", quality=94, subsampling=0)
poster = sp.check_output(ff + ["-i", movie, "-vf", "select=eq(n\\,116)", "-frames:v", "1",
                               "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
Image.frombytes("RGB", (1920, 1080), poster).save("orbita/poster.jpg", quality=96, subsampling=0)
probe["checks"] = dict(sha256=digest, frame_count=len(scores), min_marker_correlation=badges,
                       min_frame_change=min(changes), phone_comparisons=checked, audio_correlation=sync,
                       left_db_above_right=levels, selected=selected, events=events)
(base / "voost-beach-please.json").write_text(json.dumps(probe, ensure_ascii=False, indent=2) + "\n")
