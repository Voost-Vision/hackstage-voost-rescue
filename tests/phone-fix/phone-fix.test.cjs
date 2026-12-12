"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync, existsSync } = require("node:fs");
const { homedir, tmpdir } = require("node:os");
const { join } = require("node:path");
const android = require("./android.cjs");
require("../../web/mesh.js");

test("Participant Android cu servicii și WebView simulate", async t => {
  const dir = mkdtempSync(join(tmpdir(), "voost-fix-"));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const home = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
  const tool = name => existsSync(join(home, "bin", name)) ? join(home, "bin", name) : name;
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", dir, ...android(dir),
    ...["Frame", "Radio", "MainActivity", "PhoneFix"].map(file => join(__dirname, "../../android/src", file+".java")),
    join(__dirname, "PhoneFixTest.java")]);
  const fixes = JSON.parse(execFileSync(tool("java"), ["-ea", "-cp", dir, "ro.voost.mesh.PhoneFixTest"],
    {encoding:"utf8"}));
  assert.deepEqual(fixes, [{lat:10, lon:-20, accuracy:25, ageMs:30000}, null]);
  for (const chosen of [0, 1]) {
    await t.test("A cu poziție combinată, B fără punct, preluare doar " + "AB"[chosen],
      () => checkExchange(chosen, fixes));
  }
});

for (const chosen of [0, 1]) {
  test("SOS fără punct, preluare doar " + "AB"[chosen] + " în pauza legăturii simulate", async () => {
    await checkExchange(chosen);
  });
}

async function checkExchange(chosen, fixes) {
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  const desk = new Mesh.Desk(codes);
  const exchange = async () => {
    for (const phone of phones) {
      const reply = await desk.receive(phone.slot, phone.outgoing());
      assert.ok(reply);
      assert.equal(await phones[1-phone.slot].confirm(reply), false);
      await phone.confirm(reply);
    }
  };
  for (const phone of phones) {
    const sent = fixes ? await phone.sendGeo(0, fixes[phone.slot]) : await phone.send(0, 0, null);
    assert.equal(sent, true);
  }
  await exchange();
  if (fixes) {
    assert.deepEqual(desk.state.find(entry => entry.slot === 0).geo, {...fixes[0], accuracy:25.1});
    assert.equal(desk.state.find(entry => entry.slot === 1).geo, null);
  }
  assert.equal(desk.take(phones[chosen].state.id, chosen), true);
  for (const phone of phones) {
    assert.notEqual(phone.state.received, null);
    assert.equal(phone.state.taken, null);
  }
  await exchange();
  assert.equal(desk.state.length, 2);
  assert.equal(desk.state.filter(entry => entry.taken !== null).length, 1);
  for (const phone of phones) {
    assert.notEqual(phone.state.received, null);
    assert.equal(phone.state.taken !== null, phone.slot === chosen);
  }
}
