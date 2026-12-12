"""Bundle the 3D geometry, print atlas and interface in a self-contained HTML file."""
import base64
import gzip
import io
import json
import os
from pathlib import Path
import subprocess
from PIL import Image

os.chdir(Path(__file__).resolve().parent)
build=Path("build")
subprocess.run(["build/atlas","--orbit"],check=True)
atlas=Image.new("RGB",(3840,3072))
for k in range(1,19):
    with (build/("deck.rgb" if k==1 else f"{k}.rgb")).open("rb") as f:
        w,h=map(int,f.readline().split())
        im=Image.frombytes("RGB",(w,h),f.read())
    atlas.paste(im.resize((760,760),Image.Resampling.LANCZOS),(k%5*768+4,k//5*768+4))
png=io.BytesIO()
atlas.save(png,format="PNG")
data=(build/"scene.bin").read_bytes()
offsets=[int(x) for x in (build/"offsets.txt").read_text().split()]
assert len(offsets)==9 and all(i%3==0 for i in offsets)
assert all(a<b for a,b in zip(offsets,offsets[1:]))
assert offsets[-1]*14==len(data)
text=Path("explore.in.html").read_text()
for key,value in [
    ("__OFFSETS__",json.dumps(offsets)),
    ("__TEXTURE__",base64.b64encode(png.getvalue()).decode()),
    ("__MODEL__",base64.b64encode(gzip.compress(data,compresslevel=3,mtime=0)).decode())
]:
    assert text.count(key)==1
    text=text.replace(key,value)
(build/"atlas.html").write_text(text)
print(f"Atlas · {offsets[1]//3} triunghiuri fixe · {len(text.encode()):,} octeți")
