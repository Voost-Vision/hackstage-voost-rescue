import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { codec, firstWrite, HOLD, policies, Push, TICK } from "./prototype.mjs";
import { Clock, through, Transport } from "./transport.mjs";
import { endpoints, makeLab, profiles, REACTION, SETUP } from "./simulate.mjs";
import { summarize } from "./report.mjs";

test("Ipotezele despre gest, repetare și termen corespund versiunii din repo", () => {
  const source = file => readFileSync(new URL("../../web/" + file, import.meta.url), "utf8");
  assert(source("app.js").includes(`setInterval(tick, ${TICK})`));
  assert(source("orbit.js").includes(`}, ${HOLD});`));
  assert.equal(Mesh.windowMs, 120000);
  assert.equal(firstWrite(SETUP, policies.today), SETUP);
  assert.equal(firstWrite(SETUP, policies.prepare), 0);
  assert.equal(firstWrite(2700, policies.prepare), 700);
  assert.equal(firstWrite(SETUP, policies.prepare, 0), SETUP);
});

test("Formatul existent și cel binar abandonează un fragment lipsă sau amestecat", () => {
  const packet = Buffer.from(Array.from({ length: 46 }, (_, i) => 255 - i)).toString("base64");
  for (const policy of [policies.today, policies.binary]) {
    const format = codec(policy);
    const parts = format.fragments(0, packet);
    assert.equal(parts.length, format.count);
    assert.deepEqual(parts.map(p => p.length), policy.binary ? [18, 18, 16] : [18, 18, 18, 18]);
    const receiver = new format.Assembler();
    for (let i = 0; i < parts.length; i++) {
      assert.equal(through(receiver, parts, i), null);
      assert.deepEqual(through(receiver, parts), { slot: 0, packet });
    }
    const mixed = parts.slice();
    mixed[1] = format.fragments(1, packet)[1];
    assert.equal(through(receiver, mixed), null);
    assert.deepEqual(through(receiver, parts), { slot: 0, packet });
  }
});

test("Preluarea se trimite o singură dată, doar după salvare, fără regresie sau acceptare încrucișată", async () => {
  const { desk, phones, ready } = endpoints(() => 123);
  await ready;
  for (const selected of [0, 1]) {
    const push = new Push();
    desk.state = [];
    const replies = [];
    for (const phone of phones) {
      phone.state = null;
      assert(await phone.send(0, 0));
      replies.push(await push.receive(desk, phone.slot, phone.outgoing()));
      assert(await push.receive(desk, phone.slot, phone.outgoing()));
    }
    assert.equal(desk.state.length, 2);
    const entry = desk.state[selected];
    const packet = await push.take(desk, entry);
    assert(packet);
    assert.equal(await push.take(desk, entry), null);
    const other = phones[1 - selected];
    assert.equal(await other.confirm(packet), false);
    assert.equal(other.state.received, null);
    assert(await other.confirm(replies[other.slot]));
    assert.equal(other.state.taken, null);
    const owner = phones[selected];
    assert(await owner.confirm(packet));
    assert.equal(owner.state.taken, owner.state.received);
    const before = owner.state;
    assert.equal(await owner.confirm(replies[selected]), false);
    assert.equal(await owner.confirm(packet), false);
    assert.equal(owner.state, before);
    owner.state = null;
    assert(await owner.send(0, 0));
    assert.equal(await owner.confirm(packet), false);
    assert.equal(owner.state.received, null);
    desk.save = () => { throw new Error("Fără spațiu"); };
    await assert.rejects(push.take(desk, desk.state[other.slot]), /Fără spațiu/);
    assert.equal(desk.state[other.slot].taken, null);
    desk.save = () => {};
  }
});

test("Două telefoane și 1–3 relee, ceasul, concurența și refacerea după pierdere", async () => {
  const run = await makeLab();
  for (const relays of [1, 2, 3]) {
    for (const selected of [0, 1]) {
      const options = { relays, selected, profile: profiles.clean, setupMs: SETUP, phase: 0 };
      const row = await run({ ...options, policy: policies.today });
      const leg = 4 * profiles.clean.partMs;
      const way = leg * (relays + 1);
      assert.deepEqual(row.first, [SETUP, SETUP]);
      assert.deepEqual(row.desk, [SETUP + way, SETUP + way + leg]);
      assert.equal(row.receipt[0], SETUP + 2 * way);
      assert.equal(row.taken, row.desk[selected] + REACTION);
      assert.equal(row.confirmed, row.delay + row.taken);
      assert.equal(row.operations, row.writes + row.notifications);
      assert.equal(row.bytes, 18 * row.operations);
      assert.equal(row.cases, 2);
      assert(row.repeated > 0);
      assert.equal(row.duplicateCases + row.wrong, 0);
      const immediate = await run({ ...options, policy: policies.push });
      assert.deepEqual(immediate.receipt, row.receipt);
      assert(immediate.delay < row.delay);
      const fast = await run({ ...options, policy: policies.combined });
      assert(fast.receipt[0] < row.receipt[0]);
      assert(fast.operations < row.operations);
      for (const profile of [profiles.request_loss, profiles.loss, profiles.slow_loss]) {
        const retry = await run({ ...options, profile, policy: policies.combined });
        assert.equal(retry.lost, profile.loss === "request" ? 2 : 3);
        assert.equal(retry.cases, 2);
        assert(retry.receipt.every(x => x !== null));
        assert(retry.confirmed > retry.taken);
        assert.equal(retry.duplicateCases + retry.wrong, 0);
      }
    }
  }
});

test("120 s fără retur se raportează separat, iar măsurarea cu aceleași intrări este repetabilă", async () => {
  const run = await makeLab();
  const options = { relays: 3, profile: profiles.blackout, selected: 1, setupMs: 0, policy: policies.sparse };
  const failed = await run(options);
  assert.deepEqual(await run(options), failed);
  assert.equal(failed.cases, 2);
  assert.deepEqual(failed.receipt, [null, null]);
  assert.equal(failed.confirmed, null);
  const success = await run({ ...options, profile: profiles.clean });
  const result = summarize([success, failed]);
  assert.equal(result.desk_n, 4);
  assert.equal(result.receipt_n, 2);
  assert.equal(result.delay_n, 1);
  assert.equal(result.delay_p50_ms, success.delay);
  assert.equal(summarize([failed]).delay_p95_ms, null);
});

test("Coada refuză cadrul 9 și contorul se oprește la termen, chiar în cursul unui cadru", async () => {
  const clock = new Clock();
  const radio = new Transport(clock, codec(policies.today), { relays: 1, partMs: 20, deadline: 50 });
  for (let i = 0; i < 9; i++) radio.send(0, Buffer.alloc(46).toString("base64"), "request", assert.fail);
  await clock.until(50);
  assert.equal(radio.stats.full, 1);
  assert.equal(radio.stats.writes, 3);
  assert.equal(radio.stats.notifications, 0);
});
