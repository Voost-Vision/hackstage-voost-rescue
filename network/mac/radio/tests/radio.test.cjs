"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { after, before, test } = require("node:test");
require("../../../../web/mesh.js");

let dir, wire;
before(() => {
  dir = mkdtempSync(join(tmpdir(), "voost-radio-"));
  wire = join(dir, "wire");
  execFileSync(process.env.CC || "cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic",
    join(__dirname, "wire.c"), "-o", wire], { stdio: "inherit" });
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

test("Filtru de rută, întreruperi, validare și coadă de opt pachete", () => {
  execFileSync(wire, { stdio: "inherit" });
});

function notify(slot, packet) {
  return [0, 1, 2, 3].map(i => Buffer.concat([
    Buffer.from([slot, i]), Buffer.from(packet.slice(16 * i, 16 * (i + 1)), "ascii")
  ]));
}

async function exchange(desk, phones, order) {
  const values = order.flatMap(slot => notify(slot, phones[slot].outgoing()));
  const requests = execFileSync(wire, ["notify"], { input: Buffer.concat(values) });
  assert.equal(requests.length, order.length * 65);
  const responses = [];
  for (const [i, expected] of order.entries()) {
    const start = i * 65;
    const slot = requests[start];
    assert.equal(slot, expected);
    const packet = await desk.receive(slot, requests.toString("ascii", start + 1, start + 65));
    assert.ok(packet);
    responses.push(Buffer.from([slot]), Buffer.from(packet, "ascii"));
  }
  const writes = execFileSync(wire, ["write"], { input: Buffer.concat(responses) });
  assert.equal(writes.length, order.length * 72);
  return order.map((slot, i) => {
    let packet = "";
    for (let part = 0; part < 4; part++) {
      const start = i * 72 + part * 18;
      assert.equal(writes[start], slot);
      assert.equal(writes[start + 1], part);
      packet += writes.toString("ascii", start + 2, start + 18);
    }
    return { slot, packet };
  });
}

for (const selected of [0, 1]) {
  test("Simulare Mesh și DeskWire · preluare doar " + "AB"[selected], async t => {
    let time = 0;
    const now = () => time;
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const desk = new Mesh.Desk(codes, [], undefined, now);
    const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
    for (const phone of phones) assert.ok(await phone.send(0, 1));
    const other = 1 - selected;
    time = 100;
    const first = await exchange(desk, phones, [0, 1]);
    time = 200;
    for (const { slot, packet } of first) assert.ok(await phones[slot].confirm(packet));

    // A cut between parts does not carry a prefix into the next connection.
    const fragments = notify(selected, phones[selected].outgoing());
    for (const half of [fragments.slice(0, 2), fragments.slice(2)]) {
      assert.equal(execFileSync(wire, ["notify"], { input: Buffer.concat(half) }).length, 0);
    }
    time = 700;
    assert.ok(desk.take(phones[selected].state.id, selected));
    for (const { state } of phones) assert.deepEqual([state.received, state.taken], [200, null]);

    time = 1600;
    const replies = await exchange(desk, phones, [other, selected, selected]);
    time = 1700;
    assert.equal(await phones[other].confirm(replies[1].packet), false);
    for (const { slot, packet } of replies) await phones[slot].confirm(packet);
    assert.equal(await phones[selected].confirm(first[selected].packet), false);
    assert.deepEqual(phones.map(p => p.state.received), [200, 200]);
    assert.deepEqual(phones.map(p => p.state.taken), selected ? [null, 1700] : [1700, null]);
    assert.equal(desk.state.length, 2);
    assert.deepEqual(desk.state.filter(c => c.taken !== null).map(c => c.slot), [selected]);
    t.diagnostic(phones.map(({ state }, i) => "AB"[i] + (state.taken ? " preluată" : " primită")).join(", "));
  });
}
