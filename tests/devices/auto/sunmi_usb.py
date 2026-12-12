"""O singură sesiune USB. Nicio comandă la import și nicio reconectare."""

import os
import selectors
import subprocess
import time
from contextlib import contextmanager


class Refused(Exception):
    """În raport intră numai mesaje fixe ale probei."""


def require(ok, message):
    if not ok:
        raise Refused(message)


# -d alege unicul transport USB. Aceeași conductă rămâne deschisă până
# la sfârșit. Android nu primește date din CLI sau text din XML ca script.
SESSION = r"""
fail() { printf '%s\n' "$1"; exit 1; }
[ "$(getprop ro.product.manufacturer | tr A-Z a-z)" = sunmi ] || fail MODEL
case "$(getprop ro.product.model | tr A-Z a-z)" in
    v2|"sunmi v2"|sunmi_v2|sunmi-v2) ;;
    *) fail MODEL ;;
esac
version=$(dumpsys package ro.voost.chain | grep -E '^[[:space:]]*version(Code|Name)=')
[ "$(printf '%s\n' "$version" | wc -l)" -eq 2 ] &&
printf '%s\n' "$version" | grep -Eq '^[[:space:]]*versionCode=5([[:space:]]|$)' &&
printf '%s\n' "$version" | grep -Eq '^[[:space:]]*versionName=0\.5$' || fail VERSION

focus() { dumpsys window | grep 'mCurrentFocus='; }
window=$(focus)
[ "$(printf '%s\n' "$window" | wc -l)" -eq 1 ] &&
printf '%s\n' "$window" | grep -Eq '^[[:space:]]*mCurrentFocus=Window\{[0-9a-fA-F]+ u0 ro\.voost\.chain/ro\.voost\.mesh\.ChainActivity\}[[:space:]]*$' || fail FOCUS
guard() { [ "$(focus)" = "$window" ] || fail FOCUS; }

observe() {
    guard
    # Deschidem ieșirea conductei. Nu scriem o captură pe tabletă.
    ui=$(uiautomator dump /proc/self/fd/1 | sed 's@</hierarchy>UI [a-z]* dumped to: /proc/self/fd/1$@</hierarchy>@')
    guard
    # Filtrăm pe aparat înainte de a trimite ceva din interfață prin USB.
    case "$ui" in
        *'password="true"'*|*'class="android.widget.EditText"'*) fail SCREEN ;;
    esac
    [ "$(printf '%s\n' "$ui" | grep -o 'package="[^"]*"' | sort -u)" = 'package="ro.voost.chain"' ] &&
    printf '%s\n' "$ui" | grep -Eq 'text="VOOST +/ +EXERCIȚIU +• +LANȚ BLE"' || fail SCREEN
    service=$(dumpsys activity services ro.voost.chain | grep -E 'ACTIVITY MANAGER SERVICES|\* ServiceRecord\{|isForeground=|\(nothing\)')
    case "$ui" in
        *'text="Pornește releul"'*)
            case "$service" in *'ServiceRecord{'*|*'isForeground='*) fail SERVICE ;; esac
            case "$service" in *'ACTIVITY MANAGER SERVICES'*'(nothing)'*) ;; *) fail SERVICE ;; esac ;;
        *'text="Oprește releul"'*)
            [ "$(printf '%s\n' "$service" | wc -l)" -eq 3 ] &&
            printf '%s\n' "$service" | grep -q 'ACTIVITY MANAGER SERVICES' &&
            printf '%s\n' "$service" | grep -Eq '\* ServiceRecord\{[0-9a-fA-F]+ u0 ro\.voost\.chain/ro\.voost\.mesh\.ChainService\}' &&
            printf '%s\n' "$service" | grep -Eq '^[[:space:]]*isForeground=true([[:space:]]|$)' || fail SERVICE ;;
        *) fail SCREEN ;;
    esac
    guard
}
last=
while read -r op x y end; do
    case "$op" in
        view)
            observe
            last=$ui
            printf '%s\n' "$ui" ;;
        tap|swipe)
            case "$last" in *'text="Pornește releul"'*) ;; *) fail SCREEN ;; esac
            observe
            [ "$ui" = "$last" ] || fail CHANGED
            last=
            guard
            if [ "$op" = tap ]; then
                input tap "$x" "$y" || fail INPUT
            else
                input swipe "$x" "$y" "$x" "$end" 650 || fail INPUT
            fi
            printf 'OK\n' ;;
        *) fail INPUT ;;
    esac
done
"""

ERRORS = {
    b"MODEL": "Este necesară o Sunmi V2.",
    b"VERSION": "Nu pot confirma Lanț 0.5 (5).",
    b"FOCUS": "Fereastra Lanț lipsește sau s-a schimbat.",
    b"SCREEN": "Ecran necunoscut sau cu un câmp de introducere.",
    b"SERVICE": "Starea serviciului Lanț nu confirmă ecranul.",
    b"CHANGED": "Ecranul s-a schimbat înaintea gestului.",
    b"INPUT": "Gest neconfirmat. Verifică manual tableta.",
}
USB_ERROR = "Verifică ADB local, cablul și autorizarea unei singure V2 prin USB."


class Connection:
    def __init__(self, process):
        self.process = process

    def request(self, command):
        deadline = time.monotonic() + 20
        self.process.stdin.write(command + b"\n")
        self.process.stdin.flush()
        data = bytearray()
        with selectors.DefaultSelector() as selector:
            selector.register(self.process.stdout, selectors.EVENT_READ)
            while not data.endswith(b"\n"):
                left = deadline - time.monotonic()
                require(left > 0 and selector.select(left), "Timpul de răspuns USB a expirat.")
                block = os.read(self.process.stdout.fileno(), 65536)
                require(block, USB_ERROR)
                data.extend(block)
                require(len(data) <= 256 * 1024, "Răspuns prea mare.")
        reply = bytes(data).rstrip(b"\r\n")
        if reply in ERRORS:
            raise Refused(ERRORS[reply])
        return reply

    def view(self):
        return self.request(b"view")

    def gesture(self, x, y, end=None):
        command = b"tap %d %d" % (x, y) if end is None else b"swipe %d %d %d" % (x, y, end)
        require(self.request(command) == b"OK", ERRORS[b"INPUT"])


@contextmanager
def connect():
    env = {k: os.environ[k] for k in ("PATH", "HOME", "USER", "TMPDIR", "LANG", "LC_ALL")
           if k in os.environ}
    env["ADB_SERVER_SOCKET"] = "tcp:127.0.0.1:5037"
    try:
        with subprocess.Popen(["adb", "-d", "shell", "-T", SESSION], env=env,
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL, bufsize=0) as process:
            try:
                yield Connection(process)
            finally:
                process.stdin.close()
                if process.poll() is None:
                    process.terminate()
    except OSError:
        raise Refused(USB_ERROR) from None
