"""Asocierea unei singure identități fictive cu telefonul deja deschis pe Participant."""
import re
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests/devices/chain"))
import chain_usb as c


def start(digits):
    c.check(re.fullmatch(r"1[0-9]{15}", digits), "Codul de exercițiu lipsește.")
    phone = c.Device(c.devices(), c.PHONE)
    screen = phone.screen()
    c.check(all(t in screen.words for t in ("EXERCIȚIU", "Telefon participant",
                                              "Codul de la dispecerat", "Continuă")),
            "Alege Participant în Voost pe Motorola.")
    xml = phone.run("exec-out", "uiautomator", "dump", "/dev/tty")
    root = c.ET.fromstring(xml.partition("</hierarchy>")[0] + "</hierarchy>")
    fields = [e for e in root.iter("node") if e.get("package") == c.PHONE and
              e.get("class") == "android.widget.EditText"]
    c.check(len(fields) == 1 and fields[0].get("enabled") == "true" and
            fields[0].get("focused") == "true" and not fields[0].get("text") and
            fields[0].get("password") == "false", "Selectează câmpul gol pentru codul de exercițiu.")
    c.check(c.devices() == phone.pair, "Perechea USB s-a schimbat.")
    phone.guard()
    # The exercise value stays off the host command line and is never logged.
    process = subprocess.run(["adb", "-t", phone.transport, "shell", "-T",
                              r"""read -r value && dumpsys window | grep -Eq 'mCurrentFocus=.*ro\.voost\.mesh/(\.|ro\.voost\.mesh\.)MainActivity\}' && input text "$value" """],
                             input=(digits + "\n").encode("ascii"), stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, timeout=12)
    c.check(process.returncode == 0, "Telefonul nu a acceptat introducerea.")
    time.sleep(.5)
    after = phone.screen()
    c.check(digits in after.words and "Telefon participant" in after.words, "Verifică formularul.")
    c.check(after.press("Continuă"), "Verifică butonul Continuă.")


if __name__ == "__main__":
    try:
        start(sys.stdin.read(17))
    except c.Failure as exc:
        print(str(exc), flush=True)
        sys.exit(1)
    except Exception:
        print("Verifică dispozitivele și ecranul participantului.", flush=True)
        sys.exit(1)
