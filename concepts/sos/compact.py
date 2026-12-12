"""Pregătește copia pentru transfer lent, păstrând toate fișierele executabile."""
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

from PIL import Image

root = Path(__file__).resolve().parent
screens = {"panorama.png", "detaliu.png", "dispecerat.png"}
with ZipFile(root / "Voost-SOS.zip") as full, ZipFile(root / "Voost-SOS-mic.zip", "w") as small:
    small.comment = full.comment
    for entry in full.infolist():
        content = full.read(entry)
        if entry.filename.endswith(".png"):
            if Path(entry.filename).name not in screens:
                continue
            with Image.open(BytesIO(content)) as image:
                image.thumbnail((960, 600), Image.Resampling.LANCZOS)
                output = BytesIO()
                image.quantize(colors=128).save(output, "PNG", optimize=True)
                content = output.getvalue()
        small.writestr(entry.filename, content, compress_type=ZIP_DEFLATED, compresslevel=9)

with ZipFile(root / "Voost-SOS.zip") as full, ZipFile(root / "Voost-SOS-mic.zip") as small:
    assert small.testzip() is None
    assert {Path(f).name for f in small.namelist() if f.endswith(".png")} == screens
    for path in full.namelist():
        if not path.endswith(".png"):
            assert full.read(path) == small.read(path), path
