"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCipheriv, createDecipheriv, createHmac, pbkdf2Sync, randomBytes } = require("node:crypto");
require("../../web/mesh.js");

const codes = [Mesh.newCode(0), Mesh.newCode(1)];
const sample = { lat: -12.34567849, lon: 123.45678951, accuracy: 3.14, ageMs: 1200.1 };
const snapshot = { lat: -12.345678, lon: 123.456790, accuracy: 3.3, ageMs: 1201 };

// Cititor independent al pachetului. Verifică și compatibilitatea cheii AES cu v1.
const derive = salt => pbkdf2Sync(codes[0], salt, 210000, 32, "sha256");
const key = derive("voost/exercitiu/1");
const idKey = derive("voost/exercitiu/1/geo-id");

function read(packet, direction) {
  assert.match(packet, /^[A-Za-z0-9+/]{62}==$/);
  const raw = Buffer.from(packet, "base64");
  assert.equal(raw.length, 46);
  const iv = raw.subarray(0, 12);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from("v1/" + direction + "/0"));
  decipher.setAuthTag(raw.subarray(30));
  const content = Buffer.concat([decipher.update(raw.subarray(12, 30)), decipher.final()]);
  return { raw, iv, content };
}

function write(content, direction) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("v1/" + direction + "/0"));
  return Buffer.concat([iv, cipher.update(content), cipher.final(), cipher.getAuthTag()]).toString("base64");
}

test("un singur instantaneu, ID din biți aleatori, cerere separată și răspuns v1", async () => {
  const phone = new Mesh.Phone(codes[0]);
  const desk = new Mesh.Desk(codes);
  const source = { ...sample, extra: "ignorat" };
  const sending = phone.sendGeo(2, source);
  source.lat = 0;
  source.accuracy = 99;
  assert.ok(await sending);
  assert.equal(await phone.sendGeo(1, null), false);
  assert.equal(await phone.send(0, 1), false);
  const packet = phone.outgoing();
  assert.throws(() => read(packet, "alert")); // Stația anterioară se oprește la autentificare.
  assert.throws(() => read(packet, "reply"));
  const { raw, iv, content } = read(packet, "geo");
  assert.equal(content.readInt32BE(4), -12345678);
  assert.equal(content.readInt32BE(8), 123456790);
  assert.equal(content.readUInt16BE(12), 1201);
  assert.equal(content.readUInt32BE(14), 33 * 4 + 2);
  const id = createHmac("sha256", idKey).update(iv).update(content.subarray(0, 4)).digest().subarray(0, 16);
  assert.equal(id.toString("base64"), phone.state.id);
  assert.ok(!raw.includes(id));
  assert.ok(!raw.includes(content.subarray(4, 12)));
  const reply = await desk.receive(0, packet);
  assert.deepEqual(read(reply, "reply").content, Buffer.concat([id, Buffer.of(1, 0)]));
  for (const c of [phone.state, desk.state[0]]) {
    assert.equal(c.place, null);
    assert.equal(c.point, null);
    assert.equal(c.reason, 2);
    assert.deepEqual(c.geo, snapshot);
    assert.match(Mesh.locationLabel(c), /aproximativă.*-12\.345678, 123\.456790.*±4 m.*2 s la trimitere/);
  }
  assert.ok(desk.take(phone.state.id, 0));
  const taken = await desk.receive(0, packet);
  assert.deepEqual(read(taken, "reply").content, Buffer.concat([id, Buffer.of(1, 1)]));
  assert.ok(await phone.confirm(taken));
  assert.equal(await phone.confirm(reply), false);
  assert.deepEqual(phone.state.geo, snapshot);
});

test("origine, poli, antimeridian, rotunjire și limitele de rază și timp", async () => {
  const desk = new Mesh.Desk(codes);
  const values = [
    { lat: 0, lon: 0, accuracy: 0.01, ageMs: 0 },
    { lat: 90, lon: -180, accuracy: 1, ageMs: 30000 },
    { lat: -90, lon: 180, accuracy: 107374182.2, ageMs: 29999.99 },
    { lat: 0.0000005, lon: -0.0000005, accuracy: 12.01, ageMs: 1 }
  ];
  for (const [i, fix] of values.entries()) {
    const phone = new Mesh.Phone(codes[0]);
    assert.ok(await phone.sendGeo(i % 3, fix));
    assert.ok(await phone.confirm(await desk.receive(0, phone.outgoing())));
    const geo = phone.state.geo;
    assert.deepEqual(desk.state.at(-1).geo, geo);
    assert.ok(Math.abs(geo.lat - fix.lat) <= 0.00000051);
    assert.ok(Math.abs(geo.lon - fix.lon) <= 0.00000051);
    assert.ok(geo.accuracy >= fix.accuracy + 0.099);
    assert.equal(geo.ageMs, Math.ceil(fix.ageMs));
    assert.equal(desk.state.at(-1).reason, i % 3);
  }
});

test("fără poziție, inclusiv date lipsă, nefinite, expirate sau în afara domeniului", async () => {
  const desk = new Mesh.Desk(codes);
  const bad = [null, undefined, {}, false, "0", Object.assign([], sample)];
  for (const [field, values] of Object.entries({
    lat: [-90.00000001, 90.00000001, "0", NaN, null],
    lon: [-180.00000001, 180.00000001, false, Infinity],
    accuracy: [0, -1, "1", Infinity, 107374182.21, Number.MAX_VALUE],
    ageMs: [-0.01, 30000.01, undefined, "1", NaN]
  })) {
    for (const value of values) bad.push({ ...sample, [field]: value });
  }
  for (const fix of bad) {
    const phone = new Mesh.Phone(codes[0]);
    assert.ok(await phone.sendGeo(1, fix));
    assert.deepEqual(read(phone.outgoing(), "geo").content.subarray(4), Buffer.concat([Buffer.alloc(13), Buffer.of(1)]));
    assert.ok(await phone.confirm(await desk.receive(0, phone.outgoing())));
    for (const c of [phone.state, desk.state.at(-1)]) {
      assert.deepEqual([c.place, c.point, c.geo, c.reason], [null, null, null, 1]);
      assert.match(Mesh.locationLabel(c), /indisponibilă/);
    }
  }
  assert.equal(desk.state.length, bad.length);
});

test("motiv greșit, pachet deteriorat, slot, sens sau conținut nevalid", async () => {
  const phone = new Mesh.Phone(codes[0]);
  const desk = new Mesh.Desk(codes);
  for (const reason of [null, "1", 1.1, -1, 3, NaN]) assert.equal(await phone.sendGeo(reason, sample), false);
  assert.equal(phone.state, null);
  assert.ok(await phone.sendGeo(0, sample));
  const packet = phone.outgoing();
  assert.equal(await desk.receive(1, packet), null);
  assert.equal(await phone.confirm(packet), false);
  const { raw, content } = read(packet, "geo");
  for (const index of [0, 12, 23, 30, 45]) {
    const copy = Buffer.from(raw);
    copy[index] ^= 1;
    assert.equal(await desk.receive(0, copy.toString("base64")), null);
  }
  for (const invalid of [null, {}, packet.slice(1), packet + "=", packet.slice(0, 61) + "B=="]) {
    assert.equal(await desk.receive(0, invalid), null);
  }
  // Stația verifică și câmpurile autentificate de telefon.
  for (const change of [
    b => b.writeInt32BE(90000001, 4), b => b.writeInt32BE(-180000001, 8),
    b => b.writeUInt16BE(30001, 12), b => b.writeUInt32BE(33 * 4 + 3, 14),
    b => b.writeUInt32BE(4, 14), b => b.writeUInt32BE(0, 14)
  ]) {
    const copy = Buffer.from(content);
    change(copy);
    assert.equal(await desk.receive(0, write(copy, "geo")), null);
  }
  assert.deepEqual(desk.state, []);
  const receipt = await desk.receive(0, packet);
  assert.equal(await desk.receive(0, receipt), null);
  assert.ok(await phone.confirm(receipt));
});

test("caz anterior fără câmp geo, mesaj v1 și SOS nou pe același slot", async () => {
  const id = randomBytes(16);
  const packet = write(Buffer.concat([id, Buffer.of(2, 1)]), "alert");
  const old = { id: id.toString("base64"), place: 2, reason: 1, point: null, received: 4, taken: null };
  const desk = new Mesh.Desk(codes, [{ ...old, slot: 0 }]);
  const previous = new Mesh.Phone(codes[0], { ...old, sent: 0, until: Mesh.windowMs, packet, stops: [] },
    undefined, () => 10);
  const phone = new Mesh.Phone(codes[0]);
  assert.ok(await phone.sendGeo(1, sample));
  const reply = await desk.receive(0, phone.outgoing());
  assert.equal(await previous.confirm(reply), false);
  assert.ok(desk.take(old.id, 0));
  const oldReply = await desk.receive(0, previous.outgoing());
  assert.equal(await phone.confirm(oldReply), false);
  assert.ok(await previous.confirm(oldReply));
  assert.equal(previous.state.taken, 10);
  assert.equal(desk.state[0].place, 2);
  assert.match(Mesh.locationLabel(previous.state), /Doar reperul/);
  assert.equal(desk.state.length, 2);
  assert.ok(await phone.confirm(reply));
  assert.equal(phone.state.taken, null);
});
