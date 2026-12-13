"""Compare the C echo trace with the actual fixed Android intermediary events, offline."""
import json
from pathlib import Path
import subprocess
import sys

work = Path(sys.argv[1])
log = work / "simulated.jsonl"
for size in (2, 3):
    for pick in (0, 1):
        for loss in (False, True):
            proc = subprocess.run(["java", "-ea", "-cp", str(work / "classes"),
                                   "ro.voost.lab.route.Bridge", str(work / "probe"), str(log),
                                   str(size), str(pick), str(loss)], timeout=15, check=True,
                                  text=True, stdout=subprocess.PIPE)
            intermediate = [line.split() for line in proc.stdout.splitlines()]
            rows = [json.loads(line) for line in log.read_text().splitlines()]
            refs = [r["ref"] for r in rows if r["event"] == "accepted"]
            assert len(set(refs)) == len(refs) == 5
            assert rows[-1]["event"] == "stop"
            assert refs == [r["ref"] for r in rows if r["event"] == "receive"]
            headers = [0, 1, 2, 3, 2+pick]
            for ref, h in zip(refs, headers):
                local = [(r["event"], r["code"], r["port"], r["slot"]) for r in rows if r["ref"] == ref]
                assert local == [("receive", f"via_{size}", min(h, 2), h & 1),
                                 ("return", "queued", 2 if h < 2 else h & 1, h & 1),
                                 ("accepted", "corebluetooth", -1, h & 1)]
            for node in range(1, size):
                events = [row[1:] for row in intermediate if row[0] == str(node)]
                assert [e[-1] for e in events if e[1] == "receive"] == refs
                assert [e[-1] for e in events if e[1] == "reply"] == refs[:4 if loss else 5]
                via = ("entry_" if node == 1 else "via_") + "123"[node-1:size]
                for i, (ref, h) in enumerate(zip(refs, headers)):
                    slot, src, dest = str(h & 1), str(min(h, 2)), str(2 if h < 2 else h & 1)
                    expected = [["in", "receive", via, src, slot], ["out", "send", "offer", src, slot],
                                ["out", "write", "ok", "-1", slot]]
                    if i < 4 or not loss:
                        expected += [["out", "reply", "ok", dest, slot], ["in", "return", "queued", dest, slot],
                                     ["in", "notify", "notify_0", "-1", slot]]
                    assert [e[:-1] for e in events if e[-1] == ref] == expected
            print(f"Simulare · {size} relee · {'AB'[pick]} · 5 acceptări locale · "
                  f"{4 if loss else 5} retururi întregi pe fiecare intermediar")
