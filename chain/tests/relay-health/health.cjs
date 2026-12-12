"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");
require("../../../web/mesh.js");

const slots = [0, 1];
function simulation(t, api, dedicated) {
  const dir = process.env.HEALTH_BUILD;
  const processRadio = spawn("java", ["-ea", "-Xmx128m", "-Dtablet.sdk=" + api, "-Dtablet.dedicatedT1=" + dedicated,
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
async function exercise(t, api, chosen, fault, dedicated = false) {
  const sim = simulation(t, api, dedicated);
  const { step, now, log } = sim;
  const initial = await step("advance 3000");
  exactly(initial, "D registered R f002");
  exactly(initial, "M registered R f00472");
  const codes = slots.map(i => Mesh.newCode(i));
  const phones = codes.map(c => new Mesh.Phone(c, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  for (const phone of phones) assert.ok(await phone.send(1, 2));
  const requests = phones.map(phone => phone.outgoing());
  async function exchange(checkWhileReplying = false) {
    const up = await step(...slots.map(i => "send " + "AB"[i] + " " + requests[i]), "advance 100");
    const replies = [];
    for (const i of slots) {
      exactly(up, "D packet 2 " + i + " " + requests[i]);
      replies[i] = await desk.receive(i, requests[i]);
      assert.ok(replies[i]);
    }
    const commands = slots.map(i => "reply D " + i + " " + replies[i]);
    if (checkWhileReplying) {
      commands.unshift("check D");
      commands.push("advance 3", "check D");
    }
    const down = await step(...commands, "advance 100");
    if (checkWhileReplying) {
      exactly(down, "D check-ok");
      exactly(down, "D check-skipped");
    }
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
  const checkWhileReplying = await fault(sim, requests[0]);
  assert.ok(phones.every(p => p.state.taken === null));
  for (const i of slots) {
    if (!phones[i].outgoing()) phones[i].resume();
    assert.equal(phones[i].outgoing(), requests[i]);
  }
  await exchange(checkWhileReplying);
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
  async "stație singură omisă din listă 40 s dinaintea primei verificări la 10 s"({ step, log }) {
    await step("cut MR", "profile empty");
    for (let n = 0; n < 4; n++) await step("advance 10000", "check D", "advance 2");
    exactly(log, "D check-ok", 4);
    for (const key of ["R open", "R status desk_wait", "D lost R"]) exactly(log, key, 0);
    await step("profile normal", "restore MR", "advance 12000");
    exactly(log, "M registered R f00472");
  },

  async "server pierdut imediat după reverificarea portului, lista corectă"({ step, log }) {
    await step("advance 10000", "check D", "advance 2", "radio silent-service", "advance 1000",
      "radio on", "advance 30000");
    for (const key of ["D check-ok", "R open", "R status desk_wait", "R ad ", "M registered R f00472"])
      exactly(log, key);
    exactly(log, "D registered R f002", 2);
  },

  async "reînregistrări la 10 s, anunț pierdut și două răspunsuri"({ step, log }) {
    await step("cut MR", "advance 50", "radio hidden", "radio on");
    for (let n = 0; n < 5; n++) await step("advance 10000", "check D", "advance 2");
    exactly(log, "D check-ok", 5);
    exactly(log, "D registered R f002", 5);
    exactly(log, "R ad ");
    for (const key of ["R open", "R status desk_wait", "D lost R"]) exactly(log, key, 0);
    await step("restore MR", "advance 12000");
    exactly(log, "M registered R f00472");
    return true;
  },

  async "anunț dispărut cu cereri succesive la 1,5 s"({ step, log }, packet) {
    await step("advance 14000", "radio hidden", "cut DR", "advance 1000", "radio on", "advance 5500");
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
    await step("advance 14000", "profile empty");
    for (let n = 0; n < 8; n++) await step("send A " + packet, "advance 1500");
    exactly(log, "D packet 2 0 " + packet, 8);
    await step("profile normal");
    for (const key of ["R status desk_wait", "D lost R", "R open"]) exactly(log, key, 0);
  },

  async "a treia omisiune în timpul primului fragment, confirmat după 4,5 s"({ step, log }, packet) {
    await step("advance 14000", "profile empty", "advance 4000", "fault notify", "send A " + packet,
      "advance 4700", "profile normal");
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

// Both silent cases must have identical local observations for 8 min 30 s.
// In the third case the desk has also demonstrated periodic port checks before
// the loss. A past sequence of registrations is not a negotiated lease.
for (const mode of ["repaus sănătos", "server pierdut", "server pierdut după reînregistrări"]) {
  faults["8 min 30 s · " + mode] = async ({ step, log }) => {
    const lost = mode !== "repaus sănătos";
    const checking = mode.includes("reînregistrări");
    if (checking) {
      for (let n = 0; n < 5; n++) await step("advance 10000", "check D", "advance 2");
      exactly(log, "D check-ok", 5);
    }
    await step("fault observe", "profile frozen");
    const commands = lost ? ["radio silent-service", "advance 1000", "radio on"] : ["advance 1000"];
    if (checking) {
      commands.push("advance 9000");
      for (let n = 0; n < 50; n++) commands.push("check D", "advance 10000");
    } else commands.push("advance 509000");
    const window = await step(...commands);
    const snapshots = matches(window, "R snapshot ");
    assert.equal(snapshots.length, 255);
    assert.ok(snapshots.every((e, i) => e.text === "R snapshot D,M" && e.time === snapshots[0].time + i * 2000));
    exactly(window, "R poll true", 255);
    for (const key of ["R open", "R ad ", "R disconnect", "R status desk_wait", "D registered R"])
      exactly(window, key, 0);
    exactly(window, "D check-skipped", checking ? 50 : 0);
    for (const id of ["D", "M"]) {
      exactly(window, id + " lost R", lost ? 1 : 0);
      if (lost) assert.ok(matches(window, id + " scan").length);
    }
    const after = await step("profile normal", "advance 30000");
    for (const key of ["R open", "D registered R f002", "M registered R f00472"])
      exactly(after, key, lost ? 1 : 0);
  };
}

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

for (const chosen of slots) for (const mode of ["scurt", "ambele legături", "periodic", "liniște", "activ"]) {
  test("T1 · " + mode + " · preluare doar " + "AB"[chosen], t => exercise(t, 25, chosen, async sim => {
    const { step, log, now } = sim;
    if (mode === "periodic")
      for (let n = 0; n < 3; n++) await step("advance 10000", "check D", "advance 2");
    const start = now(), first = log.length;
    await step("fault observe", "profile frozen", "advance 100");
    const both = mode === "ambele legături";
    const lost = both || mode === "scurt" || mode === "periodic";
    if (lost) {
      // The Mac loses its link and the ad disappears at 3.3 s (short case).
      // Android still lists both clients. GATT remains usable by M.
      await step("radio hidden", "cut DR", ...(both ? ["cut MR", "restore MR"] : []),
        "radio on", "restore DR");
    }
    if (mode === "activ") {
      for (let n = 0; n < 7; n++) await step("advance 10000", "check D", "advance 2");
      exactly(log, "D check-ok", 7);
      exactly(log, "R ad ", 0);
    } else {
      await step("advance 49000");
      exactly(log, "R ad ", 0);
      await step("advance 8000");
      const renewed = exactly(log, "R ad ");
      assert.ok(renewed.time - start >= 49900 && renewed.time - start <= 52000);
      exactly(log, "R status desk_readvertise");
      const registration = exactly(log.slice(first), "D registered R f002", lost ? 1 : 0);
      if (lost) {
        assert.ok(matches(log, "D scan").length);
        assert.ok(registration.time >= renewed.time && registration.time - renewed.time <= 5000);
        t.diagnostic("ms simulate · anunț de la începutul observației " + (renewed.time - start)
          + " · înregistrare după anunț " + (registration.time - renewed.time));
      }
    }
    assert.ok(matches(log, "R snapshot D,M").length >= 24);
    for (const key of ["R open", "R disconnect", "R status desk_cycle"])
      exactly(log, key, 0);
    for (const key of ["M lost R", "M registered R"]) exactly(log, key, both ? 1 : 0);
    exactly(log, "D lost R", lost ? 1 : 0);
    await step("profile normal");
  }, true));
}
