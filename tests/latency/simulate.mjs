import assert from "node:assert/strict";
import "../../web/mesh.js";
import { codec, firstWrite, Push, retryPolicy, TICK } from "./prototype.mjs";
import { Clock, Transport } from "./transport.mjs";

export const profiles = {
  clean: { partMs: 20 },
  request_loss: { partMs: 20, loss: "request" },
  loss: { partMs: 20, loss: "first" },
  slow: { partMs: 110 },
  slow_loss: { partMs: 110, loss: "first" },
  blackout: { partMs: 20, loss: "blackout" },
};

export const REACTION = 3200;
export const SETUP = 1200;
export const PHASES = 12;

// One fixture per sequential sweep. Only the ephemeral codes and their already
// derived keys survive a round. A new send makes a fresh ID and ciphertext.
export function endpoints(now, codes = [Mesh.newCode(0), Mesh.newCode(1)]) {
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const ready = Promise.all([...phones.map(p => p.key), ...desk.keys]);
  return { phones, desk, ready };
}

export async function makeLab() {
  let clock;
  const { phones, desk, ready } = endpoints(() => clock.now);
  await ready;
  return async function run({ relays, setupMs, profile, policy, selected, phase = 0 }) {
    clock = new Clock();
    const radio = new Transport(clock, codec(policy), { relays, ...profile, deadline: Mesh.windowMs });
    const push = policy.push ? new Push() : null;
    const start = firstWrite(setupMs, policy);
    const first = [null, null];
    const stats = { requests: 0, repeated: 0, replies: 0, pushes: 0, unchanged: 0 };
    const maySend = phones.map(() => retryPolicy(policy));
    desk.state = [];
    for (const phone of phones) {
      phone.state = null;
      assert(await phone.send(0, 0));
    }

    async function confirm({ slot, packet }) {
      const phone = phones[slot];
      const before = phone.state;
      let authenticated = false;
      const changed = await phone.confirm(packet, () => { authenticated = true; });
      if (before.until !== null && clock.now < before.until) assert(authenticated);
      const entry = desk.state.find(c => c.slot === slot && c.id === phone.state.id);
      assert(entry && entry.received <= clock.now);
      assert.notEqual(phone.state.received, null);
      if (before.received !== null) assert.equal(phone.state.received, before.received);
      if (before.taken !== null) assert.equal(phone.state.taken, before.taken);
      if (phone.state.taken !== null) {
        assert.equal(slot, selected);
        assert(entry.taken !== null && entry.taken <= phone.state.taken);
      }
      if (!changed) stats.unchanged++;
    }

    async function take(entry) {
      if (!push) {
        assert(desk.take(entry.id, entry.slot));
        return;
      }
      const reply = await push.take(desk, entry);
      assert(reply);
      radio.deskTask(() => {
        stats.pushes++;
        radio.send(entry.slot, reply, "taken", confirm);
      });
    }

    async function receive({ slot, packet }) {
      const count = desk.state.length;
      const reply = await (push ? push.receive(desk, slot, packet) : desk.receive(slot, packet));
      assert(reply);
      stats.replies++;
      const entry = desk.state.find(c => c.slot === slot && c.id === phones[slot].state.id);
      assert(entry);
      if (desk.state.length === count) stats.repeated++;
      else if (slot === selected) clock.at(clock.now + REACTION, () => take(entry));
      radio.send(slot, reply, entry.taken === null ? "receipt" : "taken", confirm);
    }

    function attempt(phone) {
      const slot = phone.slot;
      const packet = phone.outgoing();
      if (!packet || clock.now < start) return;
      first[slot] ??= clock.now;
      stats.requests++;
      radio.send(slot, packet, "request", frame => radio.deskTask(() => receive(frame)));
    }

    // setInterval is tied to page load, not to the SOS. Vary the two
    // phases on a fixed grid, and take each case once for each phase pair.
    for (const phone of phones) {
      const offset = phone.slot === 0 ? phase : (5 * phase + 1) % PHASES;
      const tick = () => {
        if (phone.state.until === null) return;
        if (clock.now >= start && maySend[phone.slot](phone)) attempt(phone);
        clock.at(clock.now + TICK, tick);
      };
      clock.at(start, () => attempt(phone)); // immediate or meshLink(ready)
      clock.at((offset + 0.5) * TICK / PHASES, tick);
    }
    await clock.until(Mesh.windowMs);
    for (const phone of phones) assert.equal(phone.outgoing(), null);

    const entries = phones.map(p => desk.state.find(c => c.slot === p.slot && c.id === p.state.id));
    const taken = entries[selected]?.taken ?? null;
    const confirmed = phones[selected].state.taken;
    const duplicateCases = desk.state.length - entries.filter(Boolean).length;
    const wrong = Number(phones[1 - selected].state.taken !== null) +
      Number(entries[1 - selected]?.taken != null);
    assert.equal(duplicateCases, 0);
    assert.equal(wrong, 0);
    if (taken !== null) assert.equal(taken - entries[selected].received, REACTION);
    const { writes, notifications } = radio.stats;
    return {
      selected, phase, first,
      desk: entries.map(entry => entry?.received ?? null),
      receipt: phones.map(phone => phone.state.received),
      taken, confirmed, delay: confirmed === null ? null : confirmed - taken,
      wrong, duplicateCases, cases: desk.state.length,
      ...stats, ...radio.stats, operations: writes + notifications,
      setups: setupMs > 0 ? 2 : 0,
    };
  };
}
