"""One fixed USB diagnostic. Never executes an SSH command or accepts stdin."""
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

# Local owner places this beside their trusted Android Platform-Tools adb.exe.
ADB = str(Path(__file__).resolve().with_name("adb.exe"))
URI = "content://ro.voost.chain.logs/events"
LIMIT = 2 * (4 * 1024 * 1024 + 4096)
UNTIL = 1797148800  # 2026-12-13 08:00 UTC
MODELS = {"model:V2", "model:SUNMI_V2", "model:SUNMI-V2"}


def call(*args, timeout=12):
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(("ADB_", "ANDROID_ADB_")) and k != "ANDROID_SERIAL"}
    env["ADB_SERVER_SOCKET"] = "tcp:127.0.0.1:5037"
    result = subprocess.run([ADB, *args], env=env, stdin=subprocess.DEVNULL,
                            stderr=subprocess.PIPE, stdout=subprocess.PIPE,
                            timeout=timeout, check=True)
    if result.stderr and args[0] != "devices":
        raise ValueError()
    return result.stdout


def connected():
    all_ids = []
    tablets = []
    listing = call("devices", "-l").decode("utf-8").splitlines()
    if not listing or listing[0].strip() != "List of devices attached":
        raise ValueError()
    for line in listing[1:]:
        row = line.split()
        if len(row) < 2:
            continue
        serial, state, *info = row
        all_ids.append(serial)
        # Exclude TCP/IP, emulator, mDNS and option-like targets. Windows
        # may not return usb: in devices -l. Confirm via get-devpath then.
        if (state != "device" or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}", serial)
                or serial.startswith("emulator-") or len(set(info) & MODELS) != 1
                or len([a for a in info if a.startswith("model:")]) != 1):
            continue
        if not any(a.startswith("usb:") and len(a) > 4 for a in info):
            try:
                if not call("-s", serial, "get-devpath", timeout=3).strip().startswith(b"usb:"):
                    continue
            except (subprocess.SubprocessError, OSError, ValueError):
                continue
        tablets.append(serial)
    if len(tablets) != 2 or any(all_ids.count(t) != 1 for t in tablets):
        raise ValueError()
    return tablets


def capture(device):
    data = call("-s", device, "exec-out", "content", "read", "--uri", URI, timeout=20)
    if not data or len(data) > LIMIT or not data.endswith(b"\n"):
        raise ValueError()
    node = 0
    for line in data.splitlines():
        if len(line) > 4096:
            raise ValueError()
        event = json.loads(line.decode("utf-8"))
        if (not isinstance(event, dict) or set(event) != set(
                "v session node size mode seq wall t event side code ms ref port slot battery".split())
                or event["v"] != 1 or event["size"] != 3 or event["node"] not in (2, 3)
                or event["node"] != (node or event["node"])
                or not re.fullmatch(r"[a-f0-9]{8}-[a-f0-9]{3}", event["session"])
                or not re.fullmatch(r"(?:[a-f0-9]{16})?", event["ref"])
                or event["mode"] not in ("hop", "loop", "ip", "usb")
                or event["side"] not in ("app", "in", "out", "net")
                or not all(type(event[k]) is int for k in "v node size seq wall t ms port slot battery".split())
                or not re.fullmatch(r"[a-z]{2,12}", event["event"])
                or not re.fullmatch(r"[a-z0-9_-]{1,34}", event["code"])):
            raise ValueError()
        node = event["node"]
    return node, data


def main():
    if time.time() >= UNTIL or len(sys.argv) != 1 or os.environ.get("SSH_ORIGINAL_COMMAND", ""):
        raise ValueError()
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        logs = dict(pool.map(capture, connected()))
    if set(logs) != {2, 3}:
        raise ValueError()
    if os.environ.get("SSH_CONNECTION"):
        for node in (2, 3):
            data = logs[node]
            header = f"VLOG1 {node} {len(data)} {hashlib.sha256(data).hexdigest()}\n"
            sys.stdout.buffer.write(header.encode("ascii"))
            sys.stdout.buffer.write(data)
    else:
        print("EXERCITIU - T2 si T3 disponibile. Verificare locala fara export.")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        print("EXERCITIU - verificati cele doua V2 USB, rolurile 2 si 3, adb.exe si ora.", file=sys.stderr)
        sys.exit(1)
