"""Fereastra din Chrome comandă stația BLE de pe același Mac, numai pe loopback."""
import json
import re
import threading
import time

if __package__:
    from .serve import local_console, show
else:
    from serve import local_console, show

server = show.server
BOARD = {
    "/harta": ("board.html", "text/html"),
    "/board.css": ("board.css", "text/css"),
    "/board.js": ("board.js", "text/javascript"),
}


def valid_view(view):
    if not isinstance(view, dict) or set(view) != {"radio", "ready", "total", "cards"}:
        return False
    if not isinstance(view["ready"], bool) or not isinstance(view["cards"], list):
        return False
    if not all(isinstance(view[k], str) and len(view[k]) <= 160 for k in ("radio", "total")):
        return False
    ids = set()
    for card in view["cards"]:
        if (not isinstance(card, list) or len(card) != 9
                or not all(isinstance(s, str) and len(s) <= 256 for s in card)
                or not card[0] or card[0] in ids or card[8] not in ("", "true")):
            return False
        ids.add(card[0])
    return True


class Screen(server.Handler):
    def do_GET(self):
        if not self.console():
            return self.respond(404)
        if self.path in BOARD:
            name, mime = BOARD[self.path]
            return self.respond(200, (server.HERE / "mac" / name).read_bytes(), mime)
        if self.path in ("/chrome", "/mentor"):
            page = server.ASSETS["/mentor"][0].read_bytes().decode()
            if self.path == "/chrome":
                page = re.sub(r'<script defer src="(?!/mentor\.js)[^"]+"></script>', '', page)
            return self.respond(200, page.replace('</head>', '<script defer src="/screen.js"></script></head>').encode(), "text/html")
        if self.path == "/screen.js":
            return self.respond(200, (server.HERE / "mac/screen.js").read_bytes(), "text/javascript")
        return super().do_GET()

    def do_POST(self):
        if self.path != "/screen" or not self.console():
            return self.respond(404)
        if self.headers.get_all("Origin") != ["http://" + self.server.authority]:
            return self.respond(403)
        try:
            msg = json.loads(self.read_body("application/json", 95000, "utf-8"))
            if not isinstance(msg, dict):
                raise ValueError
            with self.server.guard:
                now = time.monotonic()
                if now >= self.server.expiry:
                    self.server.pending = None
                if set(msg) == {"view"}:
                    view = msg["view"]
                    if not valid_view(view):
                        raise ValueError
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
                        if self.server.chrome.get(page) != totals:
                            print(page + " · cazuri %d · preluate %d · BLE %s" % totals, flush=True)
                            self.server.chrome[page] = totals
                    if msg:
                        key = msg["take"]
                        if not result or not isinstance(key, str) or not key or not any(
                                c[0] == key and c[6] for c in result["cards"]):
                            return self.respond(409)
                        if self.server.pending and self.server.pending != key:
                            return self.respond(409)
                        self.server.pending = key
                        self.server.expiry = now + 1.5
                else:
                    raise ValueError
            return self.respond(200, json.dumps(result).encode(), "application/json")
        except (ValueError, RecursionError):
            return self.respond(400)


def console(port=8788):
    desk = local_console(port)
    desk.RequestHandlerClass = Screen
    desk.guard = threading.Lock()
    desk.seen = float("-inf")
    desk.expiry = 0
    desk.chrome = {}
    desk.latest = desk.pending = None
    return desk


if __name__ == "__main__":
    with console() as service:
        print("Dispecerat · Chrome local · /harta și /chrome", flush=True)
        try:
            service.serve_forever()
        except KeyboardInterrupt:
            pass
