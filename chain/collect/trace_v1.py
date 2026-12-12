"""Contractul strict al exportului TraceLog v1, înainte de orice salvare."""

import io
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

# Folosim același cititor și generator ca raportul offline din acest proiect.
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "report"))
import diagnostic
import report

# TraceLog rotește după 4 MiB, cu cel mult o ultimă linie peste prag.
MAX_EXPORT = 2 * (4 * 1024 * 1024 + diagnostic.MAX_LINE)
FIELDS = diagnostic.V1_FIELDS

# Numai valorile emise de ChainService, BleRelay, Central și NetworkRoute.
# Un șir doar „printabil” poate conține date private.
STATUS = r"(0|-?[1-9][0-9]{0,9})"
CODES = {
    ("app", "start"): "ok",
    ("app", "route"): "depth_[23]",
    ("app", "status"): "loop|desk_ready|desk_wait|desk_stale|desk_cycle|desk_failed",
    ("app", "stop"): "service",
    ("in", "status"): "listen|ready|pending|permission|unsupported|disabled|retry|desk_readvertise",
    ("out", "status"): "dial|ready|permission|unsupported|disabled|retry",
    ("out", "signal"): diagnostic.RSSI_CODE,
    ("net", "status"): "wait|ready|retry",
    ("in", "receive"): "ok",
    ("in", "send"): "queued",
    ("in", "reply"): "ok",
    ("in", "release"): "freed",
    ("out", "release"): "ok",
    ("in", "return"): "queued",
    ("in", "connect"): "ok",
    ("in", "disconnect"): f"gatt_{STATUS}",
    ("in", "drop"): "no_peer_or_full|notify_rejected",
    ("in", "notify"): "notify_0",
    ("in", "error"): f"(?:advertise|notify)_(?:{STATUS}|timeout)|fragment_rejected|response_lost|register_timeout",
    ("out", "scan"): "start",
    ("out", "found"): "service|shortcut",
    ("out", "connect"): "ok",
    ("out", "disconnect"): f"gatt_{STATUS}",
    ("out", "discover"): "discover_0",
    ("out", "subscribe"): "(?:subscribe|renew)_0",
    ("out", "register"): "ok",
    ("out", "write"): "ok",
    ("out", "error"): f"gatt_timeout|scan_timeout|service_missing|peer_missing|(?:scan|discover|subscribe|renew|write)_{STATUS}",
    ("out", "drop"): "offline|queue_full",
    ("out", "send"): "offer",
    ("out", "reply"): "ok",
    ("net", "send"): "offer",
    ("net", "reply"): "ok",
    ("net", "drop"): "wrong_port",
}


class Problem(Exception):
    """Mesaj sigur pentru operator, fără erorile brute ale transportului."""


@dataclass
class Snapshot:
    data: bytes
    nodes: set
    newest: int
    skipped: int


def validate(data):
    if not isinstance(data, dict) or data.keys() != FIELDS:
        raise ValueError
    warnings = []
    e = diagnostic.parse(data, "", warnings)
    if warnings or not re.fullmatch("[0-9a-f]{8}-[0-9a-f]{3}", e.session):
        raise ValueError
    if not 1 <= e.seq < 2**31 or (e.seq == 1) != (e.event == "start"):
        raise ValueError
    if e.wall < 0 or e.ms > e.t or (not e.automatic and (e.node < e.size) != (e.mode == "hop")):
        raise ValueError
    mode = e.mode[5:] if e.automatic else e.mode
    if (e.side == "out" and mode != "hop") or (e.side == "net" and mode not in ("usb", "ip")):
        raise ValueError
    if e.code == "loop" and mode != "loop":
        raise ValueError
    pattern = CODES.get((e.side, e.event))
    match = pattern and re.fullmatch(pattern, e.code)
    if not match:
        raise ValueError
    if match.lastindex and not -(2**31) <= int(match[1]) < 2**31:
        raise ValueError
    if data["ref"] != e.ref or bool(e.ref) != (e.slot != -1):
        raise ValueError
    needs_frame = e.event in diagnostic.STEPS + ("write", "notify", "drop")
    if needs_frame and not e.ref:
        raise ValueError
    optional_frame = ((e.side, e.event) == ("out", "disconnect")
                      or e.code == "gatt_timeout" or e.code.startswith(("write_", "notify_")))
    if e.ref and not (needs_frame or optional_frame):
        raise ValueError
    has_port = e.event in diagnostic.STEPS or e.code in ("no_peer_or_full", "wrong_port")
    if has_port != (e.port != -1):
        raise ValueError
    return e


def snapshot(raw, since=0):
    """Recompune rândurile valide. Nu copiem niciodată ieșirea brută ADB."""
    if not raw:
        raise Problem("Export gol. Verifică aplicația și jurnalul de pe tabletă.")
    if len(raw) > MAX_EXPORT or not raw.endswith(b"\n"):
        raise Problem("Export prea mare sau întrerupt. Repetă citirea.")
    clean = bytearray()
    nodes = set()
    skipped = 0
    newest = 0
    for number, line in enumerate(io.BytesIO(raw), 1):
        try:
            if len(line) > diagnostic.MAX_LINE:
                raise ValueError
            row = json.loads(line.decode("utf-8"), object_pairs_hook=diagnostic.unique_keys)
            event = validate(row)
        except (ValueError, RecursionError):
            raise Problem(f"Linia {number} nu respectă jurnalul TraceLog v1. Repetă citirea.") from None
        if event.wall < since:
            # Păstrăm numerele de linie ale capturii pentru sursele din HTML.
            clean.extend(b"\n")
            skipped += 1
            continue
        newest = max(newest, event.wall)
        nodes.add(event.node)
        clean.extend(json.dumps(row, separators=(",", ":")).encode("ascii") + b"\n")
    return Snapshot(bytes(clean), nodes, newest, skipped)
