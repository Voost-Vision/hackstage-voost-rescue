"""Aceeași stație, cu o adresă opțională pentru proiecție pe portul operatorului."""

from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
if __package__ and "." in __package__:
    from .. import server
else:
    sys.path.insert(0, str(HERE.parent))
    import server


class Projection:
    def read_bytes(self):
        page = server.ASSETS["/"][0].read_text(encoding="utf-8")
        # Consola are nevoie de ambele noduri chiar și la proiecție. Le ascundem
        # înainte de încărcarea CSS/JS, inclusiv dacă unul dintre fișiere lipsește.
        start = page.index("<h2>Telefoane de probă</h2>")
        end = page.index('<p class="fine">', start)
        private = page[start:end]
        if any(f'id="code{i}"' not in private for i in (0, 1)):
            raise ValueError("Verifică zona codurilor înainte de proiecție.")
        page = page[:start] + "<div hidden inert>" + private + "</div>" + page[end:]
        return page.replace("</head>", """
  <link rel="stylesheet" href="/mentor.css">
  <script defer src="/mentor.js"></script>
</head>""").encode()


def attach():
    server.ASSETS.update({
        "/mentor": (Projection(), "text/html"),
        "/mentor.css": (HERE / "mentor.css", "text/css"),
        "/mentor.js": (HERE / "mentor.js", "text/javascript"),
    })


if __name__ == "__main__":
    attach()
    server.main()
