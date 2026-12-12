"""Pornește serviciul original al stației cu trei vizualizări suplimentare."""
import argparse
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent


def project():
    local = HERE.parents[2]
    if (local / "network/mac/maps/atlas.py").is_file():
        return local
    # Unele ramuri pentru interfață preced integrarea hărții în stație.
    try:
        worktrees = subprocess.check_output(
            ["git", "-C", str(local), "worktree", "list", "--porcelain"],
            stderr=subprocess.DEVNULL, text=True)
    except (OSError, subprocess.CalledProcessError):
        return local
    for block in worktrees.split("\n\n"):
        if "branch refs/heads/demo/releu-android" in block.splitlines():
            return Path(block.splitlines()[0][len("worktree "):])
    return local


def station(root):
    root = root.resolve()
    if not (root / "network/mac/maps/atlas.py").is_file():
        sys.exit("Lipsește stația geografică. Indică prin --proiect copia Voost cu network/mac/maps.")
    sys.path.insert(0, str(root))
    from network.mac import screen
    if not hasattr(screen, "valid_fix") or not screen.valid_fix(None):
        sys.exit("Este necesară stația cu formatul geo-1.")
    return screen


def attach(screen):
    screen.server.ASSETS.update({
        "/receptie": (HERE / "receptie.html", "text/html"),
        "/receptie.css": (HERE / "receptie.css", "text/css"),
        "/receptie.js": (HERE / "receptie.js", "text/javascript"),
        "/cartografie.js": (HERE / "cartografie.js", "text/javascript"),
    })


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proiect", type=Path, default=project())
    parser.add_argument("--port", type=int, default=8788)
    args = parser.parse_args()
    screen = station(args.proiect)
    attach(screen)
    try:
        service = screen.console(args.port)
    except OSError as exc:
        parser.error(f"Serviciul local nu a pornit ({exc}). Folosește o singură instanță a stației.")
    with service:
        print(f"Exercițiu · http://{service.authority}/receptie#panorama", flush=True)
        if not service.atlas.bounds:
            print("Atlas indisponibil. Stația poate primi în continuare cazuri.", flush=True)
        try:
            service.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
