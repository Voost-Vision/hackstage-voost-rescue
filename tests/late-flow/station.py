"""Stația de exercițiu, fără pachet stradal, cât timp este deschis canalul Node."""
from functools import partial
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from threading import Thread

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from network.mac import screen


with TemporaryDirectory() as empty:
    # Nici dacă există un pachet în build/ nu-l deschidem în această probă.
    screen.Atlas = partial(screen.Atlas, Path(empty))
    with screen.console(0) as desk:
        host, port = desk.server_address
        assert host == "127.0.0.1" and port and desk.atlas.bounds is None
        Thread(target=desk.serve_forever, args=(0.05,), daemon=True).start()
        print(port, flush=True)
        sys.stdin.read()
        desk.shutdown()
