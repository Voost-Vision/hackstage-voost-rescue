"use strict";

// Independent failure reproductions. Each test expects recovery and fails
// visibly while the associated product defect is present.
const assert = require("node:assert/strict");
const { appendFileSync, truncateSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { tablet, rows } = require("./probe.cjs");

test("Șterge după stop cu toate locurile din coadă ocupate", () => {
  const { data } = tablet().start("full");
  assert.equal(data.length, 0, "Jurnal rămas după ștergerea confirmată");
});

test("După o ultimă scriere întreruptă, prima linie nouă rămâne lizibilă", () => {
  const device = tablet();
  const packets = [1, 2, 3, 4].map(byte => Buffer.alloc(46, byte).toString("base64"));
  const first = device.start("relay", ...packets);
  const count = rows(first.data).length;
  truncateSync(join(device.dir, "files/events.jsonl"), first.data.length - 4);
  const restart = device.start("read");
  assert.equal(rows(restart.data).length, count - 1, "Exportul USB trebuie să conțină doar linii întregi");
  assert.match(restart.recent, /^R1 .*disconnect  gatt_133/);
  const next = rows(device.start("relay", ...packets).data);
  assert.equal(next[count - 1].event, "start", "Prima linie nouă s-a lipit de finalul întrerupt");
  assert.equal(next.length, 2 * count - 1);
});

test("Exportul omite ultimul fragment, inclusiv după întreruperea primei scrieri", () => {
  const device = tablet();
  device.start("read");
  const path = join(device.dir, "files/events.jsonl");
  appendFileSync(path, '{"v":1');
  const first = device.start("read");
  assert.equal(first.data.length, 0);
  assert.equal(first.recent, "Încă nu sunt evenimente.");
  assert.equal(device.read("files/events.jsonl").toString(), '{"v":1', "Citirea nu modifică fișierele");
  const packets = [1, 2, 3, 4].map(byte => Buffer.alloc(46, byte).toString("base64"));
  const good = device.start("relay", ...packets);
  assert.equal(rows(good.data)[0].event, "start");
  appendFileSync(path, Buffer.alloc(8204, 97));
  assert.deepEqual(device.start("read").data, good.data);
  const restored = device.start("relay", ...packets);
  assert.equal(rows(restored.data).length, 2 * rows(good.data).length);
});

test("După rotație, ultimele 40 de evenimente sunt vizibile pe tabletă", () => {
  const device = tablet();
  device.start("rotate");
  // Restore the state immediately after the first complete row in the new file.
  const name = "files/events.jsonl";
  truncateSync(join(device.dir, name), device.read(name).indexOf(10) + 1);
  const restart = device.start("read");
  assert.ok(rows(restart.data).length >= 40);
  assert.equal(restart.recent.split("\n\n").length, 40,
    "Sunt afișate numai evenimentele din fișierul curent");
});
