"use strict";

// Probe opționale. Cer istoricul local Git, respectiv JDK 17.
const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
require("../../web/mesh.js");

const root = join(__dirname, "../..");
const fix = { lat: 1.123456, lon: -1.234567, accuracy: 2.9, ageMs: 42 };

test("stația anterioară ignoră geo, reperul și grila merg între versiuni", async () => {
  const version = "92b6f8c706f4af0b9d9644103f8b5180aa422c63";
  const source = execFileSync("git", ["show", version + ":web/mesh.js"], { cwd: root, encoding: "utf8" });
  const context = { crypto, atob, btoa, TextEncoder };
  runInNewContext(source, context);
  const old = context.Mesh;
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const before = new old.Desk(codes);
  const after = new Mesh.Desk(codes);
  for (const slot of [0, 1]) {
    const geo = new Mesh.Phone(codes[slot]);
    assert.ok(await geo.sendGeo(1, slot ? null : fix));
    assert.equal(await before.receive(slot, geo.outgoing()), null);
    assert.ok(await geo.confirm(await after.receive(slot, geo.outgoing())));
  }
  assert.equal(before.state.length, 0);
  for (const [client, desk] of [[old, after], [Mesh, before]]) {
    for (const slot of [0, 1]) {
      const phone = new client.Phone(codes[slot]);
      const point = slot ? { x: 23, y: 7, quality: 2 } : null;
      assert.ok(await phone.send(2, 1, point));
      assert.ok(await phone.confirm(await desk.receive(slot, phone.outgoing())));
      const c = desk.state.at(-1);
      assert.equal(c.place, 2);
      assert.deepEqual(c.point && { ...c.point }, point);
      assert.ok(desk.take(phone.state.id, slot));
      assert.ok(await phone.confirm(await desk.receive(slot, phone.outgoing())));
      assert.notEqual(phone.state.taken, null);
    }
  }
});

test("trei relee Android simulate, intrare separată apoi grupată", async t => {
  const classes = mkdtempSync(join(__dirname, ".classes-"));
  t.after(() => rmSync(classes, { recursive: true, force: true }));
  const bin = name => process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin", name) : name;
  execFileSync(bin("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", classes,
    "android/src/Frame.java", "android/src/CentralChannel.java", "android/src/BleRelayProtocol.java",
    "chain/tests/protocol/ChainProbe.java"], { cwd: root });

  // Fiecare sens trece printr-un lanț nou. Verificăm exact portul, slotul și pachetul.
  function route(port, slot, packet, entry) {
    const result = execFileSync(bin("java"), ["-cp", classes, "ro.voost.mesh.ChainProbe", "3", entry], {
      input: [port, slot, packet, 0].join(" ") + "\n", encoding: "ascii"
    }).trim().split(" ");
    assert.deepEqual(result, ["W1W2W3N3N2N1", String(port === 2 ? slot : 2), String(slot), packet]);
    return result[3];
  }

  for (const selected of [0, 1]) {
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const phones = codes.map(code => new Mesh.Phone(code));
    const desk = new Mesh.Desk(codes);
    assert.ok(await phones[0].sendGeo(0, fix));
    assert.ok(await phones[1].sendGeo(0, null));
    for (const entry of ["separate", "combined"]) {
      for (const phone of phones) {
        const { slot } = phone;
        const reply = await desk.receive(slot, route(slot, slot, phone.outgoing(), entry));
        await phone.confirm(route(2, slot, reply, entry));
        assert.notEqual(phone.state.received, null);
        assert.equal(phone.state.taken !== null, entry === "combined" && slot === selected);
      }
      assert.equal(desk.state.length, 2);
      if (entry === "separate") assert.ok(desk.take(phones[selected].state.id, selected));
    }
    t.diagnostic("Preluare doar " + "AB"[selected] + " după schimbarea intrării.");
  }
});
