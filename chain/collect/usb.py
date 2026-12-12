"""Singurele operații ADB ale colectorului. Datele de identificare rămân în memorie."""

import os
import re
import selectors
import subprocess
import time

from trace_v1 import MAX_EXPORT, Problem

URI = "content://ro.voost.chain.logs/events"
TIMEOUT = 30


def read_output(proc, deadline, limit, exporting):
    """Limităm și fluxul înainte de EOF, inclusiv în caz de blocaj USB."""
    data = bytearray()
    with selectors.DefaultSelector() as streams:
        streams.register(proc.stdout, selectors.EVENT_READ)
        streams.register(proc.stderr, selectors.EVENT_READ)
        while streams.get_map():
            left = deadline - time.monotonic()
            events = streams.select(left) if left > 0 else []
            if not events:
                raise Problem("Citirea ADB a expirat. Verifică legătura USB.")
            for key, _ in events:
                block = os.read(key.fd, 65536)
                if not block:
                    streams.unregister(key.fd)
                elif key.fileobj is proc.stderr:
                    # La listare ADB poate anunța pornirea serverului local.
                    if exporting:
                        raise Problem("ADB semnalează o eroare la export. Repetă citirea.")
                else:
                    data.extend(block)
                    if len(data) > limit:
                        raise Problem("Răspuns ADB prea mare. Citire anulată.")
    return bytes(data)


def adb(args, limit):
    # Nu moștenim o țintă, un server ADB la distanță sau trasarea comenzilor.
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(("ADB_", "ANDROID_ADB_")) and k != "ANDROID_SERIAL"}
    env["ADB_SERVER_SOCKET"] = "tcp:127.0.0.1:5037"
    deadline = time.monotonic() + TIMEOUT
    try:
        with subprocess.Popen(["adb", *args], env=env, stdin=subprocess.DEVNULL,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE) as proc:
            try:
                data = read_output(proc, deadline, limit, exporting=args[0] == "-s")
                if proc.wait(timeout=max(0, deadline - time.monotonic())):
                    raise Problem("Comanda ADB a eșuat. Verifică autorizarea USB și aplicația.")
            finally:
                if proc.poll() is None:
                    proc.kill()
    except subprocess.TimeoutExpired:
        raise Problem("Comanda ADB a expirat. Repetă citirea.") from None
    except OSError:
        raise Problem("ADB indisponibil. Verifică adb în PATH și conexiunea locală.") from None
    return data


def tablet(listing):
    lines = listing.splitlines()
    if not lines or lines[0].strip() != b"List of devices attached" or not listing.endswith(b"\n"):
        raise Problem("Lista ADB este incompletă. Repetă citirea.")
    matches = []
    serials = []
    for line in lines[1:]:
        fields = line.split()
        if len(fields) < 2:
            continue
        serial, state, *info = fields
        serials.append(serial)
        models = [f.lower() for f in info if f.startswith(b"model:")]
        if (state == b"device" and len(models) == 1
                and models[0] in (b"model:v2", b"model:sunmi_v2", b"model:sunmi-v2")
                and any(f.startswith(b"usb:") and len(f) > 4 for f in info)
                and re.fullmatch(rb"[A-Za-z0-9][A-Za-z0-9._-]{0,127}", serial)
                and not serial.startswith(b"emulator-") and not serial.endswith(b"._tcp")):
            matches.append(serial)
    if not matches:
        raise Problem("Nu găsesc o V2 autorizată prin USB. Verifică tableta, cablul și autorizarea.")
    if len(matches) != 1 or serials.count(matches[0]) != 1:
        raise Problem("Selecție ambiguă. Conectează o singură V2 prin USB.")
    return matches[0].decode("ascii")


def export():
    serial = tablet(adb(["devices", "-l"], 128 * 1024))
    return adb(["-s", serial, "exec-out", "content", "read", "--uri", URI], MAX_EXPORT)
