"use strict";

// Independent failure reproductions. Each test expects recovery and fails
// visibly while the associated product defect is present.
const assert = require("node:assert/strict");
const { truncateSync } = require("node:fs");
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
  assert.match(restart.recent, /^R1 .*disconnect  gatt_133/);
  const next = rows(device.start("relay", ...packets).data);
  assert.equal(next[count - 1].event, "start", "Prima linie nouă s-a lipit de finalul întrerupt");
  assert.equal(next.length, 2 * count - 1);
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
