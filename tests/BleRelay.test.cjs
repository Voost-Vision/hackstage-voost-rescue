"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { existsSync, mkdirSync, mkdtempSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
require("../web/mesh.js");

const root = join(__dirname, "..");
const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
function tool(name, args) {
  const binary = join(jdk, "bin", name);
  return execFileSync(existsSync(binary) ? binary : name, args, { cwd: root, encoding: "utf8" });
}

test("BLE simulat · numai A vede preluarea după reconectare", async t => {
  mkdirSync(join(root, "build"), { recursive: true });
  const classes = mkdtempSync(join(root, "build/ble-relay-"));
  t.after(() => rmSync(classes, { recursive: true, force: true }));
  tool("javac", ["--release", "8", "-encoding", "UTF-8", "-d", classes,
    "android/src/Frame.java", "android/src/BleRelayProtocol.java", "tests/BleRelayTest.java"]);
  const run = (...batch) => tool("java", ["-ea", "-cp", classes, "ro.voost.mesh.BleRelayTest", ...batch]);
  t.diagnostic(run().trim());

  // The Java process simulates a fresh set of connections for each direction.
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  const desk = new Mesh.Desk(codes);
  await Promise.all(phones.map(phone => phone.send(0, 1)));
  async function exchange() {
    const alerts = run(...phones.map((phone, port) => `${port}${port}${phone.outgoing()}`)).trim().split("\n");
    const replies = [];
    for (const [slot, alert] of alerts.entries()) {
      assert.equal(alert.slice(0, 2), `2${slot}`);
      const reply = await desk.receive(slot, alert.slice(2));
      assert.ok(reply);
      replies.push(`2${slot}${reply}`);
    }
    // Reverse the return order to check selection by port, independent of order.
    const responses = run(...replies.reverse()).trim().split("\n");
    assert.deepEqual(responses.map(s => s.slice(0, 2)), ["11", "00"]);
    for (const response of responses) await phones[Number(response[0])].confirm(response.slice(2));
  }

  await exchange();
  assert.equal(desk.state.length, 2);
  assert.ok(phones.every(p => p.state.received !== null && p.state.taken === null));
  assert.equal(desk.take(phones[0].state.id, 0), true);
  assert.ok(phones.every(p => p.state.taken === null));
  await exchange();
  assert.equal(desk.state.length, 2);
  assert.notEqual(phones[0].state.taken, null);
  assert.equal(phones[1].state.taken, null);
  assert.equal(phones[0].outgoing(), null);
  assert.ok(phones[1].outgoing());
});
