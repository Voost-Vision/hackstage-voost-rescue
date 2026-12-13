"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");

const ids = "AB";
const slots = [0, 1];
const build = process.env.BLE_ROUTE;
require(process.env.BLE_MESH_REF ? build + "/mesh.js" : "../../web/mesh.js");
const coldWindowMs = 30000;
// Count characteristic submissions on the selected phone, starting at registration.
const trials = {
  normal: 0, register: 1, sos: 4, position: 8, alternating: 16,
  cut: 0, renew: 0, alternative: 0, silent: 0, unanswered: 0
};

async function exercise(t, chosen, mode, { restart = false, cold = false, skew = 0, rotate = "", solo = false } = {}) {
  const active = solo ? [1] : slots;
  const target = ids[chosen], reject = trials[mode] ?? 0;
  const radio = restart || cold ? ["-Dphone=36", "-Dtablet=33", "-Ddiscovery=" + mode] : ["-Dphone=33", "-Dtablet=25"];
  if (cold) radio.push("-Dcold=true", "-Dskew=" + skew, "-Drotate=" + rotate, "-Dsolo=" + solo);
  const child = spawn("java", ["-Xmx128m", "-Djava.library.path=" + build, ...radio,
    "-Dtarget=" + target, "-Dreject=" + reject, "-cp", build + "/radio",
    cold ? "android.bluetooth.ColdField" : "android.bluetooth.Field", build + "/apps"],
    { stdio: ["pipe", "pipe", "inherit"], timeout: 30000 });
  const exit = once(child, "close");
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    child.stdin.end();
    assert.deepEqual(await exit, [0, null]);
  });

  let time = 0, decision, firstReceipt, resumed;
  const fixes = [], readyAt = [2300, 2000], deliveryUntil = [];
  const now = () => time;
  const codes = slots.map(s => Mesh.newCode(s));
  const phones = codes.map(c => new Mesh.Phone(c, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const selected = phones[chosen];
  const connected = new Set(), pending = new Map(), sent = new Map();
  const next = [0, 0], last = [null, null], events = [], commands = [], requests = [];
  const count = prefix => events.filter(line => line.startsWith(target + " " + prefix)).length;
  const record = s => desk.state.find(c => c.slot === s);

  for (const s of active) assert.ok(await phones[s].sendGeo(0, null, { allowLateGeo: cold || (!restart && s === chosen) }));
  async function step() {
    for (const s of active) {
      if (!connected.has(s) || time < next[s]) continue;
      const packet = phones[s].outgoing();
      if (!packet) continue;
      if (cold && packet !== phones[s].state.packet) {
        assert.notEqual(phones[s].state.received, null);
        assert.ok(time < deliveryUntil[s]);
      }
      next[s] = time + 1500;
      sent.set(packet, s);
      commands.push(`send ${ids[s]} ${packet}`);
    }
    commands.push("advance 50");
    child.stdin.write(commands.splice(0).join(",") + "\n");
    time += 50;
    for (;;) {
      const { value, done } = await lines.next();
      assert.ok(!done, "Pas incomplet");
      const [id, event, port, index, packet] = value.split(" ");
      if (id === "end") return assert.equal(Number(event), time);
      if (event !== "packet") events.push(value);
      if (event === "status" && ids.includes(id)) {
        const s = ids.indexOf(id);
        if (port === "ready") {
          connected.add(s);
          next[s] = time;
        } else connected.delete(s);
      }
      if (event !== "packet") continue;
      const s = Number(index), p = phones[s];
      assert.ok(p);
      if (id === "D") {
        assert.equal(port, "2");
        assert.equal(sent.get(packet), s);
        const reply = await desk.receive(s, packet);
        assert.ok(reply);
        if (s === chosen) requests.push(packet);
        if (record(s).lateGeo) fixes[s] ??= time;
        if (mode === "alternating" && s === chosen && time === fixes[s]) continue;
        if (s === chosen && (mode === "unanswered" || (mode === "silent" && p.state.received !== null))) continue;
        pending.set(reply, s);
        commands.push(`reply D ${s} ${reply}`);
      } else {
        assert.equal(id, ids[s]);
        assert.equal(port, index);
        assert.equal(pending.get(packet), s);
        pending.delete(packet);
        let valid = false;
        await p.confirm(packet, () => { valid = true; });
        assert.ok(valid);
        commands.push(`confirmed ${id} ${packet}`);
        last[s] = time;
        if (p.state.taken !== null) {
          assert.equal(s, chosen);
          assert.ok(time > decision);
          if (p.lateGeoUntil === null) commands.push("stop " + id);
        }
      }
    }
  }

  while (time < Mesh.windowMs) {
    if (cold) {
      for (const s of active) {
        if (time === readyAt[s]) {
          const point = { lat: 1 + s, lon: -2, accuracy: 10, ageMs: 100 };
          assert.ok(await phones[s].addLateGeo(point));
          deliveryUntil[s] = phones[s].lateGeoUntil;
          assert.ok(deliveryUntil[s] >= coldWindowMs);
          assert.equal(await phones[s].addLateGeo({ ...point, lat: 3 }), false);
        }
        if (time === deliveryUntil[s]) assert.equal(phones[s].lateGeoUntil, null);
      }
    } else if (selected.state.received !== null && !firstReceipt) {
      firstReceipt = time;
      if (restart) {
        assert.ok(phones.every(p => p.state.received !== null));
        commands.push("stop L");
      } else assert.ok(await selected.addLateGeo({ lat: 1, lon: -2, accuracy: 10, ageMs: 100 }));
      if (mode === "cut") commands.push("cut " + target + "L");
      if (mode === "renew") commands.push("fault " + target + "L subscription");
      if (mode === "alternative") commands.push("fault " + target + "L mute", "fault " + target + "R shortcut");
    }
    if ((mode === "cut" || restart) && time === firstReceipt + 3000) {
      assert.ok(decision && selected.state.taken === null);
      resumed = time;
      commands.push(restart ? "start L" : "restore " + target + "L");
    }
    const observed = mode === "unanswered" ? desk.state : active.map(s => phones[s].state);
    if (!decision && observed.length === active.length && observed.every(p => p.received !== null && time >= p.received + 2000)) {
      decision = time;
      assert.ok(desk.take(selected.state.id, chosen));
    }
    await step();
    if (selected.state.taken !== null && (restart || selected.lateGeoUntil === null)
        && (solo || last[1 - chosen] > selected.state.taken)) break;
  }

  const p = selected.state;
  const firstFix = fixes[chosen];
  const drops = count("status retry");
  t.diagnostic(`ms simulate · stație ${record(chosen)?.received ?? "–"} · primire ${p.received ?? "–"} · operator ${decision ?? "–"}` +
    ` · preluare ${p.taken ?? "–"} · retur ${p.taken === null ? "–" : p.taken - decision}` +
    ` · punct ${firstFix ?? "–"} · dovadă ${p.lateGeoConfirmed ?? "–"} · retry ${drops}`);
  if (cold) {
    const deskReady = events.indexOf("D status ready");
    assert.ok(deskReady >= 0 && active.every(s => deskReady < events.indexOf(ids[s] + " scan")));
    assert.equal(events.includes("A scan"), !solo);
    assert.equal(events.filter(line => line === "D registered L f002").length, 1);
    const starts = active.map(s => {
      const state = phones[s].state;
      const times = events.filter(line => line.startsWith(ids[s] + " discovery ")).map(line => +line.split(" ")[2]);
      t.diagnostic(`${ids[s]} · descoperiri ${times.join(", ")} · stație ${record(s)?.received ?? "–"}` +
        ` · primire ${state.received ?? "–"} · punct ${fixes[s] ?? "–"} · dovadă ${state.lateGeoConfirmed ?? "–"}`);
      assert.equal(state.lateGeoReady, readyAt[s]);
      assert.equal(events.filter(line => line === ids[s] + " new_handle").length,
        rotate.includes(ids[s]) ? times.length : 0);
      return times;
    });
    if (!solo) assert.equal(starts[1][0] - starts[0][0], skew);
    if (mode === "persistent") {
      assert.equal(time, Mesh.windowMs);
      assert.equal(desk.state.length, 0);
      assert.equal(sent.size, 0);
      for (const phone of phones) {
        assert.equal(phone.outgoing(), null);
        assert.equal(phone.state.received, null);
        assert.equal(phone.state.taken, null);
        assert.equal(phone.state.lateGeoConfirmed, undefined);
      }
      return;
    }
    if (mode === "clean") {
      assert.ok(starts.every(a => a.length === 1));
      assert.ok(active.every(s => phones[s].state.received !== null && phones[s].state.received < 1000));
    }
    if (mode === "once") assert.equal(count("empty "), 1);
    if (mode === "three") assert.equal(count("empty "), 3);
    if (mode === "overlap") {
      assert.equal(desk.state.length, 2, "Ambele SOS-uri trebuie să ajungă la dispecerat");
      assert.deepEqual(starts.map(a => a.length), [2, 2]);
      assert.equal(events.filter(line => line.includes(" empty ")).length, 2);
      assert.ok(Math.abs(starts[1][1] - starts[0][1]) >= 500);
    }
  }
  assert.equal(desk.state.length, active.length);
  if (!solo) {
    assert.notEqual(phones[0].state.id, phones[1].state.id);
    assert.equal(phones[1 - chosen].state.taken, null);
  }
  assert.ok(decision);
  for (const s of active) {
    assert.equal(record(s).id, phones[s].state.id);
    assert.equal(record(s).taken, s === chosen ? decision : null);
    if (s === chosen && mode === "unanswered") assert.equal(phones[s].state.received, null);
    else assert.ok(phones[s].state.received >= record(s).received);
    assert.ok(events.includes(ids[s] + " registered L f00" + s));
  }
  if (cold) {
    assert.ok(p.taken > decision && (solo || last[1 - chosen] > p.taken));
    // Measure cold recovery against a fixed 30 s target even when the
    // endpoint allows a prepared point to remain active for longer.
    for (const s of active) {
      const entry = record(s), state = phones[s].state;
      if (mode === "outage") assert.ok(entry.received >= coldWindowMs);
      const expired = mode === "outage" && entry.received >= deliveryUntil[s];
      assert.equal([...sent.values()].filter(slot => slot === s).length, expired ? 1 : 2);
      assert.equal(entry.geo, null);
      if (expired) {
        assert.equal(entry.lateGeo, undefined);
        assert.equal(state.lateGeoConfirmed, undefined);
      } else {
        assert.deepEqual(entry.lateGeo, { lat: 1 + s, lon: -2, accuracy: 10.1, ageMs: 100, delayMs: readyAt[s] });
        assert.equal(entry.lateGeoId, state.lateGeoId);
        assert.ok(state.received < fixes[s] && fixes[s] < state.lateGeoConfirmed);
        assert.ok(state.lateGeoConfirmed < deliveryUntil[s]);
        if (mode !== "outage") assert.ok(state.lateGeoConfirmed < coldWindowMs);
      }
    }
    return;
  }
  if (restart) {
    assert.equal(events.includes("L rotated"), mode === "rotated");
    const attempts = slots.map(s => {
      const times = events.filter(line => line.startsWith(ids[s] + " discovery ")).map(line => +line.split(" ")[2]);
      t.diagnostic(ids[s] + " · redescoperiri la " + times.join(", ") + " ms");
      return times;
    });
    for (const s of slots) {
      const times = attempts[s];
      assert.ok(times.length);
      if (mode === "persistent") {
        assert.equal(time, 120000);
        assert.equal(phones[s].outgoing(), null);
        assert.equal(phones[s].state.taken, null);
        assert.equal(last[s], firstReceipt);
      } else {
        assert.equal(times.length, { clean: 1, once: 2, overlap: 3, rotated: 3 }[mode]);
        assert.ok(last[s] > resumed);
      }
    }
    if (mode !== "persistent") assert.ok(p.taken > resumed && last[1 - chosen] > p.taken);
    return;
  }
  assert.ok(last[1 - chosen] > (p.taken ?? decision));
  assert.equal(record(chosen).lateGeo?.delayMs, firstReceipt);
  assert.equal(record(1 - chosen).lateGeo, undefined);
  assert.equal(count("busy "), reject ? 1 : 0);
  if (reject) assert.ok(events.includes(target + " busy " + (reject === 1 ? "240 " + chosen : chosen + " 2")));
  if (mode === "alternating") {
    assert.notEqual(requests[1], p.packet);
    assert.deepEqual(requests, [p.packet, requests[1], p.packet, requests[1]]);
    assert.ok(p.taken < p.lateGeoConfirmed);
  }
  if (mode === "silent" || mode === "unanswered") {
    assert.equal(time, 120000);
    assert.equal(selected.outgoing(), null);
    assert.equal(selected.state.until, null);
    assert.deepEqual(selected.state.stops, [{ at: 120000, received: mode === "silent" }]);
    assert.equal(p.lateGeoConfirmed, undefined);
    assert.equal(p.taken, null);
  } else {
    assert.ok(p.taken > decision && p.lateGeoConfirmed >= firstFix && p.lateGeoConfirmed < Mesh.lateGeoWindowMs);
    if (mode === "cut") assert.ok(p.taken >= resumed && count("registered L") === 2);
    if (mode === "renew") assert.equal(count("subscribe"), 2);
    if (mode === "alternative") assert.equal(count("registered R"), 1);
  }
  assert.equal(drops, mode === "cut" ? 1 : 0, "Deconectare neașteptată");
}

for (const mode of Object.keys(trials)) {
  for (const slot of slots) test(`API 33/25 · ${mode} · operatorul alege numai ${ids[slot]}`,
    t => exercise(t, slot, mode));
}
for (const mode of ["clean", "once", "overlap", "rotated", "persistent"]) {
  for (const slot of slots) test(`API 36/33 · restart ${mode} · operatorul alege numai ${ids[slot]}`,
    t => exercise(t, slot, mode, { restart: true }));
}
for (const [mode, skew, rotate = ""] of [
  ["clean", 210], ["overlap", 210], ["overlap", 0], ["overlap", 210, "AB"], ["overlap", -210, "AB"],
  ["overlap", -210, "B"], ["outage", 210], ["persistent", 210]
]) {
  for (const slot of slots) test(`API 36/33 · cold ${mode} · B−A ${skew} ms · ID nou ${rotate || "–"} · preluare ${ids[slot]}`,
    t => exercise(t, slot, mode, { cold: true, skew, rotate }));
}
for (const mode of ["clean", "once", "three"]) {
  test(`API 36/33 · cold ${mode} · B singur`, t => exercise(t, 1, mode, { cold: true, solo: true }));
}
