"""Fereastra din Chrome comandă stația BLE de pe același Mac, numai pe loopback."""
import json
import math
import re
import threading
import time

if __package__:
    from .serve import local_console, show
    from .maps.atlas import Atlas
else:
    from serve import local_console, show
    from maps.atlas import Atlas

server = show.server
# Publicăm întreaga rundă, inclusiv fișele preluate și pozițiile completate.
MAX_SCREEN_BYTES = 1 << 20
MAX_CARDS = 4096
POST_SECONDS = 1.4  # aceeași durată ca în exchange.js
BOARD = {
    "/harta": ("board.html", "text/html"),
    "/board.css": ("board.css", "text/css"),
    "/streets.js": ("maps/streets.js", "text/javascript"),
    "/streets.css": ("maps/streets.css", "text/css"),
}


def valid_fix(fix, *, late=False):
    if fix is None:
        return not late
    fields = {"lat", "lon", "accuracy", "ageMs"}
    if late:
        fields.add("delayMs")
    return (isinstance(fix, dict) and set(fix) == fields
            and all(type(v) in (int, float) and -1e9 < v < 1e9 and math.isfinite(v) for v in fix.values())
            and abs(fix["lat"]) <= 90 and abs(fix["lon"]) <= 180
            and 0 < fix["accuracy"] <= 107374182.3
            and type(fix["ageMs"]) is int and 0 <= fix["ageMs"] <= 30000
            and (not late or type(fix["delayMs"]) is int and 0 <= fix["delayMs"] <= 30000))


def valid_view(view):
    if not isinstance(view, dict) or set(view) != {"radio", "ready", "total", "cards"}:
        return False
    if (not isinstance(view["ready"], bool) or not isinstance(view["cards"], list)
            or len(view["cards"]) > MAX_CARDS):
        return False
    if not all(isinstance(view[k], str) and len(view[k]) <= 160 for k in ("radio", "total")):
        return False
    ids = set()
    for card in view["cards"]:
        # 9 câmpuri pentru reper, apoi punctul inițial sau null. Numai
        # după null putem primi al unsprezecelea câmp, poziția ulterioară.
        if (not isinstance(card, list) or len(card) not in (9, 10, 11)
                or not all(isinstance(s, str) and len(s) <= 256 for s in card[:9])
                or (len(card) == 10 and not valid_fix(card[9]))
                or (len(card) == 11 and (card[9] is not None or not valid_fix(card[10], late=True)))
                or not card[0] or card[0] in ids or card[8] not in ("", "true")):
            return False
        ids.add(card[0])
    return True


class Screen(server.Handler):
    def read_message(self):
        # Cititorul comun admite cinci cifre în Content-Length. Numai /screen
        # are nevoie de mai mult, cu aceleași restricții pentru tip și lungime.
        lengths = self.headers.get_all("Content-Length", [])
        types = self.headers.get_all("Content-Type", [])
        if ("Transfer-Encoding" in self.headers or len(lengths) != 1
                or not re.fullmatch(r"[0-9]{1,7}", lengths[0])
                or len(types) != 1 or types[0].split(";", 1)[0].strip().lower() != "application/json"):
            raise ValueError
        size = int(lengths[0])
        if not 0 < size <= MAX_SCREEN_BYTES:
            raise ValueError
        body = self.rfile.read(size)
        if len(body) != size:
            raise ValueError
        return json.loads(body.decode("utf-8"))

    def do_GET(self):
        if not self.console():
            return self.respond(404)
        if self.path.startswith("/atlas/"):
            return self.server.atlas.serve(self)
        if self.path in BOARD:
            name, mime = BOARD[self.path]
            return self.respond(200, (server.HERE / "mac" / name).read_bytes(), mime)
        if self.path in ("/chrome", "/mentor"):
            page = server.ASSETS["/mentor"][0].read_bytes().decode()
            if self.path == "/chrome":
                page = re.sub(r'<script defer src="(?!/mentor\.js)[^"]+"></script>', '', page)
            return self.respond(200, page.replace('</head>', '<script defer src="/screen.js"></script></head>').encode(), "text/html")
        if self.path in ("/screen.js", "/board.js"):
            root = server.HERE / "mac"
            # Același termen și aceeași anulare în ambele pagini, fără un
            # al doilea schimb HTTP la pornire. Funcțiile rămân locale.
            code = (root / "exchange.js").read_bytes() + b"\n" + (root / self.path[1:]).read_bytes()
            return self.respond(200, b"(() => {\n" + code + b"\n})();", "text/javascript")
        return super().do_GET()

    def do_POST(self):
        if self.path != "/screen" or not self.console():
            return self.respond(404)
        if self.headers.get_all("Origin") != ["http://" + self.server.authority]:
            return self.respond(403)
        try:
            deadline = time.monotonic() + POST_SECONDS
            msg = self.read_message()
            if not isinstance(msg, dict) or ("view" in msg and not valid_view(msg["view"])):
                raise ValueError
            with self.server.guard:
                now = time.monotonic()
                # O cerere completată după expirare nu înlocuiește starea
                # curentă și nu pornește un nou interval de preluare.
                if now >= deadline:
                    raise ValueError
                if now >= self.server.expiry:
                    self.server.pending = None
                if set(msg) == {"view"}:
                    view = msg["view"]
                    if not self.server.geo_publisher and self.headers.get("X-Voost-Format") == "geo-1":
                        self.server.geo_publisher = True
                        print("Stație · format SOS geografic", flush=True)
                    self.server.latest = view
                    self.server.seen = now
                    key = self.server.pending
                    result = {"take": key if key and any(c[0] == key and c[6] for c in view["cards"]) else None}
                    self.server.pending = None
                elif not msg or set(msg) == {"take"}:
                    fresh = now - self.server.seen < 2
                    result = self.server.latest if fresh else None
                    if not msg and result and "Chrome/" in self.headers.get("User-Agent", ""):
                        totals = (len(result["cards"]), sum(not c[6] for c in result["cards"]), result["ready"])
                        page = "Hartă" if self.headers.get("X-Voost-View") == "harta" else "Chrome"
                        if (page == "Hartă" and not self.server.geo_reader
                                and self.headers.get("X-Voost-Format") == "geo-1"):
                            self.server.geo_reader = True
                            print("Hartă · afișare SOS geografic", flush=True)
                        if self.server.chrome.get(page) != totals:
                            print(page + " · cazuri %d · preluate %d · BLE %s" % totals, flush=True)
                            self.server.chrome[page] = totals
                    if msg:
                        key = msg["take"]
                        if (not result or not isinstance(key, str) or not key
                                or self.server.pending not in (None, key)
                                or not any(c[0] == key and c[6] for c in result["cards"])):
                            result = None
                        else:
                            self.server.pending = key
                            self.server.expiry = now + 1.5
                else:
                    raise ValueError
            if "take" in msg and result is None:
                return self.respond(409)
            return self.respond(200, json.dumps(result, separators=(",", ":")).encode(), "application/json")
        except (ValueError, RecursionError):
            return self.respond(400)


def console(port=8788):
    desk = local_console(port)
    desk.RequestHandlerClass = Screen
    desk.atlas = Atlas()
    desk.guard = threading.Lock()
    desk.seen = float("-inf")
    desk.expiry = 0
    desk.chrome = {}
    desk.geo_reader = desk.geo_publisher = False
    desk.latest = desk.pending = None
    return desk


if __name__ == "__main__":
    with console() as service:
        print("Dispecerat · Chrome local · /harta și /chrome", flush=True)
        try:
            service.serve_forever()
        except KeyboardInterrupt:
            pass
