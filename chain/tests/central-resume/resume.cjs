"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");
require("../../../web/mesh.js");

const ids = "AB";
const slots = [0, 1];

function field(t, phone, tablet) {
  const dir = process.env.RESUME_BUILD;
  const jvm = spawn("java", ["-Xmx128m", "-Djava.library.path=" + dir, "-Dphone=" + phone,
    "-Dtablet=" + tablet, "-cp", dir + "/radio", "android.bluetooth.Field", dir + "/apps"],
    { stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: jvm.stdout })[Symbol.asyncIterator]();
  const exit = once(jvm, "close");
  t.after(async () => {
    jvm.stdin.end();
    assert.deepEqual(await exit, [0, null], "Simulator Java oprit");
  });
  return async (ms, commands) => {
    const guard = setTimeout(() => jvm.kill(), 10000);
    try {
      jvm.stdin.write([...commands, "advance " + ms].join(",") + "\n");
      const events = [];
      while (true) {
        const { value, done } = await lines.next();
        assert.ok(!done, "Pas incomplet");
        if (value.startsWith("end ")) return { time: Number(value.slice(4)), events };
        events.push(value);
      }
    } finally { clearTimeout(guard); }
  };
}

async function run(t, phone, tablet, chosen, mode, edge) {
  const step = field(t, phone, tablet);
  let time = 0, decision = null, suppress = false, restored = false;
  const now = () => time;
  const codes = slots.map(s => Mesh.newCode(s));
  const phones = codes.map(c => new Mesh.Phone(c, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const events = [];
  const ready = new Set();
  const connected = new Set();
  const pending = new Map();
  const confirmations = [0, 0];
  const count = prefix => events.filter(e => e.startsWith(prefix)).length;
  const fault = kind => "fault " + edge + " " + kind;
  let commands = [];

  async function advance(ms, ...actions) {
    const batch = await step(ms, [...commands, ...actions]);
    commands = [];
    time += ms;
    assert.equal(batch.time, time);
    for (const event of batch.events) {
      const [id, name, port, index, packet] = event.split(" ");
      if (name !== "packet") events.push(event);
      if (name === "status" && ids.includes(id)) {
        if (port === "ready") {
          connected.add(id);
          ready.add(id);
        } else connected.delete(id);
      }
      if (name !== "packet") continue;
      const slot = Number(index);
      assert.ok(slots.includes(slot));
      if (id === "D") {
        assert.equal(port, "2");
        assert.ok(packet === phones[slot].state.packet, "Cerere modificată");
        const reply = await desk.receive(slot, packet);
        assert.ok(reply);
        if (!suppress) {
          pending.set(reply, slot);
          commands.push(`reply D ${slot} ${reply}`);
        }
      } else {
        assert.equal(id, ids[slot], "Răspuns la alt participant");
        assert.equal(port, index);
        assert.equal(pending.get(packet), slot, "Răspuns fără cerere pe acest slot");
        pending.delete(packet);
        let valid = false;
        const terminal = phones[slot];
        const active = terminal.state.until !== null;
        await terminal.confirm(packet, () => { valid = true; });
        assert.equal(valid, active);
        if (active) {
          commands.push("confirmed " + id + " " + packet);
          confirmations[slot]++;
          if (terminal.state.taken !== null) commands.push("stop " + id);
        }
        if (decision === null || slot !== chosen) assert.equal(terminal.state.taken, null);
      }
    }
  }

  await advance(6000);
  assert.deepEqual([...connected].sort(), [...ids]);
  for (const registration of ["A registered L", "B registered L", "L registered M", "M registered R", "D registered R"])
    assert.equal(count(registration), 1);
  events.length = 0;
  if (mode === "gone") {
    await advance(0, fault("gone"));
    while (time < 21000) {
      await advance(100);
      if (!restored && count(edge[0] + " registered " + edge[1])) {
        restored = true;
        t.diagnostic(`Reînregistrare fără cerere după ${time - 6000} ms simulate`);
      }
    }
    assert.equal(count(edge[0] + " no_callback"), 1);
    if (!restored) t.diagnostic("Nicio revenire în cele 15 s de repaus.");
  }
  if (mode === "idle") {
    await advance(300000);
    await advance(3900, fault("empty"));
    await advance(12000, fault("error"));
    await advance(3900, fault("empty"));
    await advance(5000, fault("normal"));
    assert.ok(!events.some(e => / (lost|subscribe|connect|scan|withdraw)\b/.test(e)));
  }
  const start = time;
  for (const p of phones) assert.ok(await p.send(0, 1));
  assert.notEqual(phones[0].state.id, phones[1].state.id);

  // The host transmits only after ready and retries at the original 1.5 s cadence.
  async function tick(...actions) {
    for (const slot of slots) {
      const id = ids[slot];
      if ((time - start) % 1500 !== 0 && !ready.has(id)) continue;
      const value = phones[slot].outgoing();
      if (value && connected.has(id)) commands.push("send " + id + " " + value);
    }
    ready.clear();
    await advance(100, ...actions);
  }
  const until = async elapsed => { while (time - start < elapsed) await tick(); };
  if (mode === "first") await advance(0, fault("subscription"));
  await until(300);
  if (mode === "gone" || mode === "first") {
    while (!confirmations.every(Boolean) && time - start < Mesh.windowMs) await tick();
    if (!confirmations.every(Boolean)) t.diagnostic("Fără ambele primiri la 120 s");
  }
  const initial = desk.state.map(c => [c.id, c.slot, c.received]);
  assert.equal(initial.length, 2);
  const receipts = phones.map(p => p.state.received);
  assert.ok(receipts.every(when => when !== null));
  if (mode !== "first" && mode !== "gone") assert.deepEqual(receipts, [start + 200, start + 200]);
  if (mode === "first") {
    assert.ok(count(edge[0] + " silent") > 0);
    assert.equal(count(edge[0] + " subscribe"), 1);
    assert.ok(!events.some(e => / (lost|connect|withdraw)\b/.test(e)));
  }
  events.length = 0;
  if (["subscription", "mute", "ack", "descriptor"].includes(mode)) await tick(fault(mode));
  if (mode === "active") await tick(fault("gone"));
  if (mode === "desk" || mode === "late") suppress = true;
  if (mode === "healthy") await tick("fault LR shortcut", fault("empty"));
  await until(mode === "healthy" ? 60000 : Math.max(2000, time - start + 300));
  const selected = phones[chosen];
  if (["subscription", "mute", "descriptor"].includes(mode)) {
    assert.ok(count(edge[0] + " silent") > 0);
    assert.equal(confirmations[chosen], 1);
  }
  if (mode === "ack") assert.equal(count(edge[0] + " no_ack"), 1);
  if (mode === "active") {
    assert.equal(count(edge[0] + " no_callback"), 1);
    assert.equal(count(edge[0] + " dead_write"), 1);
  }
  assert.ok(desk.take(selected.state.id, chosen));
  decision = time;
  const prior = confirmations.slice();
  if (mode === "desk" || mode === "late") {
    if (mode === "late") await tick("fault LR shortcut");
    await until(mode === "late" ? 25500 : 60000);
    assert.deepEqual(confirmations, prior);
    assert.equal(selected.state.taken, null);
    suppress = false;
  }
  if (mode === "mute") {
    await until(18000);
    assert.equal(selected.state.taken, null);
    assert.equal(count("L lost"), 0);
    await tick("fault LR shortcut");
  }
  const available = time;
  while (selected.state.taken === null && time - start < Mesh.windowMs) await tick();
  const taken = selected.state.taken;
  const received = initial.find(c => c[1] === chosen)[2];
  t.diagnostic(`ms simulate · stație ${initial.map(c => c[2] - start).join("/")} · primiri ${receipts.map(r => r - start).join("/")} · operator ${decision - received} · ` +
    (taken === null ? "fără preluare la 120 s" : `retur ${taken - decision} · de la disponibilitate ${taken - available}`));
  assert.notEqual(taken, null, "Fără preluare la 120 s");
  assert.ok(taken - available < (mode === "descriptor" ? 40000 : 30000));
  assert.equal(count("D lost"), 0);
  if (mode === "mute") {
    assert.equal(count("L registered R"), 1);
    assert.equal(count("L lost M"), 1);
  } else if (["ack", "active", "descriptor"].includes(mode)) {
    assert.equal(count(edge[0] + " registered " + edge[1]), 1);
  } else {
    assert.ok(!events.some(e => / (lost|connect|withdraw)\b/.test(e)), "Reconectare inutilă");
    if (mode === "subscription") assert.equal(count(edge[0] + " subscribe"), 1);
    if (mode === "late") assert.equal(count("L saw R"), count("L scan"), "Scurtătura trebuie să fie vizibilă");
    if (["healthy", "idle"].includes(mode)) assert.ok(!events.some(e => / (scan|subscribe)$/.test(e)));
    if (mode === "desk") for (const id of "ABLM") assert.ok(count(id + " subscribe") <= 1);
  }

  const other = 1 - chosen;
  const after = confirmations[other];
  await until(Math.max(time - start + 3100, mode === "descriptor" ? 38000 : 0));
  if (mode === "descriptor") {
    assert.equal(count(edge[0] + " late_descriptor"), 1);
    assert.equal(count(edge[0] + " registered " + edge[1]), 1);
  }
  assert.ok(confirmations[other] > after, "Celălalt telefon nu a mai primit răspuns");
  assert.deepEqual(desk.state.map(c => [c.id, c.slot, c.received]), initial);
  for (const slot of slots) {
    const record = desk.state.find(c => c.slot === slot);
    assert.equal(record.id, phones[slot].state.id);
    assert.equal(record.taken, slot === chosen ? decision : null);
    assert.equal(phones[slot].state.received, receipts[slot]);
    assert.equal(phones[slot].state.taken, slot === chosen ? taken : null);
  }
  if (mode === "gone") assert.ok(restored, "Nicio revenire în 15 s fără trafic");
}

// The old desk still answers SOS, but after takeover only the point remains.
// Record actual GATT losses separately from searches and descriptor writes.
function checkHealthy(t, profile, chosen, taken, events, arrivals, replies) {
  const selected = ids[chosen];
  const other = 1 - chosen;
  const proof = profile === "proof";
  const changes = events.filter(e => / (scan|subscribe|connect|lost|registered|withdraw)\b/.test(e.line));
  const trace = changes.map(({ at, line }) => [at, ...line.split(" ").slice(0, 3)]);
  t.diagnostic("GATT · " + (trace.map(row => row.join(" ")).join(", ") || "stabil"));
  assert.equal(taken, profile === "wait" ? 117200 : 21200);
  assert.deepEqual(changes.filter(e => e.at <= taken || !e.line.startsWith(selected + " ")), [],
    "Schimbare cât timp SOS-ul primește răspunsuri sau pe altă legătură");

  // Count every loss. Improvements may prevent later switches, but may
  // never sacrifice the first attempt through R or leave a broken route.
  const switches = [];
  if (profile === "wait") {
    assert.deepEqual(trace, []);
  } else if (profile === "single") {
    const expected = [[34600, selected, "scan"], [36100, selected, "subscribe"]];
    for (let at = 49600; at < 120000; at += 15000) expected.push([at, selected, "scan"]);
    assert.deepEqual(trace, expected);
  } else {
    const limit = Number(process.env.RESUME_MAX_SWITCHES ?? 1);
    assert.ok(Number.isInteger(limit) && limit >= 1 && limit <= 8, "RESUME_MAX_SWITCHES trebuie să fie între 1 și 8");
    let peer = "L", scan = 0, renewed = false;
    for (let i = 0; i < trace.length;) {
      const [at, , action] = trace[i];
      if (action === "scan") {
        assert.ok(at - scan >= 7000 && at < 120000);
        scan = at;
        i++;
        continue;
      }
      if (action === "subscribe") {
        assert.ok(!renewed && at - (switches.at(-1) ?? taken) >= 12000 && at < 120000);
        renewed = true;
        i++;
        continue;
      }
      if (proof && at === 37800) {
        // Only the explicit host stop following authenticated proof can close R.
        assert.deepEqual(trace.slice(i), [[37800, selected, "lost", "R"]]);
        break;
      }
      const next = peer === "L" ? "R" : "L";
      assert.ok(scan > (switches.at(-1) ?? taken) && at < 120000);
      assert.deepEqual(trace.slice(i, i + 4), [
        [at, selected, "lost", peer], [at, selected, "connect", next],
        [at, selected, "subscribe"], [at, selected, "registered", next]
      ]);
      switches.push(at);
      peer = next;
      renewed = false;
      i += 4;
    }
    assert.deepEqual(trace[0], [34600, selected, "scan"]);
    assert.equal(switches[0], 36100);
    assert.ok(switches.length <= limit, `${switches.length} schimbări până la 120 s, limita ${limit}`);
    if (proof) {
      assert.deepEqual(switches, [36100]);
      assert.deepEqual(trace.at(-1), [37800, selected, "lost", "R"]);
    }
  }

  // Check every delivery and authenticated return, including the other phone
  // at each switch. The frame that triggers a switch is resent on ready.
  const sos = [], points = [], all = [];
  for (let sent = 0; sent < 120000; sent += 1500) {
    all.push(sent + 100);
    if (sent < taken && sent % 3000 === 0) sos.push(sent + 100);
    else if (!proof || sent < 37700) points.push(sent + (switches.includes(sent + 100) ? 200 : 100));
  }
  assert.deepEqual(arrivals[other], { sos: all, points: [] });
  assert.deepEqual(arrivals[chosen], { sos, points });
  assert.deepEqual(replies[other], all.map(at => at + 100));
  assert.deepEqual(replies[chosen], [...sos.map(at => at + 100), ...(proof ? [37700] : [])]);
  t.diagnostic(`Punct la intrarea în stație · ${points.length} cadre · ultimul la ${points.at(-1)} ms`);
}

// The same SOS can have two different encrypted requests on one slot.
// Let the endpoints choose the outgoing packet and authenticate every reply.
async function geo(t, phone, tablet, chosen, mode, edge, profile) {
  const step = field(t, phone, tablet);
  let time = 0;
  const now = () => time;
  const codes = slots.map(s => Mesh.newCode(s));
  const phones = codes.map(c => new Mesh.Phone(c, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const selected = ids[chosen];
  const active = mode === "solo" ? [chosen] : slots;
  const fixes = mode === "sos" ? [] : ["both", "later"].includes(mode) ? slots : [chosen];
  const readyAt = mode === "later" ? 1900 : 400;
  const firstPoint = mode === "later" ? 3000 : 1500;
  const healthy = mode === "healthy";
  const decision = profile === "wait" ? 117000 : healthy ? 20000 : 2000;
  const arrivals = slots.map(() => ({ sos: [], points: [] }));
  const replies = [[], []];
  const pointPackets = new Set();
  const peers = ["L", "L"];
  const ready = new Set(), connected = new Set();
  const events = [], sent = new Map(), pending = new Map();
  const lastReply = [null, null];
  const added = [], delayed = [];
  let commands = [];
  const times = prefix => events.filter(e => e.line.startsWith(prefix)).map(e => e.at);

  async function advance(ms) {
    const batch = await step(ms, commands);
    commands = [];
    time += ms;
    assert.equal(batch.time, time);
    for (const line of batch.events) {
      const [id, event, port, index, packet] = line.split(" ");
      if (healthy && ids.includes(id) && event === "registered") peers[ids.indexOf(id)] = port;
      if (event === "status") {
        if (port === "ready") {
          connected.add(id);
          ready.add(id);
        } else connected.delete(id);
      }
      if (event !== "packet") {
        events.push({ line, at: time - start });
        continue;
      }
      const slot = Number(index);
      assert.ok(slots.includes(slot));
      const p = phones[slot];
      if (healthy) {
        const leg = id === "D" ? "receive" : "return";
        const path = batch.events.filter(e => e.endsWith(` ${leg} ${slot}`)).map(e => e[0]).join("");
        const expected = peers[slot] === "R" ? "R" : id === "D" ? "LMR" : "RML";
        assert.equal(path, expected, `Traseu ${leg} pe ${ids[slot]} la ${time - start} ms`);
      }
      if (id === "D") {
        assert.equal(port, "2");
        assert.equal(sent.get(packet), slot);
        const point = packet !== p.state.packet;
        if (healthy) {
          arrivals[slot][point ? "points" : "sos"].push(time - start);
          // Legacy desk ignores the point. In the control, discard it
          // before Mesh.Desk until the phone actually registers with R.
          if (point && (profile !== "proof" || peers[slot] !== "R")) continue;
        }
        const previous = desk.state.find(c => c.slot === slot);
        let reply = await desk.receive(slot, packet);
        assert.ok(reply);
        if (point && !previous.lateGeo) {
          added[slot] = time - start;
          if (profile === "proof") continue; // lose just the first proof
        }
        if (mode === "invalid" && slot === chosen && time - start > 100 && time - start < 13500)
          reply = (reply[0] === "A" ? "B" : "A") + reply.slice(1);
        pending.set(reply, slot);
        commands.push(`reply D ${slot} ${reply}`);
      } else {
        assert.equal(id, ids[slot]);
        assert.equal(port, index);
        assert.equal(pending.get(packet), slot);
        pending.delete(packet);
        let valid = false;
        await p.confirm(packet, () => { valid = true; });
        if (mode === "invalid" && slot === chosen && time - start > 200 && time - start < 13500) {
          assert.ok(!valid && p.state.taken === null && p.state.lateGeoConfirmed == null);
          continue;
        }
        assert.ok(valid);
        lastReply[slot] = time - start;
        if (healthy) replies[slot].push(time - start);
        const verdict = `confirmed ${id} ${packet}`;
        // Simulate the WebView returning the verdict after the next frame started.
        if (mode === "healthy" && slot === chosen) delayed.push(verdict);
        else commands.push(verdict);
        if (p.state.taken !== null && p.lateGeoUntil === null) commands.push("stop " + id);
        if (slot !== chosen || time - start <= decision) assert.equal(p.state.taken, null);
      }
    }
  }

  const start = 6000;
  await advance(start - 100);
  assert.deepEqual([...connected].sort(), [...ids]);
  if (healthy) for (const id of ids) assert.equal(times(id + " registered L").length, 1);
  if (mode === "solo") commands.push("stop " + ids[1 - chosen]);
  await advance(100);
  events.length = 0;
  for (const s of active) assert.ok(await phones[s].sendGeo(0, null, { allowLateGeo: fixes.includes(s) || profile === "wait" }));
  while (time - start < (healthy ? 123100 : 45000)) {
    const elapsed = time - start;
    if (elapsed === 300) {
      for (const s of active) assert.equal(phones[s].state.received, start + 200);
      if ((healthy && profile !== "single") || mode === "mute") commands.push(`fault ${selected}R shortcut`);
      if (mode === "mute") commands.push(`fault ${edge} mute`);
      if (["sos", "point", "solo", "both", "later"].includes(mode)) commands.push(`fault ${edge} subscription`);
    }
    if (elapsed === readyAt) for (const s of fixes)
      assert.ok(await phones[s].addLateGeo({ lat: 1 + s, lon: -2, accuracy: 10, ageMs: 200 }));
    if (elapsed === decision) assert.ok(desk.take(phones[chosen].state.id, chosen));
    if (healthy) {
      const p = phones[chosen];
      const proved = profile === "proof" && elapsed >= 37700;
      assert.equal(p.state.lateGeoConfirmed, proved ? start + 37700 : undefined);
      if (elapsed === 29900) {
        assert.equal(await p.addLateGeo({ lat: 4, lon: -3, accuracy: 10, ageMs: 200 }), false);
        if (profile === "wait") assert.equal(phones[1 - chosen].lateGeoUntil, start + 30000);
      }
      if (profile === "wait" && elapsed === 30000) {
        const other = phones[1 - chosen];
        assert.equal(await other.addLateGeo({ lat: 5, lon: -3, accuracy: 10, ageMs: 200 }), false);
        assert.equal(other.lateGeoUntil, null);
      }
      if (elapsed >= readyAt && elapsed < 120000 && !proved)
        assert.equal(p.lateGeoUntil, start + 120000);
    }
    for (const s of active) {
      const id = ids[s];
      if (healthy && elapsed >= 120000 && elapsed % 1500 === 0) {
        assert.equal(phones[s].outgoing(), null, `${id} mai trimite la ${elapsed} ms`);
        assert.equal(phones[s].lateGeoUntil, null);
        assert.equal(phones[s].state.until, null);
        continue;
      }
      if (!connected.has(id) || (elapsed % 1500 !== 0 && !ready.has(id))) continue;
      const packet = phones[s].outgoing();
      if (!packet) continue;
      if (healthy && packet !== phones[s].state.packet) {
        assert.equal(s, chosen);
        pointPackets.add(packet);
        assert.equal(pointPackets.size, 1, "Punctul criptat s-a schimbat");
      }
      if (fixes.includes(s) && elapsed <= 12000)
        assert.equal(packet !== phones[s].state.packet, elapsed >= firstPoint && (elapsed - firstPoint) % 3000 === 0);
      sent.set(packet, s);
      commands.push(`send ${id} ${packet}`);
      if (id === selected) commands.push(...delayed.splice(0));
    }
    ready.clear();
    await advance(100);
  }

  const state = phones[chosen].state;
  const taken = state.taken === null ? null : state.taken - start;
  const subscriptions = times(edge[0] + " subscribe");
  t.diagnostic(`ms de la SOS · abonări ${JSON.stringify(subscriptions)} · operator ${decision} · preluare ${taken} · ` +
    `punct la stație ${added[chosen] ?? "–"} · dovadă ${state.lateGeoConfirmed == null ? "–" : state.lateGeoConfirmed - start}`);
  assert.equal(desk.state.length, active.length);
  if (mode === "solo") assert.equal(lastReply[1 - chosen], null);
  else assert.ok(lastReply[1 - chosen] > taken, "Celălalt telefon nu a mai primit răspuns");
  for (const s of active) {
    const record = desk.state.find(c => c.slot === s);
    assert.equal(record.id, phones[s].state.id);
    assert.equal(record.received, start + 100);
    assert.equal(record.taken, s === chosen ? start + decision : null);
    assert.equal(phones[s].state.received, start + 200);
    assert.equal(phones[s].state.taken, s === chosen ? start + taken : null);
    if (profile === "proof" && s === chosen) {
      assert.equal(added[s], 36200);
      assert.equal(record.lateGeo.lat, 1 + s);
      assert.equal(record.lateGeo.delayMs, readyAt);
      assert.equal(record.lateGeoId, state.lateGeoId);
      assert.equal(state.lateGeoConfirmed, start + 37700);
    } else if (fixes.includes(s) && !healthy) {
      assert.equal(record.lateGeo.lat, 1 + s);
      assert.equal(record.lateGeo.delayMs, readyAt);
      assert.equal(added[s], firstPoint + 100);
      const proof = phones[s].state.lateGeoConfirmed;
      assert.ok(proof >= start + added[s] && proof < start + Mesh.lateGeoWindowMs, "Lipsește dovada punctului");
      if (mode === "both") assert.equal(proof, start + 13700);
      if (mode === "later") assert.equal(proof, start + 15200);
    } else {
      assert.equal(record.lateGeo, undefined);
      assert.equal(phones[s].state.lateGeoConfirmed, undefined);
    }
  }
  if (healthy) {
    assert.equal(pointPackets.size, 1);
    assert.equal(state.lateGeoReady, start + readyAt);
    checkHealthy(t, profile, chosen, taken, events, arrivals, replies);
    return;
  }
  if (mode !== "invalid") assert.ok(times(edge[0] + " silent").length > 0);
  assert.deepEqual(times(selected + " scan"), [13600]);
  if (mode === "mute") {
    assert.equal(times(selected + " registered R").length, 1);
    assert.ok(taken !== null && taken < Mesh.lateGeoWindowMs);
  } else {
    assert.deepEqual(subscriptions, [13600]);
    assert.equal(taken, 13700);
    assert.equal(times(selected + " connect").length, 0);
    if (fixes.includes(chosen) && mode !== "later") assert.equal(state.lateGeoConfirmed, state.taken);
  }
}

// Exercise only the intermediary's observation of opaque frames. The desk
// receives every write but sends no replies, so no return can reset a timer.
async function separateRetries(t, phone, tablet, slot, release) {
  const step = field(t, phone, tablet);
  const id = ids[slot];
  const packets = [];
  for (const reason of [0, 1]) {
    const source = new Mesh.Phone(Mesh.newCode(slot));
    assert.ok(await source.send(0, reason));
    packets.push(source.outgoing());
  }
  assert.notEqual(packets[0], packets[1]);
  const initial = await step(6000, []);
  assert.ok(initial.events.includes(id + " status ready"));

  // Two independent streams on the same slot. In one run the first packet
  // returns after nine seconds of other traffic. In the other it returns
  // only three seconds later, but the phone has released the slot meanwhile.
  const resume = release ? 7500 : 18000;
  const change = release ? 6000 : 10500;
  const renewals = [];
  for (let elapsed = 0; elapsed <= resume + 15000; elapsed += 1500) {
    const packet = packets[elapsed < change || elapsed >= resume ? 0 : 1];
    const { events } = await step(100, [`send ${id} ${packet}`]);
    assert.ok(events.includes(`D packet 2 ${slot} ${packet}`), "Cadru pierdut la stație");
    for (const peer of "LM") if (events.includes(peer + " subscribe")) renewals.push([peer, elapsed]);
    if (release && elapsed === change) {
      await step(100, ["stop " + id]);
      const next = await step(1300, ["start " + id]);
      assert.ok(next.events.includes(id + " status ready"));
    } else await step(1400, []);
  }
  assert.deepEqual(renewals, [["L", resume + 12000], ["M", resume + 12000]]);
}

for (const [phone, tablet] of [[31, 25], [33, 33]]) {
  for (const chosen of slots) {
    const client = ids[chosen] + "L";
    for (const release of [false, true])
      test(`API ${phone}/${tablet} · serii distincte pe ${ids[chosen]} · ${release ? "eliberare" : "pauză"}`,
        t => separateRetries(t, phone, tablet, chosen, release));
    for (const profile of ["legacy", "single", "wait", "proof"])
      test(`API ${phone}/${tablet} · geo healthy ${client} · preia ${ids[chosen]} · ${profile}`,
        t => geo(t, phone, tablet, chosen, "healthy", client, profile));
    for (const mode of ["sos", "point", "invalid", "mute"])
      test(`API ${phone}/${tablet} · geo ${mode} ${client} · preia ${ids[chosen]}`,
        t => geo(t, phone, tablet, chosen, mode, client));
    for (const [mode, edge] of [
      ["sos", "LM"], ["point", "LM"], ["solo", "LM"], ["both", "LM"], ["both", "MR"], ["later", "LM"]
    ])
      test(`API ${phone}/${tablet} · geo ${mode} ${edge} · preia ${ids[chosen]}`,
        t => geo(t, phone, tablet, chosen, mode, edge));
    for (const [mode, edge] of [
      ["gone", client], ["gone", "LM"], ["gone", "MR"],
      ["active", client], ["active", "LM"], ["descriptor", "LM"],
      ["subscription", client], ["subscription", "LM"], ["subscription", "MR"],
      ["first", client], ["first", "LM"], ["mute", "LM"], ["ack", "LM"],
      ["idle", "LM"], ["desk", "DR"], ["late", "DR"], ["healthy", "LM"]
    ]) test(`API ${phone}/${tablet} · ${mode} ${edge} · preia ${ids[chosen]}`,
      t => run(t, phone, tablet, chosen, mode, edge));
  }
}
