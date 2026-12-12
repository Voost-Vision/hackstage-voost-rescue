"use strict";

const assert = require("node:assert/strict");
const { setTimeout: wait } = require("node:timers/promises");
require("../web/mesh.js");
require("./desk.js");

const url = port => "http://127.0.0.1:" + Number(port);
const phones = url(process.argv[2]);
const desk = url(process.argv[3]);

async function exchange(action, answers) {
  const response = await fetch(desk + "/v1/desk", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: desk },
    body: JSON.stringify({ action, answers })
  });
  assert.equal(response.status, 200);
  return response.json();
}

async function submit(slot, packet, expected) {
  const response = await fetch(phones + "/v1/alert/" + slot, {
    method: "POST", headers: { "Content-Type": "text/plain" }, body: packet
  });
  assert.equal(response.status, expected);
  const body = await response.text();
  if (expected === 202) assert.equal(body, "");
  else {
    assert.match(response.headers.get("content-type"), /^text\/plain\b/);
    assert.match(body, /^[A-Za-z0-9+/]{62}==$/);
  }
  return body;
}

async function run() {
  let saved;
  const save = data => { saved = structuredClone(data); };
  const now = () => performance.now();
  const pc = new Station(null, save, exchange, now);
  const [a, b] = pc.codes.map(code => new Mesh.Phone(code, null, undefined, now));
  await Promise.all([...pc.desk.keys, a.key, b.key]);

  // Încercare fără operator conectat, apoi reluarea aceleiași alerte.
  await a.send(1, 0);
  const rawA = a.outgoing();
  await submit(0, rawA, 202);
  await wait(35);
  a.stop();
  const [stop] = a.state.stops;
  assert.equal(stop.received, false);
  assert.equal(a.outgoing(), null);
  a.resume();
  await b.send(1, 0);
  await Promise.all([submit(0, a.outgoing(), 202), submit(0, rawA, 202),
    submit(1, b.outgoing(), 202), submit(1, rawA, 202)]);
  assert.equal(pc.desk.state.length, 0);
  await pc.sync();
  assert.equal(pc.desk.state.length, 2);
  assert.equal((await exchange("poll", {})).length, 0);
  const first = await submit(0, rawA, 200);
  const other = await submit(1, b.outgoing(), 200);
  let wrong = Number(await b.confirm(first));
  assert.equal(b.state.received, null);
  assert.equal(await a.confirm(first), true);
  assert.equal(await b.confirm(other), true);
  assert.equal(a.state.taken, null);
  assert.equal(b.state.taken, null);

  // A pierde legătura. Operatorul preia doar A, iar prima confirmare
  // rămasă în tranzit ajunge abia după cea nouă.
  a.stop();
  const caseA = pc.desk.state.find(c => c.slot === 0);
  await wait(25);
  assert.equal(pc.take(caseA), true);
  assert.equal(pc.take(caseA), false);
  await pc.sync();
  assert.equal(a.state.taken, null);
  await wait(30);
  a.resume();
  const fresh = await submit(0, a.outgoing(), 200);
  wrong += Number(await b.confirm(fresh));
  assert.equal(await a.confirm(fresh), true);
  assert.equal(await a.confirm(first), false);
  assert.equal(await b.confirm(await submit(1, b.outgoing(), 200)), false);
  assert.equal(wrong, 0);
  assert.notEqual(a.state.taken, null);
  assert.equal(b.state.taken, null);
  assert.equal(a.outgoing(), null);

  // Redeschiderea consolei păstrează ambele cazuri și preluarea.
  const restored = new Station(saved, save, exchange, now);
  await restored.sync();
  assert.equal(restored.desk.state.length, 2);
  const end = now();
  const ms = n => Math.round(n * 10) / 10;
  const result = [a, b].map(phone => {
    const s = phone.state;
    const c = restored.desk.state.find(entry => entry.slot === phone.slot);
    assert.equal(c.id, s.id);
    assert.equal(c.taken !== null, phone === a);
    return {
      telefon: phone === a ? "A" : "B",
      trimitere: ms(s.sent - a.state.sent),
      primirePC: ms(c.received - a.state.sent),
      confirmarePrimireDeLaTrimitere: ms(s.received - s.sent),
      preluarePC: c.taken === null ? null : ms(c.taken - a.state.sent),
      reactieOperator: c.taken === null ? null : ms(c.taken - c.received),
      confirmarePreluareDeLaTrimitere: s.taken === null ? null : ms(s.taken - s.sent),
      returPreluare: s.taken === null ? null : ms(s.taken - c.taken),
      observare: ms(end - s.sent)
    };
  });
  console.log(JSON.stringify({ simulare: "HTTP loopback · ms", telefoane: result,
    faraRaspunsInitialA: ms(stop.at - a.state.sent), confirmariGresite: wrong,
    cazuriInPlus: restored.desk.state.length - 2 }, null, 2));

  await restored.reset();
  assert.deepEqual(await exchange("poll", {}), []);
  await submit(0, rawA, 202);
  const next = new Station(null, save, exchange, now);
  await next.sync();
  assert.equal(next.desk.state.length, 0);
  assert.deepEqual(await exchange("poll", {}), []);
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
