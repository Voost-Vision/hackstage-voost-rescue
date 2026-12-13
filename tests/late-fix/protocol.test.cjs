"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCipheriv, createDecipheriv, createHash, pbkdf2Sync, randomBytes } = require("node:crypto");
require("../../web/mesh.js");

const codes = [Mesh.newCode(0), Mesh.newCode(1)];
const key = suffix => pbkdf2Sync(codes[0], "voost/exercitiu/1" + suffix, 210000, 32, "sha256");
const original = key(""), supplement = key("/late-geo");
const fix = { lat: 8.112233, lon: -8.332211, accuracy: 3.75, ageMs: 120 };
const digest = packet => createHash("sha256").update(Buffer.from(packet, "base64")).digest().subarray(0, 16);

function read(packet, key, aad) {
  const raw = Buffer.from(packet, "base64");
  assert.equal(raw.length, 46);
  assert.equal(raw.toString("base64"), packet);
  const decrypt = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  decrypt.setAAD(Buffer.from(aad));
  decrypt.setAuthTag(raw.subarray(30));
  return Buffer.concat([decrypt.update(raw.subarray(12, 30)), decrypt.final()]);
}

function write(data, key, aad) {
  const iv = randomBytes(12);
  const encrypt = createCipheriv("aes-256-gcm", key, iv);
  encrypt.setAAD(Buffer.from(aad));
  return Buffer.concat([iv, encrypt.update(data), encrypt.final(), encrypt.getAuthTag()]).toString("base64");
}

async function prepare() {
  let ms = 100;
  const now = () => ms;
  const phone = new Mesh.Phone(codes[0], null, undefined, now);
  const desk = new Mesh.Desk(codes, [], undefined, now);
  await phone.sendGeo(1, null, { allowLateGeo: true });
  const sos = phone.outgoing();
  const receipt = await desk.receive(0, sos);
  await phone.confirm(receipt);
  ms += 1478;
  await phone.addLateGeo(fix);
  const late = phone.outgoing();
  const aad = "v1/late-geo/" + phone.state.id + "/0";
  return { phone, desk, sos, receipt, late, aad, now, data: read(late, supplement, aad) };
}

test("cheie separată, IV nou, același cadru la repetare și confirmare legată de cadrul înregistrat", async () => {
  const { phone, desk, sos, receipt, late, aad, data } = await prepare();
  assert.equal(read(sos, original, "v1/geo/0").readUInt32BE(14), 1);
  assert.equal(read(receipt, original, "v1/reply/0")[16], 1);
  assert.throws(() => read(late, original, aad));
  assert.throws(() => read(late, supplement, "v1/geo/0"));
  assert.throws(() => read(late, supplement, aad.slice(0, -1) + "1"));
  assert.equal(data.readUInt32BE(0), 1478);
  assert.equal(data.readInt32BE(4), 8112233);
  assert.equal(data.readInt32BE(8), -8332211);
  assert.equal(data.readUInt16BE(12), 120);
  assert.equal(data.readUInt32BE(14), 39 * 4 + 1);
  const raw = Buffer.from(late, "base64");
  assert.equal(raw.includes(Buffer.from(phone.state.id, "base64")), false);
  assert.equal(raw.includes(data.subarray(4, 12)), false);
  assert.equal(phone.outgoing(), sos);
  assert.equal(phone.outgoing(), late);
  const ack = await desk.receive(0, late);
  const repeat = await desk.receive(0, late);
  const ivs = [sos, receipt, late, ack, repeat].map(p => p.slice(0, 16));
  assert.equal(new Set(ivs).size, ivs.length);
  assert.deepEqual(read(ack, original, "v1/reply/0"), Buffer.concat([digest(late), Buffer.of(2, 0)]));
  assert.equal(await phone.confirm(await desk.receive(0, sos)), false);
  assert.equal(phone.state.lateGeoConfirmed, undefined);
  assert.ok(await phone.confirm(ack));
  assert.equal(await phone.confirm(repeat), false);
});

test("cadrul poate completa numai cazul geografic gol deja primit din același slot", async () => {
  const { phone, desk, late, sos, now } = await prepare();
  const second = new Mesh.Phone(codes[0], null, undefined, now);
  await second.sendGeo(1, null, { allowLateGeo: true });
  const separate = new Mesh.Desk(codes, [], undefined, now);
  assert.equal(await separate.receive(0, late), null);
  assert.equal(separate.state.length, 0);
  await separate.receive(0, second.outgoing());
  assert.equal(await separate.receive(0, late), null);
  assert.equal(separate.state[0].lateGeo, undefined);
  const [orphan, received] = await Promise.all([separate.receive(0, late), separate.receive(0, sos)]);
  assert.equal(orphan, null);
  assert.ok(received);
  assert.equal(separate.state[1].lateGeo, undefined);
  assert.ok(await separate.receive(0, late));
  assert.equal(separate.state[0].lateGeo, undefined);
  assert.equal(separate.state[1].id, phone.state.id);
  assert.equal(separate.state[1].lateGeo.lon, fix.lon);
  for (const fields of [{ place: 2 }, { geo: fix }, { slot: 1 }, { reason: 2 }]) {
    const saved = [{ ...desk.state[0], ...fields }];
    const occupied = new Mesh.Desk(codes, saved, () => assert.fail("caz modificat"), now);
    assert.equal(await occupied.receive(0, late), null);
    assert.equal(occupied.state, saved);
  }
  assert.equal(await desk.receive(1, late), null);
  assert.equal(await phone.confirm(late), false);
  assert.equal(await desk.receive(0, await separate.receive(0, late)), null);
});

test("termenul stației expiră în timpul autentificării primei completări", async () => {
  const { desk, late } = await prepare();
  const initial = desk.state;
  const deadline = initial[0].received + 120000;
  let ms = deadline - 1;
  desk.now = () => ms++;
  assert.equal(await desk.receive(0, late), null);
  assert.equal(desk.state, initial);
});

test("la 51 s · câmpuri nevalide sau modificate, altă actualizare, confirmare pentru alt cadru", async () => {
  const { phone, desk, late, data, aad } = await prepare();
  const now = desk.state[0].received + 51000;
  desk.now = phone.now = () => now;
  for (const i of [0, 11, 12, 29, 30, 45]) {
    const raw = Buffer.from(late, "base64");
    raw[i] ^= 1;
    assert.equal(await desk.receive(0, raw.toString("base64")), null);
  }
  for (const edit of [
    b => b.writeUInt32BE(30000), b => b.writeUInt32BE(51000),
    b => b.writeInt32BE(90000001, 4), b => b.writeInt32BE(180000001, 8),
    b => b.writeUInt16BE(30001, 12), b => b.writeUInt32BE(5, 14), b => b.writeUInt32BE(39 * 4 + 2, 14),
    b => { b.fill(0, 4); b.writeUInt32BE(1, 14); }
  ]) {
    const invalid = Buffer.from(data);
    edit(invalid);
    assert.equal(await desk.receive(0, write(invalid, supplement, aad)), null);
  }
  assert.equal(desk.state[0].lateGeo, undefined);
  const another = Buffer.from(data);
  another.writeInt32BE(987654, 4);
  const different = write(another, supplement, aad);
  const alternate = new Mesh.Desk(codes, structuredClone(desk.state), undefined, desk.now);
  const wrongAck = await alternate.receive(0, different);
  assert.ok(wrongAck);
  assert.equal(await phone.confirm(wrongAck, () => assert.fail("alt punct")), false);
  for (const [id, flags] of [[digest(late), [1, 1]], [digest(late), [2, 2]], [Buffer.from(phone.state.id, "base64"), [2, 1]]]) {
    const invalid = write(Buffer.concat([id, Buffer.from(flags)]), original, "v1/reply/0");
    assert.equal(await phone.confirm(invalid), false);
  }
  assert.equal(phone.state.lateGeoConfirmed, undefined);
  assert.equal(phone.state.taken, null);
  const ack = await desk.receive(0, late);
  const recorded = desk.state;
  assert.equal(await desk.receive(0, different), null);
  assert.equal(await desk.receive(0, write(data, supplement, aad)), null);
  assert.equal(desk.state, recorded);
  assert.ok(await phone.confirm(ack));
});
