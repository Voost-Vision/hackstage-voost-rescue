"""Releu opac HTTP pentru exercițiul Voost. Consola are propriul port local."""

import argparse
import ipaddress
import json
import re
import secrets
import socketserver
import ssl
import threading
import time
from http.server import BaseHTTPRequestHandler
from pathlib import Path


LOCAL = "127.0.0.1"
PRIVATE = tuple(map(ipaddress.IPv4Network, ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")))
PACKET = re.compile(r"[A-Za-z0-9+/]{62}==")
LIMIT = 32  # per telefon
TTL = 150  # secunde de la ultima încercare
HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "web"
ASSETS = {
    "/": (HERE / "index.html", "text/html"),
    "/console.js": (HERE / "console.js", "text/javascript"),
    "/desk.js": (HERE / "desk.js", "text/javascript"),
    "/fast.js": (HERE / "fast" / "fast.js", "text/javascript"),
    "/console.css": (HERE / "console.css", "text/css"),
    "/mesh.js": (WEB / "mesh.js", "text/javascript"),
    "/style.css": (WEB / "style.css", "text/css"),
    "/desktop/transport.js": (HERE.parent / "desktop" / "transport.js", "text/javascript"),
}


def private(address):
    ip = ipaddress.IPv4Address(address)
    if not any(ip in network for network in PRIVATE):
        raise ValueError("Adresa LAN trebuie să fie o adresă IPv4 privată.")
    return str(ip)


def parse_sync(body):
    message = json.loads(body)
    if not isinstance(message, dict):
        raise ValueError
    action, answers = message.get("action"), message.get("answers")
    if action not in ("poll", "refresh", "reset") or not isinstance(answers, dict):
        raise ValueError
    if len(answers) > 2 * LIMIT or (action != "poll" and answers):
        raise ValueError
    for ticket, reply in answers.items():
        if not re.fullmatch(r"[0-9a-f]{24}", ticket):
            raise ValueError
        if reply is not None and (not isinstance(reply, str) or not PACKET.fullmatch(reply)):
            raise ValueError
    return action, answers


class Mailbox:
    """Cheia este (slot, pachet). Numai browserul recunoaște cazul din pachet."""

    def __init__(self, clock=time.monotonic):
        self.lock = threading.Lock()
        self.slots = [{}, {}]
        self.clock = clock

    def _expire(self, queue, now):
        for packet, entry in list(queue.items()):
            if now - entry["last"] >= TTL:
                del queue[packet]

    def submit(self, slot, packet):
        with self.lock:
            queue = self.slots[slot]
            now = self.clock()
            self._expire(queue, now)
            # Păstrăm în ordine ultimele încercări, inclusiv copiile.
            entry = queue.pop(packet, None)
            if entry is None:
                if len(queue) == LIMIT:
                    del queue[next(iter(queue))]
                entry = {"ticket": secrets.token_hex(12), "reply": None}
            entry["last"] = now
            queue[packet] = entry
            return entry["reply"]

    def sync(self, action, answers):
        with self.lock:
            if action == "reset":
                self.slots = [{}, {}]
                return []
            pending = []
            now = self.clock()
            for slot, queue in enumerate(self.slots):
                self._expire(queue, now)
                for packet, entry in list(queue.items()):
                    if action == "refresh":
                        # Un răspuns întârziat nu poate suprascrie noua preluare.
                        entry.update(ticket=secrets.token_hex(12), reply=None)
                    if entry["reply"] is not None:
                        continue
                    ticket = entry["ticket"]
                    if ticket in answers:
                        if answers[ticket] is None:  # respins de Mesh.Desk
                            del queue[packet]
                        else:
                            entry["reply"] = answers[ticket]
                    else:
                        pending.append({"ticket": ticket, "slot": slot, "packet": packet})
            return pending


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Fără jurnal de cereri, adrese sau pachete.

    def respond(self, status, body=b"", mime="text/plain"):
        self.send_response(status)
        binary = mime == "application/vnd.mapbox-vector-tile"
        self.send_header("Content-Type", mime if binary or mime == "text/plain" else mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; "
                         "style-src 'self'; connect-src 'self'; img-src data:; "
                         "base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

    def console(self):
        return (self.server.operator and self.client_address[0] == LOCAL
                and self.headers.get_all("Host") == [self.server.authority])

    def do_GET(self):
        if not self.console() or self.path not in ASSETS:
            return self.respond(404)
        path, mime = ASSETS[self.path]
        self.respond(200, path.read_bytes(), mime)

    def read_body(self, mime, maximum, encoding="ascii"):
        lengths = self.headers.get_all("Content-Length", [])
        if ("Transfer-Encoding" in self.headers or len(lengths) != 1
                or not re.fullmatch(r"[0-9]{1,5}", lengths[0])
                or int(lengths[0]) > maximum
                or len(self.headers.get_all("Content-Type", [])) != 1
                or self.headers["Content-Type"].split(";", 1)[0].strip().lower() != mime):
            raise ValueError
        size = int(lengths[0])
        body = self.rfile.read(size)
        if len(body) != size:
            raise ValueError
        return body.decode(encoding)

    def do_POST(self):
        if self.server.static_only:
            return self.respond(404)
        try:
            if self.server.operator:
                if not self.console() or self.path != "/v1/desk":
                    return self.respond(404)
                if self.headers.get_all("Origin") != ["http://" + self.server.authority]:
                    return self.respond(403)
                action, answers = parse_sync(self.read_body("application/json", 8192))
                work = self.server.box.sync(action, answers)
                return self.respond(200, json.dumps(work).encode(), "application/json")

            route = re.fullmatch(r"/v1/alert/([01])", self.path)
            if not route:
                return self.respond(404)
            packet = self.read_body("text/plain", 64)
            if not PACKET.fullmatch(packet):
                raise ValueError
            reply = self.server.box.submit(int(route[1]), packet)
            if reply is None:
                return self.respond(202)
            self.respond(200, reply.encode("ascii"))
        except (ValueError, RecursionError):
            self.respond(400)


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 16

    def __init__(self, box, port, *, operator=False, lan=None, tls=None, static_only=False):
        if static_only and not operator:
            raise ValueError("Pagina locală de exercițiu necesită portul operatorului.")
        self.operator = operator
        self.static_only = static_only
        self.box = box
        self.tls = tls
        self.workers = threading.BoundedSemaphore(16)
        if not operator:
            # Copiile pot sosi deodată. Coada TCP nu mărește numărul de fire active.
            self.request_queue_size = 64
        host = LOCAL if operator or lan is None else private(lan)
        super().__init__((host, port), Handler)
        self.authority = "%s:%d" % self.server_address

    def verify_request(self, request, client_address):
        if self.server_address[0] == LOCAL:
            return client_address[0] == LOCAL
        try:
            return bool(private(client_address[0]))
        except ValueError:
            return False

    def process_request(self, request, client_address):
        if not self.workers.acquire(blocking=False):
            # Doar releele pot aștepta puțin să se elibereze un loc.
            if self.operator or not self.workers.acquire(timeout=0.020):
                return self.shutdown_request(request)
        try:
            super().process_request(request, client_address)
        except Exception:
            # Dacă firul nu a pornit, nu va putea elibera locul.
            self.workers.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            request.settimeout(4)
            if self.tls:
                request = self.tls.wrap_socket(request, server_side=True)
            self.finish_request(request, client_address)
        except OSError:
            pass  # Deconectare, expirare sau negociere TLS întreruptă.
        finally:
            try:
                self.shutdown_request(request)
            finally:
                self.workers.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8787, help="port pentru telefoane")
    parser.add_argument("--console-port", type=int, default=8788, help="portul consolei locale")
    parser.add_argument("--lan", type=private, metavar="IPv4", help="IP privat al PC-ului pentru telefoane")
    parser.add_argument("--cert", help="lanț de certificate PEM pentru telefoane")
    parser.add_argument("--key", help="cheia PEM corespunzătoare certificatului")
    args = parser.parse_args()
    if bool(args.cert) != bool(args.key):
        parser.error("--cert și --key se folosesc împreună")
    if not all(0 <= port <= 65535 for port in (args.port, args.console_port)):
        parser.error("port invalid")
    tls = None
    if args.cert:
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(args.cert, args.key)

    box = Mailbox()
    with Server(box, args.port, lan=args.lan, tls=tls) as phones, \
            Server(box, args.console_port, operator=True) as desk:
        print(f"Exercițiu · Consolă pe PC   http://{desk.authority}/")
        print(f"Telefoane   {'https' if tls else 'http'}://{phones.authority}", flush=True)
        worker = threading.Thread(target=phones.serve_forever, daemon=True)
        worker.start()
        try:
            desk.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            phones.shutdown()


if __name__ == "__main__":
    main()
