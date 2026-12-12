"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
require("../../../web/mesh.js");
require("./exercise.js");
const { Round, clock, age, letters, accuracy } = Exercise;

const confirmed = round => round.phones.map(({ state }) =>
  state.taken !== null ? "preluată" : state.received !== null ? "primită" : "neconfirmată");

for (const slot of [0,1]) {
  const name = letters[slot];
  const verdict = slot ? ["primită","preluată"] : ["preluată","primită"];

  test("Preiau doar " + name + " · răspuns imediat, apoi copie veche", async () => {
    const round = await new Round().start();
    assert.equal(round.entry(0).place, round.entry(1).place);
    const phone = round.phone(slot);
    const receipt = await round.desk.receive(slot,phone.packet);
    assert.deepEqual(confirmed(round),["primită","primită"]);
    await round.take(slot);
    assert.deepEqual(confirmed(round),verdict);
    assert.equal(round.entry(1-slot).taken,null);
    assert.equal(round.phone(slot).taken - round.entry(slot).taken, 1000);
    assert.equal(round.phone(slot).received - phone.sent,3000);
    const original = round.entry(slot).taken;
    assert.equal(await round.phones[slot].confirm(receipt),false);
    await round.take(slot);
    assert.equal(round.entry(slot).taken,original);
    assert.deepEqual(confirmed(round),verdict);
    assert.equal(round.desk.state.length,2);
  });

  test("Preiau doar " + name + " fără releu · două reconectări și rapoarte în coadă", async () => {
    const round = await new Round().start();
    const before = round.latest(slot);
    const other = round.latest(1-slot);
    const origin = round.origin(slot);
    await round.reconnect();
    await round.take(slot);
    round.simulate(slot,"next");
    round.simulate(slot,"late");
    assert.equal(round.pending.length,2);
    assert.notEqual(round.entry(slot).taken,null);
    assert.equal(round.entry(1-slot).taken,null);
    assert.deepEqual(confirmed(round),["primită","primită"]);
    assert.equal(round.latest(slot),before);
    await round.reconnect();
    assert.deepEqual(confirmed(round),verdict);
    assert.equal(round.pending.length,0);
    assert.ok(round.latest(slot).at > before.at);
    assert.ok(round.latest(slot).received - round.latest(slot).at > 2000);
    assert.equal(round.latest(1-slot),other);
    assert.deepEqual(round.origin(slot),origin);
    assert.match(round.logs[slot][0].title,/ignorat/);
    await round.reconnect();
    await round.reconnect();
    assert.deepEqual(confirmed(round),verdict);
    assert.equal(round.desk.state.length,2);
  });
}

test("Fără releu la început · expirare, reluare individuală, apoi confirmare",async () => {
  const round = await new Round().start("disconnected");
  const original = round.phone(0);
  assert.equal(round.desk.state.length,0);
  assert.deepEqual(confirmed(round),["neconfirmată","neconfirmată"]);
  round.simulate(0,"old");
  await round.reconnect();
  assert.equal(round.desk.state.length,0);
  for (const phone of round.phones) {
    assert.equal(phone.state.stops[0].at-phone.state.sent,120000);
    assert.equal(phone.state.stops[0].received,false);
  }
  await round.resume(0);
  assert.deepEqual(confirmed(round),["primită","neconfirmată"]);
  assert.equal(round.phone(0).id,original.id);
  assert.equal(round.phone(0).sent,original.sent);
  assert.equal(round.phone(0).packet,original.packet);
  await round.resume(1);
  await round.take(1);
  assert.deepEqual(confirmed(round),["primită","preluată"]);
  assert.equal(round.desk.state.length,2);
});

test("Cazuri păstrate după 120 s · o singură preluare la reluare",async () => {
  const round = await new Round().start();
  const origin = round.origin(0), last = round.latest(0);
  round.simulate(0,"old");
  assert.equal(age(round.now-last.at),"3 min 8 s");
  assert.equal(round.latest(0),last);
  await round.take(0);
  assert.deepEqual(confirmed(round),["primită","primită"]);
  assert.equal(round.phone(0).stops[0].received,true);
  await round.resume(1);
  assert.deepEqual(confirmed(round),["primită","primită"]);
  await round.resume(0);
  assert.deepEqual(confirmed(round),["preluată","primită"]);
  assert.deepEqual(round.origin(0),origin);
  assert.equal(round.desk.state.length,2);
});

test("Fără coordonate · raport ulterior fără precizie, cu originea absentă",async () => {
  const round = await new Round().start("landmark");
  assert.equal(round.origin(0),null);
  assert.equal(round.origin(1),null);
  assert.equal(round.latest(0),null);
  round.simulate(0,"uncertain");
  assert.equal(round.origin(0),null);
  assert.equal(round.latest(1),null);
  assert.equal(accuracy(round.latest(0)),"Precizie necunoscută");
  await round.take(0);
  assert.deepEqual(confirmed(round),["preluată","primită"]);
});

test("Poziții suprapuse, duplicate, mesaj întârziat și mesaj din runda veche",async () => {
  const round = await new Round().start();
  const origin = round.origin(0);
  assert.equal(clock(origin.at),"21:13:47");
  assert.equal(round.phone(0).sent-origin.at,5000);
  assert.equal(origin.radius,4);
  round.simulate(0,"same");
  const last = round.latest(0);
  assert.equal(last.x,origin.x);
  assert.equal(last.y,origin.y);
  assert.equal(last.radius,8);
  assert.equal(last.received-last.at,2000);
  const count = round.reports[0].length;
  round.simulate(0,"late");
  round.deliver({ ...last, x:0 });
  round.deliver({ ...last, slot:1, at:round.now });
  assert.equal(round.reports[0].length,count);
  assert.equal(round.latest(0),last);
  assert.equal(round.latest(1).x,-18);
  assert.deepEqual(round.origin(0),origin);
  const next = await new Round().start("landmark");
  next.deliver(last);
  assert.equal(next.latest(0),null);
});
