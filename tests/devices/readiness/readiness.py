#!/usr/bin/env python3
"""Exercițiu Voost. Citiri locale punctuale, fără comenzi de configurare."""

import io
import json
import os
import re
import stat
import subprocess
import sys
import time
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "chain" / "collect"))
import trace_v1
import usb

PHONE = "motorola_edge_50_ultra"
TABLETS = {"v2", "sunmi_v2", "sunmi-v2"}
CHAIN = "ro.voost.chain"
MESH = "ro.voost.mesh"
HUB = "ro.voost.hub"
UNKNOWN = "necunoscut"
ACTIVE = "activ în prim-plan"
STATES = {"CONNECTED": "conectat", "OFFLINE": "deconectat", "STARTING": "pornire",
          "STOPPED": "oprit", "AWAITING": "în așteptare", "FAILED": "eșec"}
SMALL = 128 * 1024


def adb(*args, limit=SMALL):
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(("ADB_", "ANDROID_ADB_")) and k != "ANDROID_SERIAL"}
    env.update(ADB_SERVER_SOCKET="tcp:127.0.0.1:5037", ADB_MDNS_AUTO_CONNECT="0")
    end = time.monotonic() + (30 if limit > SMALL else 6)
    try:
        with subprocess.Popen(["adb", *args], env=env, stdin=subprocess.DEVNULL,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE) as proc:
            try:
                data = usb.read_output(proc, end, limit, exporting=args[0] == "-t")
                if proc.wait(timeout=max(0, end - time.monotonic())) == 0:
                    return data
            finally:
                if proc.poll() is None:
                    proc.kill()
    except (OSError, subprocess.SubprocessError, trace_v1.Problem):
        pass
    return None


def inventory(raw):
    """Folosim doar transportul USB curent. Nu adresăm niciodată o serie."""
    if not raw or not raw.endswith(b"\n"):
        raise ValueError
    lines = raw.decode("ascii").splitlines()
    if not lines or lines[0].strip() != "List of devices attached":
        raise ValueError
    devices = []
    transports, ports = set(), set()
    skipped = False
    for line in lines[1:]:
        if not line.strip():
            continue
        serial, state, *items = line.split()
        fields = {}
        for item in items:
            key, _, value = item.partition(":")
            if key in ("usb", "transport_id", "model"):
                if key in fields or not value:
                    raise ValueError
                fields[key] = value
        transport = fields.get("transport_id")
        port = fields.get("usb")
        if transport in transports or port in ports:
            raise ValueError
        if transport:
            transports.add(transport)
        if port:
            ports.add(port)
        model = fields.get("model", "").lower()
        if (state != "device" or model not in TABLETS | {PHONE}
                or not re.fullmatch(r"[0-9][a-zA-Z0-9.-]*", port or "")
                or not re.fullmatch(r"[1-9][0-9]{0,17}", transport or "")
                or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]*", serial)
                or serial.lower().startswith("emulator-") or serial.lower().endswith("._tcp")):
            skipped = True
            continue
        devices.append((model == PHONE, transport))
    phones = sum(phone for phone, _ in devices)
    if phones > 1 or len(devices) - phones > 3:
        raise ValueError
    return devices, skipped


def service(text, package, name):
    if not text.startswith("ACTIVITY MANAGER SERVICES"):
        return UNKNOWN
    records = re.split(r"(?m)^[ \t]*\*\s*ServiceRecord\{", text)[1:]
    if not records:
        return "absent" if "(nothing)" in text else UNKNOWN
    names = [re.match(r"\S+ u0 " + re.escape(package) + r"/([.\w]+)\}", r) for r in records]
    if not all(names):
        return UNKNOWN
    matches = [r for r, match in zip(records, names)
               if match[1] == name or (name.startswith(".") and match[1] == package + name)]
    if not matches:
        return "absent"
    if len(matches) == 1:
        flag = re.findall(r"\bisForeground=(true|false)\b", matches[0])
        if flag == ["true"]:
            return ACTIVE
        if flag == ["false"]:
            return "prezent, fără prim-plan"
    return UNKNOWN


def window(text, component, relay):
    # Lanț 0.7 folosește KEEP_SCREEN_ON numai în SignalScreen.active().
    headers = re.findall(r"(?m)^\s*Window #\d+ Window\{[^}]+\}", text)
    if len(headers) != 1 or not headers[0].endswith(" u0 " + component + "}"):
        return UNKNOWN, UNKNOWN
    visible = re.findall(r"\bisVisible=(true|false)\b", text)
    if visible == ["false"]:
        return "ascunsă", "inactiv"
    if visible != ["true"]:
        return UNKNOWN, UNKNOWN
    flags = re.findall(r"\bfl=#([a-fA-F0-9]{1,8})\b", text)
    light = UNKNOWN
    if relay == "absent":
        light = "inactiv"
    elif relay == ACTIVE and len(flags) == 1:
        light = "probabil activ" if int(flags[0], 16) & 0x80 else "probabil inactiv"
        if int(flags[0], 16) & 0x80 and re.search(r"\bsbrt=1\.0\b", text):
            light += " · fereastra cere luminozitate maximă"
    return "vizibilă", light


def journal(raw):
    """Ultima sesiune în ordinea scrierii, independent de ceasul tabletei."""
    if raw is None:
        return None, "citire eșuată"
    if not raw:
        return None, "jurnal gol"
    if not raw.endswith(b"\n") or len(raw) > trace_v1.MAX_EXPORT:
        return None, "export întrerupt sau prea mare"
    last = None
    statuses = {}
    gap = False
    try:
        for line in io.BytesIO(raw):
            if len(line) > trace_v1.diagnostic.MAX_LINE:
                raise ValueError
            row = json.loads(line.decode("utf-8"), object_pairs_hook=trace_v1.diagnostic.unique_keys)
            event = trace_v1.validate(row)
            if last is None or event.session != last.session:
                statuses.clear()
                gap = event.seq != 1
            elif (event.seq <= last.seq or event.node != last.node or event.mode != last.mode
                  or event.size != last.size or last.event == "stop"):
                raise ValueError
            elif event.seq != last.seq + 1:
                gap = True
            if event.event == "status":
                statuses.pop(event.side, None)
                statuses[event.side] = event.code
            last = event
    except (ValueError, RecursionError, TypeError, OverflowError):
        return None, "export invalid"
    # Codurile de status sunt limitate de contractul TraceLog v1.
    summary = " · ".join(f"{side}/{code}" for side, code in statuses.items())
    details = [f"T{last.node}", summary or "fără status"]
    if "in" not in statuses:
        details.append("intrare BLE necunoscută")
    if last.mode in ("hop", "auto_hop") and "out" not in statuses:
        details.append("ieșire BLE necunoscută")
    if gap:
        details.append("sesiune incompletă")
    if last.event == "stop":
        details.append("sesiune oprită")
    return last.node, " · ".join(details)


def diagnostic(shell, package):
    result = {}
    for n in (1, 2, 3):
        value = shell(f"content call --uri content://{package}.logs --method state --arg {n}")
        match = re.fullmatch(r"(?:Result\s*:\s*)?Bundle\s*\[\s*\{\s*voost\s*=\s*([A-Z]+)\s*\}\s*\]", value)
        result[n] = STATES.get(match[1], UNKNOWN) if match else UNKNOWN
    return result


def inspect(phone, transport):
    def shell(command):
        data = adb("-t", transport, "shell", command)
        return data.decode("utf-8", "replace").strip() if data else ""

    def services(package):
        return shell(f"dumpsys activity services {package} | "
                     "grep -E 'ACTIVITY MANAGER SERVICES|\\* ServiceRecord\\{|isForeground=|\\(nothing\\)'")

    def setting(key):
        return {"1": "pornit", "0": "oprit"}.get(shell("settings get global " + key), UNKNOWN)

    package = MESH if phone else CHAIN
    running = shell(f"pidof {package} >/dev/null && echo running")
    info = services(package)
    relay = service(info, package, ".RelayService" if phone else MESH + ".ChainService")
    component = package + "/" + MESH + (".MainActivity" if phone else ".ChainActivity")
    view = shell(f"dumpsys window {component} | grep -E 'Window #[0-9]+ Window|mAttrs=|isVisible='")
    visible, light = window(view, component, relay)
    if visible == UNKNOWN:
        visible = "neconfirmată"
    process = "detectat" if running == "running" else "neconfirmat"
    lines = [f"Proces Voost {process} · fereastră {visible} · serviciu releu {relay}",
             f"Setări Android · Bluetooth {setting('bluetooth_on')} · Wi-Fi {setting('wifi_on')}"]
    if phone:
        hub = service(services(HUB), HUB, ".HubService")
        wifi = diagnostic(shell, HUB)
        lines.append(f"Diagnostic Wi-Fi · serviciu {hub} · " +
                     " · ".join(f"T{n} {state}" for n, state in wifi.items()))
        lines.append("Legătură BLE necunoscută · participant fără jurnal exportabil · semnal luminos neaplicabil")
        return None, lines

    lines.append("Semnal luminos · " + light)
    wifi = diagnostic(shell, CHAIN)
    # Pentru celelalte două etichete LogEnrollment.state răspunde FAILED.
    labels = [n for n, state in wifi.items() if state not in (UNKNOWN, STATES["FAILED"])]
    label = labels[0] if len(labels) == 1 and UNKNOWN not in wifi.values() else None
    lines.append("Diagnostic Wi-Fi · serviciu " + service(info, CHAIN, MESH + ".DiagnosticService")
                 + " · " + (wifi[label] if label else "stare sau etichetă neconfirmată"))
    raw = adb("-t", transport, "exec-out", "content", "read", "--uri",
              "content://ro.voost.chain.logs/events", limit=trace_v1.MAX_EXPORT)
    historical, summary = journal(raw)
    lines.append("Jurnal Lanț · " + summary)
    if label and historical and label != historical:
        lines.append("Atenție · eticheta jurnalului diferă de cea a aplicației.")
    return label, lines


def operator(path):
    if Path(path).name != "operator.log":
        return "Fișier local invalid · se acceptă doar operator.log"
    try:
        with open(path, "rb", opener=lambda name, flags: os.open(
                name, flags | os.O_NOFOLLOW | os.O_NONBLOCK)) as stream:
            if not stat.S_ISREG(os.fstat(stream.fileno()).st_mode):
                return "operator.log · fișier neregulat"
            data = stream.read(1024 * 1024 + 1)
    except FileNotFoundError:
        return "operator.log · fișier absent"
    except (OSError, ValueError):
        return "operator.log · citire eșuată"
    if not data:
        return "operator.log · fișier gol"
    if len(data) > 1024 * 1024:
        return "operator.log · peste 1 MiB"
    bluetooth = counts = None
    for line in data.decode("utf-8", "replace").splitlines():
        line = line.strip()
        if line.startswith("Bluetooth"):
            bluetooth = "Bluetooth · Conectat" if line == "Bluetooth · Conectat" else None
            if not bluetooth:
                counts = None
        elif line.startswith("Dispecerat"):
            match = re.fullmatch(r"Dispecerat pregătit · cazuri ([0-9]{1,6}) · preluate ([0-9]{1,6})", line)
            counts = None
            if match and int(match[2]) <= int(match[1]):
                counts = f"Dispecerat pregătit · cazuri {int(match[1])} · preluate {int(match[2])}"
    return ("operator.log · ultimele mențiuni din fișier · " + (bluetooth or "conectare neconfirmată")
            + " · " + (counts or "totaluri neconfirmate"))


def main(args):
    usage = "Utilizare · readiness.py [--operator-log CALE/operator.log]"
    if args in (["-h"], ["--help"]):
        print(usage)
        return 0
    if args and (len(args) != 2 or args[0] != "--operator-log"):
        print(usage)
        return 2
    print("EXERCIȚIU · observații locale, citite succesiv")
    if args:
        print(operator(args[1]))
    raw = adb("devices", "-l")
    if raw is None:
        print("Inventar USB indisponibil · verifică ADB local.")
        return 1
    try:
        devices, skipped = inventory(raw)
    except ValueError:
        print("Inventar USB incomplet, ambiguu sau peste limita de aparate.")
        return 1
    phone = any(p for p, _ in devices)
    print("USB autorizat · Motorola edge 50 ultra " + ("prezent" if phone else "nedetectat")
          + f" · Sunmi V2 detectate {len(devices) - int(phone)}")
    if skipped:
        print("Intrări omise · model, transport USB sau autorizare neconfirmată.")
    results = []
    for is_phone, transport in devices:
        label, lines = inspect(is_phone, transport)
        results.append((is_phone, label, lines))
    counts = Counter(n for _, n, _ in results if n)
    for is_phone, label, lines in sorted(results, key=lambda item: (not item[0], item[1] or 4)):
        if is_phone:
            print("\nMotorola · Voost · Exercițiu")
        else:
            title = f"T{label}" if label else "etichetă neconfirmată"
            if counts[label] > 1:
                title += " · etichetă duplicată"
            print("\nSunmi V2 · Voost · Lanț · " + title)
        for line in lines:
            print("  " + line)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
