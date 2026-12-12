"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { existsSync, mkdtempSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { createInterface } = require("node:readline");
const { after, before, test } = require("node:test");
const android = require("../../../tests/RelayChoiceAndroid.cjs");
require("../../../web/mesh.js");

const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
function tool(name) {
  const local = join(jdk, "bin", name);
  return existsSync(local) ? local : name;
}

let classes;
before(() => {
  classes = mkdtempSync(join(__dirname, ".burst-"));
  const sources = ["Central", "CentralChannel", "BleRelayProtocol", "Frame", "Radio", "RelayChoice"];
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", classes,
    ...android(classes), ...sources.map(name => join(__dirname, "../../../android/src", name + ".java")),
    join(__dirname, "BurstProbe.java")], { stdio: "inherit" });
});
after(() => { if (classes) rmSync(classes, { recursive: true, force: true }); });

function connect(t) {
  const child = spawn(tool("java"), ["-ea", "-cp", classes, "ro.voost.mesh.BurstProbe"],
    { stdio: ["pipe", "pipe", "inherit"] });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    child.stdin.end();
    assert.deepEqual(await closed, [0, null]);
  });
  return async (...fields) => {
    child.stdin.write(fields.join(" ") + "\n");
    const line = await lines.next();
    assert.ok(!line.done, "Lipsește răspunsul releului");
    return line.value;
  };
}

const DESK = 2;
const TICK = 1500;
const CAPACITY = 8;
const slots = [0, 1];

// Experimental rules run outside Central. Replies are never filtered.
function skip(policy, pending, frame) {
  if (frame.port === DESK || policy === "product") return false;
  const identical = other => other.port === frame.port && other.slot === frame.slot &&
    other.packet === frame.packet;
  switch (policy) {
    case "pending": return pending.some(identical);
    case "waiting": return pending.slice(1).some(identical);
    case "six": return pending.length >= 6 && pending.some(identical);
    default: throw new Error(policy);
  }
}

// Queue entries mirror the client's accepted frames only for measurement,
// checking FIFO and filtering identical requests in the comparison run.
async function simulate(t, { partMs, delay = 3750, selected = 1, order = slots,
    policy = "product", loseFirst = false, takeAt = 30000 }) {
  const link = connect(t);
  let now = 0;
  const clock = () => now;
  const codes = slots.map(Mesh.newCode);
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, clock));
  const desk = new Mesh.Desk(codes, [], undefined, clock);
  for (const phone of phones) assert.ok(await phone.send(2, 1));
  assert.notEqual(phones[0].state.id, phones[1].state.id);
  const originals = phones.map(phone => phone.state.packet);
  const pending = [], replies = [];
  let tick = 0, write = Infinity, take = takeAt, part = 0;
  const stats = () => ({ offers: 0, merged: 0, drops: 0, writes: 0, lastIn: null });
  const requests = slots.map(() => ({ ...stats(), peakIdentical: 0 })), responses = slots.map(stats);
  const lost = new Set();
  let peak = 0, deadline;
  const states = () => phones.map(p => [p.state.received, p.state.taken]);

  async function offer(frame) {
    const { port, slot, packet } = frame;
    const tally = (port === DESK ? responses : requests)[slot];
    tally.offers++;
    if (skip(policy, pending, frame)) {
      tally.merged++;
      return;
    }
    const result = await link(now, "offer", port, slot, packet);
    if (result === "queue_full") {
      assert.equal(pending.length, CAPACITY);
      tally.drops++;
      return;
    }
    assert.equal(result, "offered");
    assert.ok(pending.length < CAPACITY);
    if (!pending.length) write = now + partMs;
    pending.push(frame);
    tally.lastIn = now;
    if (port !== DESK) {
      const count = pending.filter(p => p.port === port && p.packet === packet).length;
      tally.peakIdentical = Math.max(tally.peakIdentical, count);
    }
    peak = Math.max(peak, pending.length);
  }

  async function completePart() {
    const result = await link(now, "part");
    write = now + partMs;
    if (++part < 4) {
      assert.equal(result, "part");
      return;
    }
    part = 0;
    const { port, slot, packet, taken } = pending.shift();
    if (!pending.length) write = Infinity;
    const [target, route, body] = result.split(" ");
    assert.equal(Number(target), port === DESK ? slot : DESK);
    assert.equal(Number(route), slot);
    assert.ok(body === packet, "Conținut diferit la întoarcere");
    if (port !== DESK) {
      requests[slot].writes++;
      requests[slot].lastAtDesk = now;
      const reply = await desk.receive(slot, body);
      assert.ok(reply);
      const entry = desk.state.find(c => c.slot === slot);
      assert.equal(entry.id, phones[slot].state.id);
      replies.push({ due: now + delay, port: DESK, slot, packet: reply, taken: entry.taken !== null });
      return;
    }
    responses[slot].writes++;
    // A loss at the endpoint after a successful write is invisible to the queue.
    if (loseFirst && !lost.has(slot + "/" + taken)) {
      lost.add(slot + "/" + taken);
      return;
    }
    const expected = states();
    expected[slot][0] ??= now;
    if (taken) expected[slot][1] ??= now;
    await phones[target].confirm(body);
    assert.deepEqual(states(), expected);
  }

  // At equal times: operator, fragment completion, phone retries, then replies.
  // Keep draining after expiry to distinguish late evidence from permanent gaps.
  while (true) {
    const next = Math.min(tick, write, take, replies[0]?.due ?? Infinity);
    if (next === Infinity) break;
    now = next;
    if (now === take) {
      assert.equal(desk.state.length, 2);
      assert.ok(phones.every(p => p.state.received !== null && p.state.taken === null));
      assert.ok(desk.take(phones[selected].state.id, selected));
      assert.ok(phones.every(p => p.state.taken === null));
      take = Infinity;
    }
    if (now === write) await completePart();
    if (now === tick) {
      for (const slot of order) {
        const packet = phones[slot].outgoing();
        if (packet) {
          assert.ok(packet === originals[slot], "Cerere schimbată la repetare");
          await offer({ port: slot, slot, packet });
        }
      }
      tick = now < Mesh.windowMs ? now + TICK : Infinity;
    }
    if (now === replies[0]?.due) await offer(replies.shift());
    if (now === Mesh.windowMs) {
      assert.ok(phones.every(p => p.state.until === null));
      deadline = { states: states(), pending: pending.length, delayed: replies.length };
    }
  }
  assert.equal(pending.length, 0);
  assert.equal(desk.state.length, 2);
  for (const slot of slots) {
    const entry = desk.state.find(c => c.slot === slot);
    assert.equal(entry.taken, slot === selected ? takeAt : null);
    requests[slot].copies = requests[slot].writes - 1;
    assert.equal(requests[slot].writes, responses[slot].offers);
    assert.equal(responses[slot].merged, 0);
    for (const s of [requests[slot], responses[slot]]) {
      assert.equal(s.offers, s.merged + s.drops + s.writes);
    }
  }
  const received = slots.map(slot => desk.state.find(c => c.slot === slot).received);
  const report = { partMs, delay, order, policy, peak, requests, responses, received, selected, takeAt,
    lost: lost.size, deadline, end: now, final: states() };
  t.diagnostic("Simulare " + JSON.stringify(report));
  return report;
}

test("Simulare · al nouălea cadru intră numai după a patra scriere", async t => {
  const link = connect(t);
  const a = Buffer.alloc(46, 1).toString("base64"), b = Buffer.alloc(46, 2).toString("base64");
  for (let i = 0; i < CAPACITY; i++) assert.equal(await link(0, "offer", 0, 0, a), "offered");
  for (let i = 0; i < 4; i++) {
    assert.equal(await link(i, "offer", 1, 1, b), "queue_full");
    assert.equal(await link(i + 1, "part"), i < 3 ? "part" : "2 0 " + a);
  }
  assert.equal(await link(4, "offer", 1, 1, b), "offered");
  for (let i = 1; i <= 4 * CAPACITY; i++) {
    const body = i === 4 * CAPACITY ? "2 1 " + b : "2 0 " + a;
    assert.equal(await link(4 + i, "part"), i % 4 ? "part" : body);
  }
});

for (const delay of [0, 3750]) {
  test(`Simulare · 60 ms/fragment, răspuns întârziat cu ${delay} ms`, async t => {
    const r = await simulate(t, { partMs: 60, delay });
    assert.equal(r.peak, 2);
    assert.deepEqual(r.requests.map(s => s.writes), [80, delay ? 23 : 21]);
    assert.deepEqual(r.final, delay ? [[4230, null], [4470, 34470]] : [[720, null], [960, 30960]]);
  });
}

// Characterization of this revision. A missing confirmation is an observed
// failure of the simulated exercise, even when the test reproduces it.
for (const [partMs, policy, peak, merged, requestDrops, replyDrops, taken] of [
  [125, "product", 8,  0,  5,  6, 37750],
  [125, "pending", 4, 11,  0,  0, 36750],
  [125, "waiting", 5, 11,  0,  0, 37750],
  [125, "six",     7,  9,  0,  0, 38250],
  [375, "product", 8,  0, 75, 73, null],
  [375, "pending", 6, 65,  0,  0, 40500],
  [375, "waiting", 7, 65,  0,  0, 40500],
  [375, "six",     8, 66,  0,  1, 48000],
]) {
  test(`Simulare · ${partMs} ms/fragment · ${policy} · preluare B`, async t => {
    const r = await simulate(t, { partMs, policy });
    assert.equal(r.peak, peak);
    assert.equal(r.requests[0].merged + r.requests[1].merged, merged);
    assert.deepEqual(r.requests.map(s => s.drops), [0, requestDrops]);
    assert.equal(r.responses[0].drops + r.responses[1].drops, replyDrops);
    assert.deepEqual(r.received, [4 * partMs, 8 * partMs]);
    assert.ok(r.final.every(([received]) => received !== null));
    assert.deepEqual(r.final.map(([, at]) => at), [null, taken]);
    assert.deepEqual(r.deadline.states, r.final);
    if (policy === "pending") assert.ok(r.requests.every(s => s.peakIdentical === 1));
    if (policy === "waiting") assert.ok(r.requests.every(s => s.peakIdentical <= 2));
    if (taken === null) {
      assert.equal(r.requests[0].peakIdentical, CAPACITY);
      assert.equal(r.requests[1].lastIn, 6000);
      assert.deepEqual(r.requests.map(s => s.writes), [80, 5]);
      assert.deepEqual(r.responses.map(s => s.writes), [11, 1]);
      assert.deepEqual(r.final, [[13500, null], [18000, null]]);
    }
  });
}

for (const partMs of [374, 375, 376]) {
  test(`Simulare · ${partMs} ms/fragment · B înainte de A, preluare A`, async t => {
    const r = await simulate(t, { partMs, order: [1, 0], selected: 0 });
    assert.equal(r.requests[0].lastIn, 6000);
    assert.equal(r.requests[0].drops, 75);
    assert.ok(r.requests[1].lastIn > r.takeAt);
    assert.ok(r.final.every(([received, taken]) => received !== null && taken === null));
  });
}

for (const policy of ["product", "pending", "waiting", "six"]) {
  test(`Simulare · ${policy} · pierdem prima primire A și B și prima preluare A`, async t => {
    const r = await simulate(t, { partMs: 125, selected: 0, loseFirst: true, policy });
    assert.equal(r.lost, 3);
    assert.deepEqual(r.deadline.states.map(([at]) => at), [6750, 8250]);
    assert.ok(r.deadline.states[0][1] > r.takeAt);
    assert.equal(r.final[1][1], null);
    assert.deepEqual(r.final, r.deadline.states);
  });
}

// In each pair, only the request filter changes. There is no push from take().
for (const [partMs, selected, takeAt, filter, expected] of [
  [125, 0, 119000, "pending", 125250],
  [150, 0, 119900, "waiting", 125550],
  [100, 1, 119900, "six",     125500],
]) {
  for (const policy of ["product", filter]) {
    test(`Simulare · ${partMs} ms/fragment · preluare ${"AB"[selected]} la ${takeAt} ms · ${policy}`, async t => {
      const r = await simulate(t, { partMs, selected, takeAt, policy });
      assert.ok(r.deadline.states.every(([received, taken]) => received !== null && taken === null));
      assert.equal(r.final[1 - selected][1], null);
      assert.equal(r.final[selected][1], policy === "product" ? expected : null);
      assert.equal(r.requests[selected].lastAtDesk < takeAt, policy !== "product");
      if (policy !== "product") {
        assert.ok([...r.requests, ...r.responses].every(s => s.drops === 0));
        assert.equal(r.requests[selected].lastIn, 117000);
      }
      assert.ok(r.end > Mesh.windowMs);
    });
  }
}
