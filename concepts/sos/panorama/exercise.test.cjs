"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
require("../../../web/mesh.js");
require("../../../network/desk.js");
require("./exercise.js");

const begin = () => new Panorama.Exercise().begin();
const phones = round => round.phones.map(({ state }) =>
  state.taken ? "preluată" : state.received ? "primită" : "neconfirmată");

for (const slot of [0, 1]) {
  const name = "AB"[slot];
  const expected = slot ? ["primită", "preluată"] : ["preluată", "primită"];
  test("Preluare " + name + " cu releul oprit, apoi reconectare și copie", async t => {
    const round = await begin();
    const [a, b] = round.phones;
    const ids = round.station.desk.state.map(c => c.id);
    assert.notEqual(a.state.id, b.state.id);
    assert.deepEqual(phones(round), ["primită", "primită"]);
    const times = round.phones.map(p => p.state.received);
    await round.toggle();
    assert.equal(await round.take(slot), true);
    assert.ok(round.entry(slot).taken);
    assert.equal(round.entry(1 - slot).taken, null);
    assert.deepEqual(phones(round), ["primită", "primită"]);
    t.diagnostic("Pauză, A / B — " + phones(round).join(" / "));
    await round.toggle();
    assert.deepEqual(phones(round), expected);
    t.diagnostic("Revenire, A / B — " + phones(round).join(" / "));
    assert.ok(round.phones[slot].state.taken > round.entry(slot).taken);
    assert.equal(await round.take(slot), false);
    await round.duplicate(0);
    await round.duplicate(1);
    assert.deepEqual(round.station.desk.state.map(c => c.id), ids);
    assert.deepEqual(round.phones.map(p => p.state.received), times);
    assert.deepEqual(phones(round), expected);
  });
}

test("O primire întârziată nu retrage preluarea, iar răspunsul A nu schimbă telefonul B", async () => {
  const round = await begin();
  const [a, b] = round.phones;
  const receipt = await round.station.desk.receive(0, a.outgoing());
  await round.take(0);
  const taken = await round.station.desk.receive(0, a.state.packet);
  assert.equal(await b.confirm(taken), false);
  assert.equal(await a.confirm(receipt), false);
  assert.deepEqual(phones(round), ["preluată", "primită"]);
});

test("Reper fix, lipsă poziție, precizie necunoscută și pragul de 60 s", async () => {
  const round = await begin();
  const origins = structuredClone(round.origins);
  assert.equal(round.latest[1], null);
  assert.deepEqual(round.entry(0).point, { x: 29, y: 16, quality: 1 });
  assert.equal(round.origins[0].x, 650);
  assert.match(Mesh.locationLabel(round.entry(0)), /26 m est.*±4 m/);
  assert.equal(round.entry(1).point, null);
  assert.equal(round.latest[0].accuracy, 8);
  assert.equal(Panorama.age(round.time - round.latest[0].measured), "18 s");
  round.report(0);
  assert.equal(round.latest[0].accuracy, 15);
  round.report(0);
  assert.equal(round.latest[0].accuracy, null);
  round.advance(59);
  assert.equal(round.time - round.latest[0].measured, Panorama.oldAfter);
  assert.equal(Panorama.age(Panorama.oldAfter), "1 min");
  round.clearReports(0);
  assert.equal(round.latest[0], null);
  round.report(1);
  assert.equal(round.latest[1].name, "Scena Mareei");
  assert.deepEqual(round.origins, origins);
});

test("Nu întinerim o poziție la egalitate, la livrare târzie sau după o pauză", async () => {
  const round = await begin();
  const old = round.latest[0];
  assert.match(round.report(0, true), /ignorat/);
  assert.equal(round.receive(0, { ...old, x: 42 }), false);
  assert.equal(round.latest[0], old);
  await round.toggle();
  const measured = round.time;
  round.report(0);
  round.report(0, true);
  round.report(1);
  assert.equal(round.latest[0], old);
  assert.equal(round.latest[1], null);
  round.advance(60);
  await round.toggle();
  assert.equal(round.latest[0].measured, measured);
  assert.equal(round.latest[0].received, round.time);
  assert.ok(round.time - measured > Panorama.oldAfter);
  assert.equal(round.latest[0].name, "Fântâna Azur");
  assert.equal(round.latest[1].name, "Scena Mareei");
  assert.deepEqual(round.pending, [[], []]);
});

test("După 120 s, reluarea aceluiași SOS aduce confirmarea fără un caz nou", async () => {
  const round = await begin();
  const b = round.phones[1];
  const { sent, id } = b.state;
  await round.toggle();
  await round.take(1);
  round.advance(120);
  await round.toggle();
  assert.deepEqual(phones(round), ["primită", "primită"]);
  assert.equal(b.state.until, null);
  b.resume();
  await round.retry(1);
  assert.deepEqual(phones(round), ["primită", "preluată"]);
  assert.equal(b.state.id, id);
  assert.equal(b.state.sent, sent);
  assert.equal(round.station.desk.state.length, 2);
});
