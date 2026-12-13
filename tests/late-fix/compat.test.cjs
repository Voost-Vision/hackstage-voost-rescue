"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
require("../../web/mesh.js");
require("../../network/fast/fast.js");

const cwd = join(__dirname, "../..");
const fix = { lat: 1.876543, lon: -1.765432, accuracy: 10, ageMs: 300 };
const optIn = { allowLateGeo: true };

test("stația geografică anterioară primește și preia SOS, ignoră completarea", async () => {
  const old = { crypto, atob, btoa, TextEncoder };
  const version = "4365acd77a8d6ec621c77e800cdabcc7cea4a2e1";
  for (const file of ["web/mesh.js", "network/fast/fast.js"]) {
    const source = execFileSync("git", ["show", version + ":" + file], { cwd, encoding: "utf8" });
    runInNewContext(source, old);
  }
  let ms = 100;
  const now = () => ms;
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const desk = new old.Mesh.Desk(codes, [], undefined, now);
  const fast = new old.FastBLE(desk, () => assert.fail("trimitere nesolicitată"));
  for (const slot of [0, 1]) {
    const target = slot ? fast : desk;
    const phone = new Mesh.Phone(codes[slot], null, undefined, now);
    await phone.sendGeo(slot, null, optIn);
    const sos = phone.outgoing();
    ms += 900;
    assert.ok(await phone.addLateGeo(fix));
    assert.equal(phone.outgoing(), sos);
    const lost = await target.receive(slot, phone.outgoing());
    assert.equal(phone.outgoing(), sos);
    assert.ok(await phone.confirm(await target.receive(slot, phone.outgoing())));
    const late = phone.outgoing();
    assert.notEqual(late, sos);
    assert.equal(await target.receive(slot, late), null);
    assert.equal(desk.state[slot].geo, null);
    assert.equal(desk.state[slot].lateGeo, undefined);
    ms += 1600;
    assert.equal(phone.outgoing(), sos);
    assert.equal(phone.outgoing(), late);
    if (slot) {
      ms = phone.state.sent + Mesh.lateGeoWindowMs;
      assert.equal(phone.outgoing(), sos);
      phone.stop();
      phone.resume();
      assert.equal(phone.outgoing(), sos);
    }
    assert.ok(desk.take(phone.state.id, slot));
    assert.ok(await phone.confirm(await target.receive(slot, phone.outgoing())));
    assert.equal(phone.state.taken, ms);
    assert.equal(await phone.confirm(lost), false);
    assert.equal(phone.state.lateGeoConfirmed, undefined);
    assert.equal(phone.outgoing(), slot ? null : late);
    ms = phone.state.sent + Mesh.windowMs;
    assert.equal(phone.outgoing(), null);
  }
  assert.equal(desk.state.length, 2);
});

test("trei relee Android nemodificate · porturi separate și grupate, pierdere la întoarcere", async t => {
  const classes = mkdtempSync(join(__dirname, ".classes-"));
  t.after(() => rmSync(classes, { recursive: true, force: true }));
  const tool = bin => process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin", bin) : bin;
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", classes,
    "android/src/Frame.java", "android/src/CentralChannel.java", "android/src/BleRelayProtocol.java",
    "chain/tests/protocol/ChainProbe.java"], { cwd });
  let ms = 100;
  const now = () => ms;
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const fast = new FastBLE(desk, () => assert.fail("trimitere nesolicitată"));
  for (const [slot, mode] of ["separate", "combined"].entries()) {
    function route(port, packet, loss = 0) {
      assert.equal(packet.length, 64);
      const input = [port, slot, packet, loss].join(" ") + "\n";
      const line = execFileSync(tool("java"), ["-cp", classes, "ro.voost.mesh.ChainProbe", "3", mode],
        { input, encoding: "ascii" }).trim();
      if (loss) return assert.equal(line, "W1W2W3N3M2");
      const destination = port === 2 ? slot : 2;
      assert.equal(line, ["W1W2W3N3N2N1", destination, slot, packet].join(" "));
      return line.split(" ")[3];
    }
    const phone = new Mesh.Phone(codes[slot], null, undefined, now);
    await phone.sendGeo(0, null, optIn);
    const sos = phone.outgoing();
    const receipt = await fast.receive(slot, route(slot, sos));
    assert.ok(await phone.confirm(route(2, receipt)));
    ms += 500;
    assert.ok(await phone.addLateGeo(fix));
    const late = phone.outgoing();
    const first = await fast.receive(slot, route(slot, late));
    route(2, first, 2);
    assert.equal(phone.state.lateGeoConfirmed, undefined);
    assert.equal(phone.outgoing(), sos);
    ms += 3000;
    assert.equal(phone.outgoing(), late);
    const retry = await fast.receive(slot, route(slot, late));
    assert.ok(await phone.confirm(route(2, retry)));
    assert.equal(phone.state.lateGeoConfirmed, ms);
    assert.equal(desk.state[slot].lateGeo.lat, fix.lat);
    assert.equal(desk.state[slot].geo, null);
  }
  assert.equal(desk.state.length, 2);
});
