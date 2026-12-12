"""Pregătește o probă portabilă din fișierele instalate local în proiect."""
import argparse
import base64
import gzip
import json
import math
import re
from porneste import HERE, project, station

CONTROLS = """
  <section id="test" aria-label="Simulare locală">
    <strong id="phone0">Telefon A</strong><strong id="phone1">Telefon B</strong>
    <button id="stop" disabled>Oprește releul</button>
    <button id="without">B fără poziție</button>
    <button id="restart">Reia proba</button>
  </section>
"""
STYLE = """
#test { display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center; background:var(--sand);
 padding:8px var(--g); font-size:13px; color:var(--caution); border-top:1px solid var(--rule) }
#test button { padding:7px 12px; background:var(--paper); color:var(--ink); font-weight:600; border-radius:8px; box-shadow:var(--shadow) }
#test button:hover { color:var(--accent) }
#test button:first-of-type { margin-left:auto }
@media(max-width:900px) { #test { font-size:12px; justify-content:space-between; gap:8px } #test button { padding:6px } #test button:first-of-type { margin-left:0 } }
"""


def pack(root):
    atlas = station(root).Atlas()
    if not atlas.bounds:
        raise SystemExit("Atlasul stației nu este pregătit.")
    tiles = {}
    # Doar cele patru dale care încadrează cele două alerte inventate.
    for x in (9379, 9380):
        for y in (5929, 5930):
            data = atlas.tile(14, x, y)
            if not data:
                raise SystemExit("Lipsește zona exemplului din atlas.")
            tiles[f"/atlas/14/{x}/{y}.pbf"] = base64.b64encode(gzip.compress(data, mtime=0)).decode()

    def corner(x, y):
        return [360*x/16384-180, math.degrees(math.atan(math.sinh(math.pi*(1-y/8192))))]

    bounds = corner(9379, 5931) + corner(9381, 5929)
    html = (HERE / "receptie.html").read_text(encoding="utf-8")
    html = re.sub(r'  <(?:script defer src|link rel="stylesheet" href)="[^"]+">(?:</script>)?\n', '', html)
    html = html.replace('id="sim" hidden', 'id="sim"').replace('<footer>', CONTROLS + '<footer>')
    html = html.replace('<title>Dispecerat', '<title>Simulare locală · Dispecerat')
    read = lambda path: path.read_text(encoding="utf-8")
    css = read(atlas.path / "ol.css") + read(HERE / "receptie.css") + STYLE
    policy = """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">"""
    html = html.replace("</head>", policy + "\n<style>" + css + "</style></head>")
    scripts = [
        "/* OpenLayers 10.11.0\n" + read(atlas.path / "ol-license.txt") + "*/\n" + read(atlas.path / "ol.js"),
        "globalThis.offlineBounds = " + json.dumps(bounds) + ";globalThis.extras = " + json.dumps(tiles) + ";",
        read(root / "web/mesh.js"), read(HERE / "simulare.js"), read(HERE / "cartografie.js"), read(HERE / "receptie.js"),
    ]
    content = "\n".join("<script>\n" + js.replace("</script", "<\\/script") + "\n</script>" for js in scripts)
    output = HERE / "build" / "Voost.html"
    output.parent.mkdir(exist_ok=True)
    output.write_text(html.replace("</body>", content + "\n</body>"), encoding="utf-8")
    print(output)


if __name__ == "__main__":
    from pathlib import Path
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proiect", type=Path, default=project())
    pack(parser.parse_args().proiect.resolve())
