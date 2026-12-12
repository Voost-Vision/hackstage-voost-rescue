"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
require("../../web/mesh.js");
require("../../desktop/transport.js");
require("../desk.js");
require("./fast.js");

function exercise() {
  const clock = { ms: 0 };
  const now = () => clock.ms;
  const saved = [];
  const sent = [];
  const station = new Station(null, data => saved.push(structuredClone(data)), undefined, now);
  const desk = station.desk;
  const radio = { send(slot, packet) { sent.push({ slot, packet }); return true; } };
  const fast = new FastBLE(desk, (slot, packet) => radio.send(slot, packet));

  async function alert(slot) {
    const phone = new Mesh.Phone(station.codes[slot], null, undefined, now);
    assert.ok(await phone.send(0, 1));
    return phone;
  }
  const entry = phone => desk.state.find(c => c.slot === phone.slot && c.id === phone.state.id);
  return { clock, saved, sent, station, desk, radio, fast, alert, entry };
}

// Un singur ceas pentru ambele telefoane, stație și cele patru fragmente pe sens.
async function measure(selected, mode) {
  const { clock, station, desk, radio, fast, alert, entry } = exercise();
  const phones = [];
  const routes = [];
  let online = true;
  let lost = 0;
  function cross(slot, packet) {
    const assembler = new DesktopBLE.Assembler();
    let frame;
    for (const part of DesktopBLE.fragments(slot, packet)) {
      clock.ms += 10;
      frame = assembler.push(new DataView(part.buffer));
    }
    return frame;
  }
  async function deliver(slot, packet) {
    const reply = cross(slot, packet);
    await phones[reply.slot].confirm(reply.packet);
  }
  async function exchange(phone) {
    const packet = phone.outgoing();
    if (!packet) return;
    if (!online) { lost++; return; }
    const request = cross(phone.slot, packet);
    const reply = mode === "repetare"
      ? await desk.receive(request.slot, request.packet)
      : await fast.receive(request.slot, request.packet);
    await deliver(request.slot, reply);
  }
  radio.send = async (slot, packet) => {
    routes.push(slot);
    if (mode === "pierdere") lost++;
    else await deliver(slot, packet);
    return true;
  };
  for (const slot of [0, 1]) {
    clock.ms = slot * 100;
    phones.push(await alert(slot));
    await exchange(phones[slot]);
  }
  const chosen = phones[selected];
  const click = clock.ms = chosen.state.sent + 500;
  if (mode === "pauză") {
    online = false;
    fast.clear();
  }
  const card = entry(chosen);
  assert.ok(station.take(card));
  if (mode !== "repetare") await fast.afterTake(card);
  const atClick = chosen.state.taken;
  for (const phone of phones) {
    clock.ms = phone.state.sent + 1500;
    await exchange(phone);
  }
  clock.ms = 3000;
  assert.deepEqual(routes, ["imediat", "pierdere"].includes(mode) ? [selected] : []);
  assert.equal(atClick, mode === "imediat" ? click + 40 : null);
  assert.equal(desk.state.length, 2);
  assert.deepEqual(desk.state.filter(c => c.taken !== null).map(c => c.slot), [selected]);
  assert.equal(phones[1 - selected].state.taken, null);
  const taken = chosen.state.taken;
  return {
    mod: mode, slot: selected, trimise: phones.map(p => p.state.sent),
    primite: phones.map(p => entry(p).received), click, reactie: click - card.received,
    panaLaPrimire: phones.map(p => p.state.received - p.state.sent),
    panaLaPreluare: taken === null ? null : taken - chosen.state.sent,
    retur: taken === null ? null : taken - click, pierderi: lost, final: clock.ms
  };
}

for (const slot of [0, 1]) {
  test("ceas simulat · numai " + "AB"[slot] + " este preluat", async t => {
    for (const mode of ["repetare", "imediat", "pierdere", "pauză"]) {
      const report = await measure(slot, mode);
      t.diagnostic(JSON.stringify(report));
      assert.deepEqual(report.panaLaPrimire, [80, 80]);
      assert.equal(report.reactie, 460);
      assert.equal(report.retur, mode === "pauză" ? null : mode === "imediat" ? 40 : 1080);
      assert.equal(report.pierderi, mode === "pauză" ? 2 : mode === "pierdere" ? 1 : 0);
    }
  });
}

test("salvarea eșuată nu publică primirea sau preluarea, inclusiv în timpul salvării", async () => {
  const { fast, desk, station, saved, sent, alert, entry } = exercise();
  const phone = await alert(0);
  const save = desk.save;
  desk.save = () => { throw new Error("stocare"); };
  await assert.rejects(fast.receive(0, phone.outgoing()), /stocare/);
  assert.deepEqual(desk.state, []);
  desk.save = save;
  assert.ok(await phone.confirm(await fast.receive(0, phone.outgoing())));
  const card = entry(phone);
  assert.equal(await fast.afterTake({ ...card, taken: 0 }), false);
  let during;
  desk.save = cases => {
    during = fast.afterTake(cases[0]);
    throw new Error("stocare");
  };
  assert.throws(() => station.take(card), /stocare/);
  assert.equal(await during, false);
  assert.equal(await fast.afterTake(card), false);
  assert.equal(saved.at(-1).cases[0].taken, null);
  assert.equal(entry(phone).taken, null);
  assert.equal(sent.length, 0);
  desk.save = save;
  assert.ok(station.take(card));
  assert.equal(saved.at(-1).cases[0].taken, 0);
  assert.deepEqual(await Promise.all([fast.afterTake(card), fast.afterTake(card)]), [true, false]);
  assert.equal(station.take(card), false);
  assert.equal(sent.length, 1);
  assert.ok(await phone.confirm(sent[0].packet));
  assert.equal(phone.state.taken, 0);
});

test("același slot, două cazuri, copii IP și BLE, răspuns întârziat și caz doar IP", async () => {
  const { fast, desk, station, sent, alert, entry } = exercise();
  const [first, second, ip] = await Promise.all([alert(0), alert(0), alert(1)]);
  const receipt = await desk.receive(0, first.outgoing());
  assert.ok(await first.confirm(receipt));
  await desk.receive(1, ip.outgoing());
  await Promise.all([first, first, second].map(p => fast.receive(0, p.outgoing())));
  assert.equal(desk.state.length, 3);
  assert.ok(station.take(entry(ip)));
  assert.equal(await fast.afterTake(entry(ip)), false);
  const card = entry(first);
  assert.ok(station.take(card));
  assert.ok(await fast.afterTake(card));
  assert.deepEqual(sent.map(r => r.slot), [0]);
  assert.equal(await second.confirm(sent[0].packet), false);
  assert.equal(second.state.received, null);
  assert.equal(await ip.confirm(sent[0].packet), false);
  assert.ok(await first.confirm(sent[0].packet));
  assert.equal(await first.confirm(receipt), false);
  assert.notEqual(first.state.taken, null);
  assert.equal(entry(second).taken, null);
  assert.equal(desk.state.length, 3);
});

test("A și B au deliberat același identificator, doar B primește preluarea", async t => {
  const { desk, station, fast, sent, alert, entry } = exercise();
  // În Mesh.Phone numai identificatorul are 16 octeți. IV-urile rămân aleatoare.
  const random = crypto.getRandomValues.bind(crypto);
  t.mock.method(crypto, "getRandomValues", bytes =>
    bytes.length === 16 ? bytes.fill(37) : random(bytes));
  const [a, b] = await Promise.all([alert(0), alert(1)]);
  assert.equal(a.state.id, b.state.id);
  for (const p of [a, b]) assert.ok(await p.confirm(await fast.receive(p.slot, p.outgoing())));
  assert.equal(desk.state.length, 2);
  assert.ok(station.take(entry(b)));
  assert.equal(await fast.afterTake(entry(a)), false);
  assert.ok(await fast.afterTake(entry(b)));
  assert.deepEqual(sent.map(r => r.slot), [1]);
  assert.equal(await a.confirm(sent[0].packet), false);
  assert.ok(await b.confirm(sent[0].packet));
  assert.equal(a.state.taken, null);
  assert.notEqual(b.state.taken, null);
});

test("slot, sens, caz, stare și autenticitate greșite nu produc o trimitere rapidă", async () => {
  const { fast, desk, station, sent, alert, entry } = exercise();
  const [phone, other, b] = await Promise.all([alert(0), alert(0), alert(1)]);
  const packet = phone.outgoing();
  const corrupt = p => (p[0] === "B" ? "A" : "B") + p.slice(1);
  for (const [slot, bad] of [[0, null], ["0", packet], [1, packet], [0, corrupt(packet)]]) {
    assert.equal(await fast.receive(slot, bad), null);
  }
  assert.equal(desk.state.length, 0);
  const receipt = await desk.receive(0, packet);
  for (const p of [other, b]) {
    await desk.receive(p.slot, p.outgoing());
    assert.ok(station.take(entry(p)));
  }
  const wrongCase = await desk.receive(0, other.outgoing());
  const wrongSlot = await desk.receive(1, b.outgoing());
  const bad = [null, packet, receipt, wrongCase, wrongSlot, corrupt(wrongCase), "invalid"];
  const paths = bad.map(() => new FastBLE(desk, (slot, reply) => sent.push({ slot, reply })));
  for (const path of paths) await path.receive(0, packet);
  const card = entry(phone);
  assert.ok(station.take(card));
  const original = desk.receive;
  for (const [i, reply] of bad.entries()) {
    desk.receive = async () => reply;
    assert.equal(await paths[i].afterTake(card), false);
  }
  assert.deepEqual(sent, []);
  desk.receive = original;
  assert.ok(await phone.confirm(await fast.receive(0, packet)));
  assert.notEqual(phone.state.taken, null);
});

// Suspendă o singură întoarcere din Desk, după salvare și criptare.
function pauseReply(desk) {
  const ready = Promise.withResolvers();
  const gate = Promise.withResolvers();
  const receive = desk.receive;
  desk.receive = async (slot, packet) => {
    desk.receive = receive;
    const reply = await receive.call(desk, slot, packet);
    ready.resolve();
    await gate.promise;
    return reply;
  };
  return { ready: ready.promise, resume: gate.resolve };
}

test("click înainte de întoarcerea primirii · primul răspuns include preluarea salvată", async () => {
  const { desk, station, fast, sent, alert, entry } = exercise();
  const phone = await alert(1);
  const pause = pauseReply(desk);
  const pending = fast.receive(1, phone.outgoing());
  await pause.ready;
  const card = entry(phone);
  assert.ok(station.take(card));
  assert.equal(await fast.afterTake(card), false);
  pause.resume();
  assert.ok(await phone.confirm(await pending));
  assert.notEqual(phone.state.taken, null);
  assert.equal(phone.state.received, phone.state.taken);
  assert.equal(sent.length, 0);
});

test("deconectarea anulează primirea și preluarea în curs, repetarea reface traseul", async () => {
  const { desk, station, fast, sent, alert, entry } = exercise();
  const phone = await alert(1);
  const packet = phone.outgoing();
  const receive = pauseReply(desk);
  const old = fast.receive(1, packet);
  await receive.ready;
  fast.clear();
  assert.ok(await phone.confirm(await fast.receive(1, packet)));
  receive.resume();
  assert.equal(await old, null);
  const card = entry(phone);
  assert.ok(station.take(card));
  const take = pauseReply(desk);
  const pending = fast.afterTake(card);
  await take.ready;
  fast.clear();
  take.resume();
  assert.equal(await pending, false);
  assert.equal(await fast.afterTake(card), false);
  assert.equal(sent.length, 0);
  assert.equal(phone.state.taken, null);
  assert.equal(phone.outgoing(), packet);
  assert.ok(await phone.confirm(await fast.receive(1, packet)));
  assert.notEqual(phone.state.taken, null);
  assert.equal(phone.outgoing(), null);
  assert.equal(desk.state.length, 1);
});

test("refuzul cozii sau eroarea de scriere lasă disponibilă repetarea telefonului", async () => {
  const { station, fast, radio, alert, entry } = exercise();
  for (const slot of [0, 1]) {
    const phone = await alert(slot);
    assert.ok(await phone.confirm(await fast.receive(slot, phone.outgoing())));
    radio.send = async () => {
      if (slot) throw new Error("scriere");
      return false;
    };
    const card = entry(phone);
    assert.ok(station.take(card));
    assert.equal(await fast.afterTake(card), false);
    assert.equal(phone.state.taken, null);
    assert.ok(await phone.confirm(await fast.receive(slot, phone.outgoing())));
    assert.notEqual(phone.state.taken, null);
  }
});

test("32 de cazuri pe slot · repetarea actualizează ordinea, eliminarea păstrează cazul și rezerva", async () => {
  const { desk, station, fast, sent, alert, entry } = exercise();
  const b = await alert(1);
  await fast.receive(1, b.outgoing());
  const a = [];
  for (let i = 0; i < 33; ++i) {
    if (i === 32) await fast.receive(0, a[0].outgoing());
    const phone = await alert(0);
    a.push(phone);
    await fast.receive(0, phone.outgoing());
  }
  assert.equal(desk.state.length, 34);
  assert.ok(station.take(entry(a[1])));
  assert.equal(await fast.afterTake(entry(a[1])), false);
  assert.ok(await a[1].confirm(await fast.receive(0, a[1].outgoing())));
  assert.notEqual(a[1].state.taken, null);
  for (const phone of [b, a[0], ...a.slice(2)]) {
    const card = entry(phone);
    assert.ok(station.take(card));
    assert.ok(await fast.afterTake(card));
    assert.equal(sent.at(-1).slot, phone.slot);
    assert.ok(await phone.confirm(sent.at(-1).packet));
    assert.notEqual(phone.state.taken, null);
  }
  assert.equal(sent.length, 33);
  assert.equal(desk.state.length, 34);
});
