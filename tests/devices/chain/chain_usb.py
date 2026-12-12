"""Acces limitat la cele două ecrane de probă. Nicio comandă la import."""
import os
import re
import subprocess
import xml.etree.ElementTree as ET


PHONE = "ro.voost.mesh"
CHAIN = "ro.voost.chain"
MODELS = {
    PHONE: ("motorola edge 50 ultra", "edge 50 ultra"),
    CHAIN: ("v2", "sunmi v2"),
}
SIZE = {PHONE: (1220, 2712), CHAIN: (720, 1440)}
ACTIVITY = {
    PHONE: r"ro\.voost\.mesh/(\.|ro\.voost\.mesh\.)MainActivity",
    CHAIN: r"ro\.voost\.chain/ro\.voost\.mesh\.ChainActivity",
}


class Failure(Exception):
    """Numai mesaje fixe sau valori din vocabularul probei."""


class Later(Exception):
    """O citire incompletă poate fi repetată. Gesturile nu se repetă."""


def check(condition, message):
    if not condition:
        raise Failure(message)


def adb(*args):
    env = {k: v for k, v in os.environ.items()
           if k != "ANDROID_SERIAL" and not k.startswith(("ADB_", "ANDROID_ADB_"))}
    env["ADB_SERVER_SOCKET"] = "tcp:127.0.0.1:5037"
    try:
        result = subprocess.run(["adb", *args], env=env, stdin=subprocess.DEVNULL,
                                capture_output=True, timeout=16)
    except subprocess.TimeoutExpired:
        if args[-4:] == ("exec-out", "uiautomator", "dump", "/dev/tty"):
            raise Later from None
        raise Failure("Comanda ADB a expirat.") from None
    except OSError:
        raise Failure("ADB indisponibil.") from None
    check(result.returncode == 0, "Verifică USB, autorizarea și fereastra Voost.")
    return result.stdout.decode("utf-8", "replace")


def model(value):
    return re.sub("[-_ ]+", " ", value.strip().lower())


def devices():
    listing = adb("devices", "-l")
    lines = [line.split() for line in listing.splitlines() if line.strip()]
    error = "Conectează exclusiv Motorola edge 50 ultra și o Sunmi V2 autorizate prin USB."
    check(len(lines) == 3 and listing.endswith("\n")
          and lines[0] == "List of devices attached".split(), error)
    targets = {}
    seen = set()
    for fields in lines[1:]:
        check(len(fields) >= 5 and fields[1] == "device", error)
        serial = fields[0]
        check(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}", serial)
              and not serial.startswith("emulator-") and not serial.endswith("._tcp"), error)
        attrs = {}
        for field in fields[2:]:
            key, _, value = field.partition(":")
            check(value and key not in attrs, error)
            attrs[key] = value
        usb, transport = attrs.get("usb"), attrs.get("transport_id", "")
        check(usb and re.fullmatch(r"[1-9][0-9]*", transport), error)
        for identifier in (("serial", serial), ("usb", usb), ("transport", transport)):
            check(identifier not in seen, error)
            seen.add(identifier)
        name = model(attrs.get("model", ""))
        app = next((p for p in MODELS if name in MODELS[p]), None)
        check(app and app not in targets, error)
        targets[app] = (transport, serial, usb, name)
    return targets


class Device:
    def __init__(self, pair, package):
        self.pair = pair
        self.package = package
        self.width, self.height = SIZE[package]
        self.transport, _, _, name = pair[package]
        maker = "motorola" if package == PHONE else "sunmi"
        check(model(self.run("shell", "getprop", "ro.product.model")) == name
              and self.run("shell", "getprop", "ro.product.manufacturer").strip().lower() == maker,
              "Identitatea aparatului nu corespunde.")
        size = self.run("shell", "wm", "size").strip()
        expected = f"{self.width}x{self.height}"
        check(size.splitlines() in ([f"Physical size: {expected}"],
                                    [f"Physical size: {expected}", f"Override size: {expected}"]),
              "Dimensiune de ecran diferită de cea a probei.")

    def run(self, *args):
        check(devices() == self.pair, "Perechea USB s-a schimbat.")
        return adb("-t", self.transport, *args)

    def guard(self, gesture=""):
        # Verificarea și eventualul gest sunt în aceeași comandă pe aparat.
        activity = ACTIVITY[self.package]
        pattern = rf"^[[:space:]]*mCurrentFocus=Window\{{[^ ]+ u0 {activity}\}}[[:space:]]*$"
        command = (
            "focus=$(dumpsys window | grep 'mCurrentFocus='); "
            "[ \"$(echo \"$focus\" | wc -l)\" -eq 1 ] && "
            f"echo \"$focus\" | grep -Eq '{pattern}' && "
            + (f"input {gesture} && " if gesture else "") + "echo VOOST_OK"
        )
        check(self.run("shell", command).strip() == "VOOST_OK",
              "Fereastra Voost așteptată nu este în prim-plan.")

    def screen(self):
        self.guard()
        xml = self.run("exec-out", "uiautomator", "dump", "/dev/tty")
        body, end, _ = xml.partition("</hierarchy>")
        if not end:
            raise Later
        try:
            root = ET.fromstring(body + end)
        except ET.ParseError:
            raise Later from None
        check(root.tag == "hierarchy" and root.get("rotation") == "0" and len(root) == 1
              and root[0].get("package") == self.package,
              "Ecran străin, rotit sau suprapus.")
        return Screen(self, root)

    def service(self):
        check(self.package == CHAIN, "Serviciu neașteptat.")
        report = self.run("shell", "dumpsys", "activity", "services", CHAIN)
        if not report.lstrip().startswith("ACTIVITY MANAGER SERVICES"):
            raise Later
        if "ServiceRecord{" not in report and "(nothing)" in report:
            return False
        # A separate foreground service may export logs even while the BLE relay
        # is stopped. A foreground marker must belong to the relay's own block.
        records = re.split(r"(?m)^[ \t]*\*[ \t]*ServiceRecord\{", report)[1:]
        names = [re.match(r"[^ \n]+ u0 ro\.voost\.chain/ro\.voost\.mesh\.(ChainService|DiagnosticService)\}", r)
                 for r in records]
        if records and all(names):
            active = [r for r, match in zip(records, names) if match[1] == "ChainService"]
            if not active and ".ChainService" not in report and len(records) == 1:
                return False
            if len(active) == 1 and re.search(r"\bisForeground=true\b", active[0]):
                return True
        raise Later


def bounds(node):
    match = re.fullmatch(r"\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]", node.get("bounds", ""))
    check(match, "Limite de ecran sau de buton necunoscute.")
    return tuple(map(int, match.groups()))


class Screen:
    def __init__(self, device, root):
        self.device = device
        left, self.top, right, self.bottom = bounds(root[0])
        check(left == 0 and right == device.width and 0 <= self.top < device.height // 5
              and device.height * 4 // 5 < self.bottom <= device.height,
              "Deschide Voost pe tot ecranul.")
        self.nodes = []
        self.words = []
        for node in root.iter("node"):
            if node.get("package") != device.package:
                continue
            value = node.get("text") or node.get("content-desc", "")
            if value:
                self.words.append(" ".join(value.split()))
                self.nodes.append(node)

    def press(self, label):
        check(self.words.count(label) == 1, "Buton absent sau ambiguu.")
        node = self.nodes[self.words.index(label)]
        check(node.get("class") == "android.widget.Button" and node.get("enabled") == "true"
              and node.get("clickable") == "true", "Controlul așteptat nu este activ.")
        left, top, right, bottom = bounds(node)
        x, y = (left + right) // 2, (top + bottom) // 2
        phone = self.device.package == PHONE
        width, height = self.device.width, self.device.height
        if (0 <= left < right <= width and self.top <= top < bottom <= self.bottom
                and right - left >= 50 and bottom - top >= 46
                and (330 <= y <= height - 160 if phone else height * 2 // 3 < y <= height - 45)):
            self.device.guard(f"tap {x} {y}")
            return True
        check(phone, "Butonul Lanț nu este vizibil în siguranță.")
        # În WebView, un buton în afara ecranului poate avea înălțime zero.
        start, end = (700, 1970) if y < 330 and top != bottom else (1970, 700)
        self.device.guard(f"swipe 610 {start} 610 {end} 380")
        return False
