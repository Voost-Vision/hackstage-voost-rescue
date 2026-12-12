"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
require("../../../../web/mesh.js");
require("../exercise.js");

const { Round, time, age } = Exercise;

for (const id of ["A", "B"]) {
  test("Proba cu două alerte. Preluare doar pe " + id + " după reconectare", async () => {
    const r = await Round.start(true);
    const [a, b] = r.phones;
    const slot = "AB".indexOf(id);
    const point = ({ x, y, name }) => [x, y, name];
    assert.deepEqual(point(r.cases.get("A").origin), point(r.cases.get("B").origin));
    assert.notEqual(a.state.sent, b.state.sent);
    assert.notEqual(a.state.id, b.state.id);
    const initial = r.phones.map(p => p.state.received);
    assert.deepEqual(initial.map(time), ["21:13:33", "21:13:47"]);
    const early = await r.desk.receive(slot, r.phones[slot].state.packet);

    await r.toggle();
    await r.take(id);
    assert.equal(r.desk.state.filter(c => c.taken !== null).length, 1);
    assert.deepEqual([a.state.taken, b.state.taken], [null, null]);
    assert.deepEqual(r.phones.map(p => p.state.received), initial);

    await r.toggle();
    const expected = id === "A" ? [true, false] : [false, true];
    const taken = () => [a.state.taken !== null, b.state.taken !== null];
    assert.deepEqual(taken(), expected);
    const reaction = r.cases.get(id).taken;
    assert.equal(r.phones[slot].state.taken - reaction, 1000);

    const reply = await r.desk.receive(slot, r.phones[slot].state.packet);
    assert.equal(await r.phones[1 - slot].confirm(reply), false);
    assert.equal(await r.phones[slot].confirm(early), false);
    await r.toggle();
    await r.toggle();
    await r.take(id);
    assert.deepEqual(taken(), expected);
    assert.deepEqual(r.phones.map(p => p.state.received), initial);
    assert.equal(r.cases.get(id).taken, reaction);
    assert.equal(r.desk.state.length, 2);
    assert.equal(r.cases.size, 2);
    assert.equal(r.ordered(true).length, 1);
  });
}

test("Două ferestre expirate. Reia numai A cu același pachet și aceeași oră", async () => {
  const r = await Round.start(true);
  const [a, b] = r.phones;
  const { sent, packet, id } = a.state;
  await r.toggle();
  await r.take("A");
  r.advance(300000);
  await r.toggle();
  assert.deepEqual(r.phones.map(p => p.state.taken), [null, null]);
  for (const phone of r.phones) {
    assert.equal(phone.state.stops[0].at - phone.state.sent, 120000);
    assert.equal(phone.state.stops[0].received, true);
  }
  await r.resume(0);
  assert.equal(a.state.taken, r.now);
  assert.equal(b.state.taken, null);
  assert.equal(b.state.until, null);
  assert.equal(a.state.sent, sent);
  assert.equal(a.state.packet, packet);
  assert.equal(a.state.id, id);
  assert.equal(r.desk.state.length, 2);
});

test("Date sosite în dezordine, actualizare pentru alt caz și dublură", async () => {
  const r = await Round.start();
  const a = r.current;
  const sos = { ...a.origin };
  const last = a.latest;
  assert.equal(age(r.now - last.at), "18 s");
  r.newReport(true);
  assert.equal(a.latest, last);
  await r.toggle();
  r.newReport();
  r.newReport(true);
  r.add();
  r.selected = "C";
  assert.equal(r.current.origin.precision, null);
  assert.equal(r.current.latest, null);
  assert.equal(r.backlog.length, 3);
  assert.equal(r.cases.size, 6);
  assert.equal(a.latest, last);
  const [first, , extra] = r.backlog;
  await r.toggle();
  assert.equal(r.backlog.length, 0);
  assert.deepEqual(a.origin, sos);
  assert.equal(a.latest, first.point);
  assert.equal(r.selected, "C");
  assert.equal(r.current.latest, null);
  assert.equal(r.cases.size, 7);
  assert.equal(r.cases.get("G").origin.x, sos.x);
  r.deliver(extra);
  r.deliver({ id: "A", point: { ...first.point, name: "Dublură" } });
  assert.equal(a.latest, first.point);
  assert.equal(r.cases.size, 7);
  r.newReport();
  assert.equal(r.current.origin.precision, null);
  assert.equal(r.current.latest.precision, 6);
});

test("Ordinea se schimbă la sosire sau la preluare fără a muta selecția", async () => {
  const r = await Round.start();
  const ids = taken => r.ordered(taken).map(c => c.id).join("");
  assert.equal(ids(false), "ABCD");
  assert.equal(ids(true), "EF");
  r.selected = "D";
  assert.ok(r.now - r.current.latest.at > Exercise.staleAfter);
  r.newestFirst = true;
  r.add();
  r.add();
  r.add();
  assert.equal(ids(false), "HGDCBA");
  assert.equal(r.selected, "D");
  await r.take("D");
  assert.equal(ids(true), "DEF");
  assert.equal(r.selected, "D");
  assert.deepEqual(r.phones.map(p => p.state.taken), [null, null]);
  assert.equal(r.desk.state.length, 2);
  assert.equal(r.cases.get("E").latest.precision, null);
});
