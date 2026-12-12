#!/usr/bin/env python3
"""Configurează prin USB o singură Sunmi V2 pentru diagnosticul Voost."""

import base64
import os
import re
import subprocess
import sys
import time
from dataclasses import dataclass


HUB = "content://ro.voost.hub.logs"
V2 = "content://ro.voost.chain.logs"
MODELS = {
    "motorola_edge_50_ultra": HUB,
    "v2": V2,
    "sunmi_v2": V2,
    "sunmi-v2": V2,
}
STATES = {
    "CONNECTED": "Motorola confirmă conexiunea.",
    "AWAITING": "Motorola așteaptă tableta.",
    "STARTING": "Conexiunea este în curs de pornire.",
    "OFFLINE": "Tableta este deconectată.",
    "FAILED": "Conexiunea a eșuat.",
    "STOPPED": "Diagnosticul este oprit.",
}
USAGE = "Utilizare: setup.py [--status | --stop] N   (N = 1, 2 sau 3)"
USB_ERROR = "Verifică modelele, cablurile USB și autorizarea ADB a aparatelor."
INVALID = "Răspuns neașteptat. Verifică aplicațiile de diagnostic."
EXPIRED = "Timpul de așteptare a expirat. Verifică starea pe Motorola."
COMMAND_LIMIT = 10
CONNECT_LIMIT = 45


class Failure(Exception):
    """Conține exclusiv mesaje locale destinate operatorului."""


def remaining(deadline):
    seconds = deadline - time.monotonic()
    if seconds <= 0:
        raise Failure(EXPIRED)
    return seconds


def adb(*args, deadline=None):
    # Folosim serverul local chiar dacă terminalul indică alt calculator.
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(("ADB_", "ANDROID_ADB_")) and k != "ANDROID_SERIAL"}
    env["ADB_MDNS_AUTO_CONNECT"] = "0"
    timeout = COMMAND_LIMIT if deadline is None else min(COMMAND_LIMIT, remaining(deadline))
    try:
        result = subprocess.run(
            ["adb", *args], env=env, stdin=subprocess.DEVNULL,
            capture_output=True, timeout=timeout, shell=False,
        )
    except subprocess.TimeoutExpired:
        raise Failure(EXPIRED) from None
    except (OSError, subprocess.SubprocessError):
        raise Failure("Nu pot rula ADB. Verifică instalarea și conexiunea USB.") from None
    if deadline is not None:
        remaining(deadline)
    # La inventariere, ADB poate anunța pornirea serverului local pe stderr.
    if result.returncode or (args[0] == "-s" and result.stderr.strip()):
        raise Failure("Comanda ADB a eșuat. Verifică legătura USB și aplicațiile.")
    try:
        return result.stdout.decode("ascii")
    except UnicodeError:
        raise Failure(INVALID) from None


@dataclass(frozen=True, repr=False)
class Device:
    serial: str
    model: str
    usb: str
    transport: str


def inventory(deadline=None):
    lines = adb("devices", "-l", deadline=deadline).splitlines()
    if not lines or lines[0].strip() != "List of devices attached":
        raise Failure(USB_ERROR)
    devices = {}
    for line in lines[1:]:
        if not line.strip():
            continue
        parts = line.split()
        if len(parts) < 4 or parts[1] != "device":
            raise Failure(USB_ERROR)
        serial = parts[0]
        if (not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]*", serial)
                or serial.lower().startswith("emulator-")
                or serial.lower().endswith("._tcp")):
            raise Failure(USB_ERROR)
        fields = {}
        for item in parts[2:]:
            key, _, value = item.partition(":")
            if not key or not value or key in fields:
                raise Failure(USB_ERROR)
            fields[key] = value
        model = fields.get("model", "").lower()
        role = MODELS.get(model)
        usb = fields.get("usb", "")
        transport = fields.get("transport_id", "")
        if (role is None or role in devices
                or not re.fullmatch(r"[0-9][a-zA-Z0-9.-]*", usb)
                or (transport and not re.fullmatch(r"[1-9][0-9]*", transport))):
            raise Failure(USB_ERROR)
        for other in devices.values():
            if (other.serial == serial or other.usb == usb
                    or (transport and other.transport == transport)):
                raise Failure(USB_ERROR)
        devices[role] = Device(serial, model, usb, transport)
    return devices


BUNDLE = re.compile(
    r"(?:Result[ \t]*:[ \t]*)?Bundle[ \t]*\[[ \t]*\{[ \t]*"
    r"voost[ \t]*=[ \t]*([A-Za-z0-9_.-]{1,1032})[ \t]*\}[ \t]*\]"
)


def call(devices, role, method, argument, deadline=None):
    if role not in devices or inventory(deadline) != devices:
        raise Failure(USB_ERROR)
    output = adb(
        "-s", devices[role].serial, "shell", "content", "call",
        "--uri", role, "--method", method, "--arg", argument, deadline=deadline,
    )
    match = BUNDLE.fullmatch(output.strip(" \t\r\n"))
    if not match:
        raise Failure(INVALID)
    return match[1]


def envelope(value, kind, slot):
    prefix = f"{kind}.{slot}."
    payload = value[len(prefix):]
    if (not value.startswith(prefix) or not re.fullmatch(r"[A-Za-z0-9_-]{60,1024}", payload)
            or len(payload) % 4 == 1):
        raise Failure(INVALID)
    decoded = base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4))
    if base64.urlsafe_b64encode(decoded).rstrip(b"=") != payload.encode("ascii"):
        raise Failure(INVALID)
    return value


def state(devices, slot, deadline=None):
    value = call(devices, HUB, "state", slot, deadline)
    if value not in STATES:
        raise Failure(INVALID)
    return value


def configure(devices, slot):
    if HUB not in devices or V2 not in devices:
        raise Failure(USB_ERROR)
    request = envelope(call(devices, V2, "request", slot), "RQ1", slot)
    invite = envelope(call(devices, HUB, "enroll", request), "JOIN1", slot)
    if call(devices, V2, "apply", invite) != "STARTING":
        raise Failure(INVALID)

    deadline = time.monotonic() + CONNECT_LIMIT
    while True:
        current = state(devices, slot, deadline)
        if current in ("CONNECTED", "FAILED", "STOPPED"):
            return current
        time.sleep(min(1, remaining(deadline)))


def main(args):
    if args in (["--help"], ["-h"]):
        print(USAGE)
        return 0
    if (not args or args[-1] not in ("1", "2", "3")
            or args[:-1] not in ([], ["--status"], ["--stop"])):
        print(USAGE, file=sys.stderr)
        return 2
    slot = args[-1]
    try:
        devices = inventory()
        if args[0] == "--stop":
            if call(devices, V2, "stop", slot) != "STOPPED":
                raise Failure(INVALID)
            print("Tableta a confirmat oprirea diagnosticului.")
            return 0
        current = state(devices, slot) if args[0] == "--status" else configure(devices, slot)
        print(STATES[current])
        return 0 if current == "CONNECTED" else 1
    except Failure as error:
        print(error, file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("Operație întreruptă. Verifică starea înainte de a continua.", file=sys.stderr)
        return 130


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
