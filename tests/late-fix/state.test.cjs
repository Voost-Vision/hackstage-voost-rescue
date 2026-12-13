"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
require("../../web/mesh.js");

const fix = { lat: -5.412312, lon: 9.345677, accuracy: 3.2, ageMs: 40 };
const optIn = { allowLateGeo: true };
const copy = value => JSON.parse(JSON.stringify(value));

async function exercise() {
  const code = Mesh.newCode(0);
  const clock = { ms: 1000 };
  const now = () => clock.ms;
  const phones = [], cases = [];
  const phone = new Mesh.Phone(code, null, value => phones.push(copy(value)), now);
  const desk = new Mesh.Desk([code], [], value => cases.push(copy(value)), now);
  assert.ok(await phone.sendGeo(2, null, optIn));
  const sos = phone.outgoing();
  const receipt = await desk.receive(0, sos);
  assert.ok(await phone.confirm(receipt));
  assert.equal(phone.lateGeoUntil, 31000);
  return { code, clock, now, phone, desk, phones, cases, sos, receipt };
}

test("numai în sesiunea inițială, cu acord explicit și fără punct inițial", async () => {
  const code = Mesh.newCode(0);
  const desk = new Mesh.Desk([code]);
  for (const send of [
    p => p.sendGeo(1, fix, optIn),
    p => p.sendGeo(1, null),
    p => p.sendGeo(1, null, { allowLateGeo: 1 }),
    p => p.send(1, 0)
  ]) {
    const phone = new Mesh.Phone(code);
    assert.ok(await send(phone));
    const packet = phone.outgoing();
    assert.ok(await phone.confirm(await desk.receive(0, packet)));
    assert.equal(phone.lateGeoUntil, null);
    assert.equal(await phone.addLateGeo(fix), false);
    assert.equal(phone.outgoing(), packet);
    assert.equal(desk.state.at(-1).lateGeo, undefined);
  }
  const initial = desk.state[0];
  assert.equal(initial.geo.lat, fix.lat);
  assert.match(Mesh.locationLabel({ ...initial, lateGeo: { ...fix, delayMs: 2000 } }), /aproximativă la SOS/);
  for (const delayMs of [-1, 30000, "2", NaN]) {
    assert.match(Mesh.locationLabel({ place: null, geo: null, lateGeo: { ...fix, delayMs } }), /indisponibilă/);
  }
});

test("apeluri suprapuse, copii și preluare în timpul actualizării păstrează prima poziție și prima oră", async () => {
  const { phone, desk, cases, clock, sos } = await exercise();
  for (const bad of [null, {}, { ...fix, lat: NaN }, { ...fix, ageMs: 30001 }, { ...fix, accuracy: 2e8 }]) {
    assert.equal(await phone.addLateGeo(bad), false);
  }
  clock.ms += 640;
  const source = { ...fix };
  const first = phone.addLateGeo(source);
  source.lat = 12;
  const other = phone.addLateGeo(source);
  assert.deepEqual(await Promise.all([first, other]), [true, false]);
  assert.equal(await phone.addLateGeo(source), false);
  const frame = phone.outgoing();
  const requests = [desk.receive(0, frame), desk.receive(0, frame), desk.receive(0, sos)];
  clock.ms += 10;
  assert.ok(desk.take(phone.state.id, 0));
  const replies = await Promise.all(requests);
  assert.equal(cases.length, 3);
  assert.equal(desk.state.length, 1);
  assert.equal(desk.state[0].lateGeo.lat, fix.lat);
  assert.equal(desk.state[0].taken, clock.ms);
  assert.equal(desk.state[0].received, 1000);
  assert.ok(await phone.confirm(replies[2]));
  assert.equal(phone.state.lateGeoConfirmed, undefined);
  clock.ms += 110;
  const results = await Promise.all(replies.map(r => phone.confirm(r)));
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(phone.state.taken, 1650);
  assert.equal(phone.state.lateGeoConfirmed, 1760);
  assert.equal(phone.state.received, 1000);
  assert.equal(phone.outgoing(), null);
});

test("confirmarea poziției întârziată după preluare nu anulează preluarea", async () => {
  const { phone, desk, sos, clock } = await exercise();
  clock.ms += 1400;
  await phone.addLateGeo(fix);
  const earlier = await desk.receive(0, phone.outgoing());
  desk.take(phone.state.id, 0);
  clock.ms = 3300;
  assert.ok(await phone.confirm(await desk.receive(0, sos)));
  assert.equal(phone.state.lateGeoConfirmed, undefined);
  clock.ms = 121000;
  assert.ok(await phone.confirm(earlier, () => assert.fail("legătură închisă")));
  assert.equal(phone.state.taken, 3300);
  assert.equal(phone.state.lateGeoConfirmed, clock.ms);
  assert.equal(phone.outgoing(), null);
});

test("restaurarea păstrează dovada de verificat, fără coordonate sau posibilitate de retrimitere", async () => {
  const { code, now, clock, phone, desk, phones, cases, sos } = await exercise();
  const restoredBefore = new Mesh.Phone(code, copy(phones.at(-1)), undefined, now);
  assert.equal(await restoredBefore.addLateGeo(fix), false);
  clock.ms += 2300;
  assert.ok(await phone.addLateGeo(fix));
  const late = phone.outgoing();
  const reply = await desk.receive(0, late);
  assert.equal(JSON.stringify(phones).includes(late), false);
  assert.doesNotMatch(JSON.stringify(phones), /"lat"|"lon"|"accuracy"|"ageMs"|-5\.412312|9\.345677/);
  const saved = phones.at(-1);
  assert.deepEqual(Object.keys(saved).sort(), [...Object.keys(phones[0]), "lateGeoReady", "lateGeoId"].sort());
  const restored = new Mesh.Phone(code, copy(saved), undefined, now);
  assert.equal(restored.lateGeoUntil, null);
  assert.equal(await restored.addLateGeo(fix), false);
  assert.equal(restored.outgoing(), sos);
  assert.equal(restored.outgoing(), sos);
  clock.ms += Mesh.windowMs;
  const station = new Mesh.Desk([code], copy(cases.at(-1)), () => assert.fail("rescriere"), now);
  const duplicate = await station.receive(0, late);
  assert.ok(duplicate);
  assert.equal(station.state[0].lateGeo.lon, fix.lon);
  assert.ok(await restored.confirm(reply, () => assert.fail("după termen")));
  assert.equal(restored.state.lateGeoConfirmed, clock.ms);
  assert.deepEqual(restored.state.stops, [{ at: 121000, received: true }]);
  assert.equal(await restored.confirm(duplicate), false);
  restored.resume();
  assert.equal(restored.outgoing(), sos);
  assert.equal(restored.state.sent, 1000);
  assert.equal(restored.lateGeoUntil, null);
});

test("fără punct la 30 000 ms, nici întoarcerea ceasului, nici reluarea nu redeschid căutarea", async () => {
  const { phone, desk, clock, sos } = await exercise();
  assert.equal(Mesh.lateGeoWindowMs, 30000);
  clock.ms = 31000;
  assert.equal(await phone.addLateGeo(fix), false);
  assert.equal(phone.lateGeoUntil, null);
  assert.equal(phone.outgoing(), sos);
  assert.equal(desk.state[0].lateGeo, undefined);
  clock.ms = 5000;
  assert.equal(phone.outgoing(), sos);
  assert.equal(await phone.addLateGeo(fix), false);
  clock.ms = 121000;
  assert.equal(phone.outgoing(), null);
  phone.resume();
  assert.equal(phone.outgoing(), sos);
  assert.equal(phone.lateGeoUntil, null);
  assert.ok(desk.take(phone.state.id, 0));
  assert.ok(await phone.confirm(await desk.receive(0, phone.outgoing())));
  assert.equal(phone.state.lateGeoConfirmed, undefined);
  assert.equal(phone.state.taken, clock.ms);
});

test("punct pregătit la 29 999 ms · ultima expediere și prima salvare înainte de 120 000 ms", async () => {
  const { phone, desk, clock, sos, code, now } = await exercise();
  const { sent } = phone.state;
  clock.ms = sent + 29999;
  assert.ok(await phone.addLateGeo({ ...fix, ageMs: 30000 }));
  assert.equal(phone.lateGeoUntil, sent + 120000);
  clock.ms = sent + 30000;
  assert.equal(await phone.addLateGeo(fix), false);
  const late = phone.outgoing();
  assert.ok(late && late !== sos);
  assert.equal(phone.outgoing({ canSendLateGeo: false }), sos);
  const delayed = new Mesh.Desk([code], copy(desk.state), () => assert.fail("prea târziu"), now);
  clock.ms = sent + 119999;
  assert.equal(phone.outgoing(), late);
  const proof = await desk.receive(0, late);
  assert.ok(proof);
  assert.equal(desk.state[0].lateGeo.delayMs, 29999);
  assert.equal(desk.state[0].lateGeo.ageMs, 30000);
  clock.ms = sent + 120000;
  assert.equal(phone.outgoing(), null);
  assert.equal(phone.lateGeoUntil, null);
  assert.equal(await delayed.receive(0, late), null);
  assert.equal(delayed.state[0].lateGeo, undefined);
  assert.equal(phone.state.lateGeoConfirmed, undefined);
  phone.resume();
  assert.equal(phone.outgoing(), sos);
  assert.equal(phone.outgoing(), sos);
  assert.equal(phone.lateGeoUntil, null);
  const duplicate = await desk.receive(0, late);
  assert.ok(await phone.confirm(duplicate));
  assert.equal(await phone.confirm(proof), false);
  assert.equal(phone.state.taken, null);
});

test("apelurile repetate fără avansarea ceasului rămân limitate și lasă disponibil SOS-ul", async () => {
  const { phone, desk, sos } = await exercise();
  assert.ok(await phone.addLateGeo(fix));
  const packets = Array.from({ length: 100 }, () => phone.outgoing());
  const attempts = packets.filter(packet => packet !== sos);
  assert.equal(attempts.length, 30);
  assert.equal(new Set(attempts).size, 1);
  assert.equal(phone.outgoing(), sos);
  assert.ok(await phone.confirm(await desk.receive(0, attempts[0])));
  assert.equal(phone.outgoing(), sos);
});

test("după preluare · rafala inițială nu consumă încercările până la 119 999 ms", async () => {
  const { phone, desk, clock, sos } = await exercise();
  const { sent, id } = phone.state;
  assert.ok(desk.take(id, 0));
  assert.ok(await phone.confirm(await desk.receive(0, sos)));
  clock.ms = sent + 100;
  assert.ok(await phone.addLateGeo(fix));
  const late = phone.outgoing();
  assert.ok(late && late !== sos);
  for (let i = 1; i < 30; i++) assert.equal(phone.outgoing(), late);
  assert.equal(phone.outgoing(), null);
  clock.ms = sent + 1499;
  assert.equal(phone.outgoing(), null);
  for (let tick = 1; tick <= 79; tick++) {
    clock.ms = sent + (tick === 79 ? 119999 : tick * 1500);
    assert.equal(phone.outgoing({ canSendLateGeo: false }), null);
    assert.equal(phone.outgoing(), late);
    assert.equal(phone.outgoing(), null);
  }
  clock.ms = sent + 120000;
  assert.equal(phone.outgoing(), null);
  assert.equal(phone.lateGeoUntil, null);
  assert.equal(phone.state.lateGeoConfirmed, undefined);
  assert.equal(phone.state.taken, sent);
  assert.deepEqual(phone.state.stops, []);
});

test("ceasul monoton oprește căutarea și expedierea chiar dacă ora telefonului stă pe loc", async t => {
  let elapsed = 0;
  t.mock.method(performance, "now", () => elapsed);
  const { phone } = await exercise();
  const { phone: waiting } = await exercise();
  elapsed = 29999;
  assert.ok(await phone.addLateGeo(fix));
  elapsed = 30000;
  assert.equal(await waiting.addLateGeo(fix), false);
  assert.equal(waiting.lateGeoUntil, null);
  assert.equal(phone.lateGeoUntil, phone.state.sent + 120000);
  elapsed = 120000;
  assert.equal(phone.outgoing(), phone.state.packet);
  assert.equal(phone.lateGeoUntil, null);
});

test("închiderea sau expirarea în timpul criptării nu păstrează pachetul și nu opresc SOS-ul", async () => {
  for (const close of [true, false]) {
    const { phone, clock, sos } = await exercise();
    const pending = phone.addLateGeo(fix);
    if (close) phone.stopLateGeo();
    else clock.ms = 31000;
    assert.equal(await pending, false);
    assert.equal(phone.state.lateGeoReady, undefined);
    assert.equal(phone.lateGeoUntil, null);
    assert.equal(phone.outgoing(), sos);
    assert.equal(await phone.addLateGeo(fix), false);
  }
  const phone = new Mesh.Phone(Mesh.newCode(0));
  const send = phone.sendGeo(0, null, optIn);
  phone.stopLateGeo();
  assert.ok(await send);
  assert.equal(phone.lateGeoUntil, null);
  assert.equal(phone.outgoing(), phone.state.packet);
  const next = new Mesh.Phone(Mesh.newCode(0));
  next.stopLateGeo(); // Trecere în fundal înainte de gest.
  await next.sendGeo(0, null, optIn);
  assert.ok(await next.addLateGeo(fix));
});

test("oprirea gestului sau a întregii alerte la 51 s șterge copia din memorie", async () => {
  for (const all of [false, true]) {
    const { phone, sos, clock } = await exercise();
    assert.ok(await phone.addLateGeo(fix));
    clock.ms = phone.state.sent + 51000;
    assert.notEqual(phone.lateGeoUntil, null);
    if (all) phone.stop();
    else phone.stopLateGeo();
    assert.equal(phone.lateGeoUntil, null);
    assert.equal(phone.outgoing(), all ? null : sos);
    phone.resume();
    assert.equal(phone.outgoing(), sos);
    assert.equal(phone.outgoing(), sos);
    assert.equal(await phone.addLateGeo(fix), false);
    assert.equal(phone.state.lateGeoConfirmed, undefined);
  }
});

test("salvarea eșuată pe oricare terminal nu confirmă poziția și permite recuperarea", async () => {
  const { phone, desk, sos } = await exercise();
  const save = phone.save, record = desk.save;
  const fail = () => { throw new Error("stocare"); };
  phone.save = fail;
  await assert.rejects(phone.addLateGeo(fix), /stocare/);
  assert.equal(phone.outgoing(), sos);
  phone.save = save;
  assert.ok(await phone.addLateGeo(fix));
  const late = phone.outgoing();
  desk.save = fail;
  await assert.rejects(desk.receive(0, late), /stocare/);
  assert.equal(desk.state[0].lateGeo, undefined);
  desk.save = record;
  const reply = await desk.receive(0, late);
  phone.save = fail;
  await assert.rejects(phone.confirm(reply), /stocare/);
  assert.equal(phone.state.lateGeoConfirmed, undefined);
  assert.equal(phone.outgoing(), sos);
  assert.equal(phone.outgoing(), late);
  phone.save = save;
  assert.ok(await phone.confirm(reply));
  assert.equal(phone.lateGeoUntil, null);
});
