"""Interfața locală pentru Mac BLE. Un singur port și numai resursele paginii."""

from pathlib import Path
import sys

if __package__ and "." in __package__:
    from ..mentor import show
else:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from mentor import show


def local_console(port=8788):
    show.attach()
    return show.server.Server(None, port, operator=True, static_only=True)


if __name__ == "__main__":
    if sys.argv[1:] not in ([], ["--backup"]):
        sys.exit("Utilizare: python3 -B network/mac/serve.py [--backup]")
    with local_console(18788 if "--backup" in sys.argv else 8788) as desk:
        print(f"Exercițiu · Mac BLE · http://{desk.authority}/mentor#bluetooth", flush=True)
        try:
            desk.serve_forever()
        except KeyboardInterrupt:
            pass
