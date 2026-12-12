"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");
require("../../../web/mesh.js");

const slots = [0, 1];
function simulation(t, api) {
  const dir = process.env.HEALTH_BUILD;
  const processRadio = spawn("java", ["-ea", "-Xmx128m", "-Dtablet.sdk=" + api,
    "-Djava.library.path=" + dir, "-cp", dir + "/radio", "android.bluetooth.Field", dir + "/apps"],
    { stdio: ["pipe", "pipe", "inherit"], timeout: 20000 });
  const result = once(processRadio, "close");
  const lines = createInterface({ input: processRadio.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    processRadio.stdin.end();
    assert.deepEqual(await result, [0, null]);
  });
  const log = [];
  let time = 0;
  async function step(...commands) {
    const start = log.length;
    processRadio.stdin.write(commands.join(",") + "\n");
    for (;;) {
      const { value, done } = await lines.next();
      assert.ok(!done, "Simulator închis înainte de terminarea probei");
      const [tag, ...parts] = value.split(" ");
      if (tag === "end") {
        time = Number(parts[0]);
        return log.slice(start);
      }
      log.push({ time: Number(tag), text: parts.join(" ") });
    }
  }
  return { step, now: () => time, log };
}

function matches(events, key) {
  return events.filter(e => e.text.startsWith(key));
}
function exactly(events, key, count = 1) {
  const found = matches(events, key);
  assert.equal(found.length, count, key);
  return found[0];
}

// Use the same two authenticated cases on both sides of each injected fault.
async function exercise(t, api, chosen, fault) {
  const sim = simulation(t, api);
  const { step, now, log } = sim;
  const initial = await step("advance 3000");
  exactly(initial, "D registered R f002");
  exactly(initial, "M registered R f00472");
  const codes = slots.map(i => Mesh.newCode(i));
  const phones = codes.map(c => new Mesh.Phone(c, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  for (const phone of phones) assert.ok(await phone.send(1, 2));
  const requests = phones.map(phone => phone.outgoing());
  async function exchange() {
    const up = await step(...slots.map(i => "send " + "AB"[i] + " " + requests[i]), "advance 100");
    const replies = [];
    for (const i of slots) {
      exactly(up, "D packet 2 " + i + " " + requests[i]);
      replies[i] = await desk.receive(i, requests[i]);
      assert.ok(replies[i]);
    }
    const down = await step(...slots.map(i => "reply D " + i + " " + replies[i]), "advance 100");
    for (const i of slots) {
      const target = "AB"[i];
      exactly(down, [target, "packet", i, i, replies[i]].join(" "));
      assert.equal(await phones[1 - i].confirm(replies[i]), false);
      let valid = false;
      await phones[i].confirm(replies[i], () => { valid = true; });
      assert.ok(valid && phones[i].state.received !== null);
      await step("confirmed " + target + " " + i + " " + replies[i]);
    }
    assert.equal(desk.state.length, 2);
  }
  await exchange();
  const cases = () => desk.state.map(c => [c.id, c.received]);
  const before = cases();
  const receipts = phones.map(p => p.state.received);
  const start = now();
  log.length = 0;
  assert.ok(desk.take(phones[chosen].state.id, chosen));
  await fault(sim, requests[0]);
  assert.ok(phones.every(p => p.state.taken === null));
  for (const i of slots) {
    if (!phones[i].outgoing()) phones[i].resume();
    assert.equal(phones[i].outgoing(), requests[i]);
  }
  await exchange();
  assert.deepEqual(cases(), before);
  assert.deepEqual(phones.map(p => p.state.received), receipts);
  assert.deepEqual(desk.state.filter(c => c.taken !== null).map(c => c.slot), [chosen]);
  assert.deepEqual(phones.map(p => p.state.taken !== null), slots.map(i => i === chosen));
  assert.equal(phones[1 - chosen].outgoing(), requests[1 - chosen]);
  exactly(log, "R start ", 0);
  t.diagnostic("ms simulate · primire A/B de la SOS " + receipts.map(v => v - 3000).join("/")
    + " · preluare pe telefon după acțiunea operatorului " + (now() - start));
}

const faults = {
  async "anunț dispărut cu cereri succesive la 1,5 s"({ step, log }, packet) {
    await step("radio hidden", "cut DR", "advance 1000", "radio on", "advance 5500");
    exactly(log, "R status desk_wait");
    for (let n = 0; n < 5; n++) await step("send A " + packet, "advance 1500");
    await step("restore DR", "advance 100");
    for (let n = 0; n < 40 && !matches(log, "D registered R").length; n++)
      await step("send A " + packet, "advance 1500");
    assert.ok(matches(log, "R drop no_peer_or_full").length >= 5);
    exactly(log, "R ad ");
    exactly(log, "D registered R f002");
    for (const key of ["M lost R", "M registered R", "R open"]) exactly(log, key, 0);
  },

  async "lista GATT omite stația în timp ce aceasta primește notificări"({ step, log }, packet) {
    await step("profile empty");
    for (let n = 0; n < 8; n++) await step("send A " + packet, "advance 1500");
    exactly(log, "D packet 2 0 " + packet, 8);
    await step("profile normal");
    for (const key of ["R status desk_wait", "D lost R", "R open"]) exactly(log, key, 0);
  },

  async "a treia omisiune în timpul primului fragment, confirmat după 4,5 s"({ step, log }, packet) {
    await step("profile empty", "advance 4000", "fault notify", "send A " + packet, "advance 4700", "profile normal");
    exactly(log, "R slow-notify");
    exactly(log, "D packet 2 0 " + packet);
    exactly(log, "R status desk_wait", 0);
  },

  async "conectări fără abonare la fiecare 2 s"({ step, log }) {
    await step("radio hidden", "cut MR", "cut DR", "advance 6500", "radio on", "restore DR", "restore MR");
    for (let n = 0; n < 25 && !matches(log, "R open").length; n++)
      await step("profile extras", "advance 2000");
    assert.ok(matches(log, "R connect ok").length >= 3);
    exactly(log, "R open");
    await step("profile normal", "advance 10000");
    for (const key of ["R ad ", "M registered R f00472", "D registered R f002"]) exactly(log, key);
  },

  async "abonare abandonată, server dispărut, lista Android înghețată"({ step, log }) {
    await step("cut MR", "cut DR", "fault register", "restore DR", "advance 2500");
    exactly(log, "D subscribed-without-role");
    exactly(log, "R status desk_ready", 0);
    await step("profile frozen", "radio silent-service", "advance 1000", "radio on", "advance 35000");
    await step("profile normal", "restore MR", "advance 6000");
    for (const key of ["R open", "R ad ", "M registered R f00472", "D registered R f002"]) exactly(log, key);
  },

  async "stație singură 25 min, lista Android indisponibilă"({ step, log }) {
    await step("cut MR", "profile error", "advance 1500000", "profile normal", "restore MR", "advance 15000");
    for (const key of ["R open", "D lost R", "D registered R", "R status desk_wait"]) exactly(log, key, 0);
    exactly(log, "M registered R f00472");
  }
};

for (const [name, marker] of [
  ["connect", "R no-connect-callback"], ["duplicate", "R duplicate-service"],
  ["service", "R missing-service"], ["late", "R late-service"]
]) {
  faults["revenire după oprirea externă a adaptorului · " + marker] = async ({ step, log }) => {
    await step("radio off", "advance 3500", "fault " + name, "radio on", "advance 25000");
    for (const key of [marker, "R ad ", "M registered R f00472", "D registered R f002"]) exactly(log, key);
    exactly(log, "R open", name === "late" || name === "service" ? 2 : 1);
  };
}

for (const [title, fault] of Object.entries(faults)) for (const api of [25, 33]) for (const chosen of slots)
  test("API " + api + " · " + title + " · preluare doar " + "AB"[chosen],
    t => exercise(t, api, chosen, fault));
