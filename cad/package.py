"""Împachetează livrabilele verificate și subsetul de surse necesar reproducerii."""

import argparse
import hashlib
import json
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile

from .model import ROOT, read

FESTIVAL = ROOT.parent / "festival"
SOURCE_FOLDERS = (
    "activitati",
    "arena",
    "coast",
    "design",
    "edge",
    "fronturi",
    "geo",
    "main",
    "project",
    "rides",
    "scale",
    "street",
    "tests",
    "urban",
    "viewer",
)
SOURCE_EXT = {".py", ".css", ".html", ".mjs", ".md", ".csv", ".txt", ".json", ".png"}
STUDIO = ["package.json", "package-lock.json", "geo.js", "OBSERVATII.md", "SURSE.md", "CONTRACT.md"]


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def sources():
    for folder in (ROOT, *(ROOT / name for name in SOURCE_FOLDERS)):
        for path in sorted(folder.iterdir()):
            if path.is_file() and not path.is_symlink() and path.suffix in SOURCE_EXT:
                yield path
    for name in STUDIO:
        yield FESTIVAL / name
    for path in sorted((FESTIVAL / "analiza").iterdir()):
        if path.suffix in {".json", ".md", ".py", ".mjs"}:
            yield path
    yield from sorted((FESTIVAL / "sectors").glob("*/*.md"))


def package(directory, proof):
    def copy(source, target):
        target = directory / target
        target.parent.mkdir(exist_ok=True, parents=True)
        copyfile(source, target)

    if not (directory / "Planse.pdf").is_file() or not (directory / "Atlas.html").is_file():
        raise ValueError("Lipsește atlasul")
    qa = read(proof)
    if len(qa) != 3 or any(q["errors"] for q in qa):
        raise ValueError("Control offline incomplet")
    check = {name: read(directory / (name + "-check.json")) for name in ("step", "dxf", "glb")}
    summary = read(directory / "summary.json")
    for edition, stats in summary["editions"].items():
        for q in qa:
            if q["july" if edition == "festival" else "summer"]["solids"] != stats["solids"]:
                raise ValueError("Control pe altă ediție")
        if (
            stats["solids"] != check["step"][edition]["readback"]["solids"]
            or stats["solids"] != check["glb"][edition]["solids"]
        ):
            raise ValueError(edition)
        if check["dxf"][edition]["blocks"] != stats["groups"]:
            raise ValueError(edition)
    for fmt, items in check.items():
        if len(list(directory.glob("*." + fmt))) + len(list((directory / "Proiect").glob("*." + fmt))) != len(
            items
        ):
            raise ValueError("Inventar diferit pentru " + fmt)
    copy(proof, "offline.json")
    copy(ROOT / "project/README.md", "Proiect/README.md")
    copy(ROOT / "CITESTE.md", "CITESTE.md")
    copy(FESTIVAL / "node_modules/three/LICENSE", "Licente/Three.txt")
    copy("/usr/share/doc/fonts-dejavu-core/copyright", "Licente/DejaVu.txt")
    for path in sources():
        copy(path, Path("Surse") / path.relative_to(ROOT.parent))

    manifest = directory / "SHA256SUMS"
    files = sorted(p for p in directory.rglob("*") if p.is_file() and p != manifest)
    manifest.write_text(
        "".join(f"{sha(p)}  {p.relative_to(directory).as_posix()}\n" for p in files), encoding="utf-8"
    )
    target = directory.parent / "Beach-Please-NIBIRU-CAD-2026.zip"
    tmp = target.with_suffix(".tmp")
    with ZipFile(tmp, "w", compression=ZIP_DEFLATED, compresslevel=5) as z:
        for path in [*files, manifest]:
            z.write(path, "Atlas/" + path.relative_to(directory).as_posix())
    with ZipFile(tmp) as z:
        if len(z.infolist()) != len(files) + 1 or z.testzip() is not None:
            raise OSError("Arhivă deteriorată")
    tmp.replace(target)
    target.with_suffix(".zip.sha256").write_text(f"{sha(target)}  {target.name}\n", encoding="ascii")
    print(json.dumps({fmt: len(rows) for fmt, rows in check.items()}))
    print(target, len(files) + 1, "fișiere", target.stat().st_size, "octeți")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, default=ROOT / "build/Atlas")
    cli.add_argument("--proof", type=Path, default=ROOT / "build/QA-final/offline.json")
    args = cli.parse_args()
    package(args.out.resolve(), args.proof.resolve())
