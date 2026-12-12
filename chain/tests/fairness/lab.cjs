"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { existsSync, mkdtempSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { createInterface } = require("node:readline");
const android = require("../../../tests/RelayChoiceAndroid.cjs");
const { CAPACITY, Tail } = require("./tail.cjs");
require("../../../web/mesh.js");

function jdk(command) {
  const home = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
  const path = join(home, "bin", command);
  return existsSync(path) ? path : command;
}

function compile() {
  const dir = mkdtempSync(join(__dirname, ".classes-"));
  const clean = () => rmSync(dir, { recursive: true, force: true });
  const units = ["Central", "CentralChannel", "Frame", "BleRelayProtocol", "Radio", "RelayChoice"];
  try {
    execFileSync(jdk("javac"), ["--release", "8", "-d", dir, ...android(dir),
      ...units.map(unit => join(__dirname, "../../../android/src", unit + ".java")),
      join(__dirname, "Link.java")], { stdio: "inherit" });
  } catch (error) {
    clean();
    throw error;
  }
  return { dir, clean };
}

function connect(dir) {
  const child = spawn(jdk("java"), ["-ea", "-cp", dir, "ro.voost.mesh.Link"],
    { stdio: ["pipe", "pipe", "inherit"] });
  const done = once(child, "close");
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  return {
    async command(...fields) {
      child.stdin.write(fields.join(" ") + "\n");
      const line = await lines.next();
      assert.ok(!line.done, "Lipsește răspunsul clientului Android");
      return line.value;
    },
    async close(verify) {
      child.stdin.end();
      const status = await done;
      if (verify) assert.deepEqual(status, [0, null]);
    },
  };
}

const slots = [0, 1], DESK = 2, TICK = 1500;
const counters = () => ({
  offers: 0, merged: 0, refused: 0, queueFull: 0, offline: 0, cleared: 0, writes: 0, lost: 0,
});

async function simulate(dir, options) {
  const link = connect(dir);
  let report;
  try {
    report = await exercise(link.command, options);
    return report;
  } finally {
    await link.close(Boolean(report));
  }
}

async function exercise(command, { policy, partMs, delay = 3750, order = slots, selected = 1,
    takeAt = 30000, loss = "none", outage = null, burst = 1, stale = false }) {
  assert.ok(["product", "tail"].includes(policy));
  let now = 0, takenAt = null;
  const clock = () => now;
  const codes = slots.map(Mesh.newCode);
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, clock));
  const desk = new Mesh.Desk(codes, [], undefined, clock);
  await Promise.all(phones.map(async phone => assert.ok(await phone.send(2, 1))));
  const states = () => phones.map(p => [p.state.received, p.state.taken]);
  const entry = slot => desk.state.find(c => c.slot === slot);
  assert.notEqual(phones[0].state.id, phones[1].state.id);

  const requests = slots.map(() => ({ ...counters(), peakIdentical: 0, lastAtDesk: null }));
  const responses = slots.map(() => ({ ...counters(), staleAfterTaken: 0 }));
  const stats = frame => (frame.port === DESK ? responses : requests)[frame.slot];
  const pending = [], delayed = [], admissions = new Set();
  // Only the loss injector and assertions see the desk's snapshot state.
  const positive = new WeakSet(), omitted = new Set();
  let tick = 0, take = takeAt, write = Infinity, fragment = 0;
  let [down, up] = outage || [Infinity, Infinity];
  let online = true, pause, deadline;
  let peak = 0, peakCentral = 0, fragments = 0, abandonedParts = 0;
  let tail = policy === "tail" ? new Tail() : null;
  const held = () => tail?.held ?? [];
  const snapshot = () => ({
    states: states(), pending: pending.length, held: held().length, delayed: delayed.length,
  });

  async function forward(frame) {
    assert.ok(admissions.delete(frame), "Fiecare scriere trebuie să consume o ofertă reală");
    const result = await command(now, "offer", frame.port, frame.slot, frame.packet);
    if (result === "queue_full") {
      assert.equal(pending.length, CAPACITY);
      stats(frame).queueFull++;
      return;
    }
    assert.equal(result, "offered");
    if (!pending.length) write = now + partMs;
    pending.push(frame);
    stats(frame).lastIn = now;
    peakCentral = Math.max(peakCentral, pending.length);
  }

  async function offer(frame) {
    stats(frame).offers++;
    if (!online) {
      stats(frame).offline++;
      return;
    }
    admissions.add(frame);
    if (tail) {
      const result = tail.offer(now, frame, pending);
      for (const f of result.merged) {
        assert.ok(admissions.delete(f));
        stats(f).merged++;
      }
      for (const f of result.refused) {
        assert.ok(admissions.delete(f));
        stats(f).refused++;
      }
      for (const f of result.send) await forward(f);
    } else await forward(frame);
    const queued = [...pending, ...held()];
    if (frame.port !== DESK) {
      const count = queued.filter(f => f.port === frame.port && f.packet === frame.packet).length;
      stats(frame).peakIdentical = Math.max(stats(frame).peakIdentical, count);
    }
    peak = Math.max(peak, queued.length);
    assert.ok(peak <= CAPACITY);
  }

  function lose(frame) {
    const reply = frame.port === DESK;
    const taken = positive.has(frame);
    const key = [frame.port, frame.slot, taken].join("/");
    if ((loss === "allTaken" && taken) ||
        (!omitted.has(key) && ((loss === "firstReplies" && reply) ||
          (loss === "firstRequests" && !reply)))) {
      omitted.add(key);
      stats(frame).lost++;
      return true;
    }
    return false;
  }

  async function completePart() {
    const message = await command(now, "part");
    fragments++;
    write = now + partMs;
    if (++fragment !== 4) {
      assert.equal(message, "part");
      return;
    }
    fragment = 0;
    const frame = pending.shift();
    if (!pending.length) write = Infinity;
    const { port, slot, packet } = frame;
    const [target, route, body] = message.split(" ");
    assert.equal(Number(target), port === DESK ? slot : DESK);
    assert.equal(Number(route), slot);
    assert.ok(body === packet, "Ordinea sau pachetul s-a schimbat pe traseu");
    stats(frame).writes++;
    if (lose(frame)) return;

    if (port !== DESK) {
      const reply = await desk.receive(slot, body);
      assert.ok(reply && entry(slot).id === phones[slot].state.id);
      const response = { port: DESK, slot, packet: reply };
      if (entry(slot).taken !== null) positive.add(response);
      const extra = stale && requests[slot].lastAtDesk === null ? 45000 : 0;
      delayed.push({ due: now + delay + extra, frame: response });
      delayed.sort((a, b) => a.due - b.due);
      requests[slot].lastAtDesk = now;
    } else {
      const expected = states();
      expected[slot][0] ??= now;
      if (positive.has(frame)) {
        assert.equal(slot, selected);
        assert.ok(now >= takeAt);
        expected[slot][1] ??= now;
      } else if (expected[slot][1] !== null) responses[slot].staleAfterTaken++;
      await phones[target].confirm(body);
      assert.deepEqual(states(), expected);
    }
  }

  // Same tie order as burst for shared events. A disconnect invalidates
  // unfinished writes, the scheduler, and replies delayed in the old session.
  while (true) {
    const next = Math.min(tick, take, write, down, up, tail?.due ?? Infinity, delayed[0]?.due ?? Infinity);
    if (!Number.isFinite(next)) break;
    now = next;
    if (now === down) {
      assert.equal(await command(now, "down"), "offline");
      pause = { before: snapshot(), abandonedParts: fragment };
      for (const f of [...pending, ...held()]) stats(f).cleared++;
      admissions.clear();
      pending.length = delayed.length = 0;
      if (tail) tail = new Tail();
      abandonedParts += fragment;
      fragment = 0;
      online = false;
      down = write = Infinity;
    }
    if (now === up) {
      assert.equal(await command(now, "up"), "ready");
      pause.after = snapshot();
      assert.deepEqual(pause.after.states, pause.before.states);
      up = Infinity;
      online = true;
    }
    if (now === take) {
      const before = states();
      const available = !!entry(selected);
      assert.equal(desk.take(phones[selected].state.id, selected), available);
      if (available) takenAt = now;
      assert.deepEqual(states(), before);
      take = Infinity;
    }
    if (now === write) await completePart();
    if (now === tail?.due) {
      for (const f of tail.release(now)) await forward(f);
    }
    if (now === tick) {
      for (const slot of order) {
        const packet = phones[slot].outgoing();
        if (!packet) continue;
        const copies = now === 0 && slot === order[0] ? burst : 1;
        for (let i = 0; i < copies; i++) await offer({ port: slot, slot, packet });
      }
      tick = now < Mesh.windowMs ? now + TICK : Infinity;
    }
    while (delayed[0]?.due === now) await offer(delayed.shift().frame);
    assert.equal(admissions.size, held().length);
    if (now === Mesh.windowMs) {
      assert.ok(phones.every(p => p.state.until === null));
      deadline = snapshot();
    }
  }

  assert.equal(pending.length + held().length + delayed.length, 0);
  assert.equal(desk.state.length, requests.filter(s => s.lastAtDesk !== null).length);
  let writes = 0, drops = 0, merged = 0;
  for (const slot of slots) {
    if (requests[slot].lastAtDesk === null) {
      assert.equal(entry(slot), undefined);
      assert.deepEqual(states()[slot], [null, null]);
    } else {
      assert.ok(entry(slot).id === phones[slot].state.id);
      assert.equal(entry(slot).taken, slot === selected ? takenAt : null);
    }
    if (slot !== selected) assert.equal(phones[slot].state.taken, null);
    requests[slot].copies = Math.max(0, requests[slot].writes - 1);
    assert.equal(responses[slot].merged, 0);
    for (const s of [requests[slot], responses[slot]]) {
      const dropped = s.refused + s.queueFull + s.offline + s.cleared;
      assert.equal(s.offers, s.merged + dropped + s.writes);
      writes += s.writes;
      drops += dropped;
      merged += s.merged;
    }
  }
  assert.equal(fragments, 4 * writes + abandonedParts);
  const sum = (items, key) => items.reduce((total, item) => total + item[key], 0);
  assert.equal(sum(requests, "writes") - sum(requests, "lost"),
    sum(responses, "offers") + (pause?.before.delayed ?? 0));
  const final = states();
  const taken = final[selected][1];
  return { policy, partMs, delay, order, selected, takeAt, loss, burst, stale, outage,
    peak, peakCentral, writes, fragments, merged, drops, requests, responses, pause,
    received: slots.map(s => entry(s)?.received ?? null), takenAt, deadline, end: now, final,
    returnMs: taken === null ? null : taken - takeAt };
}

module.exports = { compile, simulate };
