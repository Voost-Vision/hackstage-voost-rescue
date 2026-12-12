"""Measure an independent SOS exercise from an observer's timeline."""

import argparse
import hashlib
import json
from collections import defaultdict
from math import ceil
from pathlib import Path


def identifier(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Identificator lipsă")
    return value


def milliseconds(value):
    if type(value) is not int or value < 0:
        raise ValueError("Timpul trebuie să fie un număr întreg pozitiv sau zero")
    return value


def times(values):
    ordered = sorted(values)
    return {
        "n": len(ordered),
        "p50": ordered[ceil(len(ordered) * .50) - 1] if ordered else None,
        "p95": ordered[ceil(len(ordered) * .95) - 1] if ordered else None,
    }


def score(reference, run):
    mode = reference["mode"]
    if mode not in ("simulation", "bluetooth"):
        raise ValueError("Precizează simulation sau bluetooth")
    trials = {}
    for trial in reference["alerts"]:
        key = identifier(trial["id"])
        start, end = milliseconds(trial["sent_ms"]), milliseconds(trial["end_ms"])
        if key in trials or end <= start:
            raise ValueError(f"Alertă duplicată sau interval invalid pentru {key}")
        trials[key] = (identifier(trial["sender"]), start, end)
    if not trials or not isinstance(run["events"], list):
        raise ValueError("Sunt necesare alerte de referință și o listă de evenimente")

    by_alert = defaultdict(list)
    for event in run["events"]:
        key = identifier(event["id"])
        if key not in trials:
            raise ValueError(f"Alertă necunoscută {key}")
        kind = event["kind"]
        if kind not in ("received", "accepted", "receipt_shown", "acceptance_shown"):
            raise ValueError(f"Eveniment necunoscut {kind}")
        target = identifier(event["phone"]) if kind.endswith("_shown") else None
        by_alert[key].append((milliseconds(event["ms"]), kind, target))

    sent_to_station, human, receipt, acceptance, return_trip, windows = [], [], [], [], [], []
    wrong = premature = extra_cases = repeated = late = 0
    for key, (sender, start, end) in trials.items():
        events = defaultdict(list)
        for t, kind, phone in by_alert[key]:
            if t < start:
                raise ValueError(f"Eveniment înaintea trimiterii pentru {key}")
            if t > end:
                late += 1
                continue
            if phone is not None and phone != sender:
                wrong += 1
                continue
            events[kind].append(t)
        delivered = min(events["received"], default=None)
        extra_cases += max(0, len(events["received"]) - 1)
        if delivered is not None:
            sent_to_station.append(delivered - start)
        accepted = min(events["accepted"], default=None)
        if accepted is not None:
            if delivered is None or accepted < delivered:
                raise ValueError(f"Preluare fără primire anterioară pentru {key}")
            human.append(accepted - delivered)
        for kind, proof, samples in (("receipt_shown", delivered, receipt),
                                     ("acceptance_shown", accepted, acceptance)):
            valid = [t for t in events[kind] if proof is not None and t >= proof]
            premature += len(events[kind]) - len(valid)
            repeated += max(0, len(valid) - 1)
            if valid:
                shown = min(valid)
                samples.append(shown - start)
                if kind == "acceptance_shown":
                    return_trip.append(shown - proof)
            elif kind == "receipt_shown":
                windows.append(end - start)
    return {
        "mode": mode, "revision": identifier(run["revision"]), "sent": len(trials),
        "received": len(sent_to_station), "accepted": len(human),
        "no_receipt_shown": len(windows), "unconfirmed_windows_ms": times(windows),
        "accepted_without_feedback": len(human) - len(acceptance),
        "wrong_phone": wrong, "unsupported_feedback": premature,
        "extra_cases": extra_cases, "repeated_feedback": repeated, "late_events": late,
        "send_to_station_ms": times(sent_to_station), "operator_wait_ms": times(human),
        "send_to_receipt_shown_ms": times(receipt),
        "send_to_acceptance_shown_ms": times(acceptance),
        "acceptance_to_phone_ms": times(return_trip),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("run", type=Path)
    args = parser.parse_args()
    try:
        ref, run = args.reference.read_bytes(), args.run.read_bytes()
        result = score(json.loads(ref), json.loads(run))
        result["reference_sha256"] = hashlib.sha256(ref).hexdigest()
        result["run_sha256"] = hashlib.sha256(run).hexdigest()
        print(json.dumps(result, indent=2))
    except (OSError, KeyError, TypeError, ValueError) as err:
        parser.error(str(err))
