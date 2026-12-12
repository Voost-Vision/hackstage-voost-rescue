"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync, existsSync } = require("node:fs");
const { homedir, tmpdir } = require("node:os");
const { join } = require("node:path");
const android = require("./android.cjs");
require("../../web/mesh.js");

test("Participant Android cu servicii și WebView simulate", t => {
  const dir = mkdtempSync(join(tmpdir(), "voost-fix-"));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const home = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
  const tool = name => existsSync(join(home, "bin", name)) ? join(home, "bin", name) : name;
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", dir, ...android(dir),
    ...["Frame", "Radio", "MainActivity", "PhoneFix"].map(file => join(__dirname, "../../android/src", file+".java")),
    join(__dirname, "PhoneFixTest.java")]);
  t.diagnostic(execFileSync(tool("java"), ["-ea", "-cp", dir, "ro.voost.mesh.PhoneFixTest"],
    {encoding:"utf8"}).trim());
});

for (const chosen of [0, 1]) {
  test("SOS fără punct, preluare doar " + "AB"[chosen] + " în pauza legăturii simulate", async () => {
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
    for (const phone of phones) assert.equal(await phone.send(0, 0, null), true);
    await exchange();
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
  });
}
