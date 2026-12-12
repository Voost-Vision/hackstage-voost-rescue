"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readdirSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { tablet, rows } = require("./probe.cjs");
require("../../../web/mesh.js");

function sequence(events, start) {
  const session = events[0].session;
  assert.ok(session);
  for (const [i, row] of events.entries()) {
    assert.equal(row.session, session, "Sesiune schimbată la rândul " + (i + 1));
    assert.equal(row.seq, start + i, "Lacună, duplicat sau inversare la rândul " + (i + 1));
    assert.ok(!i || row.t >= events[i - 1].t, "Ceas monoton în regresie");
  }
}

function reference(packet) {
  return createHash("sha256").update(packet, "ascii").digest("hex").slice(0, 16);
}

function checkSession(events, packets) {
  sequence(events, 1);
  const fields = "v session node size mode seq wall t event side code ms ref port slot battery".split(" ").sort();
  for (const row of events) {
    assert.deepEqual(Object.keys(row).sort(), fields, "Câmp suplimentar sau lipsă în jurnal");
    assert.deepEqual([row.v, row.node, row.size, row.mode, row.battery], [1, 1, 2, "hop", 73]);
    assert.ok(Number.isSafeInteger(row.wall) && row.wall > 0);
  }
  const expected = [
    ["app", "start", "ok", -1, -1, "", -1],
    ["out", "connect", "ok", -1, -1, "", -1]
  ];
  for (const slot of [0, 1]) {
    const request = reference(packets[2 * slot]), reply = reference(packets[2 * slot + 1]);
    expected.push(
      ["in", "receive", "ok", slot, slot, request, -1],
      ["out", "send", "offer", slot, slot, request, -1],
      ["out", "write", "ok", -1, slot, request, 17],
      ["out", "reply", "ok", slot, slot, reply, -1],
      ["in", "return", "queued", slot, slot, reply, -1],
      ["in", "notify", "notify_0", -1, slot, reply, 23]);
  }
  expected.push(["out", "disconnect", "gatt_133", -1, -1, "", 80],
    ["app", "stop", "service", -1, -1, "", 80]);
  assert.deepEqual(events.map(r => [r.side, r.event, r.code, r.port, r.slot, r.ref, r.ms]), expected);
}

test("A/B · repornire, referințe anonimizate, deconectare și preluare doar pentru A", async t => {
  const device = tablet();
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  const desk = new Mesh.Desk(codes);
  for (const phone of phones) assert.ok(await phone.send(2, 1, { x: 4, y: 8, quality: 2 }));
  const privateData = [...codes, ...phones.map(p => p.state.id), Mesh.places[2], Mesh.reasons[1]];
  let prior = Buffer.alloc(0);
  for (const round of [1, 2]) {
    const packets = [];
    for (const phone of phones) {
      const request = phone.outgoing();
      const reply = await desk.receive(phone.slot, request);
      assert.ok(reply);
      packets.push(request, reply);
    }
    assert.equal(desk.state.length, 2);
    privateData.push(...packets);
    const { data, recent } = device.start("relay", ...packets);
    assert.ok(data.subarray(0, prior.length).equals(prior), "Repornirea a schimbat istoricul");
    const session = rows(data.subarray(prior.length));
    checkSession(session, packets);
    if (round === 2) assert.notEqual(session[0].session, rows(prior)[0].session);
    assert.ok(device.read("files/events.jsonl").equals(data));
    assert.match(recent, /^R1 .*app \/ stop/);
    assert.match(recent, /disconnect  gatt_133/);
    assert.ok(recent.includes("#" + reference(packets[0]).slice(0, 6)));
    for (const value of privateData) {
      assert.ok(!data.includes(value) && !recent.includes(value), "Date private în jurnal sau în dialog");
    }
    const restart = device.start("read");
    assert.ok(restart.data.equals(data), "Export diferit la citire într-o JVM nouă");
    assert.equal(restart.recent, recent);
    prior = data;
    for (const phone of phones) await phone.confirm(packets[2 * phone.slot + 1]);
    assert.ok(phones.every(phone => phone.state.received !== null));
    if (round === 1) {
      assert.ok(desk.take(phones[0].state.id, 0));
      assert.ok(phones.every(phone => phone.state.taken === null), "Preluare vizibilă în pauză");
    }
  }
  assert.deepEqual(phones.map(p => p.state.taken !== null), [true, false]);
  assert.deepEqual(desk.state.map(c => c.taken !== null), [true, false]);
  t.diagnostic("Simulare după reconectare · A primită și preluată, B doar primită · două cazuri");
});

test("Două rotații la 4 MiB · export lent simultan, secvențe și ștergere confirmată", t => {
  const device = tablet();
  const { data, recent } = device.start("rotate");
  const before = device.read("before.jsonl");
  assert.ok(device.read("slow.jsonl").equals(before), "Exportul lent diferă de fișierele inițiale");
  const initial = rows(before);
  sequence(initial, 1);
  assert.equal(initial[0].event, "start");
  const previous = device.read("files/previous.jsonl"), current = device.read("files/events.jsonl");
  assert.ok(data.equals(Buffer.concat([previous, current])), "Ordine sau conținut greșit după rotație");
  const limit = 4 * 1024 * 1024;
  // The row crossing 4 MiB stays complete. Only the next one starts a new file.
  const boundary = before.indexOf(10, limit - 1) + 1;
  assert.ok(boundary >= limit && boundary < before.length);
  assert.ok(previous.subarray(0, before.length - boundary).equals(before.subarray(boundary)),
    "S-a pierdut sau s-a repetat o parte din fișier la rotație");
  assert.equal(previous.indexOf(10, limit - 1), previous.length - 1, "Rotație în afara pragului");
  const retained = rows(data);
  const removed = before.subarray(0, boundary).toString().match(/\n/g).length;
  sequence(retained, removed + 1);
  assert.equal(initial[0].session, retained[0].session);
  const all = initial.slice(0, removed).concat(retained);
  const counts = { in: 0, out: 0 };
  for (const row of all.slice(1, -2)) {
    assert.equal(row.event, "status");
    assert.ok(row.side === "in" || row.side === "out");
    counts[row.side]++;
  }
  assert.equal(counts.in, counts.out, "Scriitorii nu au același număr de evenimente");
  assert.equal(all.at(-1).event, "stop");
  assert.equal(recent.split("\n\n").length, 40);
  assert.match(recent, /^R1 .*app \/ stop[^\n]*\n\nR1 .*error  scan_timeout/);
  t.diagnostic(all.length + " rânduri generate, " + retained.length + " păstrate după a doua rotație");
  for (const stage of ["clear", "read"]) {
    const empty = device.start(stage);
    assert.equal(empty.data.length, 0);
    assert.equal(empty.recent, "Încă nu sunt evenimente.");
    assert.deepEqual(readdirSync(join(device.dir, "files")), []);
  }
});

test("Conexiunea anterioară nu umflă durata încercării nereușite", () => {
  const events = rows(tablet().start("retry").data);
  assert.deepEqual(events.filter(e => e.event === "disconnect" || e.event === "signal")
    .map(e => [e.code, e.ms]), [["rssi_-62", -1], ["gatt_133", -1], ["gatt_0", 70]]);
});

test("Scriere refuzată · avertizare, lacună de secvență și reluare", () => {
  const { data, recent } = tablet().start("error");
  assert.deepEqual(rows(data).map(row => [row.seq, row.event, row.code]),
    [[2, "error", "scan_timeout"], [3, "stop", "service"]]);
  assert.match(recent, /scan_timeout/);
});
