"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
require("../../web/mesh.js");
require("../../desktop/transport.js");
require("../../network/desk.js");
require("../../network/fast/fast.js");

const fix = { lat: 1.234567, lon: -2.345678, accuracy: 18.5, ageMs: 30000 };
const copy = value => JSON.parse(JSON.stringify(value));

function traverse(slot, packet) {
  const assembler = new DesktopBLE.Assembler();
  const parts = DesktopBLE.fragments(slot, packet);
  assert.equal(parts.length, 4);
  const frames = parts.map(part => assembler.push(new DataView(part.buffer)));
  assert.deepEqual(frames, [null, null, null, { slot, packet }]);
  return frames[3].packet;
}

for (const selected of [0, 1]) {
  for (const fast of [false, true]) {
    const mode = fast ? "FastBLE" : "revenire după pauză";
    test("A/B · " + mode + " · preluare doar " + "AB"[selected], async t => {
      let clock = 0, saved;
      const now = () => clock;
      const station = new Station(null, value => saved = copy(value), undefined, now);
      const phones = station.codes.map(code => new Mesh.Phone(code, null, undefined, now));
      const other = 1 - selected;
      // La reluare ambele alerte au aceeași poziție. Pe ruta rapidă B nu are poziție.
      assert.ok(await phones[0].sendGeo(1, fix));
      assert.ok(await phones[1].sendGeo(1, fast ? null : fix));
      assert.notEqual(phones[0].state.id, phones[1].state.id);
      const original = phones.map(phone => phone.outgoing());
      const immediate = [];
      const receiver = fast ? new FastBLE(station.desk, (slot, packet) => {
        immediate.push({ slot, packet: traverse(slot, packet) });
        return true;
      }) : station.desk;
      const request = async slot => {
        assert.equal(phones[slot].outgoing(), original[slot]);
        const reply = await receiver.receive(slot, traverse(slot, original[slot]));
        return traverse(slot, reply);
      };

      clock = 100;
      const receipts = await Promise.all([request(0), request(1), request(selected)]);
      assert.equal(saved.cases.length, 2);
      for (const c of saved.cases) {
        assert.equal(c.id, phones[c.slot].state.id);
        assert.equal(c.place, null);
        assert.deepEqual(c.geo, phones[c.slot].state.geo);
        assert.equal(c.received, 100);
      }
      clock = 200;
      for (const slot of [1, 0]) assert.ok(await phones[slot].confirm(receipts[slot]));
      let verified = 0;
      assert.equal(await phones[selected].confirm(receipts[2], () => ++verified), false);
      assert.equal(verified, 1);

      clock = 900;
      const entry = station.desk.state.find(c => c.slot === selected);
      assert.ok(station.take(entry));
      assert.equal(station.take(entry), false);
      assert.deepEqual(saved.cases.filter(c => c.taken !== null).map(c => c.slot), [selected]);
      assert.deepEqual(phones.map(p => p.state.taken), [null, null]);
      let reply;
      if (fast) {
        assert.ok(await receiver.afterTake(entry));
        assert.deepEqual(immediate.map(frame => frame.slot), [selected]);
        reply = immediate[0].packet;
        clock = 950;
      } else {
        clock = 4500;
        assert.deepEqual(phones.map(p => p.state.taken), [null, null]);
        reply = await request(selected);
      }
      assert.equal(await phones[other].confirm(reply, () => assert.fail("alt slot")), false);
      assert.ok(await phones[selected].confirm(reply));
      assert.equal(await phones[selected].confirm(receipts[selected]), false);
      assert.equal(await phones[other].confirm(await request(other)), false);
      assert.deepEqual(phones.map(p => p.state.received), [200, 200]);
      assert.deepEqual(phones.map(p => p.state.taken), selected ? [null, clock] : [clock, null]);
      assert.equal(phones[selected].outgoing(), null);
      assert.equal(phones[other].outgoing(), original[other]);
      assert.equal(station.desk.state.length, 2);
      t.diagnostic(phones.map((p, i) => "AB"[i] + (p.state.taken === null ? " primită" : " preluată")).join(", "));
    });
  }
}

test("repornire după expirare, dubluri în paralel, răspuns vechi pe același slot", async () => {
  let clock = 1, savedPhone, savedDesk;
  const now = () => clock;
  const station = new Station(null, value => savedDesk = copy(value), undefined, now);
  const code = station.codes[0];
  const phone = new Mesh.Phone(code, null, value => savedPhone = copy(value), now);
  assert.ok(await phone.sendGeo(0, fix));
  const packet = phone.outgoing();
  const lost = await station.desk.receive(0, packet);
  clock += Mesh.windowMs;
  assert.equal(phone.outgoing(), null);
  const restored = new Mesh.Phone(code, savedPhone, undefined, now);
  const resumed = new Station(savedDesk, () => {}, undefined, now);
  assert.ok(resumed.take(resumed.desk.state[0]));
  restored.resume();
  assert.equal(restored.outgoing(), packet);
  assert.equal(restored.state.sent, 1);
  assert.equal(restored.state.geo.ageMs, 30000);
  assert.deepEqual(restored.state.stops, [{ at: clock, received: false }]);
  const answers = await Promise.all([0, 1].map(() => resumed.desk.receive(0, restored.outgoing())));
  assert.equal(resumed.desk.state.length, 1);
  assert.ok(await restored.confirm(answers[0]));
  assert.equal(await restored.confirm(lost), false);
  assert.deepEqual([restored.state.received, restored.state.taken], [clock, clock]);

  const next = new Mesh.Phone(code, null, undefined, now);
  assert.ok(await next.sendGeo(0, fix));
  assert.notEqual(next.state.id, restored.state.id);
  assert.equal(await next.confirm(answers[1], () => assert.fail("caz anterior")), false);
  assert.equal(next.state.received, null);
  assert.ok(await next.confirm(await resumed.desk.receive(0, next.outgoing())));
  assert.equal(next.state.taken, null);
  assert.equal(resumed.desk.state.length, 2);
});

test("eșecul salvării nu publică alerta și nu confirmă primirea", async () => {
  const fail = () => { throw new Error("stocare"); };
  const code = Mesh.newCode(0);
  const phone = new Mesh.Phone(code, null, fail);
  await assert.rejects(phone.sendGeo(2, fix), /stocare/);
  assert.equal(phone.outgoing(), null);
  const second = new Mesh.Phone(code);
  const desk = new Mesh.Desk([code], [], fail);
  const results = await Promise.all([second.sendGeo(2, null), second.sendGeo(2, fix)]);
  assert.equal(results.filter(Boolean).length, 1);
  await assert.rejects(desk.receive(0, second.outgoing()), /stocare/);
  assert.deepEqual(desk.state, []);
  assert.equal(second.state.received, null);
});
