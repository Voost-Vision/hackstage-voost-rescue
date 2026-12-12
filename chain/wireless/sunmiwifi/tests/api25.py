"""Check public member references from javap against SDK 33's API history."""
import re
import sys
import xml.etree.ElementTree as ET

classes = {c.attrib["name"]: c for c in ET.parse(sys.argv[1]).findall("class")}


def available(element):
    return int(element.get("since", 1)) <= 25 < int(element.get("removed", 100))


def public_at_25(owner, member):
    cls = classes.get(owner)
    if cls is None or not available(cls):
        return False
    for entry in cls:
        if not available(entry):
            continue
        name = entry.get("name")
        if entry.tag in ("extends", "implements"):
            if not member.startswith("<init>") and public_at_25(name, member):
                return True
        elif member == name:
            return True
    return False


# javac folds these fields into literals.
used = {
    ("android/content/Context", "WIFI_SERVICE"),
    ("android/content/Context", "CONNECTIVITY_SERVICE"),
    ("android/net/ConnectivityManager", "TYPE_WIFI"),
    ("android/net/NetworkCapabilities", "TRANSPORT_WIFI"),
    ("android/net/NetworkCapabilities", "TRANSPORT_VPN"),
    ("android/net/wifi/WifiConfiguration$KeyMgmt", "WPA_PSK"),
    ("android/net/wifi/WifiConfiguration$Protocol", "RSN"),
}
for line in sys.stdin:
    match = re.search(r'(?:Methodref|Fieldref)\s+.*// ((?:android|java)/[^.]+)\.([^:]+):(\S+)', line)
    if match:
        owner, name, descriptor = match.groups()
        used.add((owner, name.strip('"') + (descriptor if descriptor.startswith("(") else "")))

if not any(method.startswith("bindSocket(") for owner, method in used):
    sys.exit("Lipsesc referințele compilate.")
if any(not public_at_25(owner, member) for owner, member in used):
    sys.exit("Referință indisponibilă în API 25.")
print("API 25 · referințele verificate sunt publice")
