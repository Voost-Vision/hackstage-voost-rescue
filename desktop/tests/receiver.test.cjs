"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { setImmediate: tick, setTimeout: wait } = require("node:timers/promises");
globalThis.crypto ??= require("node:crypto").webcrypto;
require("../../web/mesh.js");
require("../station.js");
require("../transport.js");
const { Relay, Assembler, fragments } = DesktopBLE;

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
}

function view(bytes) {
  // Notificările pot fi ferestre într-un buffer mai mare.
  const buffer = new Uint8Array([0, ...bytes, 0]).buffer;
  return new DataView(buffer, 1, bytes.length);
}

const a = "ABCD".repeat(15) + "AQ==";
const b = "6789".repeat(15) + "gA==";

test("patru fragmente ASCII, fără resturi după discontinuitate sau un nou index 0", () => {
  const assembler = new Assembler();
  const push = bytes => assembler.push(view(bytes));
  const parts = fragments(1, a);
  assert.deepEqual(parts.map(bytes => [...bytes]), [0, 1, 2, 3].map(i =>
    [1, i, ...Buffer.from(a.slice(i * 16, (i + 1) * 16))]));
  assert.deepEqual(parts.map(push), [null, null, null, { slot: 1, packet: a }]);
  for (const bad of [parts[2], parts[0].slice(0, 17), new Uint8Array(19),
    fragments(0, b)[1], Uint8Array.of(1, 4, ...parts[1].slice(2)),
    Uint8Array.of(2, 1, ...parts[1].slice(2))]) {
    assert.ok([parts[0], bad, ...parts.slice(1)].map(push).every(v => v === null));
  }
  assert.deepEqual([parts[0], parts[1], ...fragments(0, b)].map(push).at(-1), { slot: 0, packet: b });
  parts[1][10] = 255;
  assert.ok(parts.map(push).every(v => v === null));
  assert.throws(() => fragments(2, a));
  assert.throws(() => fragments(1, a.slice(0, -1) + "A"));
});

function radio(receive) {
  const calls = [];
  const writes = [];
  const states = [];
  const device = new EventTarget();
  const reader = new EventTarget();
  reader.startNotifications = async () => calls.push("subscribed");
  let writing = false;
  const writer = {
    async writeValueWithResponse(bytes) {
      if (writing) throw new Error("Două scrieri simultane");
      writing = true;
      await tick();
      writes.push(bytes);
      calls.push("wrote");
      writing = false;
    }
  };
  device.gatt = {
    async connect() { calls.push("connect"); return this; },
    disconnect() { device.dispatchEvent(new Event("gattserverdisconnected")); },
    async getPrimaryService(uuid) {
      calls.push(uuid);
      return {
        async getCharacteristic(id) {
          calls.push(id);
          return id.startsWith("63c31e01") ? writer : reader;
        }
      };
    }
  };
  const relay = new Relay({
    async requestDevice(options) { calls.push(options); return device; }
  }, receive, state => states.push(state));
  function send(parts) {
    for (const bytes of parts) {
      reader.value = view(bytes);
      reader.dispatchEvent(new Event("characteristicvaluechanged"));
    }
  }
  return { calls, writes, states, device, writer, send, relay };
}

async function until(condition) {
  for (let i = 0; i < 200; i++) {
    if (condition()) return;
    await wait(10);
  }
  assert.fail("Nu s-a realizat condiția așteptată");
}

test("centralul cere numai serviciul, se abonează înainte de rol și scrie serial pe slotul primit", async t => {
  const rig = radio(async (slot, packet) => packet);
  t.after(() => rig.relay.stop());
  await rig.relay.choose();
  const service = "63c31e00-0b15-4f20-99e9-2b473c4e6300";
  assert.deepEqual(rig.calls, [
    { filters: [{ services: [service] }] }, "connect", service,
    "63c31e01-0b15-4f20-99e9-2b473c4e6300", "63c31e02-0b15-4f20-99e9-2b473c4e6300",
    "subscribed", "wrote"
  ]);
  assert.deepEqual(rig.states, ["selecting", "connecting", "connected"]);
  const messages = [...fragments(1, b), ...fragments(0, a)];
  rig.send(messages);
  await until(() => rig.writes.length === 9);
  assert.deepEqual(rig.writes, [Uint8Array.of(240, 2), ...messages]);
});

test("preluarea imediată respectă ordinea, inclusiv după întrerupere", async t => {
  const pending = Promise.withResolvers();
  const rig = radio(async () => pending.promise);
  t.after(() => rig.relay.stop());
  assert.equal(rig.relay.send(0, a), false);
  await rig.relay.choose();
  assert.equal(rig.relay.send(2, a), false);
  assert.equal(rig.relay.send(1, "invalid"), false);
  rig.send(fragments(0,a));
  assert.equal(rig.relay.send(1, b), true);
  pending.resolve(a);
  await until(() => rig.writes.length === 9);
  const first = [Uint8Array.of(240,2), ...fragments(0,a), ...fragments(1,b)];
  assert.deepEqual(rig.writes, first);
  for (let i=0; i<8; ++i) assert.equal(rig.relay.send(0,a), true);
  assert.equal(rig.relay.send(0,a), false);
  rig.device.gatt.disconnect();
  assert.equal(rig.relay.send(1,b), false);
  await rig.relay.retry();
  assert.equal(rig.relay.send(1,b), true);
  await until(() => rig.writes.length >= 14);
  assert.deepEqual(rig.writes, [...first, Uint8Array.of(240,2), ...fragments(1,b)]);
});

test("reconectarea uită fragmentele și răspunsurile rămase pe vechea legătură", async t => {
  const pending = Promise.withResolvers();
  let requests = 0;
  const rig = radio(async () => ++requests === 1 ? pending.promise : b);
  t.after(() => rig.relay.stop());
  await rig.relay.choose();
  const parts = fragments(0, a);
  rig.send([...parts, ...parts.slice(0, 2)]);
  await until(() => requests === 1);
  rig.device.gatt.disconnect();
  assert.equal(rig.states.at(-1), "retrying");
  await rig.relay.retry();
  pending.resolve(a);
  rig.send(parts.slice(2));
  rig.send(fragments(1, a));
  await until(() => rig.writes.length === 6);
  assert.deepEqual(rig.writes, [Uint8Array.of(240, 2), Uint8Array.of(240, 2), ...fragments(1, b)]);
  assert.equal(requests, 2);
});

test("o scriere eșuată declanșează reconectarea automată și reînregistrarea", async t => {
  const rig = radio(async () => a);
  t.after(() => rig.relay.stop());
  await rig.relay.choose();
  const write = rig.writer.writeValueWithResponse;
  rig.writer.writeValueWithResponse = async () => {
    rig.writer.writeValueWithResponse = write;
    throw new Error("Întrerupere simulată");
  };
  rig.send(fragments(1, b));
  await until(() => rig.writes.length === 2);
  assert.deepEqual(rig.states.slice(-3), ["retrying", "connecting", "connected"]);
  assert.deepEqual(rig.writes[1], Uint8Array.of(240, 2));
});

test("două telefoane în același loc, preluare offline, restaurare și confirmări distincte", async t => {
  const local = storage();
  let station = new Station(local);
  const [first, second] = station.codes.map(code => new Mesh.Phone(code));
  await Promise.all([first.send(1, 0), second.send(1, 0)]);
  const rig = radio((slot, packet) => station.receive(slot, packet));
  t.after(() => rig.relay.stop());
  const packets = [...fragments(0, first.outgoing()), ...fragments(1, second.outgoing())];
  async function exchange() {
    const start = rig.writes.length;
    rig.send(packets);
    await until(() => rig.writes.length === start + 8);
    const assembler = new Assembler();
    return rig.writes.slice(start).map(part => assembler.push(view(part))).filter(Boolean);
  }
  await rig.relay.choose();
  const receipts = await exchange();
  assert.deepEqual(receipts.map(r => r.slot), [0, 1]);
  assert.ok(await first.confirm(receipts[0].packet));
  assert.ok(await second.confirm(receipts[1].packet));
  assert.equal(first.state.taken, null);
  assert.equal(second.state.taken, null);
  rig.device.gatt.disconnect();
  assert.ok(station.take(second.state.id, 1));
  assert.ok(!station.take(second.state.id, 1));
  assert.equal(second.state.taken, null);
  station.close();
  const before = station.cases;
  station = new Station(local);
  assert.deepEqual(station.cases, before);
  await rig.relay.retry();
  const replies = await exchange();
  assert.equal(station.cases.length, 2);
  assert.ok(!await first.confirm(replies[1].packet));
  assert.ok(await second.confirm(replies[1].packet));
  assert.ok(!await second.confirm(receipts[1].packet));
  assert.ok(!await first.confirm(replies[0].packet));
  assert.equal(first.state.taken, null);
  assert.ok(second.state.taken);
  assert.deepEqual(station.cases, before);
});

test("eșecul salvării nu produce confirmare, resetarea invalidează codurile vechi", async () => {
  const local = storage();
  const desk = new Station(local);
  const phone = new Mesh.Phone(desk.codes[0]);
  await phone.send(0, 2);
  const save = local.setItem;
  local.setItem = () => { throw new Error("Spațiu insuficient"); };
  await assert.rejects(desk.receive(0, phone.outgoing()), /insuficient/);
  assert.equal(desk.cases.length, 0);
  local.setItem = save;
  assert.ok(await desk.receive(0, phone.outgoing()));
  local.setItem = () => { throw new Error("Spațiu insuficient"); };
  assert.throws(() => desk.take(phone.state.id, 0), /insuficient/);
  assert.equal(desk.cases[0].taken, null);
  local.setItem = save;
  const fresh = new Station(local, true);
  assert.notDeepEqual(fresh.codes, desk.codes);
  assert.equal(await fresh.receive(0, phone.outgoing()), null);
  assert.throws(() => desk.take(phone.state.id, 0), /schimbat/);
  assert.deepEqual(new Station(local).cases, []);
  local.setItem(Station.key, "{}");
  assert.throws(() => new Station(local), /nevalidă/);
  assert.equal(local.getItem(Station.key), "{}");
});

require("../simulator.js");
test("simulare fără radio sau stocare, expirare fără răspuns și reluare", async () => {
  let now = 1000;
  const station = new Station();
  const sim = new Simulator(station.codes, station.receive.bind(station), () => now);
  const [first, second] = sim.phones;
  await sim.send(0);
  now += Mesh.windowMs;
  await sim.pulse();
  assert.equal(first.state.received, null);
  assert.deepEqual(first.state.stops, [{ at: now, received: false }]);
  sim.toggle();
  await sim.send(1);
  assert.equal(station.cases.length, 1);
  await sim.send(0);
  assert.equal(first.state.received, now);
  sim.toggle();
  assert.ok(station.take(first.state.id, 0));
  now += 3000;
  await sim.pulse();
  assert.equal(first.state.taken, null);
  sim.toggle();
  await sim.pulse();
  assert.equal(first.state.taken, now);
  assert.equal(second.state.taken, null);
  assert.equal(station.cases.length, 2);
});
