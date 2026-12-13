#!/usr/bin/env python3
"""Control ADB pentru o singură instanță. Niciun cadru SOS nu trece prin acest program."""
import argparse
import os
import re
import secrets
import statistics
import subprocess
import sys
import time
from collections import defaultdict

ACTIVITY = "ro.voost.blehop/.Main"
NUMBERS = ("link_ms", "sent_ms", "deskA_ms", "deskB_ms", "receiptA_ms", "receiptB_ms",
           "action_ms", "reaction_ms", "takenA_ms", "takenB_ms", "return_ms", "observed_ms",
           "cases", "rejected")
OPTIONS = {
    "priority": {"implicit", "cerută", "refuzată", "necerută", "eroare"},
    "phy_request": {"nu", "cerut", "indisponibil", "eroare"},
    "selected": {"A", "B", "-"},
}


def adb(*args):
    try:
        # Keep the device selector in ANDROID_SERIAL, outside commands and reports.
        done = subprocess.run(["adb", *args], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                              encoding="utf-8", errors="replace", timeout=12, check=True)
    except (OSError, subprocess.SubprocessError):
        raise RuntimeError("comanda ADB a eșuat") from None
    if "Error:" in done.stdout and args[0] == "shell":
        raise RuntimeError("activitatea nu a pornit")
    return done.stdout


def start(command, *args):
    adb("shell", "am", "start", "-n", ACTIVITY, "--es", "cmd", command, *args)


def read_result(lines, number, expected=None):
    """Only numeric metrics and finite lists of app states leave the log parser."""
    prefix = f"RESULT round={number} "
    line = next((s for s in reversed(lines) if s.startswith(prefix)), None)
    if not line:
        return None
    fields = dict(pair.split("=", 1) for pair in line.split()[1:] if "=" in pair)
    if expected and any(fields.get(k) != v for k, v in expected.items()):
        raise RuntimeError("parametrii raportați diferă de cei trimiși")
    status = fields.get("result")
    row = {"result": status if status in {"ok", "expirat", "oprit", "indisponibil"} else "eroare"}
    if status == "indisponibil":
        return row
    for key in NUMBERS:
        if not re.fullmatch(r"-?\d{1,8}", fields.get(key, "")):
            raise RuntimeError("rezultat incomplet")
        row[key] = int(fields[key])
    for key, allowed in OPTIONS.items():
        row[key] = fields.get(key) if fields.get(key) in allowed else "NA"
    scan = fields.get("rssi_scan", "")
    if re.fullmatch(r"-?\d{1,3}", scan) and -127 <= int(scan) <= 20:
        row["rssi_scan"] = int(scan)
    for entry in lines:
        match = re.fullmatch(rf"rssi_legătură=(-?\d{{1,3}}) round={number}", entry)
        if match and -127 <= int(match[1]) <= 20:
            row["rssi_dbm"] = int(match[1])
    return row


def verify(row, pick):
    if row["result"] != "ok":
        return False
    other = "B" if pick == "A" else "A"
    return (row["cases"] == 2 and row["rejected"] == 0 and row["selected"] in (pick, "NA")
            and all(0 <= row["link_ms"] <= row["sent_ms"] <= row[f"desk{s}_ms"]
                    <= row[f"receipt{s}_ms"] <= row["action_ms"] for s in "AB")
            and row["reaction_ms"] == row["action_ms"] - max(row["receiptA_ms"], row["receiptB_ms"])
            and row[f"taken{other}_ms"] == -1
            and row[f"taken{pick}_ms"] == row["observed_ms"]
            and row["return_ms"] == row["observed_ms"] - row["action_ms"] >= 0)


def exercise(args, number, pick, high, warm):
    expected = {"pick": pick, "warm": str(warm).lower(), "high": str(high).lower(),
                "phy_pref": args.phy, "meters": str(args.meters), "timeout_ms": str(args.timeout),
                "delay_ms": str(args.delay)}
    start("run", "--ei", "round", str(number), "--es", "pick", pick,
          "--ei", "meters", str(args.meters), "--ei", "timeout", str(args.timeout),
          "--ei", "delay", str(args.delay), "--es", "phy", args.phy,
          "--ez", "high", str(high).lower(), "--ez", "warm", str(warm).lower())
    deadline = time.monotonic() + args.timeout / 1000 + 5
    while time.monotonic() < deadline:
        time.sleep(1)
        lines = adb("logcat", "-d", "-v", "raw", "-s", "VoostHop:I", "*:S").splitlines()
        row = read_result(lines, number, expected)
        if row is not None:
            if row["result"] == "ok" and not verify(row, pick):
                row["result"] = "neconcordanță_AB"
            return row
    raise RuntimeError("lipsește rezultatul ADB, starea radioului e necunoscută")


def plan(args):
    if args.command != "series":
        yield args.command, args.high, args.warm
    else:
        for index in range(args.repeat):
            for high in ([True, False] if index % 2 else [False, True]):
                for warm in [False, True]:
                    for pick in "AB":
                        yield pick, high, warm


def summarize(rows):
    observed = [r for r in rows if "observed_ms" in r]
    passed = [r for r in observed if r["result"] == "ok"]
    missing = sum(r[f"receipt{s}_ms"] == -1 for r in observed for s in "AB")
    lost = sum(r["action_ms"] >= 0 and r["return_ms"] < 0 for r in observed)
    # A refused high priority request must not contribute to its latency estimate.
    valid = [r for r in passed if r["priority"] == ("cerută" if r["high"] else "implicit")
             and (r["phy_pref"] == "auto" or r["phy_request"] == "cerut")]
    summary = (f"observate={len(observed)} indisponibile={len(rows)-len(observed)} ok={len(passed)}"
               f" primiri_lipsă={missing} retururi_lipsă={lost} pentru_mediane={len(valid)}")
    if valid:
        for key in ("link_ms", "receiptA_ms", "receiptB_ms", "return_ms"):
            summary += f" mediană_{key}={statistics.median(r[key] for r in valid)}"
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["relay", "stop", "A", "B", "series"])
    parser.add_argument("meters", type=int, nargs="?", default=-1)
    parser.add_argument("--warm", action="store_true")
    parser.add_argument("--high", action="store_true")
    parser.add_argument("--timeout", type=int, default=20000)
    parser.add_argument("--delay", type=int, default=300)
    parser.add_argument("--phy", choices=["auto", "1M", "2M", "Coded"], default="auto")
    parser.add_argument("--repeat", type=int, default=1)
    args = parser.parse_args()
    if not os.getenv("ANDROID_SERIAL"):
        parser.error("setează ANDROID_SERIAL pentru aparatul vizat")
    if args.command in ("relay", "stop"):
        start(args.command)
        print("Comandă trimisă. Verifică starea pe ecran sau în VoostHop.")
        return 0
    if not (-1 <= args.meters <= 10000 and 250 <= args.timeout <= 300000
            and 0 <= args.delay <= 300000 and 1 <= args.repeat <= 100):
        parser.error("parametri în afara intervalului")
    if (args.command == "series" and (args.warm or args.high)) or (args.command != "series" and args.repeat != 1):
        parser.error("folosește --repeat cu series și --warm sau --high cu A ori B")
    groups = defaultdict(list)
    first = secrets.randbelow(900_000_000) + 1
    next_scan = 0
    success = True
    for index, (pick, high, warm) in enumerate(plan(args)):
        if not warm:
            time.sleep(max(0, next_scan - time.monotonic()))
            next_scan = time.monotonic() + 7
        row = {"round": first + index, "meters": args.meters, "pick": pick,
               "warm": warm, "high": high, "phy_pref": args.phy,
               "timeout_ms": args.timeout, "delay_ms": args.delay}
        try:
            row.update(exercise(args, first + index, pick, high, warm))
        except RuntimeError:
            print(" ".join(f"{k}={v}" for k, v in row.items()), "result=observație_lipsă", flush=True)
            raise
        groups[high, warm].append(row)
        print(" ".join(f"{k}={v}" for k, v in row.items()), flush=True)
        success &= row["result"] == "ok"
    for (high, warm), rows in groups.items():
        print(f"high={high} warm={warm} {summarize(rows)}")
    return 0 if success else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except RuntimeError as error:
        sys.exit(str(error))
