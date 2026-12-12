"""Verificări pe fișierul distribuit, după compresia H.264 și AAC."""
import os
os.environ["OPENBLAS_NUM_THREADS"] = "1"

import json
from pathlib import Path
import subprocess as sp
import sys
import wave

import numpy as np
from PIL import Image

ALT = len(sys.argv) > 1 and sys.argv[1] == "nocturne"
stem = "voost-nocturn" if ALT else "voost-festival"
movie = Path("build", stem + ".mp4")
data = json.loads(sp.check_output([
    "ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", movie
]))
Path("build", stem + ".json").write_text(json.dumps(data, ensure_ascii=False, indent=2))
video, sound = data["streams"]
w, h = video["width"], video["height"]
assert (w, h) == (1920, 1080)
assert video["codec_name"] == "h264" and video["pix_fmt"] == "yuv420p"
assert video["avg_frame_rate"] == video["r_frame_rate"] == "24/1"
assert sound["codec_name"] == "aac" and sound["channels"] == 2 and sound["sample_rate"] == "48000"
for stream in (sound, video):
    assert float(stream["start_time"]) == 0 and abs(float(stream["duration"]) - 44) < 0.001
assert int(video["nb_frames"]) == 1056
with movie.open("rb") as source:
    header = source.read(2048)
    assert b"moov" in header and b"mdat" not in header
print(f"{movie} • {movie.stat().st_size/1e6:.1f} MB • {w} × {h}, H.264, 24 fps, AAC stereo 48 kHz")

ff = ["ffmpeg", "-v", "error", "-xerror", "-threads", "2", "-filter_threads", "1"]
audio = sp.check_output(ff + ["-i", movie, "-vn", "-f", "f32le", "-"])
pcm = np.frombuffer(audio, dtype="<f4").reshape(-1, 2)
with wave.open("build/score.wav", "rb") as wav:
    assert wav.getnframes() == 44 * 48000
    original = np.frombuffer(wav.readframes(wav.getnframes()), dtype="<i2").reshape(-1, 2) / 32768
assert len(original) <= len(pcm) < len(original) + 1024
pcm = pcm[:len(original)]
assert np.isfinite(pcm).all() and np.abs(pcm).max() < 1
correlation = [np.corrcoef(pcm[:, i], original[:, i])[0, 1] for i in range(2)]
assert min(correlation) > .97, correlation
print("Corelația AAC cu mixul original la decalaj zero", np.round(correlation, 4))
for sec in [28, 36]:
    start = sec * 48000
    power = np.mean(pcm[start:start + 14400] ** 2, axis=0)
    delta = 10 * np.log10(power[0] / power[1])
    assert delta > 6, delta
    print(f"Confirmarea de la {sec} s • stânga +{delta:.1f} dB în primele 300 ms")

# Compare the exercise caption with its rendered template through the whole movie.
reference = Image.frombytes("RGBA", (1920, 1080), Path("build/badge.rgba").read_bytes()[8:])
small = reference.convert("RGB").resize((480, 270), Image.Resampling.LANCZOS).convert("L")
patch = np.s_[14:24, 28:109]
ref = np.asarray(small)[patch].astype(np.float32)
ref -= ref.mean()
ref /= np.linalg.norm(ref)
captions, differences = [], []
last = None
selected = [42, 172, 282, 408, 469, 514, 590, 650, 718, 831, 915, 996]
sheet = Image.new("RGB", (1440, 4 * 270))
with sp.Popen(ff + ["-i", movie, "-an", "-vf", "scale=480:270:flags=lanczos",
                    "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=sp.PIPE) as proc:
    for frame in range(1056):
        block = proc.stdout.read(480 * 270 * 3)
        assert len(block) == 480 * 270 * 3, frame
        thumb = Image.frombytes("RGB", (480, 270), block)
        if frame in (852, 876):
            # At 35.5 and 36.5 s, compare the cyan and mint icons, left and right.
            phones = np.asarray(thumb, dtype=np.float32)
            for x in (87, 392):
                area = phones[95:141, x - 24:x + 24]
                lit = area[(area[:, :, 1] > 185) & (area[:, :, 2] > 106)]
                assert len(lit) > 400, (frame, x)
                red, _, blue = lit.mean(axis=0)
                cyan = blue - red > 60
                assert cyan == (x == 392 or frame == 852), (frame, x, red, blue)
        if frame in selected:
            slot = selected.index(frame)
            sheet.paste(thumb, (480 * (slot % 3), 270 * (slot // 3)))
        grey = np.asarray(thumb.convert("L")).astype(np.float32)
        region = grey[patch]
        centered = region - region.mean()
        captions.append((centered * ref).sum() / max(np.linalg.norm(centered), .01))
        if last is not None:
            differences.append(np.abs(grey[35:] - last[35:]).mean())
        last = grey
    assert not proc.stdout.read(1)
    assert proc.wait() == 0
print("La 35,5 s ambele pictograme indică primirea. La 36,5 s doar A indică preluarea.")
print(f"1056 de cadre • corelație minimă a marcajului {min(captions):.3f} • variație medie minimă {min(differences):.3f}")
assert min(captions) > .86, np.argmin(captions)
assert min(differences) > .02, np.argmin(differences)
sheet.save(Path("build", stem + "-cadre.jpg"), quality=95, subsampling=0)
if not ALT:
    frame = sp.check_output(ff + ["-ss", "1.625", "-i", movie, "-vframes", "1", "-f",
                                  "rawvideo", "-pix_fmt", "rgb24", "-"])
    Image.frombytes("RGB", (w, h), frame).save("poster.jpg", quality=96, subsampling=0)
