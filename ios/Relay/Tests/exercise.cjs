"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const test = require("node:test");
require("../../../web/mesh.js");

// Each call starts a fresh Swift relay with three simulated, registered centrals.
function relay(source, slot, packet) {
  const line = execFileSync(process.argv[2], [String(source), String(slot), packet], { encoding: "utf8" });
  const [target, outputSlot, output] = line.trim().split(" ");
  assert.equal(Number(target), source === 2 ? slot : 2);
  assert.equal(Number(outputSlot), slot);
  assert.equal(output, packet);
  return output;
}

test("Two alerts via the Swift relay, only A taken during a simulated interruption", async () => {
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const now = () => 1234;
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  async function exchange(slot) {
    const packet = relay(slot, slot, phones[slot].outgoing());
    const reply = await desk.receive(slot, packet);
    await phones[slot].confirm(relay(2, slot, reply));
  }
  for (const phone of phones) await phone.send(0, 1);
  for (const slot of [0, 1]) await exchange(slot);
  const [a, b] = phones;
  assert.equal(a.state.received, 1234);
  assert.equal(b.state.received, 1234);
  assert.equal(desk.take(a.state.id, 0), true);
  assert.equal(a.state.taken, null);
  assert.equal(b.state.taken, null);
  for (const slot of [1, 0]) await exchange(slot);
  assert.equal(a.state.taken, 1234);
  assert.equal(b.state.taken, null);
  assert.equal(desk.state.length, 2);
});
