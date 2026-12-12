"""Împachetează proba verificată, separat și împreună cu interfața stației."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

HERE = Path(__file__).resolve().parent
SOURCES = (
    "README.md", "PROBE.md", "porneste.py", "receptie.html", "receptie.css",
    "receptie.js", "cartografie.js", "exemplu.py", "simulare.js", "verifica.cjs",
    "arhiva.py", "panorama.png", "detaliu.png", "simultan.png",
)


def bundle(name, full):
    dest = HERE / "build" / name
    demo = HERE / "build" / "Voost.html"
    with ZipFile(dest, "w", compression=ZIP_DEFLATED, compresslevel=9) as output:
        if full:
            for file in SOURCES:
                output.write(HERE / file, "Voost/" + file)
        output.write(demo, "Voost/build/Voost.html" if full else "Voost.html")
    with ZipFile(dest) as archive:
        if archive.testzip() is not None:
            raise OSError("Arhivă deteriorată")
        for entry in archive.namelist():
            original = HERE / entry[6:] if full else demo
            if archive.read(entry) != original.read_bytes():
                raise OSError("Conținut diferit față de fișierul verificat")
    print(dest, dest.stat().st_size)


if __name__ == "__main__":
    bundle("Voost-proba.zip", False)
    bundle("Voost-receptie.zip", True)
