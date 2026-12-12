#!/usr/bin/env python3
"""Exercise only. Run against the two configured, unlocked test screens described in README."""
import argparse
import re
import subprocess
import time
import xml.etree.ElementTree as ET

APP = "ro.voost.mesh"
ROUND = "Probă cu două dispozitive"
RECEIPT = "Primire confirmată"
TAKEN = "Preluare confirmată"
PENDING = "Livrare neconfirmată"
LINK = "Conectate prin releu · A, B, dispecerat"


def check(ok, reason):
    if not ok:
        raise SystemExit("Oprire · " + reason)


def adb(device, *args):
    result = subprocess.run(["adb", "-s", device, *args], stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, timeout=16)
    check(result.returncode == 0, "Verifică legătura ADB.")
    return result.stdout.decode("utf-8", "replace")


def focus(device):
    windows = adb(device, "shell", "dumpsys", "window")
    check(any("mCurrentFocus" in line and APP + "/" in line for line in windows.splitlines()),
          "Voost trebuie să fie în prim-plan.")


def gesture(device, *args):
    focus(device)
    adb(device, "shell", "input", *[str(arg) for arg in args])


def relay_active():
    return "isForeground=true" in adb(relay, "shell", "dumpsys", "activity", "services", APP)


def switch(on):
    if relay_active() != on:
        # The Android 7 WebView supplies no accessible nodes on this V2.
        gesture(relay, "tap", 350, 676)
        end = time.monotonic() + 6
        while relay_active() != on:
            check(time.monotonic() < end, "Verifică ecranul Releu Bluetooth de pe V2.")
            time.sleep(.25)
    event("releu pornit" if on else "releu oprit")


def event(text):
    print("%5.1f s · %s" % (time.monotonic() - started, text), flush=True)


def read():
    focus(phone)
    xml = adb(phone, "exec-out", "uiautomator", "dump", "/dev/tty")
    check("</hierarchy>" in xml, "Interfața nu a răspuns.")
    tree = ET.fromstring(xml.split("</hierarchy>")[0] + "</hierarchy>")
    nodes = {}
    for node in tree.iter("node"):
        if node.get("package") != APP:
            continue
        label = node.get("text") or node.get("content-desc")
        if label and label.startswith(ROUND + " "):
            label = ROUND
        if node.get("resource-id") == "android:id/button1":
            label = "confirm-reset"
        if label:
            nodes.setdefault(label, []).append(tuple(map(int, re.findall(r"\d+", node.get("bounds")))))
    return nodes


def tap(label, ui=None):
    if ui is None:
        ui = read()
    for _ in range(6):
        check(label in ui, "Controlul așteptat lipsește · " + label)
        x, y, right, bottom = ui[label][0]
        if y >= 300 and bottom - y > 45:
            gesture(phone, "tap", (x + right) // 2, (y + bottom) // 2)
            event(label)
            return
        if y < 300:
            gesture(phone, "swipe", 580, 600, 580, 2160, 360)
        else:
            gesture(phone, "swipe", 580, 2180, 580, 670, 360)
        ui = read()
    check(False, "Controlul nu a intrat în ecran · " + label)


def wait_for(predicate, description, timeout=30):
    end = time.monotonic() + timeout
    while True:
        ui = read()
        if predicate(ui):
            event(description)
            return ui
        check(time.monotonic() < end, "Timp depășit · " + description)


def verify(ui, a, b, total):
    words = list(ui)
    check(total in words, "Număr greșit de cazuri sau preluări.")
    for name, state, next_title in [("A", a, "Telefon B"), ("B", b, "Dispecerat")]:
        section = words[words.index("Telefon " + name) + 1:words.index(next_title)]
        if state is None:
            check("Trimite alerta " + name in section, "Telefonul " + name + " nu e pregătit.")
        elif state in section:
            check(not any(other in section for other in (RECEIPT, TAKEN, PENDING) if other != state),
                  "Stare contradictorie pe " + name)
        else:
            # Dicts deduplicate the same label. B may also show the same receipt as A.
            check(name == "B" and state == a and len(ui.get(state, [])) == 2, "Stare greșită pe " + name)
    event("A · %s / B · %s / %s" % (a, b or "pregătit", total))
    evidence = [word for word in words if re.match(
        r"^(?:\d\d:\d\d:\d\d|Primit la |Preluat la |Reacție operator|Fără răspuns după )", word)]
    print("  " + " / ".join(evidence), flush=True)


def asleep():
    return "mWakefulness=Asleep" in adb(relay, "shell", "dumpsys", "power")


def blank():
    gesture(relay, "keyevent", "KEYCODE_SLEEP")
    check(asleep() and relay_active(), "Releul trebuie să ruleze cu ecranul stins.")
    event("V2 în repaus, serviciu activ")


def wake():
    adb(relay, "shell", "input", "keyevent", "KEYCODE_WAKEUP")
    # Only an unprotected test tablet can return to the app here.
    time.sleep(.45)
    focus(relay)


def exercise():
    check("1220x2712" in adb(phone, "shell", "wm", "size") and
          "720x1440" in adb(relay, "shell", "wm", "size") and
          adb(relay, "shell", "getprop", "ro.product.model").strip() == "V2",
          "Acest script este pentru Motorola și V2 la dimensiunile documentate.")
    focus(relay)
    ui = read()
    check(ROUND in ui and "BLUETOOTH" in ui, "Pregătește pe Motorola proba cu două dispozitive.")
    switch(False)
    if "Telefon A" in ui:
        tap("Resetare", ui)
        ui = read()
        check(any(word.startswith("Ștergi datele acestei runde") for word in ui),
              "Confirmare de resetare neașteptată.")
        tap("confirm-reset", ui)
    tap(ROUND)
    tap("Trimite alerta A")
    ui = wait_for(lambda u: PENDING in u, "livrare neconfirmată")
    verify(ui, PENDING, None, "0 cazuri · 0 preluate")
    switch(True)
    if options.screen_off:
        blank()
    ui = wait_for(lambda u: RECEIPT in u, "primire A")
    verify(ui, RECEIPT, None, "1 caz · 0 preluate")
    if options.screen_off:
        check(asleep(), "Ecranul s-a reaprins.")
        wake()
    switch(False)
    ui = wait_for(lambda u: LINK not in u, "legătură întreruptă")
    tap("Preiau cazul A", ui)
    ui = read()
    verify(ui, RECEIPT, None, "1 caz · 1 preluat")
    tap("Trimite alerta B", ui)
    verify(read(), RECEIPT, PENDING, "1 caz · 1 preluat")
    switch(True)
    if options.screen_off:
        blank()
    ui = wait_for(lambda u: TAKEN in u and RECEIPT in u and "2 cazuri · 1 preluat" in u,
                  "preluare A și primire B după reconectare")
    verify(ui, TAKEN, RECEIPT, "2 cazuri · 1 preluat")
    check("Preiau cazul B" in ui and "Preiau cazul A" not in ui, "Caz greșit preluat.")
    check(len(ui.get("Arcul de Mentă", [])) >= 4, "Repere diferite.")
    time.sleep(3)
    verify(read(), TAKEN, RECEIPT, "2 cazuri · 1 preluat")
    if options.screen_off:
        check(asleep() and relay_active(), "Verifică starea releului.")
        wake()
    event("OK · ambele alerte la același reper, doar A preluată")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--motorola", required=True)
    parser.add_argument("--sunmi", required=True)
    parser.add_argument("--screen-off", action="store_true")
    parser.add_argument("--reset-exercise", action="store_true", required=True)
    options = parser.parse_args()
    phone, relay = options.motorola, options.sunmi
    started = time.monotonic()
    exercise()
