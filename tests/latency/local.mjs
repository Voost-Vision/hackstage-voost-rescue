// Local wall time only. No sleeps, radio setup, operator delay or timer phase.
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { endpoints } from "./simulate.mjs";
import { codec, Push } from "./prototype.mjs";
import { through } from "./transport.mjs";
import { distribution, printCsv } from "./report.mjs";

const samples = 32;

async function measure(relays, cold, policy, selected) {
  const format = codec(policy);
  const push = policy.push ? new Push() : null;
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  let origin = 0;
  const now = () => performance.now() - origin;
  const first = [];
  function cross(slot, packet) {
    for (let hop = 0; hop <= relays; hop++) {
      const parts = format.fragments(slot, packet);
      first[slot] ??= now();
      const frame = through(new format.Assembler(), parts);
      assert.equal(frame.slot, slot);
      packet = frame.packet;
    }
    return packet;
  }

  if (cold) origin = performance.now();
  const { phones, desk, ready } = endpoints(now, codes);
  if (!cold) {
    await ready;
    origin = performance.now();
  }
  await Promise.all(phones.map(phone => phone.send(0, 0)));
  const requests = phones.map((p, slot) => cross(slot, p.outgoing()));
  for (const [slot, packet] of requests.entries()) {
    const reply = await (push ? push.receive(desk, slot, packet) : desk.receive(slot, packet));
    assert(await phones[slot].confirm(cross(slot, reply)));
  }
  const entry = desk.state.find(c => c.slot === selected);
  const phone = phones[selected];
  let reply;
  if (push) reply = await push.take(desk, entry);
  else {
    assert(desk.take(entry.id, entry.slot));
    reply = await desk.receive(selected, cross(selected, phone.outgoing()));
  }
  assert(await phone.confirm(cross(selected, reply)));
  const taken = desk.state.find(c => c.slot === selected).taken;
  assert.equal(desk.state.length, 2);
  assert.notEqual(taken, null);
  assert.notEqual(phone.state.taken, null);
  assert.equal(phones[1 - selected].state.taken, null);
  return {
    first, desk: desk.state.map(c => c.received), receipt: phones.map(p => p.state.received),
    confirmed: phone.state.taken, delay: phone.state.taken - taken,
  };
}

const rows = [];
const modes = { request_now: {}, push_now: { push: true }, binary_push_now: { push: true, binary: true } };
for (const relays of [1, 2, 3]) {
  for (const keys of ["ready", "derive"]) {
    const groups = Object.entries(modes).map(([name, policy]) => ({ name, policy, rounds: [] }));
    // Rotate execution order so all variants share warm-up and machine load.
    for (let i = 0; i < samples + 2; i++) {
      for (let j = 0; j < groups.length; j++) {
        const { policy, rounds } = groups[(i + j) % groups.length];
        const row = await measure(relays, keys === "derive", policy, i % 2);
        if (i >= 2) rounds.push(row);
      }
    }
    for (const { name, rounds } of groups) {
      const row = { node: process.version, os: process.platform, arch: process.arch, relays, keys, mode: name, samples };
      for (const key of Object.keys(rounds[0])) {
        Object.assign(row, distribution(key, rounds.flatMap(round => round[key]), 4));
      }
      rows.push(row);
    }
  }
}
printCsv(rows);
