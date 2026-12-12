"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");
require(process.env.GEO_MESH);
require("../../../network/desk.js");
require("../../../network/fast/fast.js");

const slots = [0, 1];
const labels = "AB";
// Puncte inventate în larg. Raza transmisă include marja de 0,1 m a codării.
const sea = { lat: 43.962134, lon: 29.321567, accuracy: 8, ageMs: 0 };
const ocean = { lat: -30.654321, lon: -25.123456, accuracy: 17, ageMs: 30000 };
const pairs = [
  ["același punct", sea, sea],
  ["puncte diferite", sea, ocean],
  ["numai A are poziție", ocean, null],
  ["ambele fără poziție", null, null]
];

function radio(t, depth) {
  const dir = process.env.GEO_BUILD;
  const jvm = spawn("java", ["-Xmx128m", "-Djava.library.path=" + dir, "-cp", dir + "/radio",
    "android.bluetooth.GeoRoute", dir + "/apps", String(depth)], { stdio: ["pipe", "pipe", "inherit"] });
  const closed = once(jvm, "close");
  const lines = createInterface({ input: jvm.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    jvm.stdin.end();
    assert.deepEqual(await closed, [0, null], "Simulatorul Java s-a oprit cu eroare");
  });
  let time = 0;
  async function advance(ms, ...commands) {
    const guard = setTimeout(() => jvm.kill(), 10000);
    try {
      jvm.stdin.write([...commands, "advance " + ms, ""].join("\n"));
      const events = [], packets = [];
      for (;;) {
        const { done, value } = await lines.next();
        assert.ok(!done, "Simulatorul s-a oprit înainte de sfârșitul pasului");
        const [device, event, port, slot, packet] = value.split(" ");
        if (device === "end") {
          time += ms;
          assert.equal(Number(event), time);
          return { events, packets };
        }
        if (event === "packet") packets.push({ device, port: Number(port), slot: Number(slot), packet });
        else events.push(value);
      }
    } finally {
      clearTimeout(guard);
    }
  }
  return { advance, now: () => time };
}

function checkPacket(packet) {
  assert.ok(typeof packet === "string" && packet.length === 64 && /^[A-Za-z0-9+/]{62}==$/.test(packet),
    "Pachetul trebuie să aibă 64 de caractere Base64");
}

async function exercise(t, depth, fixes, chosen, mode) {
  const pause = mode === "pause";
  const early = mode === "early";
  const { advance, now } = radio(t, depth);
  const path = depth === 1 ? "R" : "LMR";
  const { events, packets } = await advance(6000);
  assert.equal(packets.length, 0);
  for (const slot of slots) assert.ok(events.includes(`${labels[slot]} registered ${path[0]} f00${slot}`));
  assert.ok(events.includes("D registered R f002"));
  let saved;
  const station = new Station(null, state => { saved = structuredClone(state.cases); },
    () => assert.fail("Stația nu trebuie să folosească IP"), now);
  const phones = station.codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const immediate = [];
  const fast = new FastBLE(station.desk, (slot, packet) => {
    immediate.push({ slot, packet });
    return true;
  });
  const start = now();
  for (const slot of slots) {
    const fix = fixes[slot];
    assert.equal(await phones[slot].sendGeo(2, fix && { ...fix }), true);
  }
  const original = phones.map(phone => phone.outgoing());
  original.forEach(checkPacket);
  assert.notEqual(phones[0].state.id, phones[1].state.id);

  function checkCases(taken = null) {
    assert.equal(station.desk.state.length, 2);
    assert.deepEqual(saved, station.desk.state);
    for (const slot of slots) {
      const c = saved.find(entry => entry.slot === slot);
      assert.ok(c);
      assert.equal(c.id, phones[slot].state.id);
      assert.equal(c.received, start + 100);
      assert.equal(c.taken, slot === chosen ? taken : null);
      assert.equal(c.reason, 2);
      assert.equal(c.place, null);
      const fix = fixes[slot];
      assert.deepEqual(c.geo, fix && { ...fix, accuracy: fix.accuracy + 0.1 });
    }
  }

  function checkPhones(received, taken = null) {
    for (const slot of slots) {
      const state = phones[slot].state;
      const first = early && taken !== null && slot === chosen ? taken : received;
      assert.equal(state.received, first, "Primire pe " + labels[slot]);
      assert.equal(state.taken, slot === chosen ? taken : null, "Preluare pe " + labels[slot]);
      assert.equal(state.sent, start);
    }
  }

  function checkPath(batch, event, expectedSlots) {
    const route = event === "receive" ? path : [...path].reverse().join("");
    for (const slot of slots) {
      const hops = batch.events.filter(line => line.endsWith(` ${event} ${slot}`)).map(line => line[0]);
      assert.equal(hops.join(""), expectedSlots.includes(slot) ? route : "", event + " " + labels[slot]);
    }
  }

  async function requests(offline = false) {
    const batch = await advance(100, ...slots.map(slot => {
      const body = phones[slot].outgoing();
      assert.ok(body === original[slot], "Reluarea trebuie să păstreze pachetul inițial");
      return `send ${slot} ${body}`;
    }));
    checkPath(batch, "receive", slots);
    if (offline) {
      assert.equal(batch.packets.length, 0);
      assert.equal(batch.events.filter(line => line === "R drop no_peer_or_full").length, 2);
      return;
    }
    const replies = [];
    assert.deepEqual(batch.packets.map(p => p.slot).sort(), slots);
    for (const { device, port, slot, packet } of batch.packets) {
      assert.equal(device, "D");
      assert.equal(port, 2);
      assert.ok(packet === original[slot], "Cerere modificată pe traseu");
      replies.push({ slot, packet: await fast.receive(slot, packet) });
    }
    return replies;
  }

  async function deliver(replies) {
    const batch = await advance(100, ...replies.map(({ slot, packet }) => {
      checkPacket(packet);
      return `reply ${slot} ${packet}`;
    }));
    const expected = replies.map(r => r.slot).sort();
    checkPath(batch, "return", expected);
    checkPath(batch, "receive", []);
    assert.deepEqual(batch.packets.map(p => p.slot).sort(), expected);
    const confirmed = [];
    for (const { device, port, slot, packet } of batch.packets) {
      assert.equal(device, labels[slot]);
      assert.equal(port, slot);
      assert.ok(packet === replies.find(r => r.slot === slot).packet, "Răspuns modificat pe traseu");
      const active = phones[slot].state.until !== null;
      let verified = false;
      const changed = await phones[slot].confirm(packet, () => { verified = true; });
      assert.equal(verified, active, "Confirmarea legăturii active");
      if (verified) confirmed.push(`confirmed ${slot} ${packet}`);
      else assert.equal(changed, false, "Primirea întârziată a schimbat preluarea");
    }
    assert.equal((await advance(0, ...confirmed)).packets.length, 0);
  }

  const receipts = await requests();
  checkCases();
  checkPhones(null);
  let received = null;
  if (!early) {
    await deliver(receipts);
    received = now();
    checkPhones(received);
    const before = await advance(100, ...(pause ? ["pause"] : []));
    assert.equal(before.packets.length, 0);
    if (pause) {
      assert.ok(before.events.includes("D lost R"));
      fast.clear();
    }
  }
  const entry = station.desk.state.find(c => c.slot === chosen);
  const taken = now();
  assert.equal(station.take(entry), true);
  checkCases(taken);
  assert.equal(await fast.afterTake(entry), !pause);
  checkPhones(received);
  if (pause) {
    assert.equal(immediate.length, 0);
    assert.equal((await advance(1200)).packets.length, 0);
    await requests(true);
    checkCases(taken);
    checkPhones(received);
    assert.equal((await advance(1300)).packets.length, 0);
    const back = await advance(100, "resume");
    assert.ok(back.events.includes("D registered R f002"));
    assert.equal(back.packets.length, 0);
    const retries = await requests();
    checkPhones(received);
    await deliver(retries);
  } else {
    assert.deepEqual(immediate.map(r => r.slot), [chosen]);
    await deliver(immediate);
  }
  const confirmedAt = now();
  checkPhones(received, confirmedAt);
  if (early) {
    // Cele două răspunsuri inițiale sunt încă la stație. Le eliberăm după preluare.
    await deliver(receipts);
    checkPhones(now(), confirmedAt);
  }
  checkCases(taken);
  assert.equal(phones[chosen].outgoing(), null);
  assert.ok(phones[1 - chosen].outgoing() === original[1 - chosen]);
  const times = phones.map(phone => phone.state.received - start).join("/");
  t.diagnostic(`ms simulate · primire A/B ${times} · operator ${taken - entry.received} · retur ${confirmedAt - taken}`);
}

const modes = { fast: "retur imediat", pause: "reluare după pauză", early: "preluare înaintea primei confirmări" };
for (const depth of [1, 3]) {
  for (const [name, a, b] of pairs) {
    for (const chosen of slots) {
      for (const [mode, action] of Object.entries(modes)) {
        test(`${depth === 1 ? "1 releu" : "3 relee"} · ${name} · preia ${labels[chosen]} · ${action}`,
          t => exercise(t, depth, [a, b], chosen, mode));
      }
    }
  }
}
