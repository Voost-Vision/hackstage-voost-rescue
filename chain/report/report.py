#!/usr/bin/env python3
"""Generează raportul local Voost Rescue Mesh din jurnalele releelor."""

import argparse
import base64
import hashlib
import html
import sys
import tempfile
from collections import Counter, defaultdict
from pathlib import Path
from string import Template

from diagnostic import STEPS, durations, packets, read_logs, rounds, session_notes, time_sections


def esc(value):
    return html.escape(str(value), quote=True)


def badge(label, color=""):
    return f'<span class="badge {color}">{esc(label)}</span>'


def count_label(count, label, href, alert=False):
    color = "attention" if alert and count else ""
    return f'<a class="{color}" href="#{href}"><b>{count}</b>{label}</a>'


def session_id(event):
    return event.node, event.session


def session_card(events, number):
    first, last = events[0], events[-1]
    battery = [e.battery for e in events if e.battery >= 0]
    level = f"{battery[0]}% → {battery[-1]}%" if battery else "—"
    states = {e.side: e.code for e in events if e.event == "status"}
    state = " · ".join(f"{side} {code}" for side, code in states.items()) or "—"
    notes = list(dict.fromkeys(session_notes(events)))
    issues = f'<p class="warn">{esc(" · ".join(notes))}</p>' if notes else ""
    mode = "loop · ecou" if first.mode == "loop" else first.mode
    return f"""<article>
    <div class="line"><strong>T{first.node} din {first.size} · S{number}</strong>{badge(mode)}</div>
    <code class="small">{esc(first.session)}</code>
    <dl><dt>Evenimente</dt><dd>{len(events)}</dd><dt>Baterie</dt><dd>{level}</dd>
    <dt>Ultimele stări</dt><dd>{esc(state)}</dd><dt>Ultimul eveniment</dt>
    <dd>#{last.seq} {esc(last.event)} {esc(last.code)}</dd></dl>{issues}</article>"""


def missing_tablets(log):
    available = defaultdict(set)
    for events in log.sessions:
        e = events[0]
        available[e.size].add(e.node)
    for size, nodes in sorted(available.items()):
        for node in range(1, size + 1):
            if node not in nodes:
                yield f'<p class="warn">Lipsește jurnalul T{node} pentru lanțul de {size} tablete.</p>'


def trace(track, number, sections):
    e = track[0]
    attempts = rounds(track)
    # O a doua recepție înainte de încheiere face atribuirea unui răspuns incertă.
    overlap = any(r[-1].event not in ("return", "drop") for r in attempts[:-1])
    items = []
    round_number = 0
    for attempt in attempts:
        steps = " → ".join(esc(x.event) + (f" ({esc(x.code)})" if x.code else "") for x in attempt)
        times = [] if overlap else durations(attempt, sections)
        timing = " · ".join(f"{name} {ms} ms" for name, ms in times)
        if not timing and any(x.event in ("reply", "return") for x in attempt):
            timing = "durată incertă"
        label = "Fragment"
        if attempt[0].event == "receive":
            round_number += 1
            label = f"R{round_number}"
        incomplete = not any(x.event == "return" for x in attempt)
        note = '<small class="warn">Fără retur local observat</small>' if incomplete else ""
        items.append(f'<li><b>{label}</b> {steps}<small>{timing}</small>{note}</li>')
    if not items:
        items.append(f"<li>Doar date tehnice · {esc(track[-1].event)}</li>")
    elif track[-1] != attempts[-1][-1]:
        items.append(f"<li>Ultimul eveniment · {esc(track[-1].event)} {esc(track[-1].code)}</li>")
    return f"""<section class="trace">
    <strong>T{e.node} · S{number}</strong> {badge(e.mode)}<ol>{''.join(items)}</ol></section>"""


def packet_card(packet, session_info):
    title, detail = packet.diagnosis()
    labels = badge("Retur observat la T1", "teal") if packet.returned else badge("Fără retur la T1", "amber")
    if packet.loop:
        labels += badge("loop · ecou de probă", "lilac")
    incidents = sum(bool(e.incident) for e in packet.events)
    if incidents:
        labels += badge(f"Incidente · {incidents}", "amber")
    tracks = []
    for node in range(1, packet.size + 1):
        local = [t for t in packet.tracks if t[0].node == node]
        if not local:
            tracks.append(f'<section class="trace absent"><strong>T{node}</strong><p>Fără observații</p></section>')
        for track in local:
            tracks.append(trace(track, *session_info[session_id(track[0])]))
    seen = {(e.node, e.event) for e in packet.events}
    missing = [f"T{n} {s}" for n, s in packet.route() if (n, s) not in seen]
    gaps = f'<p class="warn">Etape neobservate · {", ".join(missing)}</p>' if missing else ""
    return f"""<article class="packet" data-ref="{packet.ref}">
    <div class="line"><h3><code>{packet.ref}</code></h3>{labels}
    <button hidden type="button" class="pick">Vezi în jurnal ↓</button></div>
    <p><strong>{title}</strong> · {detail}</p>
    <div class="grid">{''.join(tracks)}</div>{gaps}</article>"""


def event_row(e, number):
    def value(n, unit=""):
        return "—" if n < 0 else f"{n}{unit}"

    incident = ' class="incident"' if e.incident else ""
    return (f'<tr data-ref="{e.ref}" data-event="{esc(e.event)}"{incident}>'
            f'<td>T{e.node} · S{number}</td><td>{e.seq}</td><td>{value(e.t)}</td>'
            f'<td>{esc(e.event)}</td><td>{e.side or "—"}</td><td>{esc(e.code) or "—"}</td>'
            f'<td><code>{e.ref or "—"}</code></td><td>{value(e.ms)}</td>'
            f'<td>{value(e.port)} / {value(e.slot)}</td><td>{value(e.battery, "%")}</td>'
            f'<td>{e.wall if e.wall is not None else "—"}</td><td>{esc(e.source)}</td></tr>')


def incident_rows(counts):
    for (node, number, label, event, side, code), count in counts.most_common():
        yield (f"<tr><td>T{node} · S{number}</td><td>{label}</td><td>{esc(event)}</td>"
               f"<td>{side or '—'}</td><td>{esc(code) or '—'}</td><td>{count}</td></tr>")


def render(log, simulation=False):
    info = {}
    cards, rows = [], []
    counts = Counter()
    stages = set()
    for number, events in enumerate(log.sessions, 1):
        info[session_id(events[0])] = (number, time_sections(events))
        cards.append(session_card(events, number))
        for e in events:
            stages.add(e.event)
            if e.incident:
                counts[e.node, number, e.incident, e.event, e.side, e.code] += 1
            rows.append(event_row(e, number))

    paths = packets(log)
    absent = sum(not p.returned for p in paths)
    metrics = (count_label(len(paths), "Trasee de pachet", "trasee")
               + count_label(absent, "Fără retur la T1", "trasee", True)
               + count_label(sum(counts.values()), "Incidente de verificat", "incidente", True)
               + count_label(len(log.warnings), "Avertismente la import", "surse", True))
    options = [f'<option value="{esc(s)}">{esc(s)}</option>'
               for s in (*STEPS, *sorted(stages.difference(STEPS))) if s in stages]
    template = Path(__file__).with_name("template.html").read_text(encoding="utf-8")
    script = template.split("<script>", 1)[1].split("</script>", 1)[0]
    digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
    return Template(template).substitute(
        digest=digest, metrics=metrics, events=len(rows), sessions=len(cards),
        simulation="Simulare · " if simulation else "",
        files=len(log.sources), duplicates=log.duplicates,
        tablets="".join(cards) or "<p>Nu există sesiuni lizibile.</p>",
        missing="".join(missing_tablets(log)), stages="".join(options),
        packets="".join(packet_card(p, info) for p in paths),
        incidents="".join(incident_rows(counts)) or '<tr><td colspan="6">Fără incidente identificate.</td></tr>',
        rows="".join(rows), sources="".join(f"<li>{esc(s)}</li>" for s in log.sources),
        warnings="".join(f"<li>{esc(s)}</li>" for s in log.warnings),
        warning_count=len(log.warnings),
        empty="" if paths else "<p>Nu există referințe de pachet valide. Consultă jurnalul și sursele.</p>",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--simulare", action="store_true", help="marchează explicit datele fictive")
    parser.add_argument("files", metavar="fișier.jsonl", nargs="+", type=Path, help="jurnale locale UTF-8")
    parser.add_argument("-o", "--output", required=True, metavar="raport.html", type=Path, help="raport offline")
    args = parser.parse_args()
    output = args.output
    try:
        if any(output.resolve() == f.resolve() or
               (output.exists() and f.exists() and output.samefile(f)) for f in args.files):
            parser.error("raportul nu poate înlocui un fișier de intrare")
        log = read_logs(args.files)
        report = render(log, args.simulare)
        with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as handle:
            tmp = Path(handle.name)
            try:
                handle.write(report.encode("utf-8", errors="replace"))
                handle.close()
                tmp.replace(output)
            finally:
                tmp.unlink(missing_ok=True)
    except OSError as exc:
        parser.error(str(exc))
    print(f"{output} · sesiuni {len(log.sessions)} · copii ignorate {log.duplicates} "
          f"· avertismente {len(log.warnings)}", file=sys.stderr)
    return 0 if log.sessions else 1


if __name__ == "__main__":
    sys.exit(main())
