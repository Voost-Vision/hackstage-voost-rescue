"""Materiale statice ale galeriei. Rulare opțională, din copia locală."""
import argparse
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

KIT = Path(__file__).resolve().parent
ROOT = KIT.parents[1]
MINI = KIT / "mini"


def stage():
    # Alegerea variantei are nevoie de același document ca proiecția.
    # file:// nu permite controlul unei alte pagini printr-un iframe.
    source = (KIT.parent / "live/index.html").read_text(encoding="utf-8")
    page = (source.replace("base-uri 'none'", "base-uri 'self'")
            .replace("  <title>", '  <base href="../live/">\n  <title>')
            .replace("</head>", '  <script defer src="../kit/alege.js"></script>\n</head>')
            .replace("<html ", "<!-- Generat din live/index.html prin kit/materiale.py -->\n<html "))
    return page


def thumb(source, name, size, gravity="Center"):
    subprocess.run(["convert", str(source), "-resize", size + "^", "-gravity", gravity,
                    "-extent", size, "-strip", "-quality", "84", str(MINI / f"{name}.webp")],
                   check=True)


def miniatures():
    MINI.mkdir(exist_ok=True)
    (KIT / "build").mkdir(exist_ok=True)
    with TemporaryDirectory(dir=KIT / "build") as directory:
        def render(route, name, viewport, size):
            output = Path(directory) / "screen.png"
            output.unlink(missing_ok=True)
            subprocess.run([os.environ.get("CHROME", "google-chrome"), "--headless",
                            "--no-first-run", "--disable-background-networking", "--disable-sync",
                            "--disable-extensions", "--hide-scrollbars", "--force-device-scale-factor=1",
                            "--user-data-dir=" + directory, "--window-size=" + viewport,
                            "--virtual-time-budget=1200", "--screenshot=" + str(output),
                            ROOT.as_uri() + "/" + route], check=True, stderr=subprocess.PIPE)
            thumb(output, name, size, "North")

        for name in ("orbita", "atlas", "bilet", "ecou"):
            render(f"concepts/mobile/{name}/index.html", name, "390,844", "360x520")
        for name in ("harta", "lista", "pupitru"):
            render(f"concepts/operator/{name}/index.html", name, "1280,800", "544x306")
        render("desktop/index.html?simulare=1", "desktop", "1280,800", "544x306")
        render("lab/index.html", "lab", "1280,800", "640x360")

    for name, folder, focus in (("festival", "film/cinema", "North"),
                                ("macheta", "film/atlas", "East"),
                                ("proba", "film/proba", "East"),
                                ("studio", "festival", "Center")):
        thumb(ROOT / folder / "poster.jpg", name, "640x360" if name == "studio" else "544x306", focus)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mini", action="store_true", help="Refă și miniaturile cu Chrome și ImageMagick")
    parser.add_argument("--check", action="store_true", help="Verifică sincronizarea fără a scrie fișiere")
    options = parser.parse_args()
    output = KIT / "scena.html"
    if options.check:
        if output.read_text(encoding="utf-8") != stage():
            raise SystemExit("Proiecția s-a schimbat. Rulează python3 presentation/kit/materiale.py")
    else:
        output.write_text(stage(), encoding="utf-8")
        if options.mini:
            miniatures()
